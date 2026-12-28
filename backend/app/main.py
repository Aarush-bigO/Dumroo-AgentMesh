"""FastAPI server for AgentMesh — REST API + live WebSocket event feed."""
from __future__ import annotations

import asyncio
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from fastapi import Body, FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .attacks import (
    run_bad_work_attack,
    run_impersonation_attack,
    run_sybil_reviews_attack,
)
from .attestation import (
    issue_agent_card_dsse,
    issue_receipt_dsse,
    verify_dsse_envelope,
)
from .collusion import analyze_collusion
from .control import is_global_killed, set_agent_status, set_global_kill_switch
from .discovery import discover_partner, semantic_discover
from .escrow import list_escrow_bonds, reset_escrow
from .guard import INJECTION_RULES, SlidingWindowRateLimiter, inspect_untrusted_text
from .merkle import (
    build_signed_tree_head,
    generate_inclusion_proof,
    verify_inclusion_proof,
)
from .models import (
    AgentStatus,
    ControlActionRequest,
    RegisterAgentRequest,
    ScanUrlRequest,
    SubmitReviewRequest,
    TamperRequest,
    TaskRunRequest,
)
from .network import DEFAULT_SAMPLE_CODE, AgentMeshNetwork
from .orchestrator import run_collaborative_task
from .passport import issue_reputation_passport, verify_reputation_passport
from .policy import (
    SUPPORTED_CONDITIONS,
    evaluate_policy,
    load_policies,
    reset_policies,
    upsert_policy,
)
from .trust import recompute_eigentrust, submit_review
from .verifier import PUBLIC_BENCHMARK_PRESETS

DB_PATH = os.getenv("AGENTMESH_DB", str(Path(__file__).resolve().parent.parent / "agentmesh.db"))

app = FastAPI(
    title="AgentMesh API",
    description="Cryptographic Social Network for AI Agents — Dumroo Hackathon 2026 (Problem 2)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

net = AgentMeshNetwork(DB_PATH)
rate_limiter = SlidingWindowRateLimiter(max_requests=20, window_seconds=60.0)
_GITHUB_SLUG_RE = re.compile(r"^[A-Za-z0-9_.-]+$")


class ConnectionManager:
    def __init__(self) -> None:
        self.clients: list[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.clients.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.clients:
            self.clients.remove(ws)

    async def broadcast(self, event_type: str, data: dict[str, Any]) -> None:
        message = json.dumps({"event": event_type, "data": data})
        dead: list[WebSocket] = []
        for ws in self.clients:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


ws_manager = ConnectionManager()


def _schedule_broadcast(event_type: str, data: dict[str, Any]) -> None:
    try:
        loop = asyncio.get_running_loop()
        loop.create_task(ws_manager.broadcast(event_type, data))
    except RuntimeError:
        pass


net.emit = _schedule_broadcast


# --- A2A-Style Discovery Card ---
@app.get("/.well-known/agent-card.json")
def well_known_agent_card() -> dict[str, Any]:
    coord = net.store.get_agent("nexus-coord")
    agents = net.store.list_agents(include_adversaries=False)
    return {
        "protocol": "AgentMesh / A2A-Inspired Ed25519",
        "network_name": "AgentMesh",
        "coordinator": coord.model_dump() if coord else None,
        "endpoints": {
            "agents": "/api/agents",
            "discover": "/api/discover",
            "semantic_discover": "/api/discover/semantic",
            "run_task": "/api/tasks/run",
            "scan_repo": "/api/tasks/scan-repo",
            "passport": "/api/agents/{agent_id}/passport",
            "verify_passport": "/api/passports/verify",
            "collusion": "/api/trust/collusion",
            "escrow": "/api/escrow",
            "security_report": "/api/security/report",
            "inspect_text": "/api/security/inspect-text",
            "merkle_sth": "/api/audit/merkle/sth",
            "merkle_proof": "/api/audit/merkle/proof/{seq}",
            "receipt_dsse": "/api/receipts/{receipt_id}/dsse",
            "agent_card_dsse": "/api/agents/{agent_id}/card/dsse",
            "policies": "/api/policies",
            "audit_verify": "/api/audit/verify",
            "attacks": "/api/attacks/{impersonation|sybil_reviews|bad_work}",
        },
        "registered_honest_agents": len(agents),
    }


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "global_kill_switch": is_global_killed(net.store),
        "agents": len(net.store.list_agents(include_adversaries=True)),
        "audit_integrity": net.store.verify_audit_chain().valid,
    }


@app.get("/api/state")
def get_state() -> dict[str, Any]:
    """Single snapshot endpoint powering Mission Control dashboard."""
    agents = net.store.list_agents(include_adversaries=True)
    return {
        "global_kill_switch": is_global_killed(net.store),
        "sample_code": DEFAULT_SAMPLE_CODE,
        "agents": [a.model_dump() for a in agents],
        "tasks": [t.model_dump() for t in net.store.list_tasks(limit=15)],
        "attacks": [a.model_dump() for a in net.store.list_attacks(limit=15)],
        "reviews": [r.model_dump() for r in net.store.list_reviews()[:60]],
        "receipts": [r.model_dump() for r in net.store.list_receipts()[:30]],
        "audit": [e.model_dump() for e in net.store.list_audit(limit=120)],
        "audit_integrity": net.store.verify_audit_chain().model_dump(),
        "collusion": analyze_collusion(net.store),
        "escrow": list_escrow_bonds(net.store),
    }


@app.get("/api/agents")
def list_agents(include_adversaries: bool = True) -> list[dict[str, Any]]:
    return [a.model_dump() for a in net.store.list_agents(include_adversaries=include_adversaries)]


@app.get("/api/agents/{agent_id}/card")
def get_agent_card(agent_id: str) -> dict[str, Any]:
    agent = net.store.get_agent(agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail=f"Agent '{agent_id}' not found")
    return {
        "schema": "agentmesh.card/v1",
        "did": agent.did,
        "card": agent.model_dump(),
    }


@app.post("/api/agents/register")
async def register_agent(req: RegisterAgentRequest) -> dict[str, Any]:
    try:
        agent = net.register_custom_agent(
            agent_id=req.agent_id,
            name=req.name,
            owner=req.owner,
            role=req.role,
            description=req.description,
            capabilities=req.capabilities,
            permission_scopes=req.permission_scopes,
            initial_reputation=req.initial_reputation,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    await ws_manager.broadcast("state_updated", {"reason": "agent_registered", "agent_id": agent.agent_id})
    return agent.model_dump()


@app.post("/api/reviews/submit")
async def submit_manual_review(req: SubmitReviewRequest) -> dict[str, Any]:
    allowed, remaining = rate_limiter.allow(req.reviewer_agent_id)
    if not allowed:
        actor = net.store.get_agent(req.reviewer_agent_id)
        net.store.append_audit(
            actor_id=req.reviewer_agent_id,
            actor_did=actor.did if actor else "did:key:unknown",
            action="RATE_LIMIT_BLOCKED",
            reason=f"Blocked flood from '{req.reviewer_agent_id}': exceeded {rate_limiter.max_requests} reviews / {int(rate_limiter.window_seconds)}s.",
            category="SECURITY",
            payload={"subject": req.subject_agent_id, "blocked_total": rate_limiter.blocked_count},
        )
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded for '{req.reviewer_agent_id}' ({rate_limiter.max_requests}/{int(rate_limiter.window_seconds)}s).",
        )

    guard = inspect_untrusted_text(req.comment)
    if not guard["safe"]:
        actor = net.store.get_agent(req.reviewer_agent_id)
        rules = ", ".join(h["rule_id"] for h in guard["hits"])
        net.store.append_audit(
            actor_id=req.reviewer_agent_id,
            actor_did=actor.did if actor else "did:key:unknown",
            action="PROMPT_INJECTION_BLOCKED",
            reason=f"Firewall blocked suspicious review comment from '{req.reviewer_agent_id}' ({rules}).",
            category="SECURITY",
            payload={"subject": req.subject_agent_id, "guard": guard},
        )
        raise HTTPException(
            status_code=400,
            detail={"message": "Review comment blocked by prompt-injection firewall.", "guard": guard},
        )

    pol_rev = evaluate_policy(
        net.store,
        req.reviewer_agent_id,
        "submit_review",
        {"subject_id": req.subject_agent_id},
    )
    if pol_rev["decision"] != "ALLOW":
        actor = net.store.get_agent(req.reviewer_agent_id)
        net.store.append_audit(
            actor_id=req.reviewer_agent_id,
            actor_did=actor.did if actor else "did:key:unknown",
            action="POLICY_DENY",
            reason=f"Cedar policy {pol_rev['matched_policy_id']} flagged submit_review: {pol_rev['reason']}",
            category="SECURITY",
            payload={"subject_id": req.subject_agent_id, "policy": pol_rev},
        )

    rec = submit_review(
        net.store,
        reviewer_id=req.reviewer_agent_id,
        subject_id=req.subject_agent_id,
        task_id=req.task_id,
        receipt_id=req.receipt_id or "none",
        rating=req.rating,
        comment=req.comment,
    )
    net.store.append_audit(
        actor_id=req.reviewer_agent_id,
        actor_did=rec.reviewer_did,
        action="REVIEW_ACCEPTED" if rec.verified else "REVIEW_REJECTED",
        reason=(
            f"Verified review ({req.rating:.1f}★) for {req.subject_agent_id} accepted with weight={rec.weight:.2f}."
            if rec.verified
            else f"Blocked review ({req.rating:.1f}★) for {req.subject_agent_id}: {rec.rejection_reason} (weight=0.0)."
        ),
        category="TRUST" if rec.verified else "SECURITY",
        payload={
            "review_id": rec.review_id,
            "verified": rec.verified,
            "weight": rec.weight,
            "rejection_reason": rec.rejection_reason,
        },
    )
    await ws_manager.broadcast("state_updated", {"reason": "review_submitted", "verified": rec.verified})
    return rec.model_dump()


@app.get("/api/discover")
def discover(capability: str, min_trust: float = 0.25, scopes: str = "") -> dict[str, Any]:
    req_scopes = [s.strip() for s in scopes.split(",") if s.strip()]
    res = discover_partner(
        net.store.list_agents(include_adversaries=True),
        capability,
        req_scopes,
        min_trust=min_trust,
    )
    return res.model_dump()


@app.get("/api/discover/semantic")
def discover_semantic(q: str, min_trust: float = 0.25) -> dict[str, Any]:
    res = semantic_discover(
        net.store.list_agents(include_adversaries=True),
        q,
        min_trust=min_trust,
    )
    return res.model_dump()


@app.get("/api/benchmarks")
def list_benchmarks() -> list[dict[str, str]]:
    """Curated public OWASP / CWE benchmark presets (zero personal data)."""
    return PUBLIC_BENCHMARK_PRESETS


@app.post("/api/tasks/scan-url")
async def scan_public_github_url(req: ScanUrlRequest) -> dict[str, Any]:
    """Read-only fetch of a real public open-source `.py` file from raw.githubusercontent.com.

    Strict safety guard (honors Dumroo rules):
    - Allowlists ONLY https://raw.githubusercontent.com/.../*.py (no private/internal IPs, no SSRF).
    - Read-only GET, 6s timeout, max 19 KB, zero auth, zero posting, zero personal data.
    """
    parsed = urllib.parse.urlparse(req.url.strip())
    if parsed.scheme != "https" or parsed.netloc != "raw.githubusercontent.com" or not parsed.path.endswith(".py"):
        raise HTTPException(
            status_code=400,
            detail="Only public https://raw.githubusercontent.com/.../*.py URLs are permitted (SSRF & hackathon safety guard).",
        )
    try:
        with urllib.request.urlopen(req.url.strip(), timeout=6) as resp:
            raw = resp.read(19500).decode("utf-8", errors="replace")
    except (urllib.error.URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail=f"Could not fetch public Python file: {exc}") from exc

    rec = run_collaborative_task(
        net.store,
        net.keypairs,
        net.replay_guard,
        title=f"{req.title} ({parsed.path.rsplit('/', 1)[-1]})",
        code=raw,
        min_trust=req.min_trust,
        emit=net.emit,
    )
    await ws_manager.broadcast("state_updated", {"reason": "github_scan", "task_id": rec.task_id})
    return rec.model_dump()


@app.post("/api/tasks/run")
async def run_task(req: TaskRunRequest) -> dict[str, Any]:
    guard = inspect_untrusted_text(req.title)
    if not guard["safe"]:
        rules = ", ".join(h["rule_id"] for h in guard["hits"])
        net.store.append_audit(
            actor_id="external-client",
            actor_did="did:key:external",
            action="PROMPT_INJECTION_BLOCKED",
            reason=f"Firewall blocked suspicious task title ({rules}).",
            category="SECURITY",
            payload={"guard": guard},
        )
        raise HTTPException(
            status_code=400,
            detail={"message": "Task title blocked by prompt-injection firewall.", "guard": guard},
        )
    rec = run_collaborative_task(
        net.store,
        net.keypairs,
        net.replay_guard,
        title=req.title,
        code=req.code,
        min_trust=req.min_trust,
        emit=net.emit,
    )
    await ws_manager.broadcast("state_updated", {"reason": "task_run", "task_id": rec.task_id})
    return rec.model_dump()


@app.post("/api/attacks/{attack_type}")
async def trigger_attack(attack_type: str) -> dict[str, Any]:
    if attack_type == "impersonation":
        report = run_impersonation_attack(net.store, net.keypairs, net.replay_guard)
    elif attack_type == "sybil_reviews":
        report = run_sybil_reviews_attack(net.store, net.keypairs)
    elif attack_type == "bad_work":
        report = run_bad_work_attack(net.store, net.keypairs, net.replay_guard)
    else:
        raise HTTPException(status_code=400, detail="Unknown attack_type. Use impersonation, sybil_reviews, or bad_work.")
    await ws_manager.broadcast("attack_completed", {"attack_type": attack_type, "verdict": report.verdict})
    return report.model_dump()


@app.post("/api/control/kill")
async def global_kill(req: ControlActionRequest) -> dict[str, Any]:
    res = set_global_kill_switch(net.store, True, req.reason)
    await ws_manager.broadcast("control_updated", res)
    return res


@app.post("/api/control/resume")
async def global_resume(req: ControlActionRequest) -> dict[str, Any]:
    res = set_global_kill_switch(net.store, False, req.reason)
    await ws_manager.broadcast("control_updated", res)
    return res


@app.post("/api/control/agents/{agent_id}/{action}")
async def control_agent(agent_id: str, action: str, req: ControlActionRequest) -> dict[str, Any]:
    mapping = {
        "pause": AgentStatus.PAUSED,
        "resume": AgentStatus.ACTIVE,
        "quarantine": AgentStatus.QUARANTINED,
        "revoke": AgentStatus.REVOKED,
    }
    if action not in mapping:
        raise HTTPException(status_code=400, detail="Action must be pause, resume, quarantine, or revoke.")
    updated = set_agent_status(net.store, agent_id, mapping[action], req.reason)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Agent '{agent_id}' not found")
    recompute_eigentrust(net.store)
    await ws_manager.broadcast("control_updated", {"agent_id": agent_id, "status": updated.status.value})
    return updated.model_dump()


@app.get("/api/audit/verify")
def verify_audit() -> dict[str, Any]:
    return net.store.verify_audit_chain().model_dump()


@app.post("/api/audit/tamper-test")
async def tamper_audit(req: TamperRequest) -> dict[str, Any]:
    """Deliberately alter one ledger row in-place to demonstrate SHA-256 tamper detection."""
    entry = net.store.simulate_tamper(req.seq, req.new_reason)
    if not entry:
        raise HTTPException(status_code=404, detail="No audit entry available to tamper.")
    integrity = net.store.verify_audit_chain()
    await ws_manager.broadcast("audit_tampered", {"seq": entry.seq, "valid": integrity.valid})
    return {"tampered_entry": entry.model_dump(), "verify_result": integrity.model_dump()}


@app.get("/api/trust/collusion")
def get_collusion_report() -> dict[str, Any]:
    """Graph-based Sybil & collusion ring analysis (Tarjan SCC + reciprocity)."""
    return analyze_collusion(net.store)


@app.get("/api/agents/{agent_id}/passport")
def get_agent_passport(agent_id: str) -> dict[str, Any]:
    """Issue a portable Ed25519-signed Reputation Passport verifiable offline."""
    try:
        return issue_reputation_passport(net.store, net.keypairs["nexus-coord"], agent_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/passports/verify")
def verify_passport_endpoint(passport: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Verify an exported Reputation Passport offline using only the issuer public key."""
    issuer_pub = net.keypairs["nexus-coord"].public_key_b64
    valid, reason = verify_reputation_passport(passport, issuer_pub)
    return {
        "valid": valid,
        "reason": reason,
        "issuer_did": net.keypairs["nexus-coord"].did,
        "agent_id": passport.get("agent_id"),
    }


@app.get("/api/escrow")
def get_escrow_state() -> dict[str, Any]:
    """Return stake-locked reputation escrow bond state machine & history."""
    return list_escrow_bonds(net.store)


@app.post("/api/security/inspect-text")
def inspect_text_endpoint(body: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Inspect untrusted agent/user text through the prompt-injection firewall."""
    return inspect_untrusted_text(str(body.get("text", "")))


@app.get("/api/security/report")
def get_security_report() -> dict[str, Any]:
    """Unified live security posture report across all defense layers."""
    agents = net.store.list_agents(include_adversaries=True)
    status_counts: dict[str, int] = {}
    for a in agents:
        status_counts[a.status.value] = status_counts.get(a.status.value, 0) + 1
    return {
        "global_kill_switch": is_global_killed(net.store),
        "audit_integrity": net.store.verify_audit_chain().model_dump(),
        "collusion": analyze_collusion(net.store),
        "escrow": list_escrow_bonds(net.store),
        "rate_limiter": {
            "max_requests": rate_limiter.max_requests,
            "window_seconds": rate_limiter.window_seconds,
            "blocked_count": rate_limiter.blocked_count,
        },
        "prompt_injection_rules": [
            {"rule_id": rid, "label": label} for rid, _, label in INJECTION_RULES
        ],
        "agents_summary": {
            "total": len(agents),
            "by_status": status_counts,
            "trust_anchors": sorted(a.agent_id for a in agents if a.is_trust_anchor),
        },
        "merkle_sth": build_signed_tree_head(net.store, net.keypairs["nexus-coord"]),
        "policy_engine": {
            "total_policies": len(load_policies(net.store)),
            "enabled_policies": sum(1 for p in load_policies(net.store) if p.get("enabled", True)),
        },
    }


# --- Merkle Transparency Log (RFC 6962 / Rekor-style O(log n) Inclusion Proofs) ---
@app.get("/api/audit/merkle/sth")
def get_merkle_sth() -> dict[str, Any]:
    """Return the Ed25519 Signed Tree Head (STH) over the full audit log."""
    return build_signed_tree_head(net.store, net.keypairs["nexus-coord"])


@app.get("/api/audit/merkle/proof/{seq}")
def get_merkle_proof(seq: int) -> dict[str, Any]:
    """Generate an O(log n) Merkle inclusion proof for audit entry `seq`."""
    try:
        return generate_inclusion_proof(net.store, seq)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/audit/merkle/verify-proof")
def verify_merkle_proof_endpoint(proof: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Verify an O(log n) Merkle inclusion proof without reading the full ledger."""
    valid, reason = verify_inclusion_proof(proof)
    return {
        "valid": valid,
        "reason": reason,
        "seq": proof.get("seq"),
        "proof_steps": len(proof.get("audit_path", [])) if isinstance(proof.get("audit_path"), list) else 0,
    }


# --- in-toto Statement v1 & DSSE Attestations (Sigstore / OpenSSF-style) ---
@app.get("/api/receipts/{receipt_id}/dsse")
def get_receipt_dsse(receipt_id: str) -> dict[str, Any]:
    """Export a CompletionReceipt wrapped in a DSSEv1 + in-toto Statement v1 envelope."""
    try:
        return issue_receipt_dsse(net.store, net.keypairs["veritas-qa"], receipt_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/agents/{agent_id}/card/dsse")
def get_agent_card_dsse(agent_id: str) -> dict[str, Any]:
    """Export an A2A Agent Card wrapped in a DSSEv1 + in-toto Statement v1 envelope."""
    try:
        return issue_agent_card_dsse(net.store, net.keypairs["nexus-coord"], agent_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/attestations/verify-dsse")
def verify_dsse_endpoint(envelope: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Verify an in-toto/DSSE attestation offline against its issuer's public key."""
    sigs = envelope.get("signatures") if isinstance(envelope, dict) else None
    keyid = sigs[0].get("keyid", "") if isinstance(sigs, list) and sigs and isinstance(sigs[0], dict) else ""
    signer_pub = ""
    for kp in net.keypairs.values():
        if kp.did == keyid:
            signer_pub = kp.public_key_b64
            break
    if not signer_pub:
        return {"valid": False, "reason": "UNKNOWN_SIGNER_DID", "keyid": keyid}
    valid, reason, statement = verify_dsse_envelope(envelope, signer_pub)
    return {
        "valid": valid,
        "reason": reason,
        "keyid": keyid,
        "predicateType": statement.get("predicateType") if statement else None,
        "subject": statement.get("subject") if statement else None,
    }


# --- Cedar-Inspired Declarative Authorization Policy Engine ---
@app.get("/api/policies")
def list_policies_endpoint() -> dict[str, Any]:
    """List live authorization policies (forbid always overrides permit)."""
    return {
        "fail_closed": True,
        "supported_conditions": sorted(SUPPORTED_CONDITIONS),
        "policies": load_policies(net.store),
    }


@app.post("/api/policies")
async def upsert_policy_endpoint(rule: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Create, update, or toggle a declarative policy live (zero code edit needed)."""
    try:
        saved = upsert_policy(net.store, rule)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    net.store.append_audit(
        actor_id="human-operator",
        actor_did="did:key:operator",
        action="POLICY_UPDATED",
        reason=f"Updated Cedar-style policy {saved['id']} ({saved['effect']}, enabled={saved['enabled']}).",
        category="CONTROL",
        payload=saved,
    )
    await ws_manager.broadcast("state_updated", {"reason": "policy_updated", "policy_id": saved["id"]})
    return saved


@app.post("/api/policies/evaluate")
def evaluate_policy_endpoint(body: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Dry-run evaluate whether a principal may perform an action on a resource."""
    principal_id = str(body.get("principal_id", "")).strip()
    action = str(body.get("action", "")).strip()
    resource = body.get("resource") if isinstance(body.get("resource"), dict) else {}
    return evaluate_policy(net.store, principal_id, action, resource)


@app.post("/api/policies/reset")
async def reset_policies_endpoint() -> dict[str, Any]:
    policies = reset_policies(net.store)
    await ws_manager.broadcast("state_updated", {"reason": "policies_reset"})
    return {"status": "policies_reset_ok", "count": len(policies)}


@app.post("/api/tasks/scan-repo")
async def scan_public_github_repo(body: dict[str, Any] = Body(...)) -> dict[str, Any]:
    """Read-only scan of up to 3 Python files from a public GitHub repo (zero auth, SSRF-safe)."""
    repo = str(body.get("repo", "")).strip().strip("/")
    max_files = max(1, min(3, int(body.get("max_files", 2))))
    parts = repo.split("/")
    if len(parts) != 2 or not all(_GITHUB_SLUG_RE.match(p) for p in parts):
        raise HTTPException(status_code=400, detail="Use strict 'owner/repo' format (letters, digits, _, ., -).")
    owner, name = parts
    api_url = f"https://api.github.com/repos/{owner}/{name}/git/trees/HEAD?recursive=1"
    req_obj = urllib.request.Request(api_url, headers={"User-Agent": "AgentMesh-Hackathon-Scanner/1.0"})
    try:
        with urllib.request.urlopen(req_obj, timeout=6) as resp:
            tree = json.loads(resp.read(200_000).decode("utf-8", errors="replace"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=502, detail=f"Could not read public GitHub repo tree: {exc}") from exc

    py_paths = [
        item["path"]
        for item in tree.get("tree", [])
        if item.get("type") == "blob"
        and str(item.get("path", "")).endswith(".py")
        and "/tests/" not in f"/{item.get('path', '')}"
        and 0 < int(item.get("size", 0)) <= 19_500
    ][:max_files]
    if not py_paths:
        raise HTTPException(status_code=404, detail="No scannable .py files (<=19.5 KB) found in repository HEAD.")

    results: list[dict[str, Any]] = []
    for path in py_paths:
        raw_url = f"https://raw.githubusercontent.com/{owner}/{name}/HEAD/{path}"
        try:
            with urllib.request.urlopen(raw_url, timeout=6) as resp:
                code = resp.read(19_500).decode("utf-8", errors="replace")
        except (urllib.error.URLError, TimeoutError):
            continue
        rec = run_collaborative_task(
            net.store,
            net.keypairs,
            net.replay_guard,
            title=f"Repo Audit: {owner}/{name}/{path}",
            code=code,
            min_trust=float(body.get("min_trust", 0.25)),
            emit=net.emit,
        )
        results.append({"path": path, "task_id": rec.task_id, "status": rec.status, "findings": len(rec.findings)})

    await ws_manager.broadcast("state_updated", {"reason": "repo_scan", "repo": repo, "files_scanned": len(results)})
    return {"repo": repo, "files_scanned": len(results), "results": results}


@app.post("/api/reset")
async def reset_network() -> dict[str, Any]:
    net.seed_default_network()
    reset_escrow(net.store)
    reset_policies(net.store)
    rate_limiter.reset()
    await ws_manager.broadcast("state_updated", {"reason": "reset"})
    return {"status": "reset_ok"}


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket) -> None:
    await ws_manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)


# Serve production-built Mission Control UI when `frontend/dist` exists (single-command demo!)
_DIST_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if _DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(_DIST_DIR), html=True), name="static")
