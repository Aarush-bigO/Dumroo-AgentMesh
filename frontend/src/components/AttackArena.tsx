import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, Zap, Fingerprint, Users, Bug } from "lucide-react";
import type { AttackReport } from "../types";

interface Props {
  attacks: AttackReport[];
  onRunAttack: (type: "impersonation" | "sybil_reviews" | "bad_work") => Promise<void>;
  onRunAll: () => Promise<void>;
  busy: string | null;
}

const META = [
  {
    type: "impersonation" as const,
    title: "Attack 1 · Impersonation",
    subtitle: "DID spoofing, payload tampering, replay, stale timestamp & scope escalation",
    defense: "Ed25519 + Nonce Replay Guard + Timestamp Window",
    icon: Fingerprint,
    color: "#38bdf8",
  },
  {
    type: "sybil_reviews" as const,
    title: "Attack 2 · Fake Reviews (Sybil)",
    subtitle: "5 sockpuppet accounts flooding self-reviews, forged receipts & collusion ring",
    defense: "Signed Receipts + EigenTrust-lite Seed Anchoring",
    icon: Users,
    color: "#818cf8",
  },
  {
    type: "bad_work" as const,
    title: "Attack 3 · Bad Work",
    subtitle: "Deceptive contractor claims '100% fixed' while shipping broken vulnerable code",
    defense: "Independent AST QA + Auto-Slash & Quarantine",
    icon: Bug,
    color: "#f59e0b",
  },
];

export const AttackArena: React.FC<Props> = ({ attacks, onRunAttack, onRunAll, busy }) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const latestByType = (t: string) => attacks.find((a) => a.attack_type === t);

  return (
    <div className="stack">
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              <ShieldAlert size={15} color="#f43f5e" />
              Live Adversarial Attack Arena — 3 Mandatory Dumroo Challenges
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              Every button executes real cryptographic, EigenTrust-lite, and AST verifier attack probes against the live backend. Zero mocked results.
            </div>
          </div>
          <button className="btn btn-danger" onClick={onRunAll} disabled={busy !== null}>
            <Zap size={14} />
            {busy === "all" ? "Running All 3..." : "Run All 3 Attacks"}
          </button>
        </div>
      </div>

      <div className="attacks-grid">
        {META.map((m) => {
          const Icon = m.icon;
          const rep = latestByType(m.type);
          const isOpen = expanded[m.type] ?? true;

          return (
            <div key={m.type} className="card" style={{ display: "flex", flexDirection: "column" }}>
              <div className="card-header" style={{ alignItems: "flex-start" }}>
                <div>
                  <div className="card-title" style={{ color: m.color }}>
                    <Icon size={15} /> {m.title}
                  </div>
                  <div className="muted" style={{ fontSize: 11.5, marginTop: 3 }}>{m.subtitle}</div>
                </div>
                {rep && (
                  <span className={`pill ${rep.verdict === "DEFENDED" ? "pill-emerald" : "pill-amber"}`}>
                    <ShieldCheck size={11} /> {rep.verdict}
                  </span>
                )}
              </div>

              <div className="card-body stack" style={{ gap: 12, flex: 1 }}>
                <div className="metric-box">
                  <div className="metric-label">Primary Defense</div>
                  <div style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>{m.defense}</div>
                </div>

                <button
                  className="btn btn-primary"
                  onClick={() => onRunAttack(m.type)}
                  disabled={busy !== null}
                  style={{ width: "100%" }}
                >
                  <Zap size={13} />
                  {busy === m.type ? "Launching Attack..." : rep ? "Re-run Attack Live" : "Launch Attack"}
                </button>

                {rep && (
                  <>
                    <div style={{ fontSize: 12.5, lineHeight: 1.5 }}>{rep.summary}</div>

                    {/* Visual comparison for Sybil attack */}
                    {m.type === "sybil_reviews" && (
                      <div className="metric-box stack" style={{ gap: 8 }}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                            <span className="muted">Naive Average Rating (FOOLED)</span>
                            <span className="mono" style={{ color: "#fda4af", fontWeight: 700 }}>
                              {Number(rep.reputation_impact.naive_avg_rating ?? 0).toFixed(2)} / 5.00
                            </span>
                          </div>
                          <div className="bar-track" style={{ marginTop: 4 }}>
                            <div className="bar-fill" style={{ width: "100%", background: "#f43f5e" }} />
                          </div>
                        </div>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                            <span className="muted">AgentMesh EigenTrust-lite (IMMUNE)</span>
                            <span className="mono" style={{ color: "#6ee7b7", fontWeight: 700 }}>
                              {Number(rep.reputation_impact.eigentrust_score ?? 0).toFixed(4)}
                            </span>
                          </div>
                          <div className="bar-track" style={{ marginTop: 4 }}>
                            <div
                              className="bar-fill"
                              style={{
                                width: `${Math.max(1, Number(rep.reputation_impact.eigentrust_score ?? 0) * 100)}%`,
                                background: "#10b981",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Reputation delta box for Impersonation & Bad Work */}
                    {m.type !== "sybil_reviews" && (
                      <div className="kv-grid">
                        <div className="metric-box">
                          <div className="metric-label">{String(rep.reputation_impact.attacker_id ?? "attacker")}</div>
                          <div className="metric-val" style={{ color: "#fda4af", fontSize: 14 }}>
                            {Number(rep.reputation_impact.attacker_before ?? 0).toFixed(2)} →{" "}
                            {Number(rep.reputation_impact.attacker_after ?? 0).toFixed(2)}
                          </div>
                          <div className="mono dim" style={{ fontSize: 10 }}>
                            {String(rep.reputation_impact.attacker_status ?? "")}
                          </div>
                        </div>
                        <div className="metric-box">
                          <div className="metric-label">
                            {m.type === "impersonation" ? "Victim (sentinel-sec)" : "Next Discovery Winner"}
                          </div>
                          <div className="metric-val" style={{ color: "#6ee7b7", fontSize: 13.5 }}>
                            {m.type === "impersonation"
                              ? `${Number(rep.reputation_impact.victim_before ?? 0).toFixed(2)} (untouched)`
                              : String(rep.reputation_impact.next_discovery_winner ?? "forge-patch")}
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <button
                        className="btn btn-sm"
                        style={{ width: "100%" }}
                        onClick={() => setExpanded((p) => ({ ...p, [m.type]: !isOpen }))}
                      >
                        {isOpen ? "Hide Probe Evidence" : `Show Probe Evidence (${rep.probes.length})`}
                      </button>
                      {isOpen && (
                        <div>
                          {rep.probes.map((p, idx) => (
                            <div key={idx} className="probe-row">
                              <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "center" }}>
                                <span style={{ fontWeight: 600, fontSize: 11.5 }}>{p.name}</span>
                                <span className={`pill ${p.blocked ? "pill-emerald" : "pill-rose"}`}>
                                  {p.blocked ? "BLOCKED" : "LEAKED"}
                                </span>
                              </div>
                              <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>{p.attempted}</div>
                              <div className="mono" style={{ fontSize: 10.5, color: "#7dd3fc", marginTop: 3 }}>
                                → {p.defense_triggered}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="probe-row" style={{ borderColor: "rgba(148,163,184,0.22)", fontSize: 11 }}>
                      <strong style={{ color: "#fcd34d" }}>Honest Limit:</strong>{" "}
                      <span className="muted">{rep.honest_limitations}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
