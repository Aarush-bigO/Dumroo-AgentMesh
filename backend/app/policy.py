"""Declarative Cedar-Inspired Authorization Policy Engine (Fail-Closed).

Inspired by AWS `cedar-policy/cedar` and `sample-cedar-agentic-ai-authorization`.
Every policy has effect `forbid` or `permit`; `forbid` ALWAYS overrides `permit`,
and default posture is DENY if no permit matches. Policies are stored as JSON in
SQLite `meta` so operators can inspect, toggle, or add rules live during a
15-minute review call without editing Python logic.
"""
from __future__ import annotations

import json
from typing import Any

from .store import MeshStore

POLICY_META_KEY = "cedar_policies_json"

DEFAULT_POLICIES: list[dict[str, Any]] = [
    {
        "id": "POL-001",
        "effect": "forbid",
        "action": "*",
        "enabled": True,
        "condition": "principal_not_active",
        "threshold": None,
        "description": "Deny any action when principal.status != 'ACTIVE' (paused, quarantined, or revoked).",
        "cedar": 'forbid (principal, action, resource) when { principal.status != "ACTIVE" };',
    },
    {
        "id": "POL-002",
        "effect": "forbid",
        "action": "delegate",
        "enabled": True,
        "condition": "scope_escalation",
        "threshold": None,
        "description": "Deny delegation when requested_scopes is not a subset of principal.permission_scopes.",
        "cedar": "forbid (principal, action == Action::\"delegate\", resource) when { !resource.requested_scopes.isSubset(principal.scopes) };",
    },
    {
        "id": "POL-003",
        "effect": "forbid",
        "action": "receipt_sign",
        "enabled": True,
        "condition": "not_trust_anchor",
        "threshold": None,
        "description": "Only designated trust anchors may sign CompletionReceipts.",
        "cedar": 'forbid (principal, action == Action::"receipt_sign", resource) when { !principal.is_trust_anchor };',
    },
    {
        "id": "POL-004",
        "effect": "forbid",
        "action": "submit_review",
        "enabled": True,
        "condition": "self_review",
        "threshold": None,
        "description": "Block agents from reviewing their own work (diagonal = 0).",
        "cedar": 'forbid (principal, action == Action::"submit_review", resource) when { principal.id == resource.subject_id };',
    },
    {
        "id": "POL-005",
        "effect": "forbid",
        "action": "code_remediation",
        "enabled": True,
        "condition": "reputation_below",
        "threshold": 0.25,
        "description": "Block patch remediation when principal.reputation_score < threshold.",
        "cedar": 'forbid (principal, action == Action::"code_remediation", resource) when { principal.reputation < 0.25 };',
    },
    {
        "id": "POL-006",
        "effect": "permit",
        "action": "*",
        "enabled": True,
        "condition": "always",
        "threshold": None,
        "description": "Permit active, policy-compliant agents to participate in authorized mesh actions.",
        "cedar": "permit (principal, action, resource);",
    },
]

SUPPORTED_CONDITIONS = {
    "always",
    "principal_not_active",
    "scope_escalation",
    "not_trust_anchor",
    "self_review",
    "reputation_below",
    "strikes_at_least",
}


def load_policies(store: MeshStore) -> list[dict[str, Any]]:
    raw = store.get_meta(POLICY_META_KEY, "")
    if not raw:
        return [dict(p) for p in DEFAULT_POLICIES]
    try:
        loaded = json.loads(raw)
        if isinstance(loaded, list) and loaded:
            return loaded
    except json.JSONDecodeError:
        pass
    return [dict(p) for p in DEFAULT_POLICIES]


def save_policies(store: MeshStore, policies: list[dict[str, Any]]) -> None:
    store.set_meta(POLICY_META_KEY, json.dumps(policies))


def reset_policies(store: MeshStore) -> list[dict[str, Any]]:
    policies = [dict(p) for p in DEFAULT_POLICIES]
    save_policies(store, policies)
    return policies


def upsert_policy(store: MeshStore, rule: dict[str, Any]) -> dict[str, Any]:
    rule_id = str(rule.get("id", "")).strip()
    effect = str(rule.get("effect", "")).strip().lower()
    condition = str(rule.get("condition", "")).strip()
    if not rule_id or effect not in {"forbid", "permit"} or condition not in SUPPORTED_CONDITIONS:
        raise ValueError(
            f"Policy requires non-empty id, effect in ('forbid','permit'), and condition in {sorted(SUPPORTED_CONDITIONS)}."
        )
    normalized = {
        "id": rule_id,
        "effect": effect,
        "action": str(rule.get("action", "*")).strip() or "*",
        "enabled": bool(rule.get("enabled", True)),
        "condition": condition,
        "threshold": float(rule["threshold"]) if rule.get("threshold") is not None else None,
        "description": str(rule.get("description", "")).strip() or f"{effect} {rule_id}",
        "cedar": str(rule.get("cedar", "")).strip() or f'{effect} (principal, action, resource) when {{ {condition} }};',
    }
    policies = load_policies(store)
    for i, existing in enumerate(policies):
        if existing["id"] == rule_id:
            policies[i] = normalized
            save_policies(store, policies)
            return normalized
    # Insert new forbids ahead of trailing permit rules for readability
    policies.append(normalized)
    save_policies(store, policies)
    return normalized


def _matches_condition(
    condition: str,
    threshold: float | None,
    principal: dict[str, Any],
    resource: dict[str, Any],
) -> bool:
    if condition == "always":
        return True
    if condition == "principal_not_active":
        return principal.get("status") != "ACTIVE"
    if condition == "scope_escalation":
        req = set(resource.get("requested_scopes", []))
        held = set(principal.get("permission_scopes", []))
        return not req.issubset(held)
    if condition == "not_trust_anchor":
        return not bool(principal.get("is_trust_anchor", False))
    if condition == "self_review":
        return bool(resource.get("subject_id")) and principal.get("agent_id") == resource.get("subject_id")
    if condition == "reputation_below":
        limit = float(threshold) if threshold is not None else 0.25
        return float(principal.get("reputation_score", 0.0)) < limit
    if condition == "strikes_at_least":
        limit = int(threshold) if threshold is not None else 1
        return int(principal.get("strikes", 0)) >= limit
    return False


def evaluate_policy(
    store: MeshStore,
    principal_id: str,
    action: str,
    resource: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Evaluate all enabled Cedar-style policies (forbid ALWAYS overrides permit)."""
    agent = store.get_agent(principal_id)
    if not agent:
        return {
            "decision": "DENY",
            "effect": "default_deny",
            "matched_policy_id": "IMPLICIT_DENY",
            "principal_id": principal_id,
            "action": action,
            "reason": f"Unknown principal '{principal_id}' denied by default fail-closed policy.",
            "evaluated_count": 0,
        }
    principal = agent.model_dump()
    res = resource or {}
    policies = load_policies(store)

    matched_permit: dict[str, Any] | None = None
    evaluated = 0
    for rule in policies:
        if not rule.get("enabled", True):
            continue
        if rule.get("action", "*") not in ("*", action):
            continue
        evaluated += 1
        if _matches_condition(rule["condition"], rule.get("threshold"), principal, res):
            if rule["effect"] == "forbid":
                return {
                    "decision": "DENY",
                    "effect": "forbid",
                    "matched_policy_id": rule["id"],
                    "principal_id": principal_id,
                    "action": action,
                    "reason": rule["description"],
                    "cedar": rule.get("cedar", ""),
                    "evaluated_count": evaluated,
                }
            if matched_permit is None:
                matched_permit = rule

    if matched_permit is not None:
        return {
            "decision": "ALLOW",
            "effect": "permit",
            "matched_policy_id": matched_permit["id"],
            "principal_id": principal_id,
            "action": action,
            "reason": matched_permit["description"],
            "cedar": matched_permit.get("cedar", ""),
            "evaluated_count": evaluated,
        }

    return {
        "decision": "DENY",
        "effect": "default_deny",
        "matched_policy_id": "IMPLICIT_DENY",
        "principal_id": principal_id,
        "action": action,
        "reason": "No permit policy matched (fail-closed default).",
        "evaluated_count": evaluated,
    }
