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
    subtitle: "Finds the right specialist automatically — no manual picking",
    orb: "pearl",
    beamCss: "linear-gradient(128deg, #100805 18%, #3c2112 52%, #a87544 82%, #f0d7a7 100%)",
    aboutLeft: "Nexus is the team captain of AgentMesh. Give it a job once, and it automatically picks the best-trusted specialists based on real track record and permissions.",
    aboutRight: "Every handoff is digitally signed (Ed25519) with a one-time stamp so nobody can impersonate Nexus or reuse an old instruction.",
    inputA: "JOB DESCRIPTION",
    inputB: "TRUST TRACK RECORD",
    outputLabel: "SIGNED HANDOFF",
    pillWordA: "Hands-Free",
    pillWordB: "Matching",
    pillParagraph: "Instead of hardcoding which agent does what, Nexus checks who is active, qualified, and trusted — and writes down the exact reason behind every pick.",
    scienceTabs: [
      { id: "01", title: "01 Plain-English Matching", body: "Understands what a task needs and ranks every active specialist automatically — with zero external API keys.", diagramLeft: "Job Request", diagramRight: "Best Teammates" },
      { id: "02", title: "02 Minimum Permissions", body: "Hands each worker only the exact access it needs for its step — never wider permissions.", diagramLeft: "Full Access", diagramRight: "Read-Only Pass" },
      { id: "03", title: "03 One-Time Signed Messages", body: "Stamps every message with a digital signature and unique nonce so replays are blocked instantly.", diagramLeft: "Signed Request", diagramRight: "Verified Handoff" },
    ],
    grid4: [
      { title: "Zero manual routing.", text: "Automatically skips paused, sidelined, or low-trust agents." },
      { title: "Clear reasons.", text: "Explains in plain English why each agent was picked or skipped." },
      { title: "Bot-ring immune.", text: "Fake accounts reviewing each other never fool Nexus." },
      { title: "1-click human stop.", text: "Hit Emergency Stop anytime to freeze the whole team immediately." },
    ],
    ctaLabel: "Watch 3 Agents Work",
  },
  "sentinel-sec": {
    id: "sentinel-sec",
    name: "Sentinel",
    numeral: "1",
    subtitle: "Spots real security bugs and leaked secrets in Python code",
    orb: "eclipse",
    beamCss: "linear-gradient(122deg, #0c0503 15%, #3d1c0d 50%, #9b5c34 80%, #ecc493 100%)",
    aboutLeft: "Sentinel reads Python code structure directly (via AST) rather than guessing — catching dangerous commands, SQL injection holes, and hardcoded API keys.",
    aboutRight: "It works strictly with a read-only pass: it can inspect and flag exact line numbers, but can never alter files or approve its own work.",
    inputA: "PYTHON SOURCE CODE",
    inputB: "SECURITY RULEBOOK",
    outputLabel: "BUG REPORT",
    pillWordA: "Pinpoint",
    pillWordB: "Accuracy",
    pillParagraph: "Every warning points to the exact line number, industry rule ID (CWE & Bandit), and how to fix it — making it easy for teammates and humans to verify.",
    scienceTabs: [
      { id: "01", title: "01 Deep Code Reading", body: "Parses real Python syntax trees to catch unsafe eval, pickle, shell commands, and SQL formatting tricks.", diagramLeft: "Python Code", diagramRight: "Exact Line Bugs" },
      { id: "02", title: "02 Leaked Key Detection", body: "Flags hardcoded passwords, tokens, and API keys that belong in safe environment variables.", diagramLeft: "Hardcoded Key", diagramRight: "Flagged Critical" },
      { id: "03", title: "03 Read-Only Safety", body: "Operates under a narrow read-only pass so scanning code can never cause unintended edits.", diagramLeft: "Read-Only Pass", diagramRight: "Safe Inspection" },
    ],
    grid4: [
      { title: "Runs locally.", text: "100% deterministic Python checks — zero external API keys." },
      { title: "Double-checked.", text: "Veritas verifies Sentinel didn't miss bugs before awarding credit." },
      { title: "Signed reports.", text: "Bug reports are digitally signed so nobody can tamper with them." },
      { title: "Impostor proof.", text: "Fake reports pretending to come from Sentinel are rejected instantly." },
    ],
    ctaLabel: "Run Live Code Scan",
  },
  "forge-patch": {
    id: "forge-patch",
    name: "Forge",
    numeral: "1",
    subtitle: "Turns security warnings into clean, minimal Python fixes",
    orb: "iris",
    beamCss: "linear-gradient(232deg, #0b0704 16%, #2f2620 48%, #8f6f4c 78%, #ebd5b0 100%)",
    aboutLeft: "Forge takes Sentinel's bug list and rewrites only the unsafe lines — removing risky imports and replacing dangerous calls with safe alternatives.",
    aboutRight: "Every fix comes with a clear before/after diff and a simple test checklist so an independent checker can verify the repair.",
    inputA: "SIGNED BUG LIST",
    inputB: "SAFE CODE PATTERNS",
    outputLabel: "CLEAN FIX",
    pillWordA: "Surgical",
    pillWordB: "Repairs",
    pillParagraph: "Forge swaps unsafe eval and pickle calls for safe parsers, locks down SQL queries with parameters, and moves exposed secrets to environment variables.",
    scienceTabs: [
      { id: "01", title: "01 Safe SQL & Commands", body: "Converts risky string-built SQL queries into parameterized statements and disables unsafe shell execution.", diagramLeft: "Unsafe Query", diagramRight: "Locked Parameter" },
      { id: "02", title: "02 Clean Imports", body: "Removes leftover risky imports like pickle and adds clean standard-library helpers automatically.", diagramLeft: "import pickle", diagramRight: "Safe Stdlib Only" },
      { id: "03", title: "03 Paid Only After Testing", body: "Earns zero reputation until Veritas confirms the patched code parses cleanly and removes the bugs.", diagramLeft: "Proposed Fix", diagramRight: "Verified Receipt" },
    ],
    grid4: [
      { title: "Minimal changes.", text: "Fixes only the vulnerable lines without breaking surrounding code." },
      { title: "Side-by-side diff.", text: "See every removed and added line clearly in the console." },
      { title: "Test checklist.", text: "Includes plain-English checks for human reviewers." },
      { title: "Wins on merit.", text: "Automatically chosen once sloppy competitors get sidelined." },
    ],
    ctaLabel: "See Live Fix",
  },
  "veritas-qa": {
    id: "veritas-qa",
    name: "Veritas",
    numeral: "1",
    subtitle: "Tests work independently before anyone earns reputation",
    orb: "sage",
    beamCss: "linear-gradient(132deg, #070d0b 16%, #1f332c 48%, #7d9e90 80%, #dfeee6 100%)",
    aboutLeft: "Veritas never believes an agent just because it says '100% fixed!'. It independently tests syntax, re-scans for bugs, and checks the verification list.",
    aboutRight: "Only when every check passes does Veritas sign a CompletionReceipt — the proof required before any 5-star review is allowed to count.",
    inputA: "ORIGINAL CODE",
    inputB: "SUBMITTED FIX",
    outputLabel: "WORK RECEIPT",
    pillWordA: "Proof-First",
    pillWordB: "Grading",
    pillParagraph: "Separating doing the work from grading the work stops lazy or dishonest agents cold: bad output fails testing, loses trust points, and gets sidelined.",
    scienceTabs: [
      { id: "01", title: "01 Four Independent Checks", body: "Confirms no bugs were missed, Python syntax is valid, vulnerabilities dropped, and a checklist exists.", diagramLeft: "Submitted Fix", diagramRight: "4 / 4 Passed" },
      { id: "02", title: "02 Signed Work Receipt", body: "Stamps an unforgeable Ed25519 receipt tying the task, worker ID, and verified result together.", diagramLeft: "Tested Output", diagramRight: "Signed Receipt" },
      { id: "03", title: "03 Automatic Penalty", body: "Broken work immediately cuts an agent's score (0.50 → 0.15) and quarantines it from future jobs.", diagramLeft: "Broken Fix", diagramRight: "Score Cut & Sidelined" },
    ],
    grid4: [
      { title: "No blind trust.", text: "Re-tests the actual code instead of reading confident summaries." },
      { title: "Blocks fake reviews.", text: "Reviews without Veritas's signed receipt carry zero weight." },
      { title: "Tamper-proof trail.", text: "Every pass, fail, and penalty is sealed into the SHA-256 log." },
      { title: "Trusted referee.", text: "Anchors the network's cheat-resistant reputation graph." },
    ],
    ctaLabel: "Check Audit Trail",
  },
  "mallory-rogue": {
    id: "mallory-rogue",
    name: "RedTeam",
    numeral: "X",
    subtitle: "Live stress-test lab for fake IDs, bot reviews, and sloppy work",
    orb: "crimson",
    beamCss: "linear-gradient(125deg, #0c0406 16%, #3f1018 50%, #9b2d38 82%, #f0b2b4 100%)",
    aboutLeft: "RedTeam X lets anyone attack the network with one click: stolen identity attempts, a 5-bot ring spamming 26 fake reviews, and broken code passed off as done.",
    aboutRight: "Nothing is faked — every attack hits the real signature, reputation, and QA code paths, and honestly notes what real-world limits still remain.",
    inputA: "FAKE SIGNATURES",
    inputB: "26 BOT REVIEWS",
    outputLabel: "ALL BLOCKED",
    pillWordA: "Real",
    pillWordB: "Stress Tests",
    pillParagraph: "Good security means testing against failure openly. Every stress test shows what the attacker tried, how the network reacted, and where human care is still needed.",
    scienceTabs: [
      { id: "01", title: "01 Stolen Identity Test", body: "Tries 5 tricks: fake ID, altered message, replayed request, expired timestamp, and permission grab.", diagramLeft: "5 Spoof Tricks", diagramRight: "5 / 5 Stopped" },
      { id: "02", title: "02 26 Fake 5-Star Reviews", body: "Five bot accounts praise each other 26 times. Ordinary average hits 5.00; AgentMesh keeps them at 0.0000.", diagramLeft: "26 Bot Ratings", diagramRight: "Real Score 0.00" },
      { id: "03", title: "03 Broken Work Trick", body: "Submits syntax-broken code claiming '100% resolved!'. Caught by QA, docked in score, and quarantined.", diagramLeft: "Broken Code", diagramRight: "Quarantined" },
    ],
    grid4: [
      { title: "1-click runnable.", text: "Launch from the browser or run scripts/run_attacks.py in terminal." },
      { title: "Real code paths.", text: "Exercises the actual cryptography, trust math, and QA checks." },
      { title: "Clear comparison.", text: "Shows ordinary 5.00 average right next to verified 0.0000 trust." },
      { title: "Honest limits.", text: "Clearly states what happens if a private key file itself is stolen." },
    ],
    ctaLabel: "Run All 3 Tests",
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
  const [capsuleOpen, setCapsuleOpen] = useState(false);
  const activeSci = spec.scienceTabs[sciIdx];

  // 1. Pure GPU scroll-expanding stadium capsule (clip-path morph -> ZERO layout thrash!)
  const heroTrackRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroTrackRef,
    offset: ["start start", "end end"],
  });
  const capsuleClip = useTransform(
    heroScroll,
    [0, 0.5],
    ["inset(14% 24% 14% 24% round 220px)", "inset(0% 0% 0% 0% round 24px)"]
  );
  const orbScale = useTransform(heroScroll, [0, 0.5], [0.95, 1.24]);
  const orbX = useTransform(heroScroll, [0.05, 0.48], ["0vw", "18vw"]);
  const titleOpacity = useTransform(heroScroll, [0, 0.42], [1, 0.15]);
  const titleY = useTransform(heroScroll, [0, 0.42], [0, -48]);
  useMotionValueEvent(heroScroll, "change", (v) => {
    const next = v >= 0.42;
    setCapsuleOpen((prev) => (prev === next ? prev : next));
  });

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

          {/* Protruding GPU-Accelerated Scroll-Expanding Stadium Capsule -> Full-Screen Viewport */}
          <div className="capsule-expand-anchor">
            <motion.div
              className="model-capsule-expand dot-matrix glass-rim"
              style={{
                clipPath: capsuleClip,
                WebkitClipPath: capsuleClip,
              }}
            >
              {/* Left live telemetry — revealed cleanly once the capsule opens past the left edge (zero peek/clip, stays locked at 1) */}
              <div
                className="capsule-callout-left"
                style={{
                  opacity: capsuleOpen ? 1 : 0,
                  transform: capsuleOpen ? "translateX(0)" : "translateX(-16px)",
                  transition: "opacity 0.28s ease, transform 0.34s cubic-bezier(0.16, 1, 0.3, 1)",
                  pointerEvents: capsuleOpen ? "auto" : "none",
                }}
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
              </div>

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
                    HOW IT WORKS
                  </div>
                  <div className="stack" style={{ gap: 10 }}>
                    {spec.scienceTabs.map((t, i) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`science-tab science-tab-xl ${i === sciIdx ? "active" : ""}`}
                        onClick={() => setSciIdx(i)}
                        style={{ position: "relative" }}
                      >
                        {i === sciIdx && (
                          <motion.div
                            layoutId={`sci-pill-${spec.id}`}
                            className="sci-sliding-bg"
                            transition={{ type: "spring", stiffness: 320, damping: 32 }}
                          />
                        )}
                        <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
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
