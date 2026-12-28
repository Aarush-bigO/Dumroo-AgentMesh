import React, { useState } from "react";
import { motion } from "framer-motion";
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
    kicker: "01 · ED25519",
    title: "Impersonation & Replay",
    desc: "Rogue Mallory attempts DID spoofing, payload tampering, nonce replay, stale timestamps, and capability scope escalation.",
    art: "/assets/atk-impersonation.jpg",
    icon: Fingerprint,
  },
  {
    type: "sybil_reviews" as const,
    kicker: "02 · EIGENTRUST",
    title: "Fake Reviews / Sybil Ring",
    desc: "Five sockpuppet accounts flood 26 fake 5-star reviews (self, receipt-less, forged signature, and mutual collusion ring).",
    art: "/assets/atk-sybil.jpg",
    icon: Users,
  },
  {
    type: "bad_work" as const,
    kicker: "03 · AST QA",
    title: "Bad Work & Slashing",
    desc: "Deceptive contractor claims '100% resolved!' while returning broken vulnerable code — caught, slashed, and quarantined.",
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
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="band-center">
        <h2 className="band-h2 grad-blush">Three attacks. Zero compromises.</h2>
        <p className="band-sub">
          Every attack executes live against real cryptographic, EigenTrust-lite, and AST verification code paths.
        </p>
        <div style={{ marginTop: 22 }}>
          <button className="btn-white" onClick={onRunAll} disabled={busy !== null}>
            <Zap size={14} /> {busy === "all" ? "Executing All 3 Attacks…" : "Run All 3 Attacks Live"}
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span className="mono" style={{ fontSize: 10.5, letterSpacing: "0.08em", color: isOpen ? "#e8c6b8" : "var(--text-dim)" }}>
                  {item.kicker}
                </span>
                {rep && (
                  <span className={`pill ${rep.verdict === "DEFENDED" ? "pill-emerald" : "pill-amber"}`}>
                    <ShieldCheck size={11} /> {rep.verdict}
                  </span>
                )}
              </div>

              <h3 style={{ margin: "14px 0 8px", fontFamily: "var(--font-display)", fontSize: isOpen ? 26 : 20, fontWeight: 500, color: "#fff" }}>
                <Icon size={18} style={{ verticalAlign: "-3px", marginRight: 8, opacity: 0.85 }} />
                {item.title}
              </h3>

              <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 13.5, lineHeight: 1.55 }}>
                {item.desc}
              </p>

              {/* Editorial visual preview thumbnail */}
              <div className={`acc-art-wrap ${isOpen ? "acc-art-active" : ""}`}>
                <img src={item.art} alt={item.title} className="acc-art-img" />
                {isOpen && (
                  <div className="acc-art-pill mono">
                    {rep ? `${rep.verdict} · ${rep.probes.filter((p) => p.blocked).length}/${rep.probes.length} BLOCKED` : "READY TO RUN"}
                  </div>
                )}
              </div>

              {isOpen && (
                <div className="stack" style={{ marginTop: 20, flex: 1 }}>
                  <div>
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
                      {busy === item.type ? "Launching…" : rep ? "Re-run Attack Live" : "Launch Attack"}
                    </button>
                  </div>

                  {rep && (
                    <>
                      {item.type === "sybil_reviews" && (
                        <div className="metric-box stack" style={{ gap: 10 }}>
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                              <span className="muted">Unverified average</span>
                              <span className="mono" style={{ color: "#d4b2a7", fontWeight: 600 }}>
                                {Number(rep.reputation_impact.naive_avg_rating ?? 0).toFixed(2)} / 5.00
                              </span>
                            </div>
                            <div className="bar-track" style={{ marginTop: 5 }}>
                              <div className="bar-fill quiet-bar-bad" style={{ width: "100%" }} />
                            </div>
                          </div>
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                              <span className="muted">Verified trust score</span>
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

                      {item.type !== "sybil_reviews" && (
                        <div className="kv-grid">
                          <div className="metric-box">
                            <div className="metric-label">{String(rep.reputation_impact.attacker_id ?? "attacker")}</div>
                            <div className="metric-val" style={{ color: "#e4afa4", fontSize: 15 }}>
                              {Number(rep.reputation_impact.attacker_before ?? 0).toFixed(2)} →{" "}
                              {Number(rep.reputation_impact.attacker_after ?? 0).toFixed(2)}
                            </div>
                            <div className="mono dim" style={{ fontSize: 10 }}>{String(rep.reputation_impact.attacker_status ?? "")}</div>
                          </div>
                          <div className="metric-box">
                            <div className="metric-label">
                              {item.type === "impersonation" ? "Victim" : "Selected Partner"}
                            </div>
                            <div className="metric-val" style={{ color: "#f3ebbf", fontSize: 14 }}>
                              {item.type === "impersonation"
                                ? `${Number(rep.reputation_impact.victim_before ?? 0).toFixed(2)} (intact)`
                                : String(rep.reputation_impact.next_discovery_winner ?? "forge-patch")}
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="probe-row" style={{ marginTop: "auto", fontSize: 11.5 }}>
                        <span className="muted">{rep.summary}</span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {!isOpen && rep && (
                <div style={{ marginTop: "auto", paddingTop: 22 }} className="mono dim">
                  Click to inspect {rep.probes.length} probe verdicts →
                </div>
              )}
            </div>
          );
        })}
      </div>
    </motion.section>
  );
};
