#!/usr/bin/env python3
"""One-command CLI runner for all 3 mandatory AgentMesh attacks + 3-agent demo task.

Zero external API keys required!
Usage:
    .venv/bin/python scripts/run_attacks.py
    .venv/bin/python scripts/run_attacks.py --attack impersonation
    .venv/bin/python scripts/run_attacks.py --attack sybil_reviews
    .venv/bin/python scripts/run_attacks.py --attack bad_work
    .venv/bin/python scripts/run_attacks.py --json
"""
from __future__ import annotations

import argparse
import json
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.attacks import (  # noqa: E402
    run_bad_work_attack,
    run_impersonation_attack,
    run_sybil_reviews_attack,
)
from app.network import DEFAULT_SAMPLE_CODE, AgentMeshNetwork  # noqa: E402
from app.orchestrator import run_collaborative_task  # noqa: E402


def _banner(text: str) -> None:
    print(f"\n{'=' * 72}")
    print(f"  {text}")
    print(f"{'=' * 72}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run AgentMesh collaboration + 3 mandatory attacks")
    parser.add_argument(
        "--attack",
        choices=["all", "impersonation", "sybil_reviews", "bad_work"],
        default="all",
        help="Which attack suite to execute",
    )
    parser.add_argument("--json", action="store_true", help="Emit JSON output instead of formatted report")
    parser.add_argument("--skip-task", action="store_true", help="Skip the baseline 3-agent task run")
    args = parser.parse_args()

    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "cli_demo.db"
        net = AgentMeshNetwork(db_path)
        output: dict = {}

        if not args.skip_task:
            task = run_collaborative_task(
                net.store,
                net.keypairs,
                net.replay_guard,
                title="CLI Baseline Security Audit & Patch",
                code=DEFAULT_SAMPLE_CODE,
            )
            output["baseline_task"] = {
                "task_id": task.task_id,
                "status": task.status,
                "selected_agents": task.selected_agents,
                "findings": len(task.findings),
                "receipts": [
                    {
                        "worker": r.worker_agent_id,
                        "passed": r.passed,
                        "quality_score": r.quality_score,
                    }
                    for r in task.receipts
                ],
            }
            if not args.json:
                _banner("BASELINE 3-AGENT COLLABORATIVE TASK")
                print(f"  Task ID:   {task.task_id}  |  Status: {task.status}")
                print(f"  Agents:    {task.selected_agents}")
                print(f"  Findings:  {len(task.findings)} AST/security vulnerabilities detected & patched")
                for r in task.receipts:
                    print(f"  Receipt:   {r.worker_agent_id:<14} passed={r.passed} quality={r.quality_score:.0%}")

        to_run = ["impersonation", "sybil_reviews", "bad_work"] if args.attack == "all" else [args.attack]
        reports = []
        for name in to_run:
            if name == "impersonation":
                rep = run_impersonation_attack(net.store, net.keypairs, net.replay_guard)
            elif name == "sybil_reviews":
                rep = run_sybil_reviews_attack(net.store, net.keypairs)
            else:
                rep = run_bad_work_attack(net.store, net.keypairs, net.replay_guard)
            reports.append(rep)

        integrity = net.store.verify_audit_chain()
        output["attacks"] = [r.model_dump() for r in reports]
        output["audit_integrity"] = integrity.model_dump()

        if args.json:
            print(json.dumps(output, indent=2))
        else:
            for rep in reports:
                _banner(f"ATTACK: {rep.title.upper()}  [{rep.verdict}]")
                print(f"  Summary:  {rep.summary}")
                print(f"  Impact:   {json.dumps(rep.reputation_impact)}")
                for probe in rep.probes:
                    mark = "BLOCKED" if probe.blocked else "LEAKED "
                    print(f"    [{mark}] {probe.name}")
                    print(f"              -> {probe.defense_triggered}")
                print(f"  Honest Limit: {rep.honest_limitations}")

            _banner("BONUS: SHA-256 HASH-CHAINED AUDIT LEDGER")
            print(f"  Valid:    {integrity.valid}  |  Checked: {integrity.checked_entries} entries")
            print(f"  Detail:   {integrity.detail}\n")

        all_defended = all(r.blocked_completely for r in reports) and integrity.valid
        return 0 if all_defended else 1


if __name__ == "__main__":
    raise SystemExit(main())
