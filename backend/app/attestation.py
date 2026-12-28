"""in-toto Statement v1 & DSSE (Dead Simple Signing Envelope) Attestations.

Inspired by `in-toto/attestation` and `sigstore/sigstore-a2a` (Linux Foundation
/ OpenSSF supply-chain standards). Uses canonical DSSEv1 Pre-Authentication
Encoding (PAE) signed with Ed25519 so any external verifier can validate
AgentMesh receipts and agent cards offline using standard tooling semantics.
"""
from __future__ import annotations

import base64
import json
from typing import Any

from cryptography.exceptions import InvalidSignature

from .crypto import AgentKeypair, public_key_from_b64
from .store import MeshStore, utc_now_iso

IN_TOTO_STATEMENT_TYPE = "https://in-toto.io/Statement/v1"
DSSE_PAYLOAD_TYPE = "application/vnd.in-toto+json"
RECEIPT_PREDICATE_TYPE = "https://agentmesh.dev/attestations/task-receipt/v1"
AGENT_CARD_PREDICATE_TYPE = "https://agentmesh.dev/attestations/agent-card/v1"


def dsse_pae(payload_type: str, payload_bytes: bytes) -> bytes:
    """Standard DSSEv1 Pre-Authentication Encoding: DSSEv1 SP LEN(t) SP t SP LEN(p) SP p."""
    pt_bytes = payload_type.encode("utf-8")
    return b" ".join(
        [
            b"DSSEv1",
            str(len(pt_bytes)).encode("ascii"),
            pt_bytes,
            str(len(payload_bytes)).encode("ascii"),
            payload_bytes,
        ]
    )


def _sign_dsse(signer_keys: AgentKeypair, statement: dict[str, Any]) -> dict[str, Any]:
    payload_bytes = json.dumps(statement, sort_keys=True, separators=(",", ":")).encode("utf-8")
    pae = dsse_pae(DSSE_PAYLOAD_TYPE, payload_bytes)
    sig_raw = signer_keys.private_key.sign(pae)
    return {
        "payloadType": DSSE_PAYLOAD_TYPE,
        "payload": base64.b64encode(payload_bytes).decode("ascii"),
        "signatures": [
            {
                "keyid": signer_keys.did,
                "sig": base64.b64encode(sig_raw).decode("ascii"),
            }
        ],
    }


def issue_receipt_dsse(
    store: MeshStore,
    signer_keys: AgentKeypair,
    receipt_id: str,
) -> dict[str, Any]:
    """Wrap a stored CompletionReceipt inside an in-toto Statement v1 + DSSE envelope."""
    receipt = store.get_receipt(receipt_id)
    if not receipt:
        raise ValueError(f"CompletionReceipt '{receipt_id}' not found")

    statement: dict[str, Any] = {
        "_type": IN_TOTO_STATEMENT_TYPE,
        "subject": [
            {
                "name": f"agentmesh://tasks/{receipt.task_id}/workers/{receipt.worker_agent_id}",
                "digest": {"sha256": receipt.artifact_sha256},
            }
        ],
        "predicateType": RECEIPT_PREDICATE_TYPE,
        "predicate": {
            "receipt_id": receipt.receipt_id,
            "task_id": receipt.task_id,
            "worker_agent_id": receipt.worker_agent_id,
            "worker_did": receipt.worker_did,
            "verifier_agent_id": receipt.verifier_agent_id,
            "verifier_did": receipt.verifier_did,
            "passed": receipt.passed,
            "quality_score": receipt.quality_score,
            "checks": [c.model_dump() for c in receipt.checks],
            "issued_at": receipt.issued_at,
            "attested_at": utc_now_iso(),
        },
    }
    return _sign_dsse(signer_keys, statement)


def issue_agent_card_dsse(
    store: MeshStore,
    signer_keys: AgentKeypair,
    agent_id: str,
) -> dict[str, Any]:
    """Wrap an A2A Agent Card inside an in-toto Statement v1 + DSSE envelope."""
    agent = store.get_agent(agent_id)
    if not agent:
        raise ValueError(f"Agent '{agent_id}' not found")
    import hashlib

    card_bytes = agent.model_dump_json().encode("utf-8")
    statement: dict[str, Any] = {
        "_type": IN_TOTO_STATEMENT_TYPE,
        "subject": [
            {
                "name": f"agentmesh://agents/{agent.agent_id}",
                "digest": {"sha256": hashlib.sha256(card_bytes).hexdigest()},
            }
        ],
        "predicateType": AGENT_CARD_PREDICATE_TYPE,
        "predicate": agent.model_dump(),
    }
    return _sign_dsse(signer_keys, statement)


def verify_dsse_envelope(
    envelope: dict[str, Any],
    signer_public_key_b64: str,
) -> tuple[bool, str, dict[str, Any] | None]:
    """Verify a DSSEv1 envelope signature over PAE bytes and decode its in-toto statement."""
    try:
        payload_type = str(envelope["payloadType"])
        payload_bytes = base64.b64decode(envelope["payload"], validate=True)
        sigs = envelope["signatures"]
        if not isinstance(sigs, list) or not sigs:
            return False, "MISSING_DSSE_SIGNATURE", None
        sig_bytes = base64.b64decode(sigs[0]["sig"], validate=True)
        pub = public_key_from_b64(signer_public_key_b64)
    except (KeyError, ValueError, TypeError) as exc:
        return False, f"MALFORMED_DSSE_ENVELOPE ({exc})", None

    pae = dsse_pae(payload_type, payload_bytes)
    try:
        pub.verify(sig_bytes, pae)
    except InvalidSignature:
        return False, "INVALID_DSSE_SIGNATURE", None

    try:
        statement = json.loads(payload_bytes.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        return False, f"INVALID_STATEMENT_JSON ({exc})", None

    if statement.get("_type") != IN_TOTO_STATEMENT_TYPE:
        return False, "UNEXPECTED_STATEMENT_TYPE", None
    return True, "VALID_IN_TOTO_DSSE_ATTESTATION", statement
