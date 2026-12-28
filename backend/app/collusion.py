"""Graph-based Sybil & Collusion Ring Detector (Tarjan's SCC + Reciprocity Analysis).

Inspired by MultiAgent4Collusion & EigenTrust research, implemented in clean
pure Python with zero external graph dependencies.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Any

from .store import MeshStore


def _tarjan_scc(nodes: list[str], adj: dict[str, set[str]]) -> list[list[str]]:
    index_counter = [0]
    stack: list[str] = []
    lowlink: dict[str, int] = {}
    index: dict[str, int] = {}
    on_stack: set[str] = set()
    sccs: list[list[str]] = []

    def strongconnect(v: str) -> None:
        index[v] = index_counter[0]
        lowlink[v] = index_counter[0]
        index_counter[0] += 1
        stack.append(v)
        on_stack.add(v)

        for w in adj.get(v, set()):
            if w not in index:
                strongconnect(w)
                lowlink[v] = min(lowlink[v], lowlink[w])
            elif w in on_stack:
                lowlink[v] = min(lowlink[v], index[w])

        if lowlink[v] == index[v]:
            comp: list[str] = []
            while True:
                w = stack.pop()
                on_stack.remove(w)
                comp.append(w)
                if w == v:
                    break
            sccs.append(sorted(comp))

    for n in nodes:
        if n not in index:
            strongconnect(n)
    return sccs


def analyze_collusion(store: MeshStore) -> dict[str, Any]:
    """Inspect the full review graph for mutual praise loops and isolated Sybil SCCs."""
    agents = store.list_agents(include_adversaries=True)
    reviews = store.list_reviews()
    anchors = {a.agent_id for a in agents if a.is_trust_anchor}
    agent_ids = [a.agent_id for a in agents]

    # Build full directed edge set (including rejected reviews so we expose attempted rings!)
    all_adj: dict[str, set[str]] = defaultdict(set)
    verified_in_from_anchor: set[str] = set()
    edge_pairs: set[tuple[str, str]] = set()
    self_reviews = 0

    for r in reviews:
        if r.reviewer_agent_id == r.subject_agent_id:
            self_reviews += 1
            continue
        all_adj[r.reviewer_agent_id].add(r.subject_agent_id)
        edge_pairs.add((r.reviewer_agent_id, r.subject_agent_id))
        if r.verified and r.reviewer_agent_id in anchors:
            verified_in_from_anchor.add(r.subject_agent_id)

    mutual_pairs = sorted(
        {
            tuple(sorted((u, v)))
            for (u, v) in edge_pairs
            if (v, u) in edge_pairs and u != v
        }
    )
    reciprocity = round((2 * len(mutual_pairs)) / len(edge_pairs), 4) if edge_pairs else 0.0

    # Find strongly connected components of size >= 2 (cycles of mutual reviews)
    raw_sccs = _tarjan_scc(agent_ids, all_adj)
    suspicious_rings: list[dict[str, Any]] = []
    for comp in raw_sccs:
        if len(comp) < 2:
            continue
        member_set = set(comp)
        touches_anchor = bool(member_set & anchors)
        has_verified_anchor_inflow = any(m in verified_in_from_anchor for m in comp)
        internal_edges = sum(
            1 for (u, v) in edge_pairs if u in member_set and v in member_set
        )
        max_possible = len(comp) * (len(comp) - 1)
        density = round(internal_edges / max_possible, 4) if max_possible else 0.0
        isolated = (not touches_anchor) and (not has_verified_anchor_inflow)
        risk = round(min(1.0, (0.65 if isolated else 0.25) + 0.35 * density), 4)
        if isolated or density >= 0.75:
            suspicious_rings.append(
                {
                    "members": comp,
                    "size": len(comp),
                    "internal_edges": internal_edges,
                    "density": density,
                    "isolated_from_anchors": isolated,
                    "risk_score": risk,
                    "verdict": "SYBIL_COLLUSION_RING" if isolated else "HIGH_RECIPROCITY_CLUSTER",
                }
            )

    return {
        "total_agents": len(agents),
        "total_reviews_analyzed": len(reviews),
        "directed_edges": len(edge_pairs),
        "mutual_pairs_count": len(mutual_pairs),
        "self_review_attempts": self_reviews,
        "global_reciprocity_ratio": reciprocity,
        "collusion_rings_detected": len(suspicious_rings),
        "rings": suspicious_rings,
    }
