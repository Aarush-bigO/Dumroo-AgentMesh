"""AgentMesh runtime container wiring SQLite store, Ed25519 keys, ReplayGuard, and seed agents."""
from __future__ import annotations

from pathlib import Path
from typing import Any, Callable, Optional

from .crypto import AgentKeypair, ReplayGuard, generate_keypair
from .models import AgentProfile, AgentStatus
from .store import MeshStore, utc_now_iso
from .trust import recompute_eigentrust

DEFAULT_SAMPLE_CODE = '''import pickle
import sqlite3
import subprocess

API_KEY = "sk-demo-fake-key-do-not-use-999"

def process_request(user_id, raw_blob, formula, shell_cmd):
    conn = sqlite3.connect(":memory:")
    cursor = conn.cursor()
    cursor.execute(f"SELECT * FROM accounts WHERE owner = {user_id}")
    payload = pickle.loads(raw_blob)
    result = eval(formula)
    subprocess.run(shell_cmd, shell=True)
    return payload, result
'''


class AgentMeshNetwork:
    """Single clean entry point used by both FastAPI and the CLI attack runner."""

    def __init__(self, db_path: str | Path = "agentmesh.db") -> None:
        self.store = MeshStore(db_path)
        self.replay_guard = ReplayGuard()
        self.keypairs: dict[str, AgentKeypair] = {}
        self.emit: Optional[Callable[[str, dict[str, Any]], None]] = None
        self._init_or_load()

    def _seed_agent(
        self,
        agent_id: str,
        name: str,
        owner: str,
        role: str,
        description: str,
        capabilities: list[str],
        permission_scopes: list[str],
        *,
        is_trust_anchor: bool = False,
        is_adversary: bool = False,
        reputation_score: float = 0.72,
    ) -> AgentProfile:
        kp = generate_keypair(f"agentmesh-demo:{agent_id}".encode("utf-8"))
        self.keypairs[agent_id] = kp
        profile = AgentProfile(
            agent_id=agent_id,
            name=name,
            did=kp.did,
            public_key_b64=kp.public_key_b64,
            owner=owner,
            role=role,
            description=description,
            capabilities=capabilities,
            permission_scopes=permission_scopes,
            status=AgentStatus.ACTIVE,
            is_trust_anchor=is_trust_anchor,
            is_adversary=is_adversary,
            reputation_score=reputation_score,
            created_at=utc_now_iso(),
        )
        profile.card_signature_b64 = kp.sign_object(
            {
                "agent_id": profile.agent_id,
                "did": profile.did,
                "owner": profile.owner,
                "capabilities": sorted(profile.capabilities),
                "permission_scopes": sorted(profile.permission_scopes),
            }
        )
        self.store.upsert_agent(profile)
        return profile

    def _init_or_load(self) -> None:
        existing = self.store.list_agents(include_adversaries=True)
        if existing:
            # Regenerate deterministic keypairs for persisted demo identities so restarts verify cleanly.
            for a in existing:
                self.keypairs[a.agent_id] = generate_keypair(f"agentmesh-demo:{a.agent_id}".encode("utf-8"))
            self.replay_guard.seed(self.store.list_nonces())
            return
        self.seed_default_network()

    def seed_default_network(self) -> None:
        self.store.reset_all()
        self.replay_guard.reset()
        self.keypairs.clear()

        self._seed_agent(
            "nexus-coord",
            "Nexus Coordinator",
            "AgentMesh Core",
            "Planner & Router",
            "Autonomously discovers trusted specialists, signs Ed25519 handoffs, and issues attenuated capability tokens.",
            ["task_planning", "partner_discovery"],
            ["code:read", "patch:propose", "receipt:sign", "task:delegate"],
            is_trust_anchor=True,
            reputation_score=0.92,
        )
        self._seed_agent(
            "sentinel-sec",
            "Sentinel Analyst",
            "SecOps Guild",
            "Security Scanner",
            "Performs Python AST & pattern analysis to detect code execution, deserialization, injection, and secret leaks.",
            ["security_scan"],
            ["code:read"],
            reputation_score=0.80,
        )
        self._seed_agent(
            "forge-patch",
            "Forge Patcher",
            "Remediation Studio",
            "Patch Architect",
            "Transforms cited security findings into concrete, minimal Python patches with a test verification checklist.",
            ["code_remediation"],
            ["code:read", "patch:propose"],
            reputation_score=0.78,
        )
        self._seed_agent(
            "veritas-qa",
            "Veritas Verifier",
            "Independent Audit Council",
            "QA & Receipt Signer",
            "Independently re-scans submitted patches against ground truth and signs cryptographic CompletionReceipts.",
            ["qa_verification"],
            ["code:read", "receipt:sign"],
            is_trust_anchor=True,
            reputation_score=0.94,
        )

        recompute_eigentrust(self.store)
        self.store.append_audit(
            actor_id="system",
            actor_did="system:genesis",
            action="NETWORK_INITIALIZED",
            reason="Initialized AgentMesh with 4 Ed25519-signed agents (2 trust anchors) and genesis SHA-256 audit block.",
            category="INFO",
            payload={"agents": ["nexus-coord", "sentinel-sec", "forge-patch", "veritas-qa"]},
        )

    def register_custom_agent(
        self,
        *,
        agent_id: str,
        name: str,
        owner: str,
        role: str,
        description: str,
        capabilities: list[str],
        permission_scopes: list[str],
        initial_reputation: float = 0.50,
    ) -> AgentProfile:
        """Register a new agent live with a fresh Ed25519 keypair and self-signed A2A card."""
        if self.store.get_agent(agent_id):
            raise ValueError(f"Agent '{agent_id}' already exists.")
        profile = self._seed_agent(
            agent_id,
            name,
            owner,
            role,
            description,
            sorted(set(capabilities)),
            sorted(set(permission_scopes)),
            is_trust_anchor=False,
            is_adversary=False,
            reputation_score=min(0.70, max(0.0, initial_reputation)),
        )
        recompute_eigentrust(self.store)
        fresh = self.store.get_agent(agent_id) or profile
        self.store.append_audit(
            actor_id=agent_id,
            actor_did=fresh.did,
            action="AGENT_REGISTERED",
            reason=(
                f"Registered custom agent '{name}' (owner={owner}) with Ed25519 did:key, "
                f"capabilities={fresh.capabilities}, scopes={fresh.permission_scopes}, "
                f"trial rep={fresh.reputation_score:.2f} (EigenTrust={fresh.eigentrust_score:.4f})."
            ),
            category="INFO",
            payload={
                "agent_id": agent_id,
                "owner": owner,
                "capabilities": fresh.capabilities,
                "permission_scopes": fresh.permission_scopes,
            },
        )
        return fresh
