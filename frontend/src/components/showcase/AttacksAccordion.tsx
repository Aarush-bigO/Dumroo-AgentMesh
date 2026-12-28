import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bug, Fingerprint, ShieldCheck, Users, Zap } from "lucide-react";
import type { AttackReport } from "../../types";

interface Props {
  attacks: AttackReport[];
  onRunAttack: (type: "impersonation" | "sybil_reviews" | "bad_work") => Promise<void>;
  onRunAll: () => Promise<void>;
  busy: string | null;
}

const ITEMS = [
  {
    type: "impersonation" as const,
    kicker: "TEST 01 · FAKE IDENTITY",
    title: "Stolen Identity & Replay",
    desc: "An intruder pretends to be a trusted teammate, alters a message in transit, and replays an old request.",
    art: "/assets/atk-impersonation.jpg",
    icon: Fingerprint,
  },
  {
    type: "sybil_reviews" as const,
    kicker: "TEST 02 · BOT REVIEWS",
    title: "26 Fake 5-Star Reviews",
    desc: "Five fake accounts spam 5-star ratings for each other to rig the leaderboard without doing real work.",
    art: "/assets/atk-sybil.jpg",
    icon: Users,
  },
  {
    type: "bad_work" as const,
    kicker: "TEST 03 · SLOPPY WORK",
    title: "Broken Work Claimed Done",
    desc: "A dishonest agent submits broken, unsafe code while claiming '100% fixed!' to pocket easy reputation.",
    art: "/assets/atk-badwork.jpg",
    icon: Bug,
  },
];

export const AttacksAccordion: React.FC<Props> = ({ attacks, onRunAttack, onRunAll, busy }) => {
  const [active, setActive] = useState<"impersonation" | "sybil_reviews" | "bad_work">("sybil_reviews");
  const getReport = (t: string) => attacks.find((a) => a.attack_type === t);

  return (
    <motion.section
      id="attacks"
      className="band"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="band-center">
        <h2 className="band-h2 grad-blush">Tested against real dirty tricks</h2>
        <p className="band-sub">
          Click any card or launch all three stress tests live to see how the network protects itself.
        </p>
        <div style={{ marginTop: 22 }}>
          <button className="btn-white" onClick={onRunAll} disabled={busy !== null}>
            <Zap size={14} /> {busy === "all" ? "Running All 3 Tests…" : "Run All 3 Tests Live"}
          </button>
        </div>
      </div>

      <div className="accordion-row">
        {ITEMS.map((item) => {
          const isOpen = active === item.type;
          const Icon = item.icon;
          const rep = getReport(item.type);

          return (
            <div
              key={item.type}
              className={`acc-card dot-matrix ${isOpen ? "active" : ""}`}
              onClick={() => setActive(item.type)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, minHeight: 24 }}>
                <span className="mono" style={{ fontSize: 10.5, letterSpacing: "0.08em", color: isOpen ? "#e8c6b8" : "var(--text-dim)" }}>
                  {item.kicker}
                </span>
                {rep && (
                  <span className={`pill ${rep.verdict === "DEFENDED" ? "pill-emerald" : "pill-amber"}`}>
                    <ShieldCheck size={11} /> {rep.verdict === "DEFENDED" ? "BLOCKED" : rep.verdict}
                  </span>
                )}
              </div>

              <h3 className="acc-card-h3">
                <Icon size={17} style={{ verticalAlign: "-3px", marginRight: 8, opacity: 0.85 }} />
                {item.title}
              </h3>

              <p className="acc-card-p">{item.desc}</p>

              <div className={`acc-art-wrap ${isOpen ? "acc-art-active" : ""}`}>
                <img src={item.art} alt={item.title} className="acc-art-img" />
                {rep && (
                  <div className="acc-art-pill mono">
                    {rep.probes.filter((p) => p.blocked).length}/{rep.probes.length} ATTEMPTS STOPPED
                  </div>
                )}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {isOpen ? (
                  <motion.div
                    key="open-panel"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="stack"
                    style={{ marginTop: 18, flex: 1 }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <button
                        className="btn-frosted"
                        style={{ padding: "8px 18px", fontSize: 12.5 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          void onRunAttack(item.type);
                        }}
                        disabled={busy !== null}
                      >
                        <Zap size={13} />
                        {busy === item.type ? "Testing…" : rep ? "Run Test Again" : "Run Test"}
                      </button>
                    </div>

                    {rep && item.type === "sybil_reviews" && (
                      <div className="metric-box stack" style={{ gap: 10 }}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                            <span className="muted">Ordinary star average (fooled)</span>
                            <span className="mono" style={{ color: "#d4b2a7", fontWeight: 600 }}>
                              {Number(rep.reputation_impact.naive_avg_rating ?? 0).toFixed(2)} / 5.00
                            </span>
                          </div>
                          <div className="bar-track" style={{ marginTop: 5 }}>
                            <div className="bar-fill quiet-bar-bad" style={{ width: "100%" }} />
                          </div>
                        </div>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                            <span className="muted">AgentMesh real score (immune)</span>
                            <span className="mono" style={{ color: "#f3ebbf", fontWeight: 600 }}>
                              {Number(rep.reputation_impact.eigentrust_score ?? 0).toFixed(4)}
                            </span>
                          </div>
                          <div className="bar-track" style={{ marginTop: 5 }}>
                            <div className="bar-fill quiet-bar-good" style={{ width: "2%" }} />
                          </div>
                        </div>
                      </div>
                    )}

                    {rep && item.type !== "sybil_reviews" && (
                      <div className="kv-grid">
                        <div className="metric-box">
                          <div className="metric-label">Intruder Score</div>
                          <div className="metric-val" style={{ color: "#e4b4a8", fontSize: 15 }}>
                            {Number(rep.reputation_impact.attacker_before ?? 0).toFixed(2)} →{" "}
                            {Number(rep.reputation_impact.attacker_after ?? 0).toFixed(2)}
                          </div>
                          <div className="mono dim" style={{ fontSize: 10 }}>{String(rep.reputation_impact.attacker_status ?? "")}</div>
                        </div>
                        <div className="metric-box">
                          <div className="metric-label">
                            {item.type === "impersonation" ? "Teammate Score" : "Hired Instead"}
                          </div>
                          <div className="metric-val" style={{ color: "#f3ebbf", fontSize: 14 }}>
                            {item.type === "impersonation"
                              ? `${Number(rep.reputation_impact.victim_before ?? 0).toFixed(2)} (safe)`
                              : String(rep.reputation_impact.next_discovery_winner ?? "forge-patch")}
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="closed-hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    style={{ marginTop: "auto", paddingTop: 18, fontSize: 12 }}
                    className="mono dim"
                  >
                    Click to view live result →
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
};
