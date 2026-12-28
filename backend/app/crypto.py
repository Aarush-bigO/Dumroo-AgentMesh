"""Real Ed25519 cryptography, did:key identity, canonical JSON signing,
replay protection, and capability-scoped attenuation tokens.

Zero external API keys or services required. Uses `cryptography` (Ed25519).
"""
from __future__ import annotations

import base64
import hashlib
import json
import secrets
import time
from dataclasses import dataclass
from typing import Any

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
    Ed25519PublicKey,
)
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat

from .models import AttenuationToken, SignedEnvelope

# Replay guard window: requests older than 5 minutes or more than 30s in the future fail.
MAX_CLOCK_SKEW_SECONDS = 300.0
MAX_FUTURE_SKEW_SECONDS = 30.0


def canonical_json(data: Any) -> bytes:
    """Deterministic UTF-8 JSON encoding so signatures never break on key order."""
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def sha256_hex(data: bytes | str) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def public_key_to_did(public_key_bytes: bytes) -> str:
    """Encode an Ed25519 raw public key into a did:key identifier (z + base58-like prefix).

    Uses multicodec header 0xed01 for Ed25519 public key and compact base64url
    encoding prefixed with `did:key:zEd25519_` for human-readable live debugging.
    """
    return f"did:key:ed25519_{b64url_encode(b'\xed\x01' + public_key_bytes)}"


def public_key_from_b64(public_key_b64: str) -> Ed25519PublicKey:
    return Ed25519PublicKey.from_public_bytes(b64url_decode(public_key_b64))


@dataclass
class AgentKeypair:
    private_key: Ed25519PrivateKey
    public_key: Ed25519PublicKey
    public_key_b64: str
    did: str

    def sign_bytes(self, message: bytes) -> str:
        return b64url_encode(self.private_key.sign(message))

    def sign_object(self, obj: dict[str, Any]) -> str:
        return self.sign_bytes(canonical_json(obj))


def generate_keypair(seed_bytes: bytes | None = None) -> AgentKeypair:
    """Create a real Ed25519 keypair. Optional 32-byte seed makes demo identities deterministic."""
    if seed_bytes is not None:
        digest = hashlib.sha256(seed_bytes).digest()
        priv = Ed25519PrivateKey.from_private_bytes(digest)
    else:
        priv = Ed25519PrivateKey.generate()
    pub = priv.public_key()
    pub_raw = pub.public_bytes(encoding=Encoding.Raw, format=PublicFormat.Raw)
    pub_b64 = b64url_encode(pub_raw)
    return AgentKeypair(
        private_key=priv,
        public_key=pub,
        public_key_b64=pub_b64,
        did=public_key_to_did(pub_raw),
    )


def verify_signature(public_key_b64: str, obj: dict[str, Any], signature_b64: str) -> bool:
    """Return True iff `signature_b64` is a valid Ed25519 signature over canonical `obj`."""
    try:
        pub = public_key_from_b64(public_key_b64)
        pub.verify(b64url_decode(signature_b64), canonical_json(obj))
        return True
    except (InvalidSignature, ValueError, TypeError):
        return False


def envelope_signing_body(
    sender_did: str,
    sender_agent_id: str,
    recipient_did: str,
    action: str,
    payload: dict[str, Any],
    nonce: str,
    timestamp: float,
) -> dict[str, Any]:
    return {
        "sender_did": sender_did,
        "sender_agent_id": sender_agent_id,
        "recipient_did": recipient_did,
        "action": action,
        "payload": payload,
        "nonce": nonce,
        "timestamp": round(timestamp, 6),
    }


def create_signed_envelope(
    signer: AgentKeypair,
    sender_agent_id: str,
    recipient_did: str,
    action: str,
    payload: dict[str, Any],
    *,
    claimed_sender_did: str | None = None,
    nonce: str | None = None,
    timestamp: float | None = None,
) -> SignedEnvelope:
    """Sign an inter-agent message. `claimed_sender_did` exists solely to test spoofing attacks."""
    actual_sender_did = claimed_sender_did or signer.did
    ts = round(timestamp if timestamp is not None else time.time(), 6)
    msg_nonce = nonce or secrets.token_urlsafe(16)
    body = envelope_signing_body(
        actual_sender_did, sender_agent_id, recipient_did, action, payload, msg_nonce, ts
    )
    sig = signer.sign_object(body)
    return SignedEnvelope(
        sender_did=actual_sender_did,
        sender_agent_id=sender_agent_id,
        recipient_did=recipient_did,
        action=action,
        payload=payload,
        nonce=msg_nonce,
        timestamp=ts,
        signature_b64=sig,
    )


class ReplayGuard:
    """In-memory + SQLite-backed nonce guard preventing replay attacks."""

    def __init__(self) -> None:
        self._seen_nonces: set[str] = set()

    def seed(self, nonces: list[str]) -> None:
        self._seen_nonces.update(nonces)

    def has_nonce(self, nonce: str) -> bool:
        return nonce in self._seen_nonces

    def record_nonce(self, nonce: str) -> None:
        self._seen_nonces.add(nonce)

    def reset(self) -> None:
        self._seen_nonces.clear()


def verify_envelope(
    envelope: SignedEnvelope,
    expected_public_key_b64: str,
    expected_did: str,
    replay_guard: ReplayGuard,
    *,
    now: float | None = None,
    record_on_pass: bool = True,
) -> tuple[bool, str]:
    """Verify Ed25519 signature, DID match, timestamp freshness, and nonce uniqueness."""
    current = now if now is not None else time.time()

    if envelope.sender_did != expected_did:
        return False, "DID_MISMATCH"

    age = current - envelope.timestamp
    if age > MAX_CLOCK_SKEW_SECONDS:
        return False, f"STALE_TIMESTAMP ({age:.1f}s old)"
    if age < -MAX_FUTURE_SKEW_SECONDS:
        return False, f"FUTURE_TIMESTAMP ({-age:.1f}s ahead)"

    if replay_guard.has_nonce(envelope.nonce):
        return False, "NONCE_REPLAY"

    body = envelope_signing_body(
        envelope.sender_did,
        envelope.sender_agent_id,
        envelope.recipient_did,
        envelope.action,
        envelope.payload,
        envelope.nonce,
        envelope.timestamp,
    )
    if not verify_signature(expected_public_key_b64, body, envelope.signature_b64):
        return False, "INVALID_SIGNATURE"

    if record_on_pass:
        replay_guard.record_nonce(envelope.nonce)
    return True, "OK"


def _token_body(token_dict: dict[str, Any]) -> dict[str, Any]:
    return {
        "token_id": token_dict["token_id"],
        "issuer_did": token_dict["issuer_did"],
        "issuer_agent_id": token_dict["issuer_agent_id"],
        "delegate_did": token_dict["delegate_did"],
        "delegate_agent_id": token_dict["delegate_agent_id"],
        "parent_scopes": sorted(token_dict["parent_scopes"]),
        "delegated_scopes": sorted(token_dict["delegated_scopes"]),
        "task_id": token_dict["task_id"],
        "expires_at": round(float(token_dict["expires_at"]), 6),
    }


def issue_attenuation_token(
    issuer_keys: AgentKeypair,
    issuer_agent_id: str,
    issuer_scopes: list[str],
    delegate_did: str,
    delegate_agent_id: str,
    requested_scopes: list[str],
    task_id: str,
    ttl_seconds: float = 300.0,
) -> AttenuationToken:
    """Delegate a strict subset of scopes to a worker agent (bonus capability attenuation)."""
    parent_set = set(issuer_scopes)
    req_set = set(requested_scopes)
    if not req_set.issubset(parent_set):
        extra = sorted(req_set - parent_set)
        raise ValueError(f"Scope escalation denied: cannot delegate {extra}")

    token_id = f"att_{secrets.token_hex(6)}"
    expires_at = round(time.time() + ttl_seconds, 6)
    body = _token_body(
        {
            "token_id": token_id,
            "issuer_did": issuer_keys.did,
            "issuer_agent_id": issuer_agent_id,
            "delegate_did": delegate_did,
            "delegate_agent_id": delegate_agent_id,
            "parent_scopes": list(parent_set),
            "delegated_scopes": list(req_set),
            "task_id": task_id,
            "expires_at": expires_at,
        }
    )
    sig = issuer_keys.sign_object(body)
    return AttenuationToken(
        token_id=token_id,
        issuer_did=issuer_keys.did,
        issuer_agent_id=issuer_agent_id,
        delegate_did=delegate_did,
        delegate_agent_id=delegate_agent_id,
        parent_scopes=sorted(parent_set),
        delegated_scopes=sorted(req_set),
        task_id=task_id,
        expires_at=expires_at,
        signature_b64=sig,
    )


def verify_attenuation_token(
    token: AttenuationToken,
    issuer_public_key_b64: str,
    *,
    now: float | None = None,
) -> tuple[bool, str]:
    current = now if now is not None else time.time()
    if current > token.expires_at:
        return False, "TOKEN_EXPIRED"
    if not set(token.delegated_scopes).issubset(set(token.parent_scopes)):
        return False, "SCOPE_ESCALATION"
    body = _token_body(token.model_dump())
    if not verify_signature(issuer_public_key_b64, body, token.signature_b64):
        return False, "INVALID_TOKEN_SIGNATURE"
    return True, "OK"
