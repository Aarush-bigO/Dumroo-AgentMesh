"""RFC 6962 / Rekor-style Merkle Transparency Log & Inclusion Proofs.

Provides domain-separated SHA-256 Merkle trees over AgentMesh's audit ledger:
  - Leaf hash:     SHA256(0x00 || entry_hash_bytes)
  - Internal node: SHA256(0x01 || left_bytes || right_bytes)

Anyone can verify that a single audit log entry exists in the ledger using only
an O(log n) sibling inclusion proof and the Ed25519 Signed Tree Head (STH),
without downloading or trusting the entire database.
"""
from __future__ import annotations

import hashlib
from typing import Any

from .crypto import AgentKeypair, verify_signature
from .store import MeshStore, utc_now_iso


def _hash_leaf(entry_hash_hex: str) -> bytes:
    return hashlib.sha256(b"\x00" + bytes.fromhex(entry_hash_hex)).digest()


def _hash_node(left: bytes, right: bytes) -> bytes:
    return hashlib.sha256(b"\x01" + left + right).digest()


def _ordered_audit_entries(store: MeshStore) -> list[dict[str, Any]]:
    rows = store._conn.execute(
        "SELECT seq, timestamp, actor_id, action, entry_hash FROM audit_log ORDER BY seq ASC"
    ).fetchall()
    return [dict(r) for r in rows]


def _build_levels(leaves: list[bytes]) -> list[list[bytes]]:
    if not leaves:
        return [[hashlib.sha256(b"").digest()]]
    levels: list[list[bytes]] = [leaves]
    cur = leaves
    while len(cur) > 1:
        nxt: list[bytes] = []
        for i in range(0, len(cur), 2):
            left = cur[i]
            right = cur[i + 1] if i + 1 < len(cur) else left
            nxt.append(_hash_node(left, right))
        levels.append(nxt)
        cur = nxt
    return levels


def build_signed_tree_head(
    store: MeshStore,
    signer_keys: AgentKeypair,
    *,
    issuer_agent_id: str = "nexus-coord",
) -> dict[str, Any]:
    """Compute the current Merkle root over the entire audit log and Ed25519-sign it."""
    entries = _ordered_audit_entries(store)
    leaves = [_hash_leaf(e["entry_hash"]) for e in entries]
    levels = _build_levels(leaves)
    root_hex = levels[-1][0].hex()
    sth_body = {
        "schema": "agentmesh.merkle.sth/v1",
        "tree_size": len(entries),
        "root_hash": root_hex,
        "latest_seq": entries[-1]["seq"] if entries else 0,
        "issuer_agent_id": issuer_agent_id,
        "issuer_did": signer_keys.did,
        "timestamp": utc_now_iso(),
    }
    return {
        **sth_body,
        "signature_b64": signer_keys.sign_object(sth_body),
    }


def verify_signed_tree_head(sth: dict[str, Any], issuer_public_key_b64: str) -> tuple[bool, str]:
    try:
        sig = str(sth["signature_b64"])
        body = {k: v for k, v in sth.items() if k != "signature_b64"}
    except (KeyError, TypeError) as exc:
        return False, f"MALFORMED_STH ({exc})"
    if not verify_signature(issuer_public_key_b64, body, sig):
        return False, "INVALID_STH_SIGNATURE"
    return True, "VALID_SIGNED_TREE_HEAD"


def generate_inclusion_proof(store: MeshStore, seq: int) -> dict[str, Any]:
    """Generate an O(log n) Merkle inclusion proof for audit entry `seq`."""
    entries = _ordered_audit_entries(store)
    target_idx = next((i for i, e in enumerate(entries) if e["seq"] == seq), None)
    if target_idx is None:
        raise ValueError(f"Audit entry seq #{seq} not found")

    leaves = [_hash_leaf(e["entry_hash"]) for e in entries]
    levels = _build_levels(leaves)
    root_hex = levels[-1][0].hex()

    audit_path: list[dict[str, str]] = []
    idx = target_idx
    for level in levels[:-1]:
        if idx % 2 == 0:
            sibling_idx = idx + 1 if idx + 1 < len(level) else idx
            audit_path.append({"position": "right", "hash": level[sibling_idx].hex()})
        else:
            audit_path.append({"position": "left", "hash": level[idx - 1].hex()})
        idx //= 2

    target = entries[target_idx]
    return {
        "schema": "agentmesh.merkle.proof/v1",
        "seq": seq,
        "action": target["action"],
        "actor_id": target["actor_id"],
        "entry_hash": target["entry_hash"],
        "leaf_index": target_idx,
        "leaf_hash": leaves[target_idx].hex(),
        "tree_size": len(entries),
        "proof_steps": len(audit_path),
        "root_hash": root_hex,
        "audit_path": audit_path,
    }


def verify_inclusion_proof(proof: dict[str, Any]) -> tuple[bool, str]:
    """Independently verify a Merkle inclusion proof using only (leaf_hash, audit_path, root_hash)."""
    try:
        cur = bytes.fromhex(str(proof["leaf_hash"]))
        expected_root = str(proof["root_hash"]).lower()
        path = proof["audit_path"]
        if not isinstance(path, list):
            return False, "MALFORMED_AUDIT_PATH"
        # Optional consistency check when entry_hash is supplied
        if "entry_hash" in proof:
            expected_leaf = _hash_leaf(str(proof["entry_hash"]))
            if cur != expected_leaf:
                return False, "LEAF_HASH_MISMATCH"
        for step in path:
            sibling = bytes.fromhex(str(step["hash"]))
            pos = step["position"]
            if pos == "left":
                cur = _hash_node(sibling, cur)
            elif pos == "right":
                cur = _hash_node(cur, sibling)
            else:
                return False, f"INVALID_STEP_POSITION ({pos})"
    except (KeyError, ValueError, TypeError) as exc:
        return False, f"MALFORMED_PROOF ({exc})"

    if cur.hex() != expected_root:
        return False, "MERKLE_ROOT_MISMATCH"
    return True, "VALID_MERKLE_INCLUSION_PROOF"
