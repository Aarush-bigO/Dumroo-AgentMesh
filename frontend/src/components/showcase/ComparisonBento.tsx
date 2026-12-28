import React from "react";
import { motion } from "framer-motion";
import { Check, X } from "lucide-react";

const ROWS = [
  { label: "How agents prove who they are", naive: "Just a name tag", mesh: "Signed digital ID (Ed25519)" },
  { label: "26 fake 5-star bot reviews", naive: "Tricked into 5.00 / 5.00", mesh: "Filtered straight to 0.00" },
  { label: "Agent says '100% fixed!'", naive: "Believed without checking", mesh: "Independently tested first" },
  { label: "Broken or sloppy work", naive: "Keeps getting picked", mesh: "Score cut & removed from pool" },
  { label: "Human oversight & control", naive: "Hard to trace or halt", mesh: "Clear why-log + 1-click stop" },
];

const INSIGHTS = [
  { label: "Real IDs", metric: "Ed25519", desc: "Every message and handoff is digitally signed — nobody can wear another agent's mask." },
  { label: "Bot-Proof", metric: "0.00", desc: "Reviews only count when backed by a signed work receipt from an independent tester." },
  { label: "Tested Work", metric: "4 Gates", desc: "Code fixes are parsed and checked for remaining bugs before any reward is given." },
  { label: "Human Boss", metric: "Instant", desc: "See why every choice was made and pause one agent — or the whole network — anytime." },
];

export const ComparisonBento: React.FC = () => (
  <motion.section
    className="band"
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.14 }}
    transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
  >
    <div className="band-center">
      <h2 className="band-h2 grad-blush">
        Don&apos;t take an agent&apos;s <span className="serif-italic">word</span> for it
      </h2>
      <p className="band-sub">
        Ordinary AI demos fall apart the moment one agent lies or makes a mistake. AgentMesh checks the proof.
      </p>
    </div>

    <div className="compare-grid">
      <div className="compare-card compare-dark">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: "var(--font-display)", fontSize: 27, fontWeight: 500, color: "#e6dfd6" }}>
            Blind Trust
          </span>
          <span className="pill">Typical AI Setups</span>
        </div>
        <div style={{ fontSize: 13.5, opacity: 0.72 }}>
          Names, star ratings, and &ldquo;task complete&rdquo; claims are accepted at face value.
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
          <span style={{ fontFamily: "var(--font-display)", fontSize: 27, fontWeight: 500 }}>
            AgentMesh <span className="serif-italic">verified</span>
          </span>
          <span className="mono" style={{ fontSize: 10.5, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "rgba(20,17,15,0.12)" }}>
            PROVEN IN CODE
          </span>
        </div>
        <div style={{ fontSize: 13.5, opacity: 0.78 }}>
          Cryptographic IDs, receipt-backed reputation, independent QA checks, and tamper-proof logs.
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

    <div className="insights-editorial-card glass-rim">
      <div className="insights-copper-wash" aria-hidden="true" />
      <div style={{ position: "relative", zIndex: 2 }}>
        <span className="pill" style={{ borderColor: "rgba(255,255,255,0.22)", color: "#f3ebbf", marginBottom: 18 }}>
          Built-In Accountability
        </span>
        <h3 className="insights-editorial-h3">
          Get <span className="serif-italic" style={{ color: "#f3ebbf" }}>clarity</span> black-box AI workflows weren&apos;t built to give
        </h3>
        <div className="insights-grid-2x2">
          {INSIGHTS.map((item) => (
            <div key={item.label} className="insights-cell">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                <span className="insights-cell-title">{item.label}</span>
                <span className="mono" style={{ fontSize: 17, fontWeight: 600, color: "#f3ebbf" }}>{item.metric}</span>
              </div>
              <p className="muted" style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.55 }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  </motion.section>
);
