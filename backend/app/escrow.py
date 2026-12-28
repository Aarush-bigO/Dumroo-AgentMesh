"""Stake-Locked Reputation Escrow State Machine (inspired by `agent-escrow`).

State transitions:
    LOCKED -> RELEASED  (worker passes independent QA verification)
    LOCKED -> FORFEITED (worker fails QA / submits bad work; bond slashed)
"""
from __future__ import annotations

import json
import secrets
from typing import Any

from .store import MeshStore, utc_now_iso

DEFAULT_BOND = 0.10


def ensure_escrow_table(store: MeshStore) -> None:
    store._conn.execute(
        """
        CREATE TABLE IF NOT EXISTS escrow_bonds (
            bond_id TEXT PRIMARY KEY,
            task_id TEXT NOT NULL,
            agent_id TEXT NOT NULL,
            bond_amount REAL NOT NULL,
            status TEXT NOT NULL,
            reason TEXT NOT NULL,
            created_at TEXT NOT NULL,
            settled_at TEXT
        )
        """
    )
    store._conn.commit()


def lock_bond(
    store: MeshStore,
    task_id: str,
    agent_id: str,
    bond_amount: float = DEFAULT_BOND,
) -> dict[str, Any]:
    ensure_escrow_table(store)
    bond_id = f"bond_{secrets.token_hex(5)}"
    now = utc_now_iso()
    store._conn.execute(
        """
        INSERT INTO escrow_bonds (bond_id, task_id, agent_id, bond_amount, status, reason, created_at)
        VALUES (?, ?, ?, ?, 'LOCKED', 'Staked prior to task execution', ?)
        """,
        (bond_id, task_id, agent_id, round(bond_amount, 4), now),
    )
    store._conn.commit()
    return {
        "bond_id": bond_id,
        "task_id": task_id,
        "agent_id": agent_id,
        "bond_amount": round(bond_amount, 4),
        "status": "LOCKED",
        "created_at": now,
    }


def settle_bond(
    store: MeshStore,
    bond_id: str,
    *,
    passed: bool,
    reason: str,
) -> dict[str, Any]:
    ensure_escrow_table(store)
    status = "RELEASED" if passed else "FORFEITED"
    settled_at = utc_now_iso()
    store._conn.execute(
        "UPDATE escrow_bonds SET status=?, reason=?, settled_at=? WHERE bond_id=?",
        (status, reason, settled_at, bond_id),
    )
    store._conn.commit()
    row = store._conn.execute("SELECT * FROM escrow_bonds WHERE bond_id=?", (bond_id,)).fetchone()
    return dict(row) if row else {"bond_id": bond_id, "status": status}


def list_escrow_bonds(store: MeshStore, limit: int = 50) -> dict[str, Any]:
    ensure_escrow_table(store)
    rows = store._conn.execute(
        "SELECT * FROM escrow_bonds ORDER BY created_at DESC LIMIT ?", (limit,)
    ).fetchall()
    bonds = [dict(r) for r in rows]
    locked = round(sum(b["bond_amount"] for b in bonds if b["status"] == "LOCKED"), 4)
    released = round(sum(b["bond_amount"] for b in bonds if b["status"] == "RELEASED"), 4)
    forfeited = round(sum(b["bond_amount"] for b in bonds if b["status"] == "FORFEITED"), 4)
    return {
        "total_bonds": len(bonds),
        "locked_reputation": locked,
        "released_reputation": released,
        "forfeited_reputation": forfeited,
        "bonds": bonds,
    }


def reset_escrow(store: MeshStore) -> None:
    ensure_escrow_table(store)
    store._conn.execute("DELETE FROM escrow_bonds")
    store._conn.commit()
