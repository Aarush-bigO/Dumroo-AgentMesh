"""Comprehensive pytest suite verifying every AgentMesh security & functional claim."""
from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.attacks import (  # noqa: E402
    run_bad_work_attack,
    run_impersonation_attack,
    run_sybil_reviews_attack,
)
from app.control import set_agent_status, set_global_kill_switch  # noqa: E402
from app.crypto import (  # noqa: E402
    ReplayGuard,
    create_signed_envelope,
    generate_keypair,
    issue_attenuation_token,
    verify_attenuation_token,
    verify_envelope,
)
from app.models import AgentStatus  # noqa: E402
from app.network import DEFAULT_SAMPLE_CODE, AgentMeshNetwork  # noqa: E402
from app.orchestrator import run_collaborative_task  # noqa: E402


def _fresh_net(tmp_path: Path) -> AgentMeshNetwork:
    return AgentMeshNetwork(tmp_path / "test_mesh.db")


def test_ed25519_signing_and_replay_guard():
    alice = generate_keypair(b"alice")
    bob = generate_keypair(b"bob")
    mallory = generate_keypair(b"mallory")
    guard = ReplayGuard()

    valid = create_signed_envelope(alice, "alice", bob.did, "PING", {"x": 1})
    ok, reason = verify_envelope(valid, alice.public_key_b64, alice.did, guard)
    assert ok and reason == "OK"

    # Replay must fail
    ok2, reason2 = verify_envelope(valid, alice.public_key_b64, alice.did, guard)
    assert not ok2 and reason2 == "NONCE_REPLAY"

    # Spoofing must fail
    spoof = create_signed_envelope(mallory, "alice", bob.did, "PING", {"x": 1}, claimed_sender_did=alice.did)
    ok3, reason3 = verify_envelope(spoof, alice.public_key_b64, alice.did, guard)
    assert not ok3 and reason3 == "INVALID_SIGNATURE"


def test_attenuation_token_blocks_escalation():
    coord = generate_keypair(b"coord")
    worker = generate_keypair(b"worker")
    tok = issue_attenuation_token(
        coord, "coord", ["code:read", "patch:propose"], worker.did, "worker", ["code:read"], "t1"
    )
    ok, reason = verify_attenuation_token(tok, coord.public_key_b64)
    assert ok and reason == "OK"

    try:
        issue_attenuation_token(
            coord, "coord", ["code:read"], worker.did, "worker", ["code:read", "receipt:sign"], "t2"
        )
        assert False, "Should have raised ValueError for scope escalation"
    except ValueError as exc:
        assert "Scope escalation denied" in str(exc)


def test_three_agent_collaboration_and_receipts(tmp_path: Path):
    net = _fresh_net(tmp_path)
    task = run_collaborative_task(
        net.store, net.keypairs, net.replay_guard, title="Unit Test Audit", code=DEFAULT_SAMPLE_CODE
    )
    assert task.status == "COMPLETED"
    assert set(task.selected_agents.keys()) == {"analyst", "patcher", "verifier"}
    assert len(task.findings) >= 4
    assert len(task.receipts) == 2
    assert all(r.passed for r in task.receipts)
    assert len(task.attenuation_tokens) == 2
    assert task.patch is not None and "import pickle" not in task.patch.patched_code
    assert net.store.verify_audit_chain().valid is True


def test_attack_1_impersonation(tmp_path: Path):
    net = _fresh_net(tmp_path)
    rep = run_impersonation_attack(net.store, net.keypairs, net.replay_guard)
    assert rep.blocked_completely is True
    assert rep.verdict == "DEFENDED"
    assert rep.reputation_impact["victim_before"] == rep.reputation_impact["victim_after"]
    assert rep.reputation_impact["attacker_after"] < rep.reputation_impact["attacker_before"]


def test_attack_2_sybil_reviews(tmp_path: Path):
    net = _fresh_net(tmp_path)
    rep = run_sybil_reviews_attack(net.store, net.keypairs)
    assert rep.blocked_completely is True
    assert rep.reputation_impact["naive_avg_rating"] == 5.0
    assert rep.reputation_impact["eigentrust_score"] == 0.0
    assert rep.reputation_impact["discovery_winner"] == "forge-patch"


def test_attack_3_bad_work(tmp_path: Path):
    net = _fresh_net(tmp_path)
    rep = run_bad_work_attack(net.store, net.keypairs, net.replay_guard)
    assert rep.blocked_completely is True
    assert rep.reputation_impact["attacker_before"] == 0.5
    assert rep.reputation_impact["attacker_after"] == 0.15
    assert rep.reputation_impact["attacker_status"] == AgentStatus.QUARANTINED.value
    assert rep.reputation_impact["next_discovery_winner"] == "forge-patch"


def test_human_kill_switch_and_agent_pause(tmp_path: Path):
    net = _fresh_net(tmp_path)
    set_global_kill_switch(net.store, True, "Emergency stop test")
    task = run_collaborative_task(
        net.store, net.keypairs, net.replay_guard, title="Should Halt", code=DEFAULT_SAMPLE_CODE
    )
    assert task.status == "HALTED"
    assert "GLOBAL_KILL_SWITCH" in (task.halted_reason or "")

    set_global_kill_switch(net.store, False, "Resumed after inspection")
    set_agent_status(net.store, "forge-patch", AgentStatus.PAUSED, "Manual pause test")
    task2 = run_collaborative_task(
        net.store, net.keypairs, net.replay_guard, title="Should Skip Paused", code=DEFAULT_SAMPLE_CODE
    )
    assert task2.status == "HALTED"
    assert "No eligible active agent" in (task2.halted_reason or "")


def test_audit_ledger_tamper_detection(tmp_path: Path):
    net = _fresh_net(tmp_path)
    assert net.store.verify_audit_chain().valid is True
    mutated = net.store.simulate_tamper(1, "FORGED LOG ENTRY")
    assert mutated is not None
    check = net.store.verify_audit_chain()
    assert check.valid is False
    assert check.broken_at_seq == 1


def test_fastapi_endpoints():
    from app.main import app

    client = TestClient(app)
    r = client.get("/.well-known/agent-card.json")
    assert r.status_code == 200
    assert r.json()["network_name"] == "AgentMesh"

    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    st = client.get("/api/state")
    assert st.status_code == 200
    assert len(st.json()["agents"]) >= 4


def test_likeminds_semantic_discovery(tmp_path: Path):
    from app.discovery import semantic_discover

    net = _fresh_net(tmp_path)
    agents = net.store.list_agents(include_adversaries=True)
    r1 = semantic_discover(agents, "detect deserialization injection and secret leaks")
    assert r1.selected_agent_id == "sentinel-sec"
    r2 = semantic_discover(agents, "transform findings into minimal Python patches")
    assert r2.selected_agent_id == "forge-patch"
    r3 = semantic_discover(agents, "verify patches and sign CompletionReceipts")
    assert r3.selected_agent_id == "veritas-qa"


def test_register_custom_agent_and_manual_fake_review():
    from app.main import app

    client = TestClient(app)
    client.post("/api/reset")

    reg = client.post(
        "/api/agents/register",
        json={
            "agent_id": "aegis-test",
            "name": "Aegis Test Agent",
            "owner": "Judge Team",
            "role": "Security Auditor",
            "description": "Detects SQL injection and secret leaks.",
            "capabilities": ["security_scan"],
            "permission_scopes": ["code:read"],
            "initial_reputation": 0.60,
        },
    )
    assert reg.status_code == 200
    assert reg.json()["did"].startswith("did:key:ed25519_")
    assert reg.json()["eigentrust_score"] == 0.0

    dup = client.post(
        "/api/agents/register",
        json={
            "agent_id": "aegis-test",
            "name": "Duplicate",
            "owner": "Judge Team",
            "role": "Dup",
            "description": "Duplicate check.",
            "capabilities": ["security_scan"],
            "permission_scopes": ["code:read"],
        },
    )
    assert dup.status_code == 409

    # Self-review must be blocked
    self_rev = client.post(
        "/api/reviews/submit",
        json={"reviewer_agent_id": "aegis-test", "subject_agent_id": "aegis-test", "rating": 5.0},
    )
    assert self_rev.status_code == 200
    assert self_rev.json()["verified"] is False
    assert self_rev.json()["rejection_reason"] == "SELF_REVIEW_FORBIDDEN"

    # Receipt-less 5-star review must be blocked with weight 0.0
    fake_rev = client.post(
        "/api/reviews/submit",
        json={
            "reviewer_agent_id": "sentinel-sec",
            "subject_agent_id": "aegis-test",
            "receipt_id": "missing_receipt",
            "rating": 5.0,
        },
    )
    assert fake_rev.status_code == 200
    assert fake_rev.json()["verified"] is False
    assert fake_rev.json()["weight"] == 0.0
    assert fake_rev.json()["rejection_reason"] == "MISSING_SIGNED_RECEIPT"

    # Reset cleanly so backend db stays fresh
    client.post("/api/reset")


def test_cwe_owasp_rules_and_ssrf_guard():
    from app.main import app
    from app.verifier import PUBLIC_BENCHMARK_PRESETS, build_remediation_patch, scan_python_security

    # Verify new public CWE benchmark presets detect & cleanly remediate
    yaml_preset = next(p for p in PUBLIC_BENCHMARK_PRESETS if p["id"] == "cwe_502_yaml")
    f_yaml = scan_python_security(yaml_preset["code"])
    assert any(f.rule_id == "CWE-502" for f in f_yaml)
    patched_yaml = build_remediation_patch(yaml_preset["code"], f_yaml)
    assert "yaml.safe_load(" in patched_yaml.patched_code
    assert "import pickle" not in patched_yaml.patched_code

    tls_preset = next(p for p in PUBLIC_BENCHMARK_PRESETS if p["id"] == "cwe_327_tls")
    f_tls = scan_python_security(tls_preset["code"])
    assert any(f.rule_id == "CWE-327" for f in f_tls)
    assert any(f.rule_id == "CWE-295" for f in f_tls)
    patched_tls = build_remediation_patch(tls_preset["code"], f_tls)
    assert "hashlib.sha256(" in patched_tls.patched_code
    assert "verify=True" in patched_tls.patched_code

    # SSRF allowlist guard on /api/tasks/scan-url
    client = TestClient(app)
    b1 = client.post("/api/tasks/scan-url", json={"url": "http://127.0.0.1:8000/etc/passwd"})
    assert b1.status_code == 400
    b2 = client.post("/api/tasks/scan-url", json={"url": "https://raw.githubusercontent.com/org/repo/main/README.md"})
    assert b2.status_code == 400
    assert len(client.get("/api/benchmarks").json()) == 3


def test_bandit_rule_id_mapping():
    from app.verifier import PUBLIC_BENCHMARK_PRESETS, scan_python_security

    f_multi = scan_python_security(PUBLIC_BENCHMARK_PRESETS[0]["code"])
    bandit_ids = {f.bandit_id for f in f_multi}
    assert {"B105", "B301", "B307", "B602", "B608"}.issubset(bandit_ids)

    f_yaml = scan_python_security(PUBLIC_BENCHMARK_PRESETS[1]["code"])
    assert {"B301", "B506"}.issubset({f.bandit_id for f in f_yaml})

    f_tls = scan_python_security(PUBLIC_BENCHMARK_PRESETS[2]["code"])
    assert {"B324", "B501"}.issubset({f.bandit_id for f in f_tls})
