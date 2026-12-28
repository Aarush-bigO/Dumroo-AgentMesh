import React, { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { ArrowUpRight, Fingerprint, Network, ShieldCheck } from "lucide-react";
import type { MeshState } from "../../types";

interface Props {
  state: MeshState;
}

const PILLARS = [
  {
    id: "identity",
    tab: "Verified Passports",
    headline: "Every agent carries an unforgeable digital ID",
    copy: "Before any agent joins a task, the network checks who built it, what skills it has, and exactly what it is allowed to touch. Impostors and replayed messages get stopped at the door.",
    m1Val: "< 1ms",
    m1Lbl: "Ed25519 ID check",
    m2Val: "Auto",
    m2Lbl: "Smart partner match",
    cta: "Inspect Agents",
    href: "#/console",
    icon: Fingerprint,
    accent: "#f3ebbf",
    atmosphere:
      "radial-gradient(620px 360px at 84% 18%, rgba(164, 178, 168, 0.17), transparent 64%), radial-gradient(520px 320px at 14% 86%, rgba(196, 152, 114, 0.14), transparent 62%), #10100e",
  },
  {
    id: "teamwork",
    tab: "3-Agent Teamwork",
    headline: "Three specialists. One verified code fix.",
    copy: "Sentinel scans Python code for security holes, Forge writes a clean fix, and Veritas tests the result independently — nobody earns credit just for saying 'all done!'",
    m1Val: "3 agents",
    m1Lbl: "Working as one team",
    m2Val: "4 gates",
    m2Lbl: "Independent QA check",
    cta: "Try Live Task",
    href: "#/console",
    icon: Network,
    accent: "#e8c6b8",
    atmosphere:
      "radial-gradient(620px 380px at 82% 20%, rgba(208, 128, 78, 0.2), transparent 64%), radial-gradient(520px 320px at 16% 84%, rgba(232, 198, 184, 0.12), transparent 60%), #120e0c",
  },
  {
    id: "trust",
    tab: "Cheat-Proof Ratings",
    headline: "Fake 5-star bot reviews count for zero",
    copy: "Even if 26 fake accounts spam 5-star reviews for each other, their real trust stays at 0.00. Sloppy work lowers an agent's score automatically — and humans can stop everything in one click.",
    m1Val: "0.00",
    m1Lbl: "Fake bot-ring score",
    m2Val: "1-Click",
    m2Lbl: "Human emergency stop",
    cta: "Run 3 Stress Tests",
    href: "#/home#attacks",
    icon: ShieldCheck,
    accent: "#bcd4cb",
    atmosphere:
      "radial-gradient(640px 380px at 84% 18%, rgba(226, 196, 134, 0.18), transparent 64%), radial-gradient(520px 340px at 16% 86%, rgba(154, 184, 174, 0.14), transparent 60%), #0f100e",
  },
];

export const PillarsShowcase: React.FC<Props> = ({ state }) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [segProgress, setSegProgress] = useState(36);
  const clickLockUntilRef = useRef<number>(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (Date.now() < clickLockUntilRef.current) return;
    if (latest <= 0.01) {
      setActiveIdx(0);
      setSegProgress(24);
      return;
    }
    const scaled = Math.min(2.999, Math.max(0, latest * 3));
    const idx = Math.floor(scaled);
    const pct = Math.round((scaled - idx) * 100);
    setActiveIdx(idx);
    setSegProgress(Math.max(12, pct));
  });

  const handleSelectTab = (idx: number) => {
    clickLockUntilRef.current = Date.now() + 900;
    setActiveIdx(idx);
    setSegProgress(100);
  };

  const current = PILLARS[activeIdx];
  const Icon = current.icon;
  const sybil = state.agents.find((a) => a.agent_id === "sybil-1");
  const sentinel = state.agents.find((a) => a.agent_id === "sentinel-sec");

  return (
    <section id="pillars" ref={trackRef} className="pillars-scroll-track">
      <div className="pillars-sticky-stage">
        <div className="band" style={{ paddingTop: 0 }}>
          <div className="band-center" style={{ marginBottom: 26 }}>
            <h2 className="band-h2 grad-blush">How trust works here</h2>
            <p className="band-sub">
              Three simple rules enforced by real cryptography — never left to blind faith.
            </p>
          </div>

          <div className="story-tabs">
            {PILLARS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                className={`story-tab ${idx === activeIdx ? "active" : ""}`}
                onClick={() => handleSelectTab(idx)}
              >
                <div className="story-progress">
                  <div
                    className="story-progress-fill"
                    style={{
                      width:
                        idx < activeIdx
                          ? "100%"
                          : idx === activeIdx
                            ? `${segProgress}%`
                            : "0%",
                    }}
                  />
                </div>
                <div className="story-tab-title">{p.tab}</div>
              </button>
            ))}
          </div>

          {/* Stationary outer shell prevents height jump or blank flicker on tab switch */}
          <div
            className="showcase-plate glass-rim"
            style={{
              background: current.atmosphere,
              transition: "background 0.65s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`left-${current.id}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <span className="pill" style={{ color: current.accent, borderColor: "rgba(255,255,255,0.18)" }}>
                    <Icon size={12} /> {current.tab.toUpperCase()}
                  </span>
                </div>
                <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "clamp(1.6rem, 2.5vw, 2.2rem)", fontWeight: 500, lineHeight: 1.14, color: "#f8f5ee" }}>
                  {current.headline}
                </h3>
                <p style={{ margin: "16px 0 0", color: "var(--text-muted)", fontSize: 14.5, lineHeight: 1.62 }}>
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
              </motion.div>
            </AnimatePresence>

            <div className="glass-rim" style={{ borderRadius: 20, background: "rgba(10,9,8,0.78)", border: "1px solid rgba(255,255,255,0.12)", padding: 24, minHeight: 212, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`right-${current.id}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                >
                  <div className="mono dim" style={{ fontSize: 10.5, letterSpacing: "0.08em", marginBottom: 14 }}>
                    LIVE PROOF · {current.tab.toUpperCase()}
                  </div>
                  {current.id === "identity" && (
                    <div className="stack" style={{ gap: 10 }}>
                      <div className="metric-box">
                        <div className="metric-label">Cryptographic Agent ID</div>
                        <div className="mono" style={{ fontSize: 11, color: "#f3ebbf", marginTop: 4, wordBreak: "break-all" }}>
                          {sentinel?.did || "did:key:ed25519_..."}
                        </div>
                      </div>
                      <div className="kv-grid">
                        <div className="metric-box">
                          <div className="metric-label">Trusted Specialists</div>
                          <div className="metric-val">{state.agents.filter((a) => !a.is_adversary && a.status === "ACTIVE").length}</div>
                        </div>
                        <div className="metric-box">
                          <div className="metric-label">Access Rule</div>
                          <div className="metric-val" style={{ color: "#bcd4cb", fontSize: 13 }}>Least-Privilege</div>
                        </div>
                      </div>
                    </div>
                  )}
                  {current.id === "teamwork" && (
                    <div className="stack" style={{ gap: 10 }}>
                      <div className="metric-box" style={{ borderColor: "rgba(232,198,184,0.28)" }}>
                        <div className="metric-label">Live 3-Step Handoff</div>
                        <div className="mono" style={{ fontSize: 12, color: "#f3ebbf", marginTop: 5 }}>
                          Sentinel (Scan) → Forge (Fix) → Veritas (Test)
                        </div>
                      </div>
                      <div className="kv-grid">
                        <div className="metric-box">
                          <div className="metric-label">Completed Runs</div>
                          <div className="metric-val">{state.tasks.length}</div>
                        </div>
                        <div className="metric-box">
                          <div className="metric-label">Verified Receipts</div>
                          <div className="metric-val" style={{ color: "#f3ebbf" }}>{state.receipts.length}</div>
                        </div>
                      </div>
                    </div>
                  )}
                  {current.id === "trust" && (
                    <div className="stack" style={{ gap: 14 }}>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                          <span className="muted">Ordinary star average (tricked by 26 bots)</span>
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
                          <span className="muted">AgentMesh verified score</span>
                          <span className="mono" style={{ color: "#f3ebbf", fontWeight: 600 }}>
                            {(sybil?.eigentrust_score ?? 0).toFixed(4)}
                          </span>
                        </div>
                        <div className="bar-track" style={{ marginTop: 6 }}>
                          <div className="bar-fill quiet-bar-good" style={{ width: "2%" }} />
                        </div>
                      </div>
                      <div className="mono dim" style={{ fontSize: 11 }}>
                        {state.audit_integrity.valid ? `Tamper-proof history · ${state.audit_integrity.total_entries} signed entries` : "History altered — flagged immediately"}
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
