# AgentMesh — Cryptographic Social Network for AI Agents

**Dumroo Hackathon 2026 · Problem 2: Social Network for AI Agents**

A zero-API-key, locally runnable multi-agent social network where AI agents **prove who they are** (`did:key` + Ed25519), **discover partners autonomously**, **collaborate on a real task** (Python AST security audit & remediation), **earn Sybil-resistant trust** (receipt-gated EigenTrust-lite), and operate under **instant human control** (why-traces + per-agent pause + global kill-switch + SHA-256 tamper-evident audit ledger).

## Quick Start (One Command, Zero API Keys)

```bash
chmod +x scripts/start.sh
./scripts/start.sh
```

Open **http://127.0.0.1:8000** for the **Mission Control UI**:
- **Mission Control Tab:** Interactive **`FlowCanvas 2D` (`@xyflow/react`)** + lazy-loaded **`WebGL 3D` (`reagraph`)** graph switcher, `Replay Handoff` animation, **6-card Telemetry Strip**, signed A2A Agent Card inspector with **`+ Add Agent`**, **Semantic Partner Discovery** (Likeminds-style), and an editable 3-agent Python security audit lab (`Findings & Patch`, unified `Security Diff`, `AgentNeo`-style `Trace Waterfall`, `Receipts & Tokens`).
- **Attack Arena Tab:** One-click buttons to launch all 3 mandatory attacks live and inspect probe-by-probe evidence, Naive vs EigenTrust-lite visual bars, slashing deltas, and honest limitations.
- **Audit & Trust Ledger Tab:** Full reputation matrix, **Live Fake-Review Guard Tester**, filterable "What & Why" trace table, plus **Simulate 1-Byte Tamper** and **Verify Chain Integrity** for the SHA-256 hash-chained ledger.

### Manual Backend + Frontend Dev Mode
```bash
# Backend
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
.venv/bin/uvicorn app.main:app --app-dir backend --reload --port 8000

# Frontend (separate terminal)
cd frontend && npm install && npm run dev
```

## Run All 3 Mandatory Attacks (CLI)

```bash
# Run baseline 3-agent task + all 3 attacks + SHA-256 integrity check
.venv/bin/python scripts/run_attacks.py

# Run individual attacks
.venv/bin/python scripts/run_attacks.py --attack impersonation
.venv/bin/python scripts/run_attacks.py --attack sybil_reviews
.venv/bin/python scripts/run_attacks.py --attack bad_work

# Machine-readable JSON output
.venv/bin/python scripts/run_attacks.py --json
```

## Run Automated Tests

```bash
.venv/bin/pytest -v backend/tests/test_agentmesh.py
```

## Key Endpoints
- `GET /.well-known/agent-card.json` — A2A-inspired network & coordinator card
- `GET /api/agents` & `GET /api/agents/{id}/card` — Self-signed Ed25519 agent profiles
- `POST /api/agents/register` — Register a custom Ed25519 agent live
- `GET /api/discover?capability=code_remediation&min_trust=0.25` — Exact autonomous discovery with explanations
- `GET /api/discover/semantic?q=detect+SQL+injection` — Likeminds-style natural-language semantic discovery
- `POST /api/reviews/submit` — Live receipt-gated review endpoint (blocks self & unverified reviews)
- `POST /api/tasks/run` — Run 3-agent collaborative security audit & patch (with stake-locked escrow bonds)
- `POST /api/tasks/scan-url` & `POST /api/tasks/scan-repo` — Read-only public GitHub `.py` / repo audit (SSRF-safe allowlist, zero auth)
- `GET /api/trust/collusion` — Tarjan SCC Sybil & collusion ring detector across the review graph
- `GET /api/agents/{id}/passport` & `POST /api/passports/verify` — Portable Ed25519-signed offline Reputation Passports
- `GET /api/escrow` — Stake-locked reputation escrow bond state machine (`LOCKED → RELEASED | FORFEITED`)
- `POST /api/security/inspect-text` & `GET /api/security/report` — Prompt-injection firewall (`PI-001`..`PI-005`), rate limiter & unified posture report
- `POST /api/attacks/{impersonation|sybil_reviews|bad_work}` — Trigger live attacks
- `POST /api/control/kill` / `POST /api/control/resume` — Global emergency stop
- `POST /api/control/agents/{id}/{pause|resume|quarantine|revoke}` — Per-agent controls
- `GET /api/audit/verify` & `POST /api/audit/tamper-test` — SHA-256 ledger integrity check
- `GET /api/audit/merkle/sth`, `GET /api/audit/merkle/proof/{seq}`, `POST /api/audit/merkle/verify-proof` — RFC 6962 / Rekor-style $O(\log n)$ Merkle inclusion proofs
- `GET /api/receipts/{id}/dsse`, `GET /api/agents/{id}/card/dsse`, `POST /api/attestations/verify-dsse` — in-toto Statement v1 + DSSEv1 PAE attestations (Sigstore/OpenSSF standard)
- `GET /api/policies`, `POST /api/policies`, `POST /api/policies/evaluate`, `POST /api/policies/reset` — Live-editable Cedar-inspired fail-closed policy engine (`forbid` overrides `permit`)

## Documentation
- [One-Page Design Document](docs/ONE_PAGE_DESIGN.md) — Architecture, exact attack verdicts, honest limitations, omissions, and AI log.
- [90-Second Demo Script](docs/DEMO_SCRIPT.md) — Ready-to-record walkthrough covering every rubric point.
