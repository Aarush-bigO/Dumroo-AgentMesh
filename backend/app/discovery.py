"""Autonomous capability + semantic expertise + permission-scope + EigenTrust-gated discovery.

No human picks the partner — the Coordinator calls `discover_partner(...)` (exact
capability routing) or `semantic_discover(...)` (Likeminds-inspired natural-language
cosine similarity across capabilities, role, owner, and expertise description).
Every inclusion/exclusion reason is recorded for Human Control explainability.
"""
from __future__ import annotations

import math
import re
from collections import Counter

from .models import AgentProfile, AgentStatus, DiscoveryCandidate, DiscoveryResult

_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "for", "from", "find",
    "in", "is", "me", "my", "need", "of", "on", "or", "someone", "that", "the",
    "this", "to", "who", "will", "with", "agent", "task", "please",
}


def _tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9_]+", text.lower())
    out: list[str] = []
    for t in tokens:
        for part in t.split("_"):
            if len(part) >= 2 and part not in _STOPWORDS:
                out.append(part)
    return out


def _cosine_similarity(q_tokens: list[str], doc_tokens: list[str]) -> float:
    if not q_tokens or not doc_tokens:
        return 0.0
    cq = Counter(q_tokens)
    cd = Counter(doc_tokens)
    # Prefix overlap handles simple stems like "patch"/"patching", "verify"/"verifier", "scan"/"scanner"
    dot = 0.0
    for qt, qv in cq.items():
        if qt in cd:
            dot += qv * cd[qt]
        else:
            stem = qt[:4]
            if len(stem) >= 4:
                best = sum(dv for dt, dv in cd.items() if dt.startswith(stem))
                dot += 0.65 * qv * min(best, 2)
    nq = math.sqrt(sum(v * v for v in cq.values()))
    nd = math.sqrt(sum(v * v for v in cd.values()))
    if nq == 0 or nd == 0:
        return 0.0
    return min(1.0, dot / (nq * nd))


def semantic_discover(
    agents: list[AgentProfile],
    query: str,
    *,
    min_trust: float = 0.25,
    exclude_ids: set[str] | None = None,
) -> DiscoveryResult:
    """Likeminds-inspired semantic discovery using pure-Python cosine similarity + EigenTrust."""
    q_tokens = _tokenize(query)
    excluded = exclude_ids or set()
    candidates: list[DiscoveryCandidate] = []

    for agent in agents:
        if agent.agent_id in excluded:
            continue
        doc_text = " ".join([
            agent.name,
            agent.role,
            agent.owner,
            agent.description,
            " ".join(agent.capabilities),
            " ".join(agent.permission_scopes),
        ])
        sim = round(_cosine_similarity(q_tokens, _tokenize(doc_text)), 4)
        total_tasks = agent.tasks_completed + agent.tasks_failed
        reliability = (agent.tasks_completed / total_tasks) if total_tasks > 0 else 0.5

        eligible = True
        reasons: list[str] = []
        if sim < 0.08:
            eligible = False
            reasons.append(f"low semantic expertise match ({sim:.0%})")
        if agent.status != AgentStatus.ACTIVE:
            eligible = False
            reasons.append(f"status is {agent.status.value}")
        if agent.reputation_score < min_trust:
            eligible = False
            reasons.append(f"reputation {agent.reputation_score:.2f} < min {min_trust:.2f}")

        if eligible:
            score = round(0.50 * sim + 0.35 * agent.reputation_score + 0.15 * reliability, 4)
            reason = (
                f"Semantic match {sim:.0%} across profile/capabilities; "
                f"rep={agent.reputation_score:.2f}, eigen={agent.eigentrust_score:.3f}"
            )
        else:
            score = 0.0
            reason = "Excluded: " + "; ".join(reasons)

        candidates.append(
            DiscoveryCandidate(
                agent_id=agent.agent_id,
                name=agent.name,
                did=agent.did,
                status=agent.status,
                eligible=eligible,
                score=score,
                reputation_score=round(agent.reputation_score, 4),
                eigentrust_score=round(agent.eigentrust_score, 4),
                capability_match=sim,
                reason=reason,
            )
        )

    candidates.sort(key=lambda c: (c.eligible, c.score, c.capability_match), reverse=True)
    winner = next((c for c in candidates if c.eligible), None)
    return DiscoveryResult(
        required_capability=f"semantic:{query.strip()[:60]}",
        required_scopes=[],
        min_trust=min_trust,
        selected_agent_id=winner.agent_id if winner else None,
        selected_agent_name=winner.name if winner else None,
        candidates=candidates,
    )


def discover_partner(
    agents: list[AgentProfile],
    required_capability: str,
    required_scopes: list[str] | None = None,
    *,
    min_trust: float = 0.25,
    exclude_ids: set[str] | None = None,
) -> DiscoveryResult:
    """Rank active agents automatically by capability fit, reputation, and reliability."""
    req_scopes = set(required_scopes or [])
    excluded = exclude_ids or set()
    candidates: list[DiscoveryCandidate] = []

    for agent in agents:
        if agent.agent_id in excluded:
            continue

        cap_match = 1.0 if required_capability in agent.capabilities else 0.0
        has_scopes = req_scopes.issubset(set(agent.permission_scopes))
        total_tasks = agent.tasks_completed + agent.tasks_failed
        reliability = (agent.tasks_completed / total_tasks) if total_tasks > 0 else 0.5

        reasons: list[str] = []
        eligible = True

        if cap_match == 0.0:
            eligible = False
            reasons.append(f"missing capability '{required_capability}'")
        if not has_scopes:
            missing = sorted(req_scopes - set(agent.permission_scopes))
            eligible = False
            reasons.append(f"missing scopes {missing}")
        if agent.status != AgentStatus.ACTIVE:
            eligible = False
            reasons.append(f"status is {agent.status.value}")
        if agent.reputation_score < min_trust:
            eligible = False
            reasons.append(f"reputation {agent.reputation_score:.2f} < min {min_trust:.2f}")

        if eligible:
            # Specificity favors specialists over bloated generalists.
            specificity = 1.0 / max(1, len(agent.capabilities))
            score = round(
                0.55 * agent.reputation_score
                + 0.25 * reliability
                + 0.20 * min(1.0, specificity * 2.0),
                4,
            )
            reason = (
                f"Eligible: matched '{required_capability}' & scopes; "
                f"rep={agent.reputation_score:.2f}, eigen={agent.eigentrust_score:.3f}, "
                f"reliability={reliability:.0%}"
            )
        else:
            score = 0.0
            reason = "Excluded: " + "; ".join(reasons)

        candidates.append(
            DiscoveryCandidate(
                agent_id=agent.agent_id,
                name=agent.name,
                did=agent.did,
                status=agent.status,
                eligible=eligible,
                score=score,
                reputation_score=round(agent.reputation_score, 4),
                eigentrust_score=round(agent.eigentrust_score, 4),
                capability_match=cap_match,
                reason=reason,
            )
        )

    candidates.sort(key=lambda c: (c.eligible, c.score, c.reputation_score), reverse=True)
    winner = next((c for c in candidates if c.eligible), None)

    return DiscoveryResult(
        required_capability=required_capability,
        required_scopes=sorted(req_scopes),
        min_trust=min_trust,
        selected_agent_id=winner.agent_id if winner else None,
        selected_agent_name=winner.name if winner else None,
        candidates=candidates,
    )
