"""FastAPI server for AgentMesh — REST API + live WebSocket event feed."""
from __future__ import annotations

import asyncio
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .attacks import (
    run_bad_work_attack,
    run_impersonation_attack,
    run_sybil_reviews_attack,
)
from .control import is_global_killed, set_agent_status, set_global_kill_switch
from .discovery import discover_partner, semantic_discover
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
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def _no_cache_html(request, call_next):
    response = await call_next(request)
    if response.headers.get("content-type", "").startswith("text/html"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return response

net = AgentMeshNetwork(DB_PATH)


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
            "scan_url": "/api/tasks/scan-url",
            "submit_review": "/api/reviews/submit",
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
    """Read-only fetch of a real public open-source `.py` file from raw.githubusercontent.com."""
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


@app.post("/api/reset")
async def reset_network() -> dict[str, Any]:
    net.seed_default_network()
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
