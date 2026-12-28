import React from "react";
import type { DiscoveryResult } from "../types";

interface Props {
  query: string;
  onQueryChange: (q: string) => void;
  onDiscover: () => Promise<void>;
  result: DiscoveryResult | null;
  onSelectAgent: (id: string) => void;
}

export const SemanticDiscoveryCard: React.FC<Props> = ({
  query,
  onQueryChange,
  onDiscover,
  result,
  onSelectAgent,
}) => (
  <div className="card">
    <div className="card-header">
      <div className="card-title">Semantic Partner Discovery (Likeminds-Style)</div>
    </div>
    <div className="card-body stack" style={{ gap: 8 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          id="semantic-query-input"
          name="semantic_query"
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void onDiscover();
          }}
          placeholder="Describe the task in plain English…"
          style={{
            flex: 1,
            minWidth: 0,
            background: "#06080d",
            border: "1px solid var(--border-strong)",
            borderRadius: 8,
            color: "var(--text)",
            padding: "6px 10px",
            fontSize: 12,
          }}
        />
        <button className="btn btn-primary btn-sm" onClick={onDiscover}>
          Discover
        </button>
      </div>
      {result && (
        <div className="stack" style={{ gap: 5 }}>
          {result.candidates.slice(0, 4).map((c) => (
            <div
              key={c.agent_id}
              className="probe-row"
              style={{
                marginTop: 0,
                borderColor: c.agent_id === result.selected_agent_id ? "rgba(16,185,129,0.5)" : undefined,
                cursor: "pointer",
              }}
              onClick={() => onSelectAgent(c.agent_id)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <span className="mono" style={{ fontWeight: 700, fontSize: 11 }}>{c.agent_id}</span>
                <span className={`pill ${c.eligible ? "pill-emerald" : "pill-rose"}`}>
                  {Math.round(c.capability_match * 100)}% MATCH
                </span>
              </div>
              <div className="muted" style={{ fontSize: 10.5, marginTop: 2 }}>{c.reason}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  </div>
);
