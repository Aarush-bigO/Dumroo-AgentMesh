import React from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { AgentProfile } from "../../types";
import { VolumetricParticles } from "./CinemaFX";
import { Orb3D, type OrbVariant } from "./Orb3D";

interface Props {
  agents: AgentProfile[];
  onOpenAgentPage: (agentId: string) => void;
}

const CARDS: Array<{ id: string; title: string; orb: OrbVariant; fallback: string }> = [
  { id: "nexus-coord", title: "Nexus 1.0", orb: "pearl", fallback: "Trust anchor coordinating autonomous discovery, Ed25519 handoffs, and capability-scoped token delegation." },
  { id: "sentinel-sec", title: "Sentinel 1.0", orb: "eclipse", fallback: "Static & AST security analyst detecting arbitrary execution, deserialization, SQL injection, and leaked secrets." },
  { id: "forge-patch", title: "Forge 1.0", orb: "iris", fallback: "Remediation architect transforming cited security findings into minimal, clean Python patches with checklists." },
  { id: "veritas-qa", title: "Veritas 1.0", orb: "sage", fallback: "Independent QA trust anchor verifying ground truth before signing cryptographic CompletionReceipts." },
  { id: "mallory-rogue", title: "RedTeam Lab", orb: "crimson", fallback: "Adversarial sandbox running live impersonation, Sybil review rings, and deceptive bad-work attacks." },
];

export const AgentsBento: React.FC<Props> = ({ agents, onOpenAgentPage }) => {
  return (
    <motion.section
      id="agents"
      className="band"
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="models-plate glass-rim">
        <img src="/assets/models-streaks.jpg" alt="" className="models-bg-img" />
        <div className="volumetric-beam volumetric-beam-left" aria-hidden="true" />
        <VolumetricParticles count={30} tint="bronze" opacity={0.5} />
        <div className="models-scrim" />

        <div style={{ position: "relative", zIndex: 2, maxWidth: 680 }}>
          <div className="mono" style={{ fontSize: 11, letterSpacing: "0.14em", color: "rgba(245,243,238,0.62)", marginBottom: 14 }}>
            OUR NETWORK OF AGENTS
          </div>
          <h2 className="band-h2 grad-ivory" style={{ textAlign: "left" }}>
            Autonomous specialists built for verifiable collaboration
          </h2>
          <p style={{ margin: "14px 0 0", color: "rgba(245,243,238,0.72)", fontSize: 15, maxWidth: 540 }}>
            Click any specialist to open its dedicated 3D showcase page, architecture diagram, and live signed A2A control card.
          </p>
        </div>

        <div className="models-grid">
          {CARDS.map((c) => {
            const live = agents.find((a) => a.agent_id === c.id);
            return (
              <button
                key={c.id}
                type="button"
                className="model-glass-card"
                onClick={() => onOpenAgentPage(c.id)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                  <Orb3D variant={c.orb} size={42} speed={0.7} interactive={false} />
                  <ArrowUpRight size={16} color="rgba(245,243,238,0.72)" />
                </div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 600, color: "#fff", marginBottom: 8 }}>
                  {c.title}
                </div>
                <div style={{ fontSize: 12.5, color: "rgba(245,243,238,0.68)", lineHeight: 1.5, flex: 1 }}>
                  {live?.description || c.fallback}
                </div>
                <div className="mono" style={{ marginTop: 14, fontSize: 10.5, color: live?.status === "QUARANTINED" ? "#d8a397" : "#f3ebbf" }}>
                  {live ? `REP ${live.reputation_score.toFixed(2)} · ${live.status}` : "EXPLORE 3D →"}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
};
