"""3-agent collaborative pipeline with autonomous discovery, Ed25519 handoffs,
capability-scoped attenuation tokens, independent QA verification, and kill-switch checks.

Pipeline (real task: Security Audit & Remediation of Python Code):
  Coordinator (`nexus-coord`)
    -> discovers Analyst (`security_scan`)        -> `sentinel-sec`
    -> discovers Patcher (`code_remediation`)     -> `forge-patch`
    -> discovers Verifier (`qa_verification`)     -> `veritas-qa`
"""
from __future__ import annotations

import secrets
from typing import Any, Callable, Optional

from .control import check_can_execute
from .crypto import (
    AgentKeypair,
    ReplayGuard,
    create_signed_envelope,
    issue_attenuation_token,
    verify_attenuation_token,
    verify_envelope,
)
from .discovery import discover_partner
from .escrow import DEFAULT_BOND, lock_bond, settle_bond
from .models import (
    AttenuationToken,
    DiscoveryResult,
    TaskRecord,
)
from .policy import evaluate_policy
from .store import MeshStore, utc_now_iso
from .trust import (
    BAD_WORK_SLASH,
    GOOD_WORK_BONUS,
    recompute_eigentrust,
    reward_agent,
    slash_agent,
    submit_review,
)
from .verifier import (
    build_remediation_patch,
    build_shoddy_patch,
    scan_python_security,
    sign_completion_receipt,
    verify_analysis_and_patch,
)

EventCallback = Callable[[str, dict[str, Any]], None]


def run_collaborative_task(
    store: MeshStore,
    keypairs: dict[str, AgentKeypair],
    replay_guard: ReplayGuard,
    *,
    title: str,
    code: str,
    min_trust: float = 0.25,
    force_patcher_id: Optional[str] = None,
    emit: Optional[EventCallback] = None,
) -> TaskRecord:
    """Execute one full 3-agent collaborative task with signed envelopes and audit traces."""
    task_id = f"task_{secrets.token_hex(4)}"
    created_at = utc_now_iso()
    trace: list[dict[str, Any]] = []
    discovery_logs: list[DiscoveryResult] = []
    attenuation_tokens: list[AttenuationToken] = []
    selected: dict[str, str] = {}
    locked_bonds: dict[str, dict[str, Any]] = {}

    def _trace(step: str, actor: str, target: str, status: str, why: str, data: dict[str, Any] | None = None) -> None:
        item = {
            "step": step,
            "actor": actor,
            "target": target,
            "status": status,
            "why": why,
            "timestamp": utc_now_iso(),
            "data": data or {},
        }
        trace.append(item)
        if emit:
            emit("task_trace", {"task_id": task_id, **item})

    def _halt(reason: str) -> TaskRecord:
        for role_key, bond in list(locked_bonds.items()):
            settle_bond(
                store,
                bond["bond_id"],
                passed=True,
                reason=f"Task halted before QA ({reason}); {role_key} bond returned.",
            )
            store.append_audit(
                actor_id="nexus-coord",
                actor_did=keypairs["nexus-coord"].did,
                action="ESCROW_RELEASED",
                reason=f"Returned {bond['bond_amount']:.2f} bond for {bond['agent_id']} because task halted before QA.",
                category="CONTROL",
                payload={"task_id": task_id, "bond_id": bond["bond_id"], "agent_id": bond["agent_id"]},
            )
        locked_bonds.clear()
        store.append_audit(
            actor_id="nexus-coord",
            actor_did=keypairs["nexus-coord"].did,
            action="TASK_HALTED",
            reason=reason,
            category="CONTROL",
            payload={"task_id": task_id},
        )
        _trace("halted", "human-operator", "nexus-coord", "HALTED", reason)
        rec = TaskRecord(
            task_id=task_id,
            title=title,
            status="HALTED",
            original_code=code,
            selected_agents=selected,
            discovery_logs=discovery_logs,
            attenuation_tokens=attenuation_tokens,
            trace_steps=trace,
            halted_reason=reason,
            created_at=created_at,
        )
        store.save_task(rec)
        return rec

    # Guard 0: Coordinator kill-switch check
    ok, msg = check_can_execute(store, "nexus-coord")
    if not ok:
        return _halt(msg)

    store.append_audit(
        actor_id="nexus-coord",
        actor_did=keypairs["nexus-coord"].did,
        action="TASK_CREATED",
        reason=f"New collaborative task '{title}' entered network for autonomous partner discovery.",
        category="INFO",
        payload={"task_id": task_id, "code_bytes": len(code), "min_trust": min_trust},
    )

    coord = store.get_agent("nexus-coord")
    coord_keys = keypairs["nexus-coord"]
    assert coord is not None

    # Step 1: Autonomous Discovery for all 3 specialist roles
    roles = [
        ("analyst", "security_scan", ["code:read"]),
        ("patcher", "code_remediation", ["code:read", "patch:propose"]),
        ("verifier", "qa_verification", ["code:read", "receipt:sign"]),
    ]

    for role_key, cap, req_scopes in roles:
        all_agents = store.list_agents(include_adversaries=True)
        # During normal runs, don't let force_patcher skip discovery logging
        disc = discover_partner(
            all_agents,
            cap,
            req_scopes,
            min_trust=min_trust,
            exclude_ids={"nexus-coord"},
        )
        discovery_logs.append(disc)
        chosen_id = force_patcher_id if (role_key == "patcher" and force_patcher_id) else disc.selected_agent_id
        if not chosen_id:
            return _halt(f"No eligible active agent found for capability '{cap}' (min_trust={min_trust}).")

        selected[role_key] = chosen_id
        store.append_audit(
            actor_id="nexus-coord",
            actor_did=coord_keys.did,
            action="PARTNER_DISCOVERED",
            reason=f"Autonomously selected '{chosen_id}' for '{cap}' (min_trust={min_trust}). "
            + (f"Evaluated {len(disc.candidates)} candidates." if not force_patcher_id else "Adversarial patcher injected for Bad Work test."),
            category="DISCOVERY",
            payload={
                "task_id": task_id,
                "role": role_key,
                "capability": cap,
                "selected": chosen_id,
                "excluded_count": sum(1 for c in disc.candidates if not c.eligible),
            },
        )
        _trace(
            f"discover_{role_key}",
            "nexus-coord",
            chosen_id,
            "OK",
            f"Matched capability '{cap}' & scopes {req_scopes} automatically.",
            {"candidates": len(disc.candidates), "selected": chosen_id},
        )

    analyst_id = selected["analyst"]
    patcher_id = selected["patcher"]
    verifier_id = selected["verifier"]

    # Step 2: Check kill-switch, Cedar policy & issue capability-scoped attenuation token -> Analyst
    ok, msg = check_can_execute(store, analyst_id)
    if not ok:
        return _halt(msg)
    pol_analyst = evaluate_policy(store, analyst_id, "security_scan")
    if pol_analyst["decision"] != "ALLOW":
        store.append_audit(
            actor_id=analyst_id,
            actor_did=store.get_agent(analyst_id).did if store.get_agent(analyst_id) else "did:key:unknown",
            action="POLICY_DENY",
            reason=f"Cedar policy {pol_analyst['matched_policy_id']} denied security_scan: {pol_analyst['reason']}",
            category="SECURITY",
            payload={"task_id": task_id, "policy": pol_analyst},
        )
        return _halt(f"POLICY_DENY ({pol_analyst['matched_policy_id']}): {pol_analyst['reason']}")

    analyst_profile = store.get_agent(analyst_id)
    assert analyst_profile is not None
    t_analyst = issue_attenuation_token(
        coord_keys,
        "nexus-coord",
        coord.permission_scopes,
        analyst_profile.did,
        analyst_id,
        ["code:read"],
        task_id,
    )
    attenuation_tokens.append(t_analyst)
    tok_ok, tok_msg = verify_attenuation_token(t_analyst, coord.public_key_b64)
    if not tok_ok:
        return _halt(f"Attenuation token rejected for {analyst_id}: {tok_msg}")

    # Signed handoff: Coordinator -> Analyst
    env_to_analyst = create_signed_envelope(
        coord_keys,
        "nexus-coord",
        analyst_profile.did,
        "SECURITY_SCAN_REQUEST",
        {"task_id": task_id, "token_id": t_analyst.token_id, "code_lines": len(code.splitlines())},
    )
    env_ok, env_reason = verify_envelope(env_to_analyst, coord.public_key_b64, coord.did, replay_guard)
    store.save_nonce(env_to_analyst.nonce)
    if not env_ok:
        return _halt(f"Handshake verification failed for {analyst_id}: {env_reason}")

    # Lock analyst reputation bond before execution
    analyst_bond = lock_bond(store, task_id, analyst_id, bond_amount=round(DEFAULT_BOND / 2, 4))
    locked_bonds["analyst"] = analyst_bond
    store.append_audit(
        actor_id=analyst_id,
        actor_did=analyst_profile.did,
        action="ESCROW_LOCKED",
        reason=f"Locked {analyst_bond['bond_amount']:.2f} reputation bond ({analyst_bond['bond_id']}) prior to security scan.",
        category="TRUST",
        payload={"task_id": task_id, "bond_id": analyst_bond["bond_id"], "bond_amount": analyst_bond["bond_amount"]},
    )

    findings = scan_python_security(code)
    store.append_audit(
        actor_id=analyst_id,
        actor_did=analyst_profile.did,
        action="HANDOFF_SECURITY_SCAN",
        reason=f"{analyst_id} verified Coordinator Ed25519 signature + attenuated token ['code:read'] and found {len(findings)} security issue(s).",
        category="HANDOFF",
        payload={"task_id": task_id, "finding_count": len(findings), "nonce": env_to_analyst.nonce, "bond_id": analyst_bond["bond_id"]},
    )
    _trace(
        "security_scan",
        analyst_id,
        patcher_id,
        "OK",
        f"Verified Ed25519 envelope, locked {analyst_bond['bond_amount']:.2f} bond & reported {len(findings)} AST/security finding(s).",
        {"finding_count": len(findings), "escrow_bond_id": analyst_bond["bond_id"]},
    )

    # Step 3: Patcher execution (honest or shoddy adversary!)
    ok, msg = check_can_execute(store, patcher_id)
    if not ok:
        return _halt(msg)
    pol_patcher = evaluate_policy(store, patcher_id, "code_remediation")
    if pol_patcher["decision"] != "ALLOW":
        store.append_audit(
            actor_id=patcher_id,
            actor_did=store.get_agent(patcher_id).did if store.get_agent(patcher_id) else "did:key:unknown",
            action="POLICY_DENY",
            reason=f"Cedar policy {pol_patcher['matched_policy_id']} denied code_remediation: {pol_patcher['reason']}",
            category="SECURITY",
            payload={"task_id": task_id, "policy": pol_patcher},
        )
        return _halt(f"POLICY_DENY ({pol_patcher['matched_policy_id']}): {pol_patcher['reason']}")

    patcher_profile = store.get_agent(patcher_id)
    assert patcher_profile is not None
    t_patcher = issue_attenuation_token(
        coord_keys,
        "nexus-coord",
        coord.permission_scopes,
        patcher_profile.did,
        patcher_id,
        ["code:read", "patch:propose"],
        task_id,
    )
    attenuation_tokens.append(t_patcher)

    env_to_patcher = create_signed_envelope(
        keypairs[analyst_id],
        analyst_id,
        patcher_profile.did,
        "REMEDIATION_REQUEST",
        {"task_id": task_id, "token_id": t_patcher.token_id, "finding_count": len(findings)},
    )
    env_ok, env_reason = verify_envelope(env_to_patcher, analyst_profile.public_key_b64, analyst_profile.did, replay_guard)
    store.save_nonce(env_to_patcher.nonce)
    if not env_ok:
        return _halt(f"Handoff from {analyst_id} failed: {env_reason}")

    # Lock patcher reputation bond before execution
    patcher_bond = lock_bond(store, task_id, patcher_id, bond_amount=DEFAULT_BOND)
    locked_bonds["patcher"] = patcher_bond
    store.append_audit(
        actor_id=patcher_id,
        actor_did=patcher_profile.did,
        action="ESCROW_LOCKED",
        reason=f"Locked {patcher_bond['bond_amount']:.2f} reputation bond ({patcher_bond['bond_id']}) prior to patch submission.",
        category="TRUST",
        payload={"task_id": task_id, "bond_id": patcher_bond["bond_id"], "bond_amount": patcher_bond["bond_amount"]},
    )

    if patcher_profile.is_adversary and patcher_id == "shoddy-coder":
        patch = build_shoddy_patch(code)
    else:
        patch = build_remediation_patch(code, findings)

    store.append_audit(
        actor_id=patcher_id,
        actor_did=patcher_profile.did,
        action="HANDOFF_PATCH_SUBMITTED",
        reason=f"{patcher_id} submitted remediation patch ({len(patch.fixes_applied)} edits) to verifier {verifier_id}.",
        category="HANDOFF",
        payload={"task_id": task_id, "edits": len(patch.fixes_applied), "nonce": env_to_patcher.nonce, "bond_id": patcher_bond["bond_id"]},
    )
    _trace(
        "code_remediation",
        patcher_id,
        verifier_id,
        "OK",
        f"Locked {patcher_bond['bond_amount']:.2f} bond & submitted patch with {len(patch.fixes_applied)} edit(s) for independent QA.",
        {"edits": len(patch.fixes_applied), "escrow_bond_id": patcher_bond["bond_id"]},
    )

    # Step 4: Independent Verifier (`veritas-qa`) checks ground truth & signs CompletionReceipts
    ok, msg = check_can_execute(store, verifier_id)
    if not ok:
        return _halt(msg)
    pol_ver = evaluate_policy(store, verifier_id, "receipt_sign")
    if pol_ver["decision"] != "ALLOW":
        store.append_audit(
            actor_id=verifier_id,
            actor_did=store.get_agent(verifier_id).did if store.get_agent(verifier_id) else "did:key:unknown",
            action="POLICY_DENY",
            reason=f"Cedar policy {pol_ver['matched_policy_id']} denied receipt_sign: {pol_ver['reason']}",
            category="SECURITY",
            payload={"task_id": task_id, "policy": pol_ver},
        )
        return _halt(f"POLICY_DENY ({pol_ver['matched_policy_id']}): {pol_ver['reason']}")

    verifier_profile = store.get_agent(verifier_id)
    verifier_keys = keypairs[verifier_id]
    assert verifier_profile is not None

    passed, quality_score, checks = verify_analysis_and_patch(code, findings, patch)
    artifact_summary = {"findings": len(findings), "summary": patch.summary, "passed": passed}

    receipt_patcher = sign_completion_receipt(
        verifier_keys, verifier_id, patcher_id, patcher_profile.did, task_id, artifact_summary, passed, quality_score, checks
    )
    receipt_analyst = sign_completion_receipt(
        verifier_keys,
        verifier_id,
        analyst_id,
        analyst_profile.did,
        task_id,
        {"findings": len(findings), "recall_ok": checks[0].passed},
        checks[0].passed,
        1.0 if checks[0].passed else 0.0,
        [checks[0]],
    )
    store.save_receipt(receipt_patcher)
    store.save_receipt(receipt_analyst)

    # Settle analyst escrow bond based on independent QA recall check
    analyst_settled = settle_bond(
        store,
        locked_bonds.pop("analyst")["bond_id"],
        passed=checks[0].passed,
        reason="All ground-truth security issues accurately cited." if checks[0].passed else "Missed ground-truth security findings.",
    )
    store.append_audit(
        actor_id=verifier_id,
        actor_did=verifier_profile.did,
        action="ESCROW_RELEASED" if checks[0].passed else "ESCROW_FORFEITED",
        reason=f"Analyst bond {analyst_settled['bond_id']} ({analyst_settled['bond_amount']:.2f}) {analyst_settled['status']} for {analyst_id}.",
        category="TRUST" if checks[0].passed else "SECURITY",
        payload={"task_id": task_id, "bond_id": analyst_settled["bond_id"], "agent_id": analyst_id, "status": analyst_settled["status"]},
    )

    # Update telemetry + reputation + receipt-gated peer reviews
    analyst_fresh = store.get_agent(analyst_id)
    assert analyst_fresh is not None
    if checks[0].passed:
        analyst_fresh.tasks_completed += 1
        store.upsert_agent(analyst_fresh)
        reward_agent(store, analyst_id, GOOD_WORK_BONUS)
        submit_review(
            store,
            reviewer_id=verifier_id,
            subject_id=analyst_id,
            task_id=task_id,
            receipt_id=receipt_analyst.receipt_id,
            rating=5.0,
            comment="All ground-truth security issues accurately cited.",
        )
    else:
        analyst_fresh.tasks_failed += 1
        store.upsert_agent(analyst_fresh)

    # Settle patcher escrow bond based on independent QA verdict
    patcher_settled = settle_bond(
        store,
        locked_bonds.pop("patcher")["bond_id"],
        passed=passed,
        reason=f"Independent QA {'passed' if passed else 'failed'} ({sum(c.passed for c in checks)}/{len(checks)} checks).",
    )
    store.append_audit(
        actor_id=verifier_id,
        actor_did=verifier_profile.did,
        action="ESCROW_RELEASED" if passed else "ESCROW_FORFEITED",
        reason=f"Patcher bond {patcher_settled['bond_id']} ({patcher_settled['bond_amount']:.2f}) {patcher_settled['status']} for {patcher_id}.",
        category="TRUST" if passed else "SECURITY",
        payload={"task_id": task_id, "bond_id": patcher_settled["bond_id"], "agent_id": patcher_id, "status": patcher_settled["status"]},
    )

    patcher_fresh = store.get_agent(patcher_id)
    assert patcher_fresh is not None
    if passed:
        patcher_fresh.tasks_completed += 1
        store.upsert_agent(patcher_fresh)
        reward_agent(store, patcher_id, GOOD_WORK_BONUS)
        submit_review(
            store,
            reviewer_id=verifier_id,
            subject_id=patcher_id,
            task_id=task_id,
            receipt_id=receipt_patcher.receipt_id,
            rating=5.0,
            comment=f"Verified patch: {sum(c.passed for c in checks)}/{len(checks)} checks passed.",
        )
        store.append_audit(
            actor_id=verifier_id,
            actor_did=verifier_profile.did,
            action="QA_VERIFIED_PASS",
            reason=f"Independent QA passed ({quality_score:.0%}). Signed CompletionReceipt issued, bond released & trust rewarded.",
            category="TRUST",
            payload={"task_id": task_id, "receipt_id": receipt_patcher.receipt_id, "quality_score": quality_score, "escrow_status": patcher_settled["status"]},
        )
        _trace(
            "qa_verification",
            verifier_id,
            "nexus-coord",
            "PASS",
            f"All {len(checks)} independent checks passed! Issued signed CompletionReceipt & released bond.",
            {"receipt_id": receipt_patcher.receipt_id, "quality_score": quality_score, "escrow_status": patcher_settled["status"]},
        )
        task_status = "COMPLETED"
    else:
        patcher_fresh.tasks_failed += 1
        store.upsert_agent(patcher_fresh)
        slash_agent(
            store,
            patcher_id,
            BAD_WORK_SLASH,
            f"Independent QA failed ({sum(c.passed for c in checks)}/{len(checks)} checks passed).",
            auto_quarantine=True,
        )
        store.append_audit(
            actor_id=verifier_id,
            actor_did=verifier_profile.did,
            action="QA_VERIFIED_FAIL",
            reason=f"Bad work caught by {verifier_id} ({quality_score:.0%}). Bond forfeited, slashed {patcher_id} & quarantined from discovery.",
            category="SECURITY",
            payload={
                "task_id": task_id,
                "receipt_id": receipt_patcher.receipt_id,
                "worker": patcher_id,
                "quality_score": quality_score,
                "escrow_status": patcher_settled["status"],
                "failed_checks": [c.name for c in checks if not c.passed],
            },
        )
        _trace(
            "qa_verification",
            verifier_id,
            patcher_id,
            "SLASHED",
            f"Rejected bad work ({sum(c.passed for c in checks)}/{len(checks)} checks). Bond FORFEITED, slashed -{BAD_WORK_SLASH:.2f} & QUARANTINED.",
            {"failed_checks": [c.name for c in checks if not c.passed], "escrow_status": patcher_settled["status"]},
        )
        task_status = "FAILED"

    recompute_eigentrust(store)

    record = TaskRecord(
        task_id=task_id,
        title=title,
        status=task_status,
        original_code=code,
        selected_agents=selected,
        discovery_logs=discovery_logs,
        findings=findings,
        patch=patch,
        receipts=[receipt_analyst, receipt_patcher],
        attenuation_tokens=attenuation_tokens,
        trace_steps=trace,
        created_at=created_at,
    )
    store.save_task(record)
    if emit:
        emit("task_finished", {"task_id": task_id, "status": task_status})
    return record
