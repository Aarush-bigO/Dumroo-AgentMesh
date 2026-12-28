import React, { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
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

  // 1. Full-viewport scroll-expanding stadium capsule (38vw x 34vh pill -> 96vw x 76vh cinema viewport)
  const heroTrackRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroTrackRef,
    offset: ["start start", "end end"],
  });
  const capsuleWidth = useTransform(heroScroll, [0, 0.72], ["42vw", "96vw"]);
  const capsuleHeight = useTransform(heroScroll, [0, 0.72], ["34vh", "76vh"]);
  const capsuleRadius = useTransform(heroScroll, [0, 0.72], [220, 24]);
  const orbScale = useTransform(heroScroll, [0, 0.72], [0.95, 1.38]);
  const orbX = useTransform(heroScroll, [0.08, 0.58], ["0vw", "20vw"]);
  const calloutOpacity = useTransform(heroScroll, [0.12, 0.45], [0, 1]);
  const calloutX = useTransform(heroScroll, [0.12, 0.45], [-28, 0]);
  const titleOpacity = useTransform(heroScroll, [0, 0.45], [1, 0.15]);
  const titleY = useTransform(heroScroll, [0, 0.45], [0, -48]);

  // 2. Sticky scroll-scrubbed "THE SCIENCE OF TRUST" (01 -> 02 -> 03)
  const sciTrackRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: sciScroll } = useScroll({
    target: sciTrackRef,
    offset: ["start start", "end end"],
  });
  useMotionValueEvent(sciScroll, "change", (v) => {
    if (v <= 0.02 || v >= 0.99) return;
    const next = Math.min(2, Math.floor(v * 3));
    setSciIdx(next);
  });

  const [outTop, outBottom] = spec.outputLabel.includes(" ")
    ? [spec.outputLabel.split(" ").slice(0, -1).join(" "), spec.outputLabel.split(" ").slice(-1)[0]]
    : [spec.outputLabel, "OUTPUT"];

  return (
    <div style={{ paddingTop: 10 }}>
      {/* 1. Dedicated Model Hero + Full-Screen Scroll-Expanding Stadium Capsule */}
      <section ref={heroTrackRef} className="agent-hero-expand-track">
        <div className="agent-hero-sticky-stage">
          {/* Diagonal volumetric beam hero plate behind header */}
          <div className="model-hero-backdrop glass-rim" style={{ background: spec.beamCss }}>
            <div
              className={`volumetric-beam ${spec.id === "forge-patch" ? "volumetric-beam-left" : ""}`}
              aria-hidden="true"
            />
            <VolumetricParticles
              count={38}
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
              className="model-hero-header"
              style={{ opacity: titleOpacity, y: titleY }}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="model-title-lockup">
                <Orb3D variant={spec.orb} size={114} speed={0.85} />
                <h1 className="model-huge-wordmark">
                  {spec.name}
                  <span className="model-numeral">{spec.numeral}</span>
                </h1>
              </div>
              <p className="model-hero-sub">{spec.subtitle}</p>
            </motion.div>
          </div>

          {/* Protruding Scroll-Expanding Stadium Capsule -> Full-Screen Cinema Viewport */}
          <div className="capsule-expand-anchor">
            <motion.div
              className="model-capsule-expand dot-matrix glass-rim"
              style={{
                width: capsuleWidth,
                height: capsuleHeight,
                borderRadius: capsuleRadius,
              }}
            >
              {/* Left live architectural callouts fade in as capsule expands */}
              <motion.div
                className="capsule-callout-left"
                style={{ opacity: calloutOpacity, x: calloutX }}
              >
                <span className="mono" style={{ fontSize: 10.5, letterSpacing: "0.12em", color: "#e8c6b8" }}>
                  LIVE VERIFIED TELEMETRY
                </span>
                <h3 style={{ margin: "10px 0 8px", fontFamily: "var(--font-display)", fontSize: "clamp(1.4rem, 2.4vw, 2.1rem)", fontWeight: 500, color: "#fff", lineHeight: 1.12 }}>
                  {spec.pillWordA} {spec.pillWordB}
                </h3>
                <p style={{ margin: 0, fontSize: 13.5, color: "rgba(245,243,238,0.68)", lineHeight: 1.6, maxWidth: 380 }}>
                  {spec.aboutLeft}
                </p>
                {agent && (
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}>
                    <span className="pill pill-emerald">REP {agent.reputation_score.toFixed(2)}</span>
                    <span className="pill">EIGENTRUST {agent.eigentrust_score.toFixed(4)}</span>
                    <span className="pill">{agent.status}</span>
                  </div>
                )}
              </motion.div>

              {/* Centered at 0% scroll -> glides right & scales up as capsule expands to full viewport */}
              <motion.div className="capsule-orbit" style={{ scale: orbScale, x: orbX }}>
                <div className="capsule-ring" style={{ width: 196, height: 196 }} />
                <div className="capsule-ring capsule-ring-2" style={{ width: 228, height: 228 }} />
                <Orb3D variant={spec.orb} size={146} speed={1.1} shadow />
              </motion.div>
            </motion.div>
          </div>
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

      {/* 3. Architecture Diagram Card (2-into-1 silver + champagne Bezier S-curves -> stacked output) */}
      <section className="band">
        <div className="arch-card dot-matrix glass-rim">
          <div className="arch-col">
            <div className="arch-box">
              <span className="mono dim" style={{ fontSize: 10.5, letterSpacing: "0.08em" }}>{spec.inputA} •</span>
              <div style={{ marginTop: 10 }}><Orb3D variant={spec.orb} size={64} speed={0.6} interactive={false} /></div>
            </div>
            <div className="arch-box">
              <span className="mono dim" style={{ fontSize: 10.5, letterSpacing: "0.08em" }}>{spec.inputB} •</span>
              <div style={{ marginTop: 10 }}><Orb3D variant="pearl" size={64} speed={0.5} interactive={false} /></div>
            </div>
          </div>
          <svg className="arch-wires" viewBox="0 0 260 220" preserveAspectRatio="none">
            <defs>
              <linearGradient id="archSilver" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.52)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.14)" />
              </linearGradient>
              <linearGradient id="archChampagne" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(225,190,155,0.72)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.14)" />
              </linearGradient>
            </defs>
            <path d="M 0 55 C 120 55, 130 110, 260 110" fill="none" stroke="url(#archSilver)" strokeWidth="1.3" />
            <path d="M 0 165 C 120 165, 130 110, 260 110" fill="none" stroke="url(#archChampagne)" strokeWidth="1.3" />
          </svg>
          <div className="arch-out">
            <Orb3D variant={spec.orb} size={178} speed={1.05} />
            <div style={{ marginTop: 14, textAlign: "center", lineHeight: 1.02 }}>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 500, color: "#f5f5f5", letterSpacing: "-0.02em" }}>
                {outTop}
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 500, color: "rgba(245,245,245,0.42)", letterSpacing: "-0.02em" }}>
                {outBottom}
              </div>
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

      {/* 5. THE SCIENCE OF TRUST — Sticky Scroll-Driven 01 -> 02 -> 03 Volumetric Card */}
      <section ref={sciTrackRef} className="science-scroll-track">
        <div className="science-sticky-stage">
          <div className="band" style={{ paddingTop: 0 }}>
            <div className="science-card glass-rim" style={{ background: spec.beamCss }}>
              <div className="science-scrim" />
              <div className="science-grid">
                <div>
                  <div className="mono" style={{ fontSize: 11.5, letterSpacing: "0.14em", color: "rgba(245,243,238,0.68)", marginBottom: 24 }}>
                    THE SCIENCE OF TRUST
                  </div>
                  <div className="stack" style={{ gap: 10 }}>
                    {spec.scienceTabs.map((t, i) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`science-tab science-tab-xl ${i === sciIdx ? "active" : ""}`}
                        onClick={() => setSciIdx(i)}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
                          <span style={{ fontFamily: "var(--font-display)", fontSize: "clamp(1.2rem, 1.9vw, 1.6rem)", fontWeight: 500 }}>
                            {t.title.replace(/^\d+\s+/, "")}
                          </span>
                          <span className="mono" style={{ fontSize: 13, opacity: i === sciIdx ? 0.95 : 0.35 }}>{t.id}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stack" style={{ gap: 18 }}>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSci.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                      className="science-diagram glass-rim"
                    >
                      <div className="mono dim" style={{ fontSize: 10, letterSpacing: "0.1em" }}>LIVE MECHANISM · STEP {activeSci.id}</div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 22, margin: "28px 0" }}>
                        <div className="sci-node mono">{activeSci.diagramLeft}</div>
                        <div className="sci-line" />
                        <Orb3D variant={spec.orb} size={96} speed={1.1} />
                        <div className="sci-line" />
                        <div className="sci-node sci-node-hi mono">{activeSci.diagramRight}</div>
                      </div>
                      <button type="button" className="btn-white" onClick={() => onPrimaryAction(spec.id)}>
                        {spec.ctaLabel} <ArrowUpRight size={14} />
                      </button>
                    </motion.div>
                  </AnimatePresence>

                  {/* Bottom left-aligned caption directly beneath the glass diagram */}
                  <div style={{ textAlign: "left", padding: "0 4px" }}>
                    <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 500, color: "#fff" }}>
                      {activeSci.title.replace(/^\d+\s+/, "")}
                    </h3>
                    <p style={{ margin: "8px 0 0", fontSize: 14.5, color: "rgba(245,243,238,0.68)", lineHeight: 1.6 }}>
                      {activeSci.body}
                    </p>
                  </div>
                </div>
              </div>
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
