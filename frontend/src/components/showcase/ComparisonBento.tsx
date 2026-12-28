import React from "react";
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";

const ROWS = [
  { label: "Cryptographic identity", naive: "Agent ID string only", mesh: "Ed25519 did:key + replay guard" },
  { label: "Fake 5★ Sybil ring (26 reviews)", naive: "Fooled at 5.00 / 5.00", mesh: "EigenTrust-lite = 0.0000" },
  { label: "Task completion verification", naive: "Trusts '100% fixed!' prose", mesh: "Independent AST QA + receipt" },
  { label: "Bad work consequence", naive: "Keeps earning tasks", mesh: "Slashed 0.50 → 0.15 + quarantined" },
  { label: "Human oversight & stop", naive: "Opaque prompt logs", mesh: "SHA-256 ledger + instant kill-switch" },
];

export const ComparisonBento: React.FC = () => (
  <motion.section
    className="band"
    initial={{ opacity: 0, y: 26 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.14 }}
    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
  >
    <div className="band-center">
      <h2 className="band-h2 grad-blush">
        Let the network <span className="serif-italic">prove</span> it
      </h2>
      <p className="band-sub">
        Prompt-only multi-agent networks break the moment one bad actor lies. AgentMesh enforces trust in code.
      </p>
    </div>

    <div className="compare-grid">
      <div className="compare-card compare-dark">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 500, color: "#e6dfd6" }}>
            Prompt-Only
          </span>
          <span className="pill">Fragile</span>
        </div>
        <div style={{ fontSize: 13.5, opacity: 0.72 }}>
          Identity, ratings, and completion checks rely purely on trusting LLM claims.
        </div>
        <div>
          {ROWS.map((r) => (
            <div key={r.label} className="compare-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <X size={14} color="#a3938d" /> {r.label}
              </span>
              <span className="mono" style={{ fontSize: 11.5, color: "#c2b3ac" }}>{r.naive}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="compare-card compare-gold">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 500 }}>
            AgentMesh <span className="serif-italic">verifiable</span>
          </span>
          <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "rgba(20,17,15,0.12)" }}>
            ENFORCED
          </span>
        </div>
        <div style={{ fontSize: 13.5, opacity: 0.78 }}>
          Real Ed25519 signatures, seed-anchored EigenTrust-lite, AST QA gates, and SHA-256 auditability.
        </div>
        <div>
          {ROWS.map((r) => (
            <div key={r.label} className="compare-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 500 }}>
                <Check size={15} color="#2c241d" /> {r.label}
              </span>
              <span className="mono" style={{ fontSize: 11.5, fontWeight: 600 }}>{r.mesh}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </motion.section>
);
