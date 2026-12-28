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

const CARDS: Array<{ id: string; title: string; role: string; orb: OrbVariant; blurb: string }> = [
  {
    id: "nexus-coord",
    title: "Nexus 1",
    role: "Team Coordinator",
    orb: "pearl",
    blurb: "Reads the job, automatically picks the best-trusted teammates, and hands each one only the permissions it needs.",
  },
  {
    id: "sentinel-sec",
    title: "Sentinel 1",
    role: "Security Spotter",
    orb: "eclipse",
    blurb: "Inspects Python code line by line to catch dangerous commands, SQL leaks, and exposed passwords.",
  },
  {
    id: "forge-patch",
    title: "Forge 1",
    role: "Code Fixer",
    orb: "iris",
    blurb: "Turns Sentinel's bug report into a clean, minimal code fix — with a clear checklist of what changed.",
  },
  {
    id: "veritas-qa",
    title: "Veritas 1",
    role: "Independent Tester",
    orb: "sage",
    blurb: "Tests every fix independently before signing a work receipt — so nobody gets rewarded for empty promises.",
  },
  {
    id: "mallory-rogue",
    title: "RedTeam X",
    role: "Stress-Test Lab",
    orb: "crimson",
    blurb: "Runs live fake-ID, bot-review, and sloppy-work attacks so anyone can watch the defenses hold up in real time.",
  },
];

export const AgentsBento: React.FC<Props> = ({ agents, onOpenAgentPage }) => {
  return (
    <motion.section
      id="agents"
      className="band"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="models-plate glass-rim">
        <img src="/assets/models-streaks.jpg" alt="" className="models-bg-img" />
        <div className="volumetric-beam volumetric-beam-left" aria-hidden="true" />
        <VolumetricParticles count={30} tint="bronze" opacity={0.5} />
        <div className="models-scrim" />

        <div style={{ position: "relative", zIndex: 2, maxWidth: 660 }}>
          <div className="mono" style={{ fontSize: 11, letterSpacing: "0.14em", color: "rgba(245,243,238,0.62)", marginBottom: 14 }}>
            MEET THE SPECIALISTS
          </div>
          <h2 className="band-h2 grad-ivory" style={{ textAlign: "left" }}>
            Independent agents built to work as a trusted team
          </h2>
          <p style={{ margin: "14px 0 0", color: "rgba(245,243,238,0.72)", fontSize: 15, maxWidth: 540 }}>
            Click any specialist to open its 3D profile, see how it works under the hood, or pause it live.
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
                <div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 600, color: "#fff", marginBottom: 3 }}>
                  {c.title}
                </div>
                <div className="mono" style={{ fontSize: 10.5, color: "#e8c6b8", marginBottom: 10 }}>
                  {c.role}
                </div>
                <div style={{ fontSize: 13, color: "rgba(245,243,238,0.7)", lineHeight: 1.55, flex: 1 }}>
                  {c.blurb}
                </div>
                <div className="mono" style={{ marginTop: 16, fontSize: 10.5, color: live?.status === "QUARANTINED" ? "#d8a397" : "#f3ebbf" }}>
                  {live ? `TRUST ${live.reputation_score.toFixed(2)} · ${live.status}` : "OPEN PROFILE →"}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
};
