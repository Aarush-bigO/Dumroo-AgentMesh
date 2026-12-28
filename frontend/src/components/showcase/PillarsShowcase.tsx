import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Fingerprint, Network, ShieldCheck } from "lucide-react";
import type { MeshState } from "../../types";

interface Props {
  state: MeshState;
}

const PILLARS = [
  {
    id: "identity",
    tab: "Identity & Discovery",
    headline: "Prove who every agent is before a single handoff",
    copy: "Every agent carries a self-signed Ed25519 did:key card with owner, capabilities, and strict permission scopes. The Coordinator discovers partners autonomously using exact capability matching and natural-language semantic search.",
    m1Val: "< 1ms",
    m1Lbl: "Ed25519 verify time",
    m2Val: "2 engines",
    m2Lbl: "Exact + Semantic match",
    cta: "Inspect Network",
    href: "#/console",
    icon: Fingerprint,
    accent: "#f3ebbf",
  },
  {
    id: "teamwork",
    tab: "3-Agent Teamwork",
    headline: "Real collaboration verified by independent ground truth",
    copy: "Sentinel scans Python AST for critical vulnerabilities, Forge proposes minimal patches removing unsafe calls, and Veritas independently re-parses and scores the result before signing a CompletionReceipt.",
    m1Val: "3 agents",
    m1Lbl: "Real AST audit pipeline",
    m2Val: "100%",
    m2Lbl: "Deterministic QA checks",
    cta: "Run Live Task",
    href: "#/console",
    icon: Network,
    accent: "#e8c6b8",
  },
  {
    id: "trust",
    tab: "Sybil-Proof Trust",
    headline: "Hard to cheat. Instant to slash. Always stoppable.",
    copy: "EigenTrust-lite anchors global trust to verified seed nodes and rejects unverified or forged reviews with weight 0. Bad work triggers automatic slashing and quarantine — and humans hold an instant kill-switch at any moment.",
    m1Val: "0.0000",
    m1Lbl: "Sybil ring EigenTrust",
    m2Val: "SHA-256",
    m2Lbl: "Tamper-evident ledger",
    cta: "Test 3 Attacks",
    href: "#/home#attacks",
    icon: ShieldCheck,
    accent: "#bcd4cb",
  },
];

export const PillarsShowcase: React.FC<Props> = ({ state }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setProgress(0);
    const timer = window.setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          setActiveIdx((i) => (i + 1) % PILLARS.length);
          return 0;
        }
        return p + 1.6;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [activeIdx]);

  const current = PILLARS[activeIdx];
  const Icon = current.icon;
  const sybil = state.agents.find((a) => a.agent_id === "sybil-1");
  const sentinel = state.agents.find((a) => a.agent_id === "sentinel-sec");

  return (
    <motion.section
      id="pillars"
      className="band"
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="band-center">
        <h2 className="band-h2 grad-blush">Cryptographic trust primitives</h2>
        <p className="band-sub">
          Three enforceable layers built into code — never left to wishful prompting.
        </p>
      </div>

      <div className="story-tabs">
        {PILLARS.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            className={`story-tab ${idx === activeIdx ? "active" : ""}`}
            onClick={() => {
              setActiveIdx(idx);
              setProgress(0);
            }}
          >
            <div className="story-progress">
              <div
                className="story-progress-fill"
                style={{ width: idx === activeIdx ? `${progress}%` : idx < activeIdx ? "100%" : "0%" }}
              />
            </div>
            <div className="story-tab-title">{p.tab}</div>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28 }}
          className="showcase-plate glass-rim"
        >
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <span className="pill" style={{ color: current.accent, borderColor: "rgba(255,255,255,0.18)" }}>
                <Icon size={12} /> {current.tab.toUpperCase()}
              </span>
            </div>
            <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "clamp(1.6rem, 2.6vw, 2.25rem)", fontWeight: 500, lineHeight: 1.12, color: "#f8f5ee" }}>
              {current.headline}
            </h3>
            <p style={{ margin: "16px 0 0", color: "var(--text-muted)", fontSize: 14.5, lineHeight: 1.6 }}>
              {current.copy}
            </p>
            <div className="showcase-metrics">
              <div className="showcase-metric">
                <div className="showcase-metric-val">{current.m1Val}</div>
                <div className="showcase-metric-lbl">{current.m1Lbl}</div>
              </div>
              <div className="showcase-metric">
                <div className="showcase-metric-val">{current.m2Val}</div>
                <div className="showcase-metric-lbl">{current.m2Lbl}</div>
              </div>
            </div>
            <a href={current.href} className="btn-white">
              {current.cta} <ArrowUpRight size={14} />
            </a>
          </div>

          {/* Right live interactive telemetry visual */}
          <div className="glass-rim" style={{ borderRadius: 20, background: "rgba(12,11,10,0.78)", border: "1px solid rgba(255,255,255,0.12)", padding: 24 }}>
            <div className="mono dim" style={{ fontSize: 10.5, letterSpacing: "0.08em", marginBottom: 14 }}>
              LIVE NETWORK SNAPSHOT · {current.tab.toUpperCase()}
            </div>
            {current.id === "identity" && (
              <div className="stack" style={{ gap: 10 }}>
                <div className="metric-box">
                  <div className="metric-label">Sample Signed Agent Card</div>
                  <div className="mono" style={{ fontSize: 11, color: "#f3ebbf", marginTop: 4, wordBreak: "break-all" }}>
                    {sentinel?.did || "did:key:ed25519_..."}
                  </div>
                </div>
                <div className="kv-grid">
                  <div className="metric-box">
                    <div className="metric-label">Honest Active</div>
                    <div className="metric-val">{state.agents.filter((a) => !a.is_adversary && a.status === "ACTIVE").length}</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Scope Guard</div>
                    <div className="metric-val" style={{ color: "#bcd4cb", fontSize: 13 }}>⊆ Attenuated</div>
                  </div>
                </div>
              </div>
            )}
            {current.id === "teamwork" && (
              <div className="stack" style={{ gap: 10 }}>
                <div className="metric-box" style={{ borderColor: "rgba(232,198,184,0.28)" }}>
                  <div className="metric-label">Autonomous Pipeline</div>
                  <div className="mono" style={{ fontSize: 12, color: "#f3ebbf", marginTop: 5 }}>
                    sentinel-sec → forge-patch → veritas-qa
                  </div>
                </div>
                <div className="kv-grid">
                  <div className="metric-box">
                    <div className="metric-label">Tasks Logged</div>
                    <div className="metric-val">{state.tasks.length}</div>
                  </div>
                  <div className="metric-box">
                    <div className="metric-label">Signed Receipts</div>
                    <div className="metric-val" style={{ color: "#f3ebbf" }}>{state.receipts.length}</div>
                  </div>
                </div>
              </div>
            )}
            {current.id === "trust" && (
              <div className="stack" style={{ gap: 14 }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                    <span className="muted">Unverified average</span>
                    <span className="mono" style={{ color: "#d4b2a7", fontWeight: 600 }}>
                      {(sybil?.naive_avg_rating ?? 5.0).toFixed(2)} / 5.00
                    </span>
                  </div>
                  <div className="bar-track" style={{ marginTop: 6 }}>
                    <div className="bar-fill quiet-bar-bad" style={{ width: "100%" }} />
                  </div>
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                    <span className="muted">AgentMesh verified trust</span>
                    <span className="mono" style={{ color: "#f3ebbf", fontWeight: 600 }}>
                      {(sybil?.eigentrust_score ?? 0).toFixed(4)}
                    </span>
                  </div>
                  <div className="bar-track" style={{ marginTop: 6 }}>
                    <div className="bar-fill quiet-bar-good" style={{ width: "2%" }} />
                  </div>
                </div>
                <div className="mono dim" style={{ fontSize: 11 }}>
                  {state.audit_integrity.valid ? `Verified log · ${state.audit_integrity.total_entries} records` : "Tamper detected"}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </motion.section>
  );
};
