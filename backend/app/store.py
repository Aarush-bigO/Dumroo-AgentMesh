"""SQLite persistence + Tamper-Evident SHA-256 Hash-Chained Audit Ledger.

Every significant event (discovery, handshake, delegation, verification,
review, slash, attack, kill-switch) is appended to `audit_log` with:
    entry_hash = SHA256(seq | timestamp | actor_did | action | reason | payload | prev_hash)
Modifying even one character breaks verification immediately.
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from .crypto import canonical_json, sha256_hex
from .models import (
    AgentProfile,
    AgentStatus,
    AttackReport,
    AuditEntry,
    AuditVerifyResult,
    CompletionReceipt,
    ReviewRecord,
    TaskRecord,
)

GENESIS_HASH = "0" * 64


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def compute_entry_hash(
    seq: int,
    timestamp: str,
    actor_id: str,
    actor_did: str,
    action: str,
    reason: str,
    category: str,
    payload: dict[str, Any],
    prev_hash: str,
) -> str:
    preimage = {
        "seq": seq,
        "timestamp": timestamp,
        "actor_id": actor_id,
        "actor_did": actor_did,
        "action": action,
        "reason": reason,
        "category": category,
        "payload": payload,
        "prev_hash": prev_hash,
    }
    return sha256_hex(canonical_json(preimage))


class MeshStore:
    """Thread-safe SQLite store for AgentMesh state and hash-chained audit ledger."""

    def __init__(self, db_path: str | Path = "agentmesh.db") -> None:
        self.db_path = str(db_path)
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        cur = self._conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS agents (
                agent_id TEXT PRIMARY KEY,
                data_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS receipts (
                receipt_id TEXT PRIMARY KEY,
                task_id TEXT NOT NULL,
                worker_agent_id TEXT NOT NULL,
                data_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS reviews (
                review_id TEXT PRIMARY KEY,
                task_id TEXT NOT NULL,
                subject_agent_id TEXT NOT NULL,
                data_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS tasks (
                task_id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                data_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS attacks (
                attack_id TEXT PRIMARY KEY,
                attack_type TEXT NOT NULL,
                executed_at TEXT NOT NULL,
                data_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS nonces (
                nonce TEXT PRIMARY KEY,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS audit_log (
                seq INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                actor_id TEXT NOT NULL,
                actor_did TEXT NOT NULL,
                action TEXT NOT NULL,
                reason TEXT NOT NULL,
                category TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                prev_hash TEXT NOT NULL,
                entry_hash TEXT NOT NULL
            );
            """
        )
        self._conn.commit()

    def reset_all(self) -> None:
        cur = self._conn.cursor()
        for tbl in ("agents", "receipts", "reviews", "tasks", "attacks", "nonces", "meta", "audit_log"):
            cur.execute(f"DELETE FROM {tbl}")
        cur.execute("DELETE FROM sqlite_sequence WHERE name='audit_log'")
        self._conn.commit()

    # --- Meta (kill-switch state etc.) ---
    def get_meta(self, key: str, default: str = "") -> str:
        row = self._conn.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
        return row["value"] if row else default

    def set_meta(self, key: str, value: str) -> None:
        self._conn.execute(
            "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, value),
        )
        self._conn.commit()

    # --- Nonces ---
    def list_nonces(self) -> list[str]:
        rows = self._conn.execute("SELECT nonce FROM nonces").fetchall()
        return [r["nonce"] for r in rows]

    def save_nonce(self, nonce: str) -> None:
        self._conn.execute(
            "INSERT OR IGNORE INTO nonces (nonce, created_at) VALUES (?, ?)",
            (nonce, utc_now_iso()),
        )
        self._conn.commit()

    # --- Agents ---
    def upsert_agent(self, agent: AgentProfile) -> None:
        self._conn.execute(
            "INSERT INTO agents (agent_id, data_json) VALUES (?, ?) ON CONFLICT(agent_id) DO UPDATE SET data_json=excluded.data_json",
            (agent.agent_id, agent.model_dump_json()),
        )
        self._conn.commit()

    def get_agent(self, agent_id: str) -> Optional[AgentProfile]:
        row = self._conn.execute("SELECT data_json FROM agents WHERE agent_id=?", (agent_id,)).fetchone()
        return AgentProfile.model_validate_json(row["data_json"]) if row else None

    def list_agents(self, include_adversaries: bool = True) -> list[AgentProfile]:
        rows = self._conn.execute("SELECT data_json FROM agents ORDER BY agent_id").fetchall()
        agents = [AgentProfile.model_validate_json(r["data_json"]) for r in rows]
        if not include_adversaries:
            agents = [a for a in agents if not a.is_adversary]
        return agents

    def update_agent_status(self, agent_id: str, status: AgentStatus) -> Optional[AgentProfile]:
        agent = self.get_agent(agent_id)
        if not agent:
            return None
        agent.status = status
        self.upsert_agent(agent)
        return agent

    # --- Receipts ---
    def save_receipt(self, receipt: CompletionReceipt) -> None:
        self._conn.execute(
            "INSERT OR REPLACE INTO receipts (receipt_id, task_id, worker_agent_id, data_json) VALUES (?, ?, ?, ?)",
            (receipt.receipt_id, receipt.task_id, receipt.worker_agent_id, receipt.model_dump_json()),
        )
        self._conn.commit()

    def get_receipt(self, receipt_id: str) -> Optional[CompletionReceipt]:
        row = self._conn.execute("SELECT data_json FROM receipts WHERE receipt_id=?", (receipt_id,)).fetchone()
        return CompletionReceipt.model_validate_json(row["data_json"]) if row else None

    def list_receipts(self) -> list[CompletionReceipt]:
        rows = self._conn.execute("SELECT data_json FROM receipts ORDER BY receipt_id DESC").fetchall()
        return [CompletionReceipt.model_validate_json(r["data_json"]) for r in rows]

    # --- Reviews ---
    def save_review(self, review: ReviewRecord) -> None:
        self._conn.execute(
            "INSERT OR REPLACE INTO reviews (review_id, task_id, subject_agent_id, data_json) VALUES (?, ?, ?, ?)",
            (review.review_id, review.task_id, review.subject_agent_id, review.model_dump_json()),
        )
        self._conn.commit()

    def list_reviews(self) -> list[ReviewRecord]:
        rows = self._conn.execute("SELECT data_json FROM reviews ORDER BY review_id DESC").fetchall()
        return [ReviewRecord.model_validate_json(r["data_json"]) for r in rows]

    # --- Tasks ---
    def save_task(self, task: TaskRecord) -> None:
        self._conn.execute(
            "INSERT OR REPLACE INTO tasks (task_id, created_at, data_json) VALUES (?, ?, ?)",
            (task.task_id, task.created_at, task.model_dump_json()),
        )
        self._conn.commit()

    def get_task(self, task_id: str) -> Optional[TaskRecord]:
        row = self._conn.execute("SELECT data_json FROM tasks WHERE task_id=?", (task_id,)).fetchone()
        return TaskRecord.model_validate_json(row["data_json"]) if row else None

    def list_tasks(self, limit: int = 30) -> list[TaskRecord]:
        rows = self._conn.execute(
            "SELECT data_json FROM tasks ORDER BY created_at DESC LIMIT ?", (limit,)
        ).fetchall()
        return [TaskRecord.model_validate_json(r["data_json"]) for r in rows]

    # --- Attacks ---
    def save_attack(self, report: AttackReport) -> None:
        self._conn.execute(
            "INSERT OR REPLACE INTO attacks (attack_id, attack_type, executed_at, data_json) VALUES (?, ?, ?, ?)",
            (report.attack_id, report.attack_type, report.executed_at, report.model_dump_json()),
        )
        self._conn.commit()

    def list_attacks(self, limit: int = 30) -> list[AttackReport]:
        rows = self._conn.execute(
            "SELECT data_json FROM attacks ORDER BY executed_at DESC LIMIT ?", (limit,)
        ).fetchall()
        return [AttackReport.model_validate_json(r["data_json"]) for r in rows]

    # --- Hash-chained Audit Ledger ---
    def append_audit(
        self,
        actor_id: str,
        actor_did: str,
        action: str,
        reason: str,
        category: str = "INFO",
        payload: dict[str, Any] | None = None,
    ) -> AuditEntry:
        payload = payload or {}
        ts = utc_now_iso()
        prev = self._conn.execute(
            "SELECT seq, entry_hash FROM audit_log ORDER BY seq DESC LIMIT 1"
        ).fetchone()
        next_seq = (prev["seq"] + 1) if prev else 1
        prev_hash = prev["entry_hash"] if prev else GENESIS_HASH
        entry_hash = compute_entry_hash(
            next_seq, ts, actor_id, actor_did, action, reason, category, payload, prev_hash
        )
        self._conn.execute(
            """
            INSERT INTO audit_log
                (seq, timestamp, actor_id, actor_did, action, reason, category, payload_json, prev_hash, entry_hash)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (next_seq, ts, actor_id, actor_did, action, reason, category, json.dumps(payload), prev_hash, entry_hash),
        )
        self._conn.commit()
        return AuditEntry(
            seq=next_seq,
            timestamp=ts,
            actor_id=actor_id,
            actor_did=actor_did,
            action=action,
            reason=reason,
            category=category,
            payload=payload,
            prev_hash=prev_hash,
            entry_hash=entry_hash,
        )

    def list_audit(self, limit: int = 200) -> list[AuditEntry]:
        rows = self._conn.execute(
            "SELECT * FROM audit_log ORDER BY seq DESC LIMIT ?", (limit,)
        ).fetchall()
        return [
            AuditEntry(
                seq=r["seq"],
                timestamp=r["timestamp"],
                actor_id=r["actor_id"],
                actor_did=r["actor_did"],
                action=r["action"],
                reason=r["reason"],
                category=r["category"],
                payload=json.loads(r["payload_json"]),
                prev_hash=r["prev_hash"],
                entry_hash=r["entry_hash"],
            )
            for r in rows
        ]

    def verify_audit_chain(self) -> AuditVerifyResult:
        rows = self._conn.execute("SELECT * FROM audit_log ORDER BY seq ASC").fetchall()
        expected_prev = GENESIS_HASH
        checked = 0
        for r in rows:
            checked += 1
            if r["prev_hash"] != expected_prev:
                return AuditVerifyResult(
                    valid=False,
                    total_entries=len(rows),
                    checked_entries=checked,
                    broken_at_seq=r["seq"],
                    expected_hash=expected_prev,
                    actual_hash=r["prev_hash"],
                    detail=f"Broken link at seq #{r['seq']}: prev_hash does not match prior entry_hash.",
                )
            recomputed = compute_entry_hash(
                r["seq"],
                r["timestamp"],
                r["actor_id"],
                r["actor_did"],
                r["action"],
                r["reason"],
                r["category"],
                json.loads(r["payload_json"]),
                r["prev_hash"],
            )
            if recomputed != r["entry_hash"]:
                return AuditVerifyResult(
                    valid=False,
                    total_entries=len(rows),
                    checked_entries=checked,
                    broken_at_seq=r["seq"],
                    expected_hash=recomputed,
                    actual_hash=r["entry_hash"],
                    detail=f"Tampered entry detected at seq #{r['seq']}: SHA-256 content hash mismatch.",
                )
            expected_prev = r["entry_hash"]

        return AuditVerifyResult(
            valid=True,
            total_entries=len(rows),
            checked_entries=checked,
            detail=f"All {checked} audit ledger entries verified intact (SHA-256 chain unbroken).",
        )

    def simulate_tamper(self, seq: Optional[int], new_reason: str) -> Optional[AuditEntry]:
        """Intentionally mutate one ledger row in-place to prove live tamper detection."""
        if seq is None:
            row = self._conn.execute("SELECT seq FROM audit_log ORDER BY seq DESC LIMIT 1").fetchone()
            if not row:
                return None
            seq = row["seq"]
        self._conn.execute("UPDATE audit_log SET reason=? WHERE seq=?", (new_reason, seq))
        self._conn.commit()
        r = self._conn.execute("SELECT * FROM audit_log WHERE seq=?", (seq,)).fetchone()
        if not r:
            return None
        return AuditEntry(
            seq=r["seq"],
            timestamp=r["timestamp"],
            actor_id=r["actor_id"],
            actor_did=r["actor_did"],
            action=r["action"],
            reason=r["reason"],
            category=r["category"],
            payload=json.loads(r["payload_json"]),
            prev_hash=r["prev_hash"],
            entry_hash=r["entry_hash"],
        )

    def close(self) -> None:
        self._conn.close()
