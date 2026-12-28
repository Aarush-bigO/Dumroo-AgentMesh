"""Portable Ed25519-signed Reputation Passports (Verifiable Credential style).

Inspired by `cathedral-passport` & Open Agent Trust Registry patterns:
any external agent network can verify an agent's earned reputation, strike
count, and audit chain tip hash offline using only the issuer's public key.
"""
from __future__ import annotations

import time
from typing import Any

from .crypto import AgentKeypair, verify_signature
from .store import MeshStore, utc_now_iso

PASSPORT_TTL_SECONDS = 3600.0


def _passport_body(passport: dict[str, Any]) -> dict[str, Any]:
    return {
        "schema": passport["schema"],
        "agent_id": passport["agent_id"],
        "did": passport["did"],
        "owner": passport["owner"],
        "status": passport["status"],
        "reputation_score": round(float(passport["reputation_score"]), 4),
        "eigentrust_score": round(float(passport["eigentrust_score"]), 4),
        "tasks_completed": int(passport["tasks_completed"]),
        "tasks_failed": int(passport["tasks_failed"]),
        "strikes": int(passport["strikes"]),
        "issuer_agent_id": passport["issuer_agent_id"],
        "issuer_did": passport["issuer_did"],
        "audit_chain_tip_hash": passport["audit_chain_tip_hash"],
        "audit_chain_entries": int(passport["audit_chain_entries"]),
        "issued_at": passport["issued_at"],
        "expires_at": round(float(passport["expires_at"]), 3),
    }


def issue_reputation_passport(
    store: MeshStore,
    issuer_keys: AgentKeypair,
    agent_id: str,
    *,
    issuer_agent_id: str = "nexus-coord",
    ttl_seconds: float = PASSPORT_TTL_SECONDS,
) -> dict[str, Any]:
    agent = store.get_agent(agent_id)
    if not agent:
        raise ValueError(f"Agent '{agent_id}' not found")
    recent_audit = store.list_audit(limit=1)
    tip_hash = recent_audit[0].entry_hash if recent_audit else ("0" * 64)
    total_entries = recent_audit[0].seq if recent_audit else 0

    passport: dict[str, Any] = {
        "schema": "agentmesh.passport/v1",
        "agent_id": agent.agent_id,
        "did": agent.did,
        "owner": agent.owner,
        "status": agent.status.value,
        "reputation_score": round(agent.reputation_score, 4),
        "eigentrust_score": round(agent.eigentrust_score, 4),
        "tasks_completed": agent.tasks_completed,
        "tasks_failed": agent.tasks_failed,
        "strikes": agent.strikes,
        "issuer_agent_id": issuer_agent_id,
        "issuer_did": issuer_keys.did,
        "audit_chain_tip_hash": tip_hash,
        "audit_chain_entries": total_entries,
        "issued_at": utc_now_iso(),
        "expires_at": round(time.time() + ttl_seconds, 3),
    }
    passport["signature_b64"] = issuer_keys.sign_object(_passport_body(passport))
    return passport


def verify_reputation_passport(
    passport: dict[str, Any],
    issuer_public_key_b64: str,
    *,
    now: float | None = None,
) -> tuple[bool, str]:
    current = now if now is not None else time.time()
    try:
        expires = float(passport["expires_at"])
        sig = str(passport["signature_b64"])
        body = _passport_body(passport)
    except (KeyError, TypeError, ValueError) as exc:
        return False, f"MALFORMED_PASSPORT ({exc})"

    if current > expires:
        return False, "PASSPORT_EXPIRED"
    if not verify_signature(issuer_public_key_b64, body, sig):
        return False, "INVALID_PASSPORT_SIGNATURE"
    return True, "VALID_OFFLINE_PASSPORT"
