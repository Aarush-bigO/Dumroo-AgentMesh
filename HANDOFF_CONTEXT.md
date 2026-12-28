# Dumroo Hackathon 2026 — AgentMesh Handoff Context

> Read this file completely before taking any action. Everything needed to build a winning, Top-10-worthy submission for **Problem 2: Social Network for AI Agents** is captured here.

## 1. Hackathon Logistics & Deadlines (EXACT)
- **Event:** Dumroo.ai Hackathon 2026 (Online · 24 hrs)
- **Registration:** Confirmed (`8b0020b4-049c-4484-8ae3-9e7ec76fa8bf`)
- **Portal:** https://dumroo.ai/hackathon/#s6
- **Start (Kickoff):** **27 Dec 2026, 7:00 PM IST**
- **Code Freeze (20h):** **28 Dec 2026, 3:00 PM IST**
- **Final Deadline (24h):** **28 Dec 2026, 7:00 PM IST**
- **Prize:** **Top 10 each get a direct internship opportunity at Dumroo.**
- **Final Round:** Finalists explain their code and make a **small live change** during a **15-minute live call**.
  - Therefore: KEEP CODE CLEAN, MODULAR, ORIGINAL, AND EASY TO EXPLAIN.

## 2. Official Problem 2 Brief (Social Network for AI Agents)
Original PDF saved in `_references/Dumroo-Hackathon-2-AI-Agent-Network.pdf` (gitignored).

### Core Requirements (5 Pillars)
1. **Agent Profiles:** Show what each agent can do (capabilities), who owns it, and what it is allowed to do (permission scopes).
2. **Discovery:** Let an agent find the right partner for a task automatically **without a person choosing for it**.
3. **Teamwork:** Have **3 agents complete 1 real task together** (pick any real, compelling task).
4. **Trust / Reputation:** Design a way for agents to gain and lose reputation. Simple score is enough, **explain why it is hard to cheat**.
5. **Human Control:** Let people see **what agents did and why**, and **stop them at any time** (instant pause / kill-switch).

### Three Mandatory Runnable Attacks
Every entry faces the exact same three attacks — build each so judges can **run it themselves** (both CLI and UI buttons!):
| Attack | What the Bad Agent Does | Our Winning Defense |
|---|---|---|
| **Impersonation** | Pretends to be another agent to use its identity or reputation | **Real Ed25519 cryptographic signatures (`did:key`) + nonce + timestamp replay protection** (rejects forged/replayed requests immediately) |
| **Fake Reviews (Sybil)** | Uses extra accounts to give itself good reviews | **Task-escrow signed completion receipts + EigenTrust-lite graph weighting** (unverified reviews & colluding Sybil clusters get weight `0`) |
| **Bad Work** | Accepts a task, then returns wrong or poor work as if it were done | **Independent deterministic Verifier / QA checks** before reputation gain + **automatic slashing & quarantine** on bad output |

*Honesty rule:* If any attack partially gets through, report it honestly and explain why. An honest failure scores better than a hidden one.

### Bonus Feature (Tie-Breaker)
- **Tamper-evident SHA-256 Hash-Chained Audit Ledger** (certificate-transparency style log of every handshake, task delegation, verification, review, slash, and kill-switch event) — plus live `Verify Integrity` button!
- Optional second bonus: **Capability-Scoped Attenuation Tokens** (parent agent can delegate a narrower subset of permissions, never wider).

### Judging Rubric (100 Points)
- Agent teamwork and discovery: **25**
- Trust and safety, including the 3 attacks: **25**
- Code quality: **20**
- Original thinking (with or without bonus): **15**
- Demo and explanation, including the AI log: **15**

### Mandatory Deliverables
1. **Working code + setup instructions** (including exact commands to run all 3 attacks; **ZERO API keys required** for core crypto/discovery/teamwork/attacks demo!).
2. **Short demo** showing 3 agents collaborating + all 3 attacks surviving live.
3. **One-page design document** covering:
   - System design & architecture
   - Exact result of each attack (what was tried, how network responded, reputation impact)
   - What we left out and why
   - **AI log:** what we used AI for, what it got wrong, and what we changed or rejected
4. **Rules:** Test accounts and made-up data only. No real people, no real money, no public posting. **Never commit passwords or API keys.**

## 3. Cloned Global Reference Repos (`_references/` — GITIGNORED)
All 6 repos are shallow-cloned strictly for architecture/UI inspiration. **DO NOT commit or copy-paste whole repos into our submission code.**
- `_references/PygenTrust` (140 KB) — Pure Python **EigenTrust** reference
- `_references/awesome-erc8004` (732 KB) — ERC-8004 registries + Sybil-resistant reputation patterns
- `_references/general-contractor-agent-demo` (7.6 MB) — FastAPI + React multi-agent handoff architecture
- `_references/lattice` (20 MB) — Next.js `FlowCanvas` interactive agent node graph UI
- `_references/AgentNeo` (30 MB) — Execution trace / observability dashboard ("what & why")
- `_references/retrust` (50 MB) — Subjective logic & PageRank-style Sybil control

Also inspired by:
- **Likeminds** (Agno Global Agent Hackathon $5,000 Grand Prize Winner) — dynamic interactive agent social graph discovery
- **A2A Protocol** (`/.well-known/agent-card.json` + RFC 9421 Ed25519 signing)
- **everything-claude-code / ECC** (Anthropic x Forum Ventures 1st Place) — clean Planner -> Builder -> Verifier orchestration

## 4. Recommended Clean Architecture (`AgentMesh`)
```
Dumroo-AgentMesh/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI REST + WebSocket event stream
│   │   ├── crypto.py        # Ed25519 keygen, canonical JSON signing, replay nonce guard
│   │   ├── models.py        # Pydantic schemas (AgentCard, Task, Receipt, AuditEvent)
│   │   ├── store.py         # SQLite persistence + SHA-256 hash-chained audit ledger
│   │   ├── discovery.py     # Autonomous capability + scope + min-trust partner matching
│   │   ├── trust.py         # EigenTrust-lite + receipt-gated Sybil-resistant scoring
│   │   ├── verifier.py      # Deterministic QA checks & reputation slashing
│   │   ├── orchestrator.py  # 3-agent collaborative pipeline (Planner -> Researcher -> Builder -> Verifier)
│   │   ├── attacks.py       # 3 reproducible attacks (impersonation, sybil_reviews, bad_work)
│   │   └── control.py       # Human pause / resume / kill-switch per agent or globally
│   ├── requirements.txt
│   └── tests/
│       └── test_agentmesh.py
├── frontend/                # Clean dark-mode Mission Control (Next.js/React + interactive SVG/graph)
│   └── (Live Graph + Agent Inspector + WHY Audit Trace + Attack Arena + Kill-Switch)
├── scripts/
│   └── run_attacks.py       # One-command CLI runner printing crisp attack verdicts
├── docs/
│   └── ONE_PAGE_DESIGN.md   # Design, attack outcomes, omissions, honest AI log
├── README.md
└── .gitignore               # Ignores _references/, .venv/, node_modules/, *.db, .env
```

## 5. Rules for the Next Agent Session
- Keep UI crisp, dark, luxury atelier aesthetic (inspired by `lattice` + `AgentNeo` — clean typography, zero clutter, zero permanently-stuck popovers!).
- **Zero fake metrics or mock attack passes.** Every attack must genuinely try to break the network and go through the real crypto/trust/verifier code paths.
- Keep **no external API key required** for the core runnable experience (deterministic local agent execution, optional LLM plug-in later).
- Write clean `pytest` tests verifying all 3 attacks + hash-chain tamper detection + kill-switch halting.
- **Never** push to GitHub, leak secrets, or click final Submit without Aarush's explicit confirmation.
