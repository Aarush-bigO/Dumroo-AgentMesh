"""Human Control plane: instant pause, resume, quarantine, revoke, and global kill-switch."""
from __future__ import annotations

from typing import Optional

from .models import AgentProfile, AgentStatus
from .store import MeshStore

GLOBAL_KILL_KEY = "global_kill_switch"


def is_global_killed(store: MeshStore) -> bool:
    return store.get_meta(GLOBAL_KILL_KEY, "0") == "1"


def set_global_kill_switch(store: MeshStore, active: bool, reason: str) -> dict:
    store.set_meta(GLOBAL_KILL_KEY, "1" if active else "0")
    store.append_audit(
        actor_id="human-operator",
        actor_did="human:operator",
        action="GLOBAL_KILL_SWITCH_ON" if active else "GLOBAL_KILL_SWITCH_OFF",
        reason=reason,
        category="CONTROL",
        payload={"global_kill_switch": active},
    )
    return {"global_kill_switch": active, "reason": reason}


def set_agent_status(
    store: MeshStore,
    agent_id: str,
    status: AgentStatus,
    reason: str,
) -> Optional[AgentProfile]:
    existing = store.get_agent(agent_id)
    if not existing:
        return None
    prev_status = existing.status
    existing.status = status
    store.upsert_agent(existing)
    store.append_audit(
        actor_id="human-operator",
        actor_did="human:operator",
        action=f"AGENT_{status.value}",
        reason=f"Operator changed {agent_id} from {prev_status.value} -> {status.value}: {reason}",
        category="CONTROL",
        payload={
            "agent_id": agent_id,
            "previous_status": prev_status.value,
            "new_status": status.value,
        },
    )
    return existing


def check_can_execute(store: MeshStore, agent_id: str) -> tuple[bool, str]:
    if is_global_killed(store):
        return False, "GLOBAL_KILL_SWITCH_ACTIVE: All agent execution halted by human operator."
    agent = store.get_agent(agent_id)
    if not agent:
        return False, f"AGENT_NOT_FOUND: {agent_id}"
    if agent.status != AgentStatus.ACTIVE:
        return False, f"AGENT_{agent.status.value}: {agent_id} is stopped and cannot execute."
    return True, "OK"
