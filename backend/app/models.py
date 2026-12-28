"""Pydantic data schemas for AgentMesh.

Designed to stay compact, readable, and easy to modify during live review.
"""
from __future__ import annotations

from enum import Enum
from typing import Any, Optional
from pydantic import BaseModel, Field


class AgentStatus(str, Enum):
    ACTIVE = "ACTIVE"
    PAUSED = "PAUSED"
    QUARANTINED = "QUARANTINED"
    REVOKED = "REVOKED"


class AgentProfile(BaseModel):
    agent_id: str
    name: str
    did: str
    public_key_b64: str
    owner: str
    role: str
    description: str
    capabilities: list[str]
    permission_scopes: list[str]
    status: AgentStatus = AgentStatus.ACTIVE
    is_trust_anchor: bool = False
    is_adversary: bool = False
    # Scores & telemetry
    naive_avg_rating: float = 0.0
    eigentrust_score: float = 0.0
    reputation_score: float = 0.5  # Combined bounded [0, 1] used in discovery
    tasks_completed: int = 0
    tasks_failed: int = 0
    strikes: int = 0
    created_at: str
    card_signature_b64: str = ""


class SignedEnvelope(BaseModel):
    """RFC-9421-inspired signed message envelope with replay protection."""
    sender_did: str
    sender_agent_id: str
    recipient_did: str
    action: str
    payload: dict[str, Any]
    nonce: str
    timestamp: float
    signature_b64: str


class AttenuationToken(BaseModel):
    """Capability-scoped delegation token (child scopes must be <= parent scopes)."""
    token_id: str
    issuer_did: str
    issuer_agent_id: str
    delegate_did: str
    delegate_agent_id: str
    parent_scopes: list[str]
    delegated_scopes: list[str]
    task_id: str
    expires_at: float
    signature_b64: str


class SecurityFinding(BaseModel):
    rule_id: str
    bandit_id: str = ""
    severity: str  # CRITICAL, HIGH, MEDIUM, LOW
    line: int
    snippet: str
    message: str
    recommendation: str


class PatchResult(BaseModel):
    patched_code: str
    summary: str
    fixes_applied: list[str]
    remaining_risks: list[str]
    test_checklist: list[str]


class VerificationCheck(BaseModel):
    name: str
    passed: bool
    detail: str


class CompletionReceipt(BaseModel):
    """Signed proof that a verifier independently validated a task outcome."""
    receipt_id: str
    task_id: str
    worker_agent_id: str
    worker_did: str
    verifier_agent_id: str
    verifier_did: str
    artifact_sha256: str
    passed: bool
    quality_score: float  # 0.0 to 1.0
    checks: list[VerificationCheck]
    issued_at: str
    signature_b64: str


class ReviewRecord(BaseModel):
    review_id: str
    task_id: str
    receipt_id: str
    reviewer_agent_id: str
    reviewer_did: str
    subject_agent_id: str
    subject_did: str
    rating: float  # 1.0 to 5.0
    comment: str
    verified: bool
    weight: float
    rejection_reason: Optional[str] = None
    created_at: str


class DiscoveryCandidate(BaseModel):
    agent_id: str
    name: str
    did: str
    status: AgentStatus
    eligible: bool
    score: float
    reputation_score: float
    eigentrust_score: float
    capability_match: float
    reason: str


class DiscoveryResult(BaseModel):
    required_capability: str
    required_scopes: list[str]
    min_trust: float
    selected_agent_id: Optional[str]
    selected_agent_name: Optional[str]
    candidates: list[DiscoveryCandidate]


class TaskRunRequest(BaseModel):
    title: str = "Audit & Remediate Python Endpoint"
    code: str = Field(..., min_length=10, max_length=20000)
    min_trust: float = 0.25


class TaskRecord(BaseModel):
    task_id: str
    title: str
    status: str  # COMPLETED, FAILED, HALTED
    original_code: str
    selected_agents: dict[str, str]
    discovery_logs: list[DiscoveryResult]
    findings: list[SecurityFinding] = []
    patch: Optional[PatchResult] = None
    receipts: list[CompletionReceipt] = []
    attenuation_tokens: list[AttenuationToken] = []
    trace_steps: list[dict[str, Any]] = []
    halted_reason: Optional[str] = None
    created_at: str


class AuditEntry(BaseModel):
    seq: int
    timestamp: str
    actor_id: str
    actor_did: str
    action: str
    reason: str
    category: str  # INFO, DISCOVERY, HANDOFF, TRUST, SECURITY, ATTACK, CONTROL, ERROR
    payload: dict[str, Any]
    prev_hash: str
    entry_hash: str


class AuditVerifyResult(BaseModel):
    valid: bool
    total_entries: int
    checked_entries: int
    broken_at_seq: Optional[int] = None
    expected_hash: Optional[str] = None
    actual_hash: Optional[str] = None
    detail: str


class AttackProbe(BaseModel):
    name: str
    attempted: str
    defense_triggered: str
    blocked: bool
    evidence: dict[str, Any] = {}


class AttackReport(BaseModel):
    attack_id: str
    attack_type: str  # impersonation, sybil_reviews, bad_work
    title: str
    blocked_completely: bool
    verdict: str  # DEFENDED, PARTIAL, COMPROMISED
    summary: str
    attacker_tried: str
    network_response: str
    reputation_impact: dict[str, Any]
    honest_limitations: str
    probes: list[AttackProbe]
    executed_at: str


class ControlActionRequest(BaseModel):
    reason: str = "Manual operator intervention"


class TamperRequest(BaseModel):
    seq: Optional[int] = None
    new_reason: str = "TAMPERED BY ATTACKER: hid security warning"


class RegisterAgentRequest(BaseModel):
    agent_id: str = Field(..., min_length=2, max_length=32, pattern=r"^[a-z0-9][a-z0-9_-]*$")
    name: str = Field(..., min_length=2, max_length=60)
    owner: str = Field(..., min_length=2, max_length=60)
    role: str = Field(..., min_length=2, max_length=60)
    description: str = Field(..., min_length=5, max_length=400)
    capabilities: list[str] = Field(..., min_length=1)
    permission_scopes: list[str] = Field(default_factory=lambda: ["code:read"])
    initial_reputation: float = Field(default=0.50, ge=0.0, le=0.70)


class SubmitReviewRequest(BaseModel):
    reviewer_agent_id: str
    subject_agent_id: str
    task_id: str = "manual_test_task"
    receipt_id: str = ""
    rating: float = Field(default=5.0, ge=1.0, le=5.0)
    comment: str = "Live review test submitted from Audit & Trust Ledger"


class ScanUrlRequest(BaseModel):
    url: str = Field(..., min_length=12, max_length=500)
    title: str = "Public Open-Source Python Audit"
    min_trust: float = 0.25
