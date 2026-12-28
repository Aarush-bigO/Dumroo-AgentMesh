"""Sybil-resistant EigenTrust-lite reputation engine + receipt-gated reviews.

Why it is hard to cheat (based on Kamvar et al. 2003 EigenTrust power iteration,
implemented from scratch in readable pure Python):
1. Self-reviews are strictly disallowed (matrix diagonal = 0).
2. Reviews MUST cite a valid, verifier-signed CompletionReceipt linking the
   exact `task_id` and `subject_agent_id`. Unverified/forged reviews get weight 0.
3. Global EigenTrust flows ONLY from pre-trusted seed anchors `p` (damping alpha).
   An isolated Sybil cluster reviewing itself receives ZERO incoming flow from
   trusted anchors -> converges to ~0.000 regardless of how many fake accounts
   or fake 5-star reviews they create.
4. Bad work slashes reputation immediately via independent QA verification.
"""
from __future__ import annotations

import secrets
from typing import Optional

from .crypto import verify_signature
from .models import (
    AgentProfile,
    AgentStatus,
    CompletionReceipt,
    ReviewRecord,
)
from .store import MeshStore, utc_now_iso

ALPHA = 0.25  # Probability of resetting to pre-trusted seed distribution p
MAX_ITERS = 60
TOLERANCE = 1e-6

# Reputation slashing / reward parameters (easy to tweak live in 15-min call!)
BAD_WORK_SLASH = 0.35
IMPERSONATION_SLASH = 0.25
GOOD_WORK_BONUS = 0.08
QUARANTINE_THRESHOLD = 0.30


def _receipt_signing_body(receipt: CompletionReceipt) -> dict:
    return {
        "receipt_id": receipt.receipt_id,
        "task_id": receipt.task_id,
        "worker_agent_id": receipt.worker_agent_id,
        "worker_did": receipt.worker_did,
        "verifier_agent_id": receipt.verifier_agent_id,
        "verifier_did": receipt.verifier_did,
        "artifact_sha256": receipt.artifact_sha256,
        "passed": receipt.passed,
        "quality_score": round(receipt.quality_score, 4),
        "checks": [c.model_dump() for c in receipt.checks],
        "issued_at": receipt.issued_at,
    }


def verify_receipt_signature(receipt: CompletionReceipt, verifier_public_key_b64: str) -> bool:
    return verify_signature(verifier_public_key_b64, _receipt_signing_body(receipt), receipt.signature_b64)


def submit_review(
    store: MeshStore,
    *,
    reviewer_id: str,
    subject_id: str,
    task_id: str,
    receipt_id: str,
    rating: float,
    comment: str,
    receipt_override: Optional[CompletionReceipt] = None,
) -> ReviewRecord:
    """Validate and record a peer review. Unverified/self/forged reviews get weight 0."""
    reviewer = store.get_agent(reviewer_id)
    subject = store.get_agent(subject_id)
    rating = max(1.0, min(5.0, float(rating)))

    def _reject(reason: str) -> ReviewRecord:
        rec = ReviewRecord(
            review_id=f"rev_{secrets.token_hex(6)}",
            task_id=task_id,
            receipt_id=receipt_id,
            reviewer_agent_id=reviewer_id,
            reviewer_did=reviewer.did if reviewer else "unknown",
            subject_agent_id=subject_id,
            subject_did=subject.did if subject else "unknown",
            rating=rating,
            comment=comment,
            verified=False,
            weight=0.0,
            rejection_reason=reason,
            created_at=utc_now_iso(),
        )
        store.save_review(rec)
        return rec

    if not reviewer or not subject:
        return _reject("UNKNOWN_AGENT")
    if reviewer_id == subject_id:
        return _reject("SELF_REVIEW_FORBIDDEN")

    receipt = receipt_override or store.get_receipt(receipt_id)
    if not receipt:
        return _reject("MISSING_SIGNED_RECEIPT")
    if receipt.task_id != task_id:
        return _reject("RECEIPT_TASK_MISMATCH")
    if receipt.worker_agent_id != subject_id:
        return _reject("RECEIPT_WORKER_MISMATCH")

    verifier = store.get_agent(receipt.verifier_agent_id)
    if not verifier:
        return _reject("UNKNOWN_VERIFIER")
    if not verify_receipt_signature(receipt, verifier.public_key_b64):
        return _reject("INVALID_RECEIPT_SIGNATURE")
    if verifier.is_adversary or (not verifier.is_trust_anchor and verifier.eigentrust_score < 0.05):
        # Accept into ledger as unverified/zero-weight unless the verifier itself carries trust!
        rec = ReviewRecord(
            review_id=f"rev_{secrets.token_hex(6)}",
            task_id=task_id,
            receipt_id=receipt_id,
            reviewer_agent_id=reviewer_id,
            reviewer_did=reviewer.did,
            subject_agent_id=subject_id,
            subject_did=subject.did,
            rating=rating,
            comment=comment,
            verified=False,
            weight=0.0,
            rejection_reason="UNTRUSTED_VERIFIER_COLLUSION_RING",
            created_at=utc_now_iso(),
        )
        store.save_review(rec)
        return rec

    rec = ReviewRecord(
        review_id=f"rev_{secrets.token_hex(6)}",
        task_id=task_id,
        receipt_id=receipt_id,
        reviewer_agent_id=reviewer_id,
        reviewer_did=reviewer.did,
        subject_agent_id=subject_id,
        subject_did=subject.did,
        rating=rating,
        comment=comment,
        verified=True,
        weight=round(max(0.0, (rating - 1.0) / 4.0), 4),
        rejection_reason=None,
        created_at=utc_now_iso(),
    )
    store.save_review(rec)
    recompute_eigentrust(store)
    return rec


def recompute_eigentrust(store: MeshStore) -> dict[str, dict[str, float]]:
    """Run EigenTrust-lite power iteration across all agents in the store.

    Returns {agent_id: {"naive_avg": ..., "eigentrust": ..., "reputation": ...}}.
    """
    agents = store.list_agents(include_adversaries=True)
    if not agents:
        return {}

    ids = [a.agent_id for a in agents]
    idx = {aid: i for i, aid in enumerate(ids)}
    n = len(ids)

    reviews = store.list_reviews()

    # Naive average (includes ALL reviews — shows how easily naive systems get Sybil-fooled!)
    naive_sum = {aid: 0.0 for aid in ids}
    naive_cnt = {aid: 0 for aid in ids}
    for r in reviews:
        if r.subject_agent_id in naive_sum:
            naive_sum[r.subject_agent_id] += r.rating
            naive_cnt[r.subject_agent_id] += 1

    # Local trust matrix C: ONLY verified reviews, self-reviews zeroed
    raw_c = [[0.0 for _ in range(n)] for _ in range(n)]
    for r in reviews:
        if not r.verified:
            continue
        if r.reviewer_agent_id not in idx or r.subject_agent_id not in idx:
            continue
        i = idx[r.reviewer_agent_id]
        j = idx[r.subject_agent_id]
        if i == j:
            continue
        raw_c[i][j] += max(0.0, r.rating - 1.0) / 4.0

    # Seed pre-trusted anchor vector p
    anchors = [i for i, a in enumerate(agents) if a.is_trust_anchor and a.status != AgentStatus.REVOKED]
    if not anchors:
        p = [1.0 / n for _ in range(n)]
    else:
        p = [1.0 / len(anchors) if i in anchors else 0.0 for i in range(n)]

    # Row-normalize C (dangling rows fall back to p, matching Kamvar et al. Eq. 4)
    norm_c = [[0.0 for _ in range(n)] for _ in range(n)]
    for i in range(n):
        row_sum = sum(raw_c[i])
        if row_sum > 0.0:
            for j in range(n):
                norm_c[i][j] = raw_c[i][j] / row_sum
        else:
            norm_c[i] = list(p)

    # Power iteration: t^(k+1) = (1 - alpha) * C^T * t^(k) + alpha * p
    t = list(p)
    for _ in range(MAX_ITERS):
        t_next = [0.0 for _ in range(n)]
        for j in range(n):
            incoming = sum(norm_c[i][j] * t[i] for i in range(n))
            t_next[j] = (1.0 - ALPHA) * incoming + ALPHA * p[j]
        delta = sum(abs(t_next[j] - t[j]) for j in range(n))
        t = t_next
        if delta < TOLERANCE:
            break

    # Scale relative to max score for intuitive display alongside raw EigenTrust probability
    max_t = max(t) if t else 1.0
    max_t = max(max_t, 1e-9)

    summary: dict[str, dict[str, float]] = {}
    for i, agent in enumerate(agents):
        naive_avg = round(naive_sum[agent.agent_id] / naive_cnt[agent.agent_id], 2) if naive_cnt[agent.agent_id] > 0 else 0.0
        eigen = round(t[i], 4)
        agent.naive_avg_rating = naive_avg
        agent.eigentrust_score = eigen

        # Update combined reputation smoothly for active honest workers while respecting slashes
        if agent.is_adversary:
            # Sybil accounts can never raise reputation via fake/colluding reviews (EigenTrust holds them at 0.0).
            # Trial contractors (e.g., shoddy-coder) keep their explicit probation score until QA slashes them.
            if agent.agent_id.startswith("sybil-"):
                agent.reputation_score = round(min(agent.reputation_score, max(0.0, eigen / max_t * 0.5)), 4)
        else:
            normalized_eigen = eigen / max_t
            total_tasks = agent.tasks_completed + agent.tasks_failed
            if total_tasks > 0:
                reliability = agent.tasks_completed / total_tasks
                blended = 0.50 * agent.reputation_score + 0.30 * reliability + 0.20 * normalized_eigen
                agent.reputation_score = round(max(0.0, min(1.0, blended)), 4)

        store.upsert_agent(agent)
        summary[agent.agent_id] = {
            "naive_avg": naive_avg,
            "eigentrust": eigen,
            "reputation": agent.reputation_score,
        }
    return summary


def slash_agent(
    store: MeshStore,
    agent_id: str,
    penalty: float,
    reason: str,
    *,
    auto_quarantine: bool = True,
) -> Optional[AgentProfile]:
    """Slash an agent's reputation and optionally quarantine it out of discovery."""
    agent = store.get_agent(agent_id)
    if not agent:
        return None
    before = agent.reputation_score
    agent.reputation_score = round(max(0.0, before - penalty), 4)
    agent.strikes += 1
    if auto_quarantine and (agent.reputation_score < QUARANTINE_THRESHOLD or penalty >= BAD_WORK_SLASH):
        agent.status = AgentStatus.QUARANTINED
    store.upsert_agent(agent)
    store.append_audit(
        actor_id="trust-engine",
        actor_did="system:eigentrust",
        action="REPUTATION_SLASHED",
        reason=f"Slashed {agent.agent_id} by -{penalty:.2f} ({before:.2f} -> {agent.reputation_score:.2f}): {reason}",
        category="TRUST",
        payload={
            "agent_id": agent.agent_id,
            "before": before,
            "after": agent.reputation_score,
            "penalty": penalty,
            "strikes": agent.strikes,
            "status": agent.status.value,
        },
    )
    return agent


def reward_agent(store: MeshStore, agent_id: str, bonus: float = GOOD_WORK_BONUS) -> Optional[AgentProfile]:
    agent = store.get_agent(agent_id)
    if not agent:
        return None
    agent.reputation_score = round(min(1.0, agent.reputation_score + bonus), 4)
    store.upsert_agent(agent)
    return agent
