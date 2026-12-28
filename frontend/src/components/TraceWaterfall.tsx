import React, { useState } from "react";
import { ArrowRight, CheckCircle2, ShieldAlert, KeyRound } from "lucide-react";
import type { TraceStep } from "../types";

interface Props {
  steps: TraceStep[];
}

export const TraceWaterfall: React.FC<Props> = ({ steps }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  if (!steps.length) {
    return <div className="muted" style={{ fontSize: 12 }}>No execution trace spans yet.</div>;
  }

  const total = Math.max(steps.length, 1);
  const active = steps[Math.min(selectedIdx, steps.length - 1)];

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="metric-label" style={{ display: "flex", justifyContent: "space-between" }}>
        <span>AgentNeo-Style Execution Trace Waterfall ({steps.length} Spans)</span>
        <span className="mono dim">Click any span to inspect cryptographic proof &amp; WHY</span>
      </div>

      {/* Waterfall bars */}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        {steps.map((s, idx) => {
          const isSel = idx === selectedIdx;
          const color =
            s.status === "OK" || s.status === "PASS"
              ? "#10b981"
              : s.status === "HALTED"
              ? "#f59e0b"
              : "#f43f5e";
          const startPct = (idx / total) * 82;
          const widthPct = Math.max(14, (1 / total) * 95);

          return (
            <button
              key={idx}
              type="button"
              className={`wf-row ${isSel ? "wf-row-selected" : ""}`}
              onClick={() => setSelectedIdx(idx)}
            >
              <div className="wf-label mono">
                <span className="dim">#{idx + 1}</span>{" "}
                <strong style={{ color: "#e2e8f0" }}>{s.step}</strong>
              </div>
              <div className="wf-track">
                <div
                  className="wf-bar"
                  style={{
                    left: `${startPct}%`,
                    width: `${widthPct}%`,
                    background: `linear-gradient(90deg, ${color}cc, ${color}88)`,
                    borderColor: color,
                  }}
                >
                  <span className="mono">{s.status}</span>
                </div>
              </div>
              <div className="wf-actors mono dim">
                {s.actor} <ArrowRight size={10} style={{ display: "inline", verticalAlign: "-1px" }} /> {s.target}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Span Inspector */}
      {active && (
        <div className="probe-row" style={{ marginTop: 2, borderColor: "rgba(56,189,248,0.35)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {active.status === "OK" || active.status === "PASS" ? (
                <CheckCircle2 size={14} color="#10b981" />
              ) : (
                <ShieldAlert size={14} color="#f43f5e" />
              )}
              <span className="mono" style={{ fontWeight: 700, fontSize: 12 }}>
                {active.actor} → {active.target} ({active.step})
              </span>
            </div>
            <span className="mono dim" style={{ fontSize: 10.5 }}>{active.timestamp}</span>
          </div>
          <div style={{ fontSize: 12, marginTop: 6, color: "#e2e8f0" }}>
            <strong style={{ color: "#7dd3fc" }}>WHY:</strong> {active.why}
          </div>
          {Object.keys(active.data || {}).length > 0 && (
            <div className="mono dim" style={{ fontSize: 10.5, marginTop: 6, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <KeyRound size={11} color="#818cf8" />
              {JSON.stringify(active.data)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
