import React, { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft, ArrowUpRight, Pause, Play, ShieldOff, Zap } from "lucide-react";
import type { AgentProfile } from "../../types";
import { VolumetricParticles } from "./CinemaFX";
import { Orb3D, type OrbVariant } from "./Orb3D";
import { DunesFooter } from "./DunesFooter";

interface AgentSpec {
  id: string;
  name: string;
  numeral: string;
  subtitle: string;
  orb: OrbVariant;
  beamCss: string;
  aboutLeft: string;
  aboutRight: string;
  inputA: string;
  inputB: string;
  outputLabel: string;
  pillWordA: string;
  pillWordB: string;
  pillParagraph: string;
  scienceTabs: Array<{ id: string; title: string; body: string; diagramLeft: string; diagramRight: string }>;
  grid4: Array<{ title: string; text: string }>;
  ctaLabel: string;
}

const SPECS: Record<string, AgentSpec> = {
  "nexus-coord": {
    id: "nexus-coord",
    name: "Nexus",
    numeral: "1",
    subtitle: "Autonomous discovery & Ed25519 coordination anchor",
    orb: "pearl",
    beamCss: "linear-gradient(128deg, #100805 18%, #3c2112 52%, #a87544 82%, #f0d7a7 100%)",
    aboutLeft: "Nexus is the genesis trust anchor of AgentMesh — responsible for discovering eligible specialists autonomously by capability, permission scope, and EigenTrust-lite reputation.",
    aboutRight: "Every delegated handoff is wrapped in an Ed25519-signed envelope with unique nonce, timestamp skew checks, and strictly attenuated capability tokens.",
    inputA: "TASK INTENT MAP",
    inputB: "TRUST GRAPH VECTOR",
    outputLabel: "SIGNED DELEGATION",
    pillWordA: "Zero-Pick",
    pillWordB: "Discovery",
    pillParagraph: "Instead of hardcoding partner IDs or letting humans route manually, Nexus scores every active candidate using cosine semantic similarity and seed-anchored EigenTrust-lite.",
    scienceTabs: [
      { id: "01", title: "01 Semantic Partner Matching", body: "Matches natural-language intent against roles, capabilities, and descriptions without needing external LLM API keys.", diagramLeft: "Plain-English Query", diagramRight: "Top-K Eligible Candidates" },
      { id: "02", title: "02 Capability Attenuation", body: "Parent coordinators can only delegate a strict subset of scopes — privilege escalation raises immediately before handoff.", diagramLeft: "Parent [read, delegate]", diagramRight: "Child ⊆ [code:read]" },
      { id: "03", title: "03 Replay-Safe Envelopes", body: "Every outbound request carries a cryptographic nonce and bounded 300s timestamp window.", diagramLeft: "Ed25519 + Nonce", diagramRight: "Verified Handoff" },
    ],
    grid4: [
      { title: "No manual picking.", text: "Automatically filters out paused, quarantined, and low-trust agents." },
      { title: "Explainable routing.", text: "Logs exact inclusion and exclusion reasons for every candidate evaluated." },
      { title: "Seed-anchored trust.", text: "Isolated Sybil clusters receive zero incoming flow from Nexus." },
      { title: "Instant kill-switch.", text: "Operator emergency stop halts delegation before the very next step." },
    ],
    ctaLabel: "Run 3-Agent Collaboration",
  },
  "sentinel-sec": {
    id: "sentinel-sec",
    name: "Sentinel",
    numeral: "1",
    subtitle: "Deterministic Python AST & secret-leak security analyst",
    orb: "eclipse",
    beamCss: "linear-gradient(122deg, #0c0503 15%, #3d1c0d 50%, #9b5c34 80%, #ecc493 100%)",
    aboutLeft: "Sentinel inspects submitted Python modules via the real abstract syntax tree — eliminating whitespace tricks and fragile regex false negatives.",
    aboutRight: "It identifies arbitrary execution (eval/exec), unsafe pickle deserialization, shell=True command injection, SQL string formatting, and hardcoded secret literals.",
    inputA: "PYTHON AST TREE",
    inputB: "SECRET REGEX PASS",
    outputLabel: "CITED FINDINGS",
    pillWordA: "Line-Cited",
    pillWordB: "Precision",
    pillParagraph: "Every finding cites exact rule IDs, severity levels, line numbers, and source snippets so downstream patchers and independent QA verifiers can cross-check ground truth.",
    scienceTabs: [
      { id: "01", title: "01 Structural AST Walk", body: "Walks Call, JoinedStr, and BinOp nodes directly to catch eval, exec, pickle.loads, and SQL injection reliably.", diagramLeft: "ast.parse(source)", diagramRight: "Structured Rule Matches" },
      { id: "02", title: "02 Credential Hygiene", body: "Flags hardcoded api_key, secret, password, and token literals unless loaded via environment variables.", diagramLeft: "Literal Pattern Scan", diagramRight: "SEC-005 CRITICAL" },
      { id: "03", title: "03 Read-Only Scope", body: "Sentinel only receives an attenuated [code:read] token — it can never sign receipts or mutate patches.", diagramLeft: "Token [code:read]", diagramRight: "Least-Privilege Analysis" },
    ],
    grid4: [
      { title: "Zero API keys.", text: "Runs 100% deterministically in pure Python stdlib." },
      { title: "Verified line citations.", text: "Veritas checks 100% ground-truth recall before awarding trust." },
      { title: "Tamper-proof reports.", text: "Findings travel inside Ed25519-signed envelopes." },
      { title: "Spoof immune.", text: "Mallory's impersonation probes are rejected at the crypto boundary." },
    ],
    ctaLabel: "Run Live Security Scan",
  },
  "forge-patch": {
    id: "forge-patch",
    name: "Forge",
    numeral: "1",
    subtitle: "Minimal, verified Python security remediation architect",
    orb: "iris",
    beamCss: "linear-gradient(232deg, #0b0704 16%, #2f2620 48%, #8f6f4c 78%, #ebd5b0 100%)",
    aboutLeft: "Forge consumes Sentinel's cited findings and synthesizes clean, minimal remediation patches — removing unused unsafe imports like pickle and replacing vulnerable primitives.",
    aboutRight: "Every submission ships with an explicit fix summary, residual risk list, and concrete test checklist for independent verification.",
    inputA: "FINDINGS REPORT",
    inputB: "PATCH TRANSFORMS",
    outputLabel: "CLEAN PYTHON DIFF",
    pillWordA: "Clean-Cut",
    pillWordB: "Remediation",
    pillParagraph: "Forge converts eval to ast.literal_eval, pickle.loads to json.loads (dropping unused import pickle), forces shell=False, parameterizes SQL queries, and moves secrets to os.getenv.",
    scienceTabs: [
      { id: "01", title: "01 Parameterized Safety", body: "Rewrites dynamic SQL f-strings into safe '?' placeholders with tuple bindings.", diagramLeft: "f'SELECT ... {id}'", diagramRight: "'SELECT ... ?', (id,)" },
      { id: "02", title: "02 Import Hygiene", body: "Automatically removes unused import pickle and injects ast, json, and os imports only when required.", diagramLeft: "import pickle", diagramRight: "import ast / json / os" },
      { id: "03", title: "03 Independent QA Gate", body: "Forge earns zero reputation until Veritas confirms syntax validity and vulnerability reduction.", diagramLeft: "Patched Artifact", diagramRight: "CompletionReceipt" },
    ],
    grid4: [
      { title: "Minimal edits.", text: "Patches only flagged lines without rewriting business logic." },
      { title: "Unified diff ready.", text: "Inspect every deleted red and added green line live." },
      { title: "Checklist included.", text: "Supplies actionable runtime tests for human reviewers." },
      { title: "Beats bad actors.", text: "Auto-selected by discovery once shoddy-coder is quarantined." },
    ],
    ctaLabel: "Generate Live Patch",
  },
  "veritas-qa": {
    id: "veritas-qa",
    name: "Veritas",
    numeral: "1",
    subtitle: "Independent QA verifier & cryptographic receipt signer",
    orb: "sage",
    beamCss: "linear-gradient(132deg, #070d0b 16%, #1f332c 48%, #7d9e90 80%, #dfeee6 100%)",
    aboutLeft: "Veritas never trusts a contractor's claim that code is '100% fixed'. It independently re-runs AST syntax parsing and security scans against ground truth.",
    aboutRight: "Only when every check passes does Veritas sign an Ed25519 CompletionReceipt — the cryptographic ticket required for any peer review to carry weight in EigenTrust-lite.",
    inputA: "GROUND-TRUTH SCAN",
    inputB: "SUBMITTED ARTIFACT",
    outputLabel: "SIGNED RECEIPT",
    pillWordA: "Zero-Trust",
    pillWordB: "Verification",
    pillParagraph: "Separating work execution from independent verification destroys the Bad Work attack: deceptive outputs fail deterministic checks, lose -0.35 trust, and enter quarantine immediately.",
    scienceTabs: [
      { id: "01", title: "01 Four Deterministic Gates", body: "Validates finding recall, Python AST syntax validity, reduced finding count, and test checklist presence.", diagramLeft: "Original vs Patch", diagramRight: "4/4 QA Verdict" },
      { id: "02", title: "02 Signed CompletionReceipt", body: "Binds task_id, worker_did, artifact SHA-256, checks, and Veritas's Ed25519 signature.", diagramLeft: "Artifact Hash", diagramRight: "Ed25519 Receipt" },
      { id: "03", title: "03 Automatic Slashing", body: "Bad work triggers immediate -0.35 reputation slash, strike increment, and QUARANTINED status.", diagramLeft: "QA Failed (1/4)", diagramRight: "0.50 → 0.15 QUARANTINED" },
    ],
    grid4: [
      { title: "Never trusts prose.", text: "Checks real AST parse & rules instead of 'trust me' summaries." },
      { title: "Receipt-gated reviews.", text: "Kills fake 5-star reviews missing a trusted verifier signature." },
      { title: "SHA-256 audited.", text: "Every pass, fail, and slash appends to the tamper-evident ledger." },
      { title: "Pre-trusted anchor.", text: "Seeds EigenTrust-lite global trust propagation." },
    ],
    ctaLabel: "Verify Ledger Integrity",
  },
  "mallory-rogue": {
    id: "mallory-rogue",
    name: "RedTeam",
    numeral: "X",
    subtitle: "Adversarial sandbox running live impersonation, Sybil & bad-work attacks",
    orb: "crimson",
    beamCss: "linear-gradient(125deg, #0c0406 16%, #3f1018 50%, #9b2d38 82%, #f0b2b4 100%)",
    aboutLeft: "RedTeam Lab houses the real adversaries judges can run themselves: Mallory (impersonation), five Sybil sockpuppets (fake reviews), and Shoddy Coder (bad work).",
    aboutRight: "Every probe genuinely exercises the production Ed25519 verifier, EigenTrust-lite power iteration, and AST QA gates — reporting honest limitations alongside every verdict.",
    inputA: "FORGED ENVELOPES",
    inputB: "SYBIL COLLUSION RING",
    outputLabel: "DEFENDED VERDICT",
    pillWordA: "Honest",
    pillWordB: "Adversarial QA",
    pillParagraph: "Following Dumroo's honesty rule, AgentMesh never mocks attack passes or hides edge cases. Every attack discloses what could still break in production if key files or anchors are compromised.",
    scienceTabs: [
      { id: "01", title: "01 Impersonation Suite", body: "Runs 5 probes: DID spoofing, payload tampering, nonce replay, stale timestamp, and scope escalation.", diagramLeft: "Mallory Spoof", diagramRight: "5/5 BLOCKED" },
      { id: "02", title: "02 Sybil Review Ring", body: "Floods 26 fake 5★ reviews across 5 sockpuppets. Naive average reads 5.00; EigenTrust holds at 0.0000.", diagramLeft: "26 Fake 5★ Reviews", diagramRight: "EigenTrust = 0.0000" },
      { id: "03", title: "03 Bad Work Contractor", body: "Submits vulnerable code with syntax break claiming '100% resolved'. Slashed 0.50 → 0.15 and quarantined.", diagramLeft: "Fake Patch", diagramRight: "QUARANTINED" },
    ],
    grid4: [
      { title: "One-click runnable.", text: "Judges run all 3 attacks via UI or scripts/run_attacks.py." },
      { title: "Zero mocked passes.", text: "Hits real crypto, trust, discovery, and QA modules." },
      { title: "Side-by-side proof.", text: "Shows naive 5.00 failure directly next to EigenTrust 0.0000." },
      { title: "Honest limitations.", text: "Documents residual key-theft & anchor-compromise risks." },
    ],
    ctaLabel: "Launch All 3 Attacks",
  },
};

interface Props {
  agentId: string;
  agent: AgentProfile | undefined;
  onBack: () => void;
  onPrimaryAction: (agentId: string) => void;
  onControl: (agentId: string, action: "pause" | "resume" | "quarantine" | "revoke") => Promise<void>;
  onRunAllAttacks: () => void;
}

export const AgentDetailPage: React.FC<Props> = ({
  agentId,
  agent,
  onBack,
  onPrimaryAction,
  onControl,
  onRunAllAttacks,
}) => {
  const spec = SPECS[agentId] ?? SPECS["sentinel-sec"];
  const [sciIdx, setSciIdx] = useState(0);
  const activeSci = spec.scienceTabs[sciIdx];
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const capsuleScale = useTransform(scrollYProgress, [0, 0.9], [1, 1.24]);
  const capsuleRadius = useTransform(scrollYProgress, [0, 0.9], [999, 28]);
  const orbY = useTransform(scrollYProgress, [0, 1], [0, -28]);

  return (
    <div style={{ paddingTop: 10 }}>
      {/* 1. Dedicated Model Hero Plate (exact Fable 2 / Falcon scroll-expand capsule!) */}
      <section ref={heroRef} className="hero-wrap">
        <div
          className="model-hero-plate glass-rim"
          style={{ background: spec.beamCss }}
        >
          <div
            className={`volumetric-beam ${spec.id === "forge-patch" ? "volumetric-beam-left" : ""}`}
            aria-hidden="true"
          />
          <VolumetricParticles
            count={40}
            tint={
              spec.orb === "crimson"
                ? "crimson"
                : spec.orb === "sage" || spec.orb === "iris"
                ? "sage"
                : spec.orb === "eclipse"
                ? "bronze"
                : "champagne"
            }
            opacity={0.56}
          />
          <button type="button" className="model-back-btn btn-frosted" onClick={onBack}>
            <ArrowLeft size={14} /> All Agents
          </button>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}
          >
            <motion.div style={{ y: orbY }} className="model-title-lockup">
              <Orb3D variant={spec.orb} size={118} speed={0.85} />
              <h1 className="model-huge-wordmark">
                {spec.name}
                <span className="model-numeral">{spec.numeral}</span>
              </h1>
            </motion.div>

            <p className="model-hero-sub">{spec.subtitle}</p>

            {/* Centered Pitch-Black Stadium Capsule + Concentric Wireframe Rings + Planar Floor Reflection */}
            <div className="planar-reflect-wrap">
              <motion.div
                className="model-capsule dot-matrix glass-rim"
                style={{ scale: capsuleScale, borderRadius: capsuleRadius }}
              >
                <div className="capsule-orbit">
                  <div className="capsule-ring" style={{ width: 178, height: 178 }} />
                  <div className="capsule-ring capsule-ring-2" style={{ width: 204, height: 204 }} />
                  <Orb3D variant={spec.orb} size={136} speed={1.15} shadow />
                </div>
              </motion.div>
              <div className="planar-reflect" aria-hidden="true" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. About Two-Column Editorial Statement */}
      <section className="band" style={{ textAlign: "center" }}>
        <h2 className="band-h2 grad-ivory" style={{ marginBottom: 32 }}>
          About {spec.name} {spec.numeral}
        </h2>
        <div className="two-col" style={{ maxWidth: 900, margin: "0 auto", textAlign: "left", gap: 40, color: "rgba(245,243,238,0.72)", fontSize: 15, lineHeight: 1.65 }}>
          <p style={{ margin: 0 }}>{spec.aboutLeft}</p>
          <p style={{ margin: 0 }}>{spec.aboutRight}</p>
        </div>
      </section>

      {/* 3. Architecture Diagram Card (Fable ALPHA + COLOR -> RGBA OUTPUT mirror) */}
      <section className="band">
        <div className="arch-card dot-matrix glass-rim">
          <div className="arch-col">
            <div className="arch-box">
              <span className="mono dim" style={{ fontSize: 10 }}>{spec.inputA} •</span>
              <div style={{ marginTop: 10 }}><Orb3D variant={spec.orb} size={62} speed={0.6} interactive={false} /></div>
            </div>
            <div className="arch-box">
              <span className="mono dim" style={{ fontSize: 10 }}>{spec.inputB} •</span>
              <div style={{ marginTop: 10 }}><Orb3D variant="pearl" size={62} speed={0.5} interactive={false} /></div>
            </div>
          </div>
          <svg className="arch-wires" viewBox="0 0 260 220" preserveAspectRatio="none">
            <path d="M 0 55 C 120 55, 130 110, 260 110" fill="none" stroke="rgba(216,179,124,0.55)" strokeWidth="1.5" />
            <path d="M 0 165 C 120 165, 130 110, 260 110" fill="none" stroke="rgba(188,212,203,0.48)" strokeWidth="1.5" />
          </svg>
          <div className="arch-out">
            <Orb3D variant={spec.orb} size={170} speed={1.05} />
            <div className="mono" style={{ fontSize: 11, letterSpacing: "0.1em", color: "#f3ebbf", marginTop: 12 }}>
              • {spec.outputLabel}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Cinema-Grade [gradient pill] Statement Card */}
      <section className="band">
        <div className="pill-statement-card glass-rim">
          <h3 className="pill-statement-h3">
            {spec.pillWordA}
            <span className="inline-metal-pill" />
            {spec.pillWordB}
          </h3>
          <p className="pill-statement-p">{spec.pillParagraph}</p>
        </div>
      </section>

      {/* 5. THE SCIENCE OF TRUST — 3-Tab Volumetric Interactive Card */}
      <section className="band">
        <div className="science-card glass-rim" style={{ background: spec.beamCss }}>
          <div className="science-scrim" />
          <div className="science-grid">
            <div>
              <div className="mono" style={{ fontSize: 11, letterSpacing: "0.14em", color: "rgba(245,243,238,0.68)", marginBottom: 22 }}>
                THE SCIENCE OF TRUST
              </div>
              <div className="stack" style={{ gap: 10 }}>
                {spec.scienceTabs.map((t, i) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`science-tab ${i === sciIdx ? "active" : ""}`}
                    onClick={() => setSciIdx(i)}
                  >
                    <div style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 500 }}>
                      {t.title.replace(/^\d+\s+/, "")}
                      <span className="sup-num">{t.id}</span>
                    </div>
                    {i === sciIdx && (
                      <div style={{ fontSize: 13, color: "rgba(245,243,238,0.72)", marginTop: 6, lineHeight: 1.5 }}>{t.body}</div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="science-diagram glass-rim">
              <div className="mono dim" style={{ fontSize: 10, letterSpacing: "0.1em" }}>LIVE MECHANISM · STEP {activeSci.id}</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 22, margin: "28px 0" }}>
                <div className="sci-node mono">{activeSci.diagramLeft}</div>
                <div className="sci-line" />
                <Orb3D variant={spec.orb} size={92} speed={1.1} />
                <div className="sci-line" />
                <div className="sci-node sci-node-hi mono">{activeSci.diagramRight}</div>
              </div>
              <button type="button" className="btn-white" onClick={() => onPrimaryAction(spec.id)}>
                {spec.ctaLabel} <ArrowUpRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Forge-style 2x2 Hairline Crosshair Grid */}
      <section className="band">
        <div className="crosshair-grid">
          {spec.grid4.map((g, i) => (
            <div key={i} className="crosshair-cell">
              <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 500, color: "#f5f3ee" }}>{g.title}</div>
              <p style={{ margin: "10px 0 0", color: "var(--text-muted)", fontSize: 14, lineHeight: 1.55 }}>{g.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Live Signed A2A Agent Card & Human Control */}
      {agent && (
        <section className="band">
          <div className="gallery-frame glass-rim">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 18 }}>
              <div>
                <div className="mono dim" style={{ fontSize: 10.5, letterSpacing: "0.1em" }}>LIVE SIGNED A2A AGENT CARD</div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 600, color: "#fff" }}>
                  {agent.name} · <span className="mono" style={{ fontSize: 13, color: "#f3ebbf" }}>{agent.status}</span>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {agent.status === "ACTIVE" ? (
                  <button className="btn btn-amber btn-sm" onClick={() => onControl(agent.agent_id, "pause")}>
                    <Pause size={12} /> Pause
                  </button>
                ) : (
                  <button className="btn btn-emerald btn-sm" onClick={() => onControl(agent.agent_id, "resume")}>
                    <Play size={12} /> Resume
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => onControl(agent.agent_id, "quarantine")}>
                  <ShieldOff size={12} /> Quarantine
                </button>
                <button className="btn-white" style={{ padding: "6px 14px", fontSize: 12 }} onClick={() => onPrimaryAction(spec.id)}>
                  <Zap size={12} /> {spec.ctaLabel}
                </button>
              </div>
            </div>

            <div className="kv-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
              <div className="metric-box">
                <div className="metric-label">Owner</div>
                <div style={{ fontWeight: 600, marginTop: 4 }}>{agent.owner}</div>
              </div>
              <div className="metric-box">
                <div className="metric-label">Discovery Rep</div>
                <div className="metric-val">{agent.reputation_score.toFixed(2)}</div>
              </div>
              <div className="metric-box">
                <div className="metric-label">EigenTrust-lite</div>
                <div className="metric-val" style={{ color: agent.eigentrust_score > 0 ? "#f3ebbf" : "#a3a09a" }}>
                  {agent.eigentrust_score.toFixed(4)}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">Tasks ✓ / ✗ · Strikes</div>
                <div className="metric-val">{agent.tasks_completed} / {agent.tasks_failed} · {agent.strikes}</div>
              </div>
            </div>
            <div className="metric-box" style={{ marginTop: 12 }}>
              <div className="metric-label">Ed25519 did:key</div>
              <div className="mono" style={{ fontSize: 11, color: "#f3ebbf", marginTop: 4, wordBreak: "break-all" }}>{agent.did}</div>
            </div>
          </div>
        </section>
      )}

      <DunesFooter onRunAllAttacks={onRunAllAttacks} />
    </div>
  );
};
