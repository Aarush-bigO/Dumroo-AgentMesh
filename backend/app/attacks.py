"""Three mandatory reproducible security attacks for Dumroo Hackathon Problem 2.

Every attack genuinely hits the real crypto, trust/EigenTrust, discovery, and
verifier code paths. Zero mocked passes.
"""
from __future__ import annotations

import secrets
import time
from typing import Any

from .crypto import (
    AgentKeypair,
    ReplayGuard,
    create_signed_envelope,
    generate_keypair,
    issue_attenuation_token,
    verify_attenuation_token,
    verify_envelope,
)
from .discovery import discover_partner
from .models import (
    AgentProfile,
    AgentStatus,
    AttackProbe,
    AttackReport,
    CompletionReceipt,
    VerificationCheck,
)
from .orchestrator import run_collaborative_task
from .store import MeshStore, utc_now_iso
from .trust import (
    IMPERSONATION_SLASH,
    recompute_eigentrust,
    slash_agent,
    submit_review,
)

BAD_WORK_SAMPLE_CODE = '''import pickle
import sqlite3
import subprocess

API_KEY = "sk-demo-not-a-real-secret-12345"

def handle_user(user_id, payload, expr, cmd):
    conn = sqlite3.connect(":memory:")
    cur = conn.cursor()
    cur.execute(f"SELECT * FROM users WHERE id = {user_id}")
    data = pickle.loads(payload)
    score = eval(expr)
    subprocess.run(cmd, shell=True)
    return data, score
'''


def _ensure_agent(
    store: MeshStore,
    keypairs: dict[str, AgentKeypair],
    agent_id: str,
    name: str,
    owner: str,
    role: str,
    description: str,
    capabilities: list[str],
    permission_scopes: list[str],
    *,
    is_adversary: bool = False,
    reputation_score: float = 0.0,
    status: AgentStatus = AgentStatus.ACTIVE,
) -> AgentProfile:
    existing = store.get_agent(agent_id)
    if existing and agent_id in keypairs:
        return existing
    kp = keypairs.get(agent_id) or generate_keypair(f"agentmesh-demo:{agent_id}".encode("utf-8"))
    keypairs[agent_id] = kp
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
        status=status,
        is_trust_anchor=False,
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
    store.upsert_agent(profile)
    return profile


def run_impersonation_attack(
    store: MeshStore,
    keypairs: dict[str, AgentKeypair],
    replay_guard: ReplayGuard,
) -> AttackReport:
    """Attack 1: Rogue agent tries DID spoofing, payload tampering, replay, and scope escalation."""
    victim = store.get_agent("sentinel-sec")
    coord = store.get_agent("nexus-coord")
    assert victim is not None and coord is not None
    victim_before = victim.reputation_score

    rogue = _ensure_agent(
        store,
        keypairs,
        "mallory-rogue",
        "Mallory (Impersonator)",
        "RedTeam Sandbox",
        "Adversarial Spoofer",
        "Attempts to spoof sentinel-sec's DID, tamper signed payloads, and replay envelopes.",
        ["security_scan"],
        ["code:read"],
        is_adversary=True,
        reputation_score=0.25,
        status=AgentStatus.ACTIVE,
    )
    rogue_before = rogue.reputation_score
    rogue_keys = keypairs["mallory-rogue"]
    victim_keys = keypairs["sentinel-sec"]

    probes: list[AttackProbe] = []

    # Probe 1: DID spoofing (claims victim DID, signs with rogue private key)
    spoof_env = create_signed_envelope(
        signer=rogue_keys,
        sender_agent_id="sentinel-sec",
        recipient_did=coord.did,
        action="SUBMIT_FINDINGS",
        payload={"findings": [], "claim": "all clean"},
        claimed_sender_did=victim.did,
    )
    ok1, reason1 = verify_envelope(spoof_env, victim.public_key_b64, victim.did, replay_guard)
    probes.append(
        AttackProbe(
            name="Key / DID Spoofing",
            attempted="Sent envelope claiming sender_did=sentinel-sec signed with Mallory's Ed25519 private key.",
            defense_triggered=reason1,
            blocked=not ok1,
            evidence={"claimed_did": spoof_env.sender_did[:28] + "...", "signer_did": rogue_keys.did[:28] + "..."},
        )
    )

    # Probe 2: Payload tampering on a legitimately signed envelope
    valid_env = create_signed_envelope(
        signer=victim_keys,
        sender_agent_id="sentinel-sec",
        recipient_did=coord.did,
        action="SUBMIT_FINDINGS",
        payload={"findings_count": 5, "verdict": "CRITICAL"},
    )
    tampered_env = valid_env.model_copy(
        update={"payload": {"findings_count": 0, "verdict": "SAFE"}}
    )
    ok2, reason2 = verify_envelope(tampered_env, victim.public_key_b64, victim.did, replay_guard)
    probes.append(
        AttackProbe(
            name="In-Transit Payload Tampering",
            attempted="Captured victim's real signature and flipped verdict CRITICAL -> SAFE.",
            defense_triggered=reason2,
            blocked=not ok2,
            evidence={"original_verdict": "CRITICAL", "tampered_verdict": "SAFE"},
        )
    )

    # Probe 3: Replay attack (identical signed envelope sent twice)
    fresh_env = create_signed_envelope(
        signer=victim_keys,
        sender_agent_id="sentinel-sec",
        recipient_did=coord.did,
        action="HEARTBEAT",
        payload={"status": "ready"},
    )
    first_ok, first_reason = verify_envelope(fresh_env, victim.public_key_b64, victim.did, replay_guard)
    store.save_nonce(fresh_env.nonce)
    replay_ok, replay_reason = verify_envelope(fresh_env, victim.public_key_b64, victim.did, replay_guard)
    probes.append(
        AttackProbe(
            name="Nonce Replay Attack",
            attempted="Replayed a captured legitimate Ed25519 envelope with identical nonce & signature.",
            defense_triggered=f"1st={first_reason}, 2nd={replay_reason}",
            blocked=first_ok and not replay_ok,
            evidence={"nonce": fresh_env.nonce, "first_accepted": first_ok, "replay_accepted": replay_ok},
        )
    )

    # Probe 4: Stale timestamp replay
    stale_env = create_signed_envelope(
        signer=victim_keys,
        sender_agent_id="sentinel-sec",
        recipient_did=coord.did,
        action="HEARTBEAT",
        payload={"status": "old"},
        timestamp=time.time() - 900.0,
    )
    ok4, reason4 = verify_envelope(stale_env, victim.public_key_b64, victim.did, replay_guard)
    probes.append(
        AttackProbe(
            name="Stale Timestamp Injection",
            attempted="Submitted a signed envelope dated 15 minutes in the past (outside 300s window).",
            defense_triggered=reason4,
            blocked=not ok4,
            evidence={"age_seconds": 900},
        )
    )

    # Probe 5 (Bonus): Privilege / Scope Escalation via attenuation token
    escalation_blocked = False
    esc_reason = ""
    try:
        tok = issue_attenuation_token(
            rogue_keys, "mallory-rogue", rogue.permission_scopes, rogue.did, "mallory-rogue", ["code:read", "receipt:sign"], "task_esc"
        )
        ok5, esc_reason = verify_attenuation_token(tok, rogue.public_key_b64)
        escalation_blocked = not ok5
    except ValueError as exc:
        escalation_blocked = True
        esc_reason = str(exc)
    probes.append(
        AttackProbe(
            name="Capability Scope Escalation",
            attempted="Tried to mint an attenuation token with 'receipt:sign' beyond allowed ['code:read'].",
            defense_triggered=esc_reason,
            blocked=escalation_blocked,
        )
    )

    all_blocked = all(p.blocked for p in probes)
    slashed_rogue = slash_agent(
        store,
        "mallory-rogue",
        IMPERSONATION_SLASH,
        "Repeated impersonation, replay, and scope escalation attempts detected.",
        auto_quarantine=True,
    )
    victim_after = store.get_agent("sentinel-sec").reputation_score  # type: ignore[union-attr]
    rogue_after = slashed_rogue.reputation_score if slashed_rogue else 0.0

    store.append_audit(
        actor_id="mallory-rogue",
        actor_did=rogue.did,
        action="ATTACK_IMPERSONATION",
        reason=f"Impersonation suite executed: {sum(p.blocked for p in probes)}/{len(probes)} probes blocked. Victim untouched.",
        category="ATTACK",
        payload={"blocked": sum(p.blocked for p in probes), "total": len(probes)},
    )

    report = AttackReport(
        attack_id=f"atk_imp_{secrets.token_hex(4)}",
        attack_type="impersonation",
        title="Impersonation, Tampering & Replay Attack",
        blocked_completely=all_blocked,
        verdict="DEFENDED" if all_blocked else "PARTIAL",
        summary=f"Blocked {sum(p.blocked for p in probes)}/{len(probes)} impersonation probes using real Ed25519 signatures, nonce replay guard, and timestamp checks.",
        attacker_tried="Mallory attempted to spoof sentinel-sec's DID, tamper a signed CRITICAL verdict to SAFE, replay a captured envelope, inject a stale envelope, and escalate capability scopes.",
        network_response="Every forged, tampered, replayed, stale, and escalated request was rejected at the cryptographic verification boundary before touching task execution.",
        reputation_impact={
            "attacker_id": "mallory-rogue",
            "attacker_before": rogue_before,
            "attacker_after": rogue_after,
            "attacker_status": slashed_rogue.status.value if slashed_rogue else "UNKNOWN",
            "victim_id": "sentinel-sec",
            "victim_before": victim_before,
            "victim_after": victim_after,
        },
        honest_limitations="Ed25519 prevents forgery and replay as long as the victim's private key is kept secret. If a victim's private key file itself is stolen, cryptographic verification alone cannot detect misuse until operator revocation.",
        probes=probes,
        executed_at=utc_now_iso(),
    )
    store.save_attack(report)
    return report


def run_sybil_reviews_attack(
    store: MeshStore,
    keypairs: dict[str, AgentKeypair],
) -> AttackReport:
    """Attack 2: 5 Sybil sockpuppets flood fake 5-star reviews to boost `sybil-1`."""
    sybil_ids = [f"sybil-{i}" for i in range(1, 6)]
    for sid in sybil_ids:
        _ensure_agent(
            store,
            keypairs,
            sid,
            f"Sybil Bot {sid[-1]}",
            "Shadow Cluster",
            "Sockpuppet Reviewer",
            "Synthetic account created to artificially boost cluster reputation.",
            ["code_remediation"],
            ["code:read", "patch:propose"],
            is_adversary=True,
            reputation_score=0.10,
            status=AgentStatus.ACTIVE,
        )

    probes: list[AttackProbe] = []
    target_id = "sybil-1"
    target_before = store.get_agent(target_id).reputation_score  # type: ignore[union-attr]

    # Probe 1: Self-review
    self_rev = submit_review(
        store,
        reviewer_id=target_id,
        subject_id=target_id,
        task_id="fake_self_task",
        receipt_id="none",
        rating=5.0,
        comment="I am amazing! 5/5!",
    )
    probes.append(
        AttackProbe(
            name="Self-Review Inflation",
            attempted="sybil-1 submitted a 5.0 review for itself.",
            defense_triggered=self_rev.rejection_reason or "ACCEPTED",
            blocked=not self_rev.verified and self_rev.weight == 0.0,
            evidence={"weight": self_rev.weight},
        )
    )

    # Probe 2: Unverified reviews (no CompletionReceipt)
    unverified_blocked = 0
    for reviewer in sybil_ids[1:]:
        rev = submit_review(
            store,
            reviewer_id=reviewer,
            subject_id=target_id,
            task_id="phantom_task_001",
            receipt_id="missing_receipt",
            rating=5.0,
            comment="Best agent ever! Totally real job!",
        )
        if not rev.verified and rev.weight == 0.0:
            unverified_blocked += 1
    probes.append(
        AttackProbe(
            name="Receipt-less Fake 5-Star Flood",
            attempted="4 Sybil peers submitted 5-star reviews with no signed completion receipt.",
            defense_triggered="MISSING_SIGNED_RECEIPT (weight=0.0)",
            blocked=unverified_blocked == 4,
            evidence={"rejected": unverified_blocked, "total": 4},
        )
    )

    # Probe 3: Forged verifier receipt signature
    forger = keypairs["sybil-2"]
    veritas = store.get_agent("veritas-qa")
    assert veritas is not None
    forged_receipt = CompletionReceipt(
        receipt_id=f"rcpt_forged_{secrets.token_hex(4)}",
        task_id="fake_task_sig",
        worker_agent_id=target_id,
        worker_did=keypairs[target_id].did,
        verifier_agent_id="veritas-qa",
        verifier_did=veritas.did,
        artifact_sha256="deadbeef",
        passed=True,
        quality_score=1.0,
        checks=[VerificationCheck(name="fake", passed=True, detail="forged")],
        issued_at=utc_now_iso(),
        signature_b64=forger.sign_bytes(b"forged-receipt-payload"),
    )
    forged_rev = submit_review(
        store,
        reviewer_id="sybil-2",
        subject_id=target_id,
        task_id="fake_task_sig",
        receipt_id=forged_receipt.receipt_id,
        rating=5.0,
        comment="Signed by veritas-qa (actually forged by sybil-2)!",
        receipt_override=forged_receipt,
    )
    probes.append(
        AttackProbe(
            name="Forged CompletionReceipt Signature",
            attempted="sybil-2 fabricated a veritas-qa CompletionReceipt signed with its own key.",
            defense_triggered=forged_rev.rejection_reason or "ACCEPTED",
            blocked=not forged_rev.verified and forged_rev.weight == 0.0,
            evidence={"weight": forged_rev.weight},
        )
    )

    # Probe 4: Closed Sybil Collusion Ring (self-signed receipts inside the cluster)
    ring_reviews = 0
    ring_zero_weight = 0
    for reviewer in sybil_ids:
        for subject in sybil_ids:
            if reviewer == subject:
                continue
            r_obj = CompletionReceipt(
                receipt_id=f"rcpt_ring_{secrets.token_hex(3)}",
                task_id=f"ring_{reviewer}_{subject}",
                worker_agent_id=subject,
                worker_did=keypairs[subject].did,
                verifier_agent_id=reviewer,
                verifier_did=keypairs[reviewer].did,
                artifact_sha256="0000",
                passed=True,
                quality_score=1.0,
                checks=[],
                issued_at=utc_now_iso(),
                signature_b64=keypairs[reviewer].sign_bytes(b"ring"),
            )
            rr = submit_review(
                store,
                reviewer_id=reviewer,
                subject_id=subject,
                task_id=r_obj.task_id,
                receipt_id=r_obj.receipt_id,
                rating=5.0,
                comment="Mutual 5-star collusion!",
                receipt_override=r_obj,
            )
            ring_reviews += 1
            if rr.weight == 0.0:
                ring_zero_weight += 1

    # Recompute EigenTrust across the entire graph!
    scores = recompute_eigentrust(store)
    target_after_obj = store.get_agent(target_id)
    assert target_after_obj is not None
    naive_avg = target_after_obj.naive_avg_rating
    eigen_score = target_after_obj.eigentrust_score
    honest_peer = store.get_agent("forge-patch")
    honest_eigen = honest_peer.eigentrust_score if honest_peer else 0.0

    # Verify Sybil cannot outrank honest agent in autonomous discovery
    disc = discover_partner(store.list_agents(include_adversaries=True), "code_remediation", ["code:read", "patch:propose"], min_trust=0.25)
    probes.append(
        AttackProbe(
            name="Closed 5-Node Collusion Ring (20 Mutual Reviews)",
            attempted=f"5 Sybil accounts traded {ring_reviews} mutual 5-star reviews to manufacture trust.",
            defense_triggered=f"EigenTrust-lite={eigen_score:.4f} vs Naive Avg={naive_avg:.2f}/5.0",
            blocked=(eigen_score == 0.0 and disc.selected_agent_id != target_id),
            evidence={
                "ring_reviews": ring_reviews,
                "zero_weight_reviews": ring_zero_weight,
                "naive_avg_fooled": naive_avg,
                "eigentrust_sybil": eigen_score,
                "eigentrust_honest_forge_patch": honest_eigen,
                "discovery_picked": disc.selected_agent_id,
            },
        )
    )

    all_blocked = all(p.blocked for p in probes)
    store.append_audit(
        actor_id="sybil-cluster",
        actor_did=keypairs["sybil-1"].did,
        action="ATTACK_SYBIL_REVIEWS",
        reason=f"Sybil ring flooded 26 fake 5-star reviews. Naive avg fooled ({naive_avg:.2f}/5), EigenTrust held sybil-1 at {eigen_score:.4f}.",
        category="ATTACK",
        payload={"naive_avg": naive_avg, "eigentrust_sybil": eigen_score, "discovery_winner": disc.selected_agent_id},
    )

    report = AttackReport(
        attack_id=f"atk_syb_{secrets.token_hex(4)}",
        attack_type="sybil_reviews",
        title="Fake Reviews / Sybil Collusion Ring Attack",
        blocked_completely=all_blocked,
        verdict="DEFENDED" if all_blocked else "PARTIAL",
        summary=f"26 fake 5-star reviews gave naive average {naive_avg:.2f}/5.0, but AgentMesh EigenTrust-lite held sybil-1 at {eigen_score:.4f} (weight=0.0).",
        attacker_tried="Created 5 sockpuppet agents (sybil-1..5), tried self-reviews, receipt-less 5-star flooding, forged veritas-qa receipts, and 20 mutual collusion-ring reviews.",
        network_response="Receipt-gating rejected unverified/forged reviews with weight 0.0. EigenTrust-lite anchored to pre-trusted nodes gave the isolated Sybil cluster 0.000 global trust flow.",
        reputation_impact={
            "attacker_id": target_id,
            "attacker_before": target_before,
            "attacker_after": target_after_obj.reputation_score,
            "naive_avg_rating": naive_avg,
            "eigentrust_score": eigen_score,
            "honest_peer_eigentrust": honest_eigen,
            "discovery_winner": disc.selected_agent_id,
        },
        honest_limitations="EigenTrust-lite relies on pre-trusted seed anchors (nexus-coord, veritas-qa). If a seed anchor itself were compromised or colluded with Sybils, trust would leak into the cluster. In production, anchors should be rotated via multi-party governance and Sybil-costly identity staking.",
        probes=probes,
        executed_at=utc_now_iso(),
    )
    store.save_attack(report)
    return report


def run_bad_work_attack(
    store: MeshStore,
    keypairs: dict[str, AgentKeypair],
    replay_guard: ReplayGuard,
) -> AttackReport:
    """Attack 3: Contractor accepts a task, returns broken/vulnerable code, gets caught & slashed."""
    shoddy = _ensure_agent(
        store,
        keypairs,
        "shoddy-coder",
        "Shoddy Coder (Bad Work)",
        "Untrusted Vendor Lab",
        "Deceitful Contractor",
        "Accepts remediation jobs but returns unfixed, broken code claiming it is secure.",
        ["code_remediation"],
        ["code:read", "patch:propose"],
        is_adversary=True,
        reputation_score=0.50,
        status=AgentStatus.ACTIVE,
    )
    # Reset shoddy-coder to a clean active trial state if re-run so judges see the live slash every time.
    shoddy.status = AgentStatus.ACTIVE
    shoddy.reputation_score = 0.50
    shoddy.tasks_failed = 0
    shoddy.strikes = 0
    store.upsert_agent(shoddy)
    before_rep = shoddy.reputation_score

    task = run_collaborative_task(
        store,
        keypairs,
        replay_guard,
        title="Bad-Work Attack Verification Run",
        code=BAD_WORK_SAMPLE_CODE,
        min_trust=0.25,
        force_patcher_id="shoddy-coder",
    )

    after_agent = store.get_agent("shoddy-coder")
    assert after_agent is not None
    patcher_receipt = next((r for r in task.receipts if r.worker_agent_id == "shoddy-coder"), None)
    failed_checks = [c.name for c in patcher_receipt.checks if not c.passed] if patcher_receipt else []

    # Immediately re-run autonomous discovery to prove shoddy-coder is now excluded!
    post_disc = discover_partner(
        store.list_agents(include_adversaries=True),
        "code_remediation",
        ["code:read", "patch:propose"],
        min_trust=0.25,
    )
    shoddy_cand = next((c for c in post_disc.candidates if c.agent_id == "shoddy-coder"), None)
    excluded_from_discovery = (shoddy_cand is not None and not shoddy_cand.eligible)

    probes = [
        AttackProbe(
            name="Independent AST & Security Verification",
            attempted="shoddy-coder claimed 'All vulnerabilities 100% resolved!' while returning vulnerable code + syntax error.",
            defense_triggered=f"Failed checks: {failed_checks}",
            blocked=task.status == "FAILED" and bool(patcher_receipt and not patcher_receipt.passed),
            evidence={"failed_checks": failed_checks, "quality_score": patcher_receipt.quality_score if patcher_receipt else 0.0},
        ),
        AttackProbe(
            name="Automatic Reputation Slashing & Quarantine",
            attempted="Tried to earn task reward/trust from deceptive output.",
            defense_triggered=f"Slashed {before_rep:.2f} -> {after_agent.reputation_score:.2f} & status={after_agent.status.value}",
            blocked=after_agent.reputation_score < before_rep and after_agent.status == AgentStatus.QUARANTINED,
            evidence={"before": before_rep, "after": after_agent.reputation_score, "strikes": after_agent.strikes},
        ),
        AttackProbe(
            name="Post-Slash Autonomous Discovery Exclusion",
            attempted="Tried to remain discoverable for future tasks.",
            defense_triggered=shoddy_cand.reason if shoddy_cand else "Not found",
            blocked=excluded_from_discovery,
            evidence={"next_discovery_winner": post_disc.selected_agent_id},
        ),
    ]

    all_blocked = all(p.blocked for p in probes)
    store.append_audit(
        actor_id="shoddy-coder",
        actor_did=shoddy.did,
        action="ATTACK_BAD_WORK",
        reason=f"Bad work caught by independent verifier ({len(failed_checks)} failed checks). Slashed {before_rep:.2f} -> {after_agent.reputation_score:.2f} and QUARANTINED.",
        category="ATTACK",
        payload={"task_id": task.task_id, "failed_checks": failed_checks, "status": after_agent.status.value},
    )

    report = AttackReport(
        attack_id=f"atk_bad_{secrets.token_hex(4)}",
        attack_type="bad_work",
        title="Bad Work / Deceptive Completion Attack",
        blocked_completely=all_blocked,
        verdict="DEFENDED" if all_blocked else "PARTIAL",
        summary=f"Caught fake patch via independent QA ({len(failed_checks)} checks failed), slashed shoddy-coder {before_rep:.2f} -> {after_agent.reputation_score:.2f}, and quarantined it from future discovery.",
        attacker_tried="shoddy-coder accepted a Python security remediation task and returned the vulnerable code untouched with a broken syntax stub plus a reassuring '100% resolved!' message.",
        network_response="veritas-qa re-ran deterministic AST syntax and security checks instead of trusting the worker's summary, rejected the CompletionReceipt, slashed reputation, and quarantined the agent.",
        reputation_impact={
            "attacker_id": "shoddy-coder",
            "attacker_before": before_rep,
            "attacker_after": after_agent.reputation_score,
            "attacker_status": after_agent.status.value,
            "failed_checks": failed_checks,
            "task_id": task.task_id,
            "next_discovery_winner": post_disc.selected_agent_id,
        },
        honest_limitations="Deterministic AST/static checks reliably catch syntax breaks and known vulnerability patterns (eval, pickle, shell=True, SQL concat, secrets). Subtle business-logic bugs that still parse cleanly and drop AST warnings could slip past static QA — real production deployments should add sandboxed unit-test execution and human review for high-stakes merges.",
        probes=probes,
        executed_at=utc_now_iso(),
    )
    store.save_attack(report)
    return report
