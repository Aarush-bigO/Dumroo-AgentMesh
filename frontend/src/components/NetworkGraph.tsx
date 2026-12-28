import React from "react";
import type { AgentProfile, TaskRecord } from "../types";

interface Props {
  agents: AgentProfile[];
  selectedId: string | null;
  onSelect: (agentId: string) => void;
  latestTask: TaskRecord | null;
  globalKilled: boolean;
}

interface NodePos {
  x: number;
  y: number;
}

const BASE_POSITIONS: Record<string, NodePos> = {
  "nexus-coord": { x: 350, y: 78 },
  "sentinel-sec": { x: 165, y: 215 },
  "forge-patch": { x: 350, y: 270 },
  "veritas-qa": { x: 535, y: 215 },
  "mallory-rogue": { x: 95, y: 82 },
  "shoddy-coder": { x: 605, y: 82 },
};

function getNodePosition(agent: AgentProfile, sybilIndex: number, sybilTotal: number): NodePos {
  if (BASE_POSITIONS[agent.agent_id]) return BASE_POSITIONS[agent.agent_id];
  if (agent.agent_id.startsWith("sybil-")) {
    const startX = 180;
    const span = 340;
    const step = sybilTotal > 1 ? span / (sybilTotal - 1) : 0;
    return { x: startX + sybilIndex * step, y: 375 };
  }
  return { x: 350, y: 360 };
}

function statusColor(agent: AgentProfile, globalKilled: boolean): string {
  if (globalKilled || agent.status === "REVOKED") return "#f43f5e";
  if (agent.status === "QUARANTINED") return "#f43f5e";
  if (agent.status === "PAUSED") return "#f59e0b";
  if (agent.is_adversary) return "#fb7185";
  if (agent.is_trust_anchor) return "#38bdf8";
  return "#10b981";
}

export const NetworkGraph: React.FC<Props> = ({
  agents,
  selectedId,
  onSelect,
  latestTask,
  globalKilled,
}) => {
  const sybils = agents.filter((a) => a.agent_id.startsWith("sybil-"));
  const posMap: Record<string, NodePos> = {};
  let sybilIdx = 0;
  for (const a of agents) {
    posMap[a.agent_id] = getNodePosition(a, a.agent_id.startsWith("sybil-") ? sybilIdx++ : 0, sybils.length);
  }

  const hasSybil = sybils.length > 0;
  const viewH = hasSybil ? 430 : 340;

  // Honest orchestration edges
  const activeEdges: Array<{ from: string; to: string; label: string; color: string; dashed?: boolean }> = [
    { from: "nexus-coord", to: latestTask?.selected_agents.analyst || "sentinel-sec", label: "discover + scan", color: "#38bdf8" },
    { from: latestTask?.selected_agents.analyst || "sentinel-sec", to: latestTask?.selected_agents.patcher || "forge-patch", label: "signed findings", color: "#818cf8" },
    { from: latestTask?.selected_agents.patcher || "forge-patch", to: latestTask?.selected_agents.verifier || "veritas-qa", label: "patch artifact", color: "#10b981" },
    { from: latestTask?.selected_agents.verifier || "veritas-qa", to: "nexus-coord", label: "CompletionReceipt", color: "#10b981" },
  ];

  // Adversarial edges
  const attackEdges: Array<{ from: string; to: string; label: string }> = [];
  if (posMap["mallory-rogue"]) {
    attackEdges.push({ from: "mallory-rogue", to: "sentinel-sec", label: "spoof blocked" });
  }
  if (posMap["shoddy-coder"]) {
    attackEdges.push({ from: "shoddy-coder", to: "veritas-qa", label: "slashed QA" });
  }

  return (
    <div>
      <div className="graph-wrap">
        <svg viewBox={`0 0 700 ${viewH}`} width="100%" style={{ display: "block", minHeight: 280 }}>
          <defs>
            <marker id="arrow-sky" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>
            <marker id="arrow-emerald" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
            </marker>
            <marker id="arrow-indigo" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#818cf8" />
            </marker>
            <marker id="arrow-rose" viewBox="0 0 10 10" refX="26" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
            </marker>
          </defs>

          {/* Sybil cluster ring box */}
          {hasSybil && (
            <g>
              <rect
                x="130"
                y="340"
                width="440"
                height="72"
                rx="14"
                fill="rgba(244,63,94,0.06)"
                stroke="rgba(244,63,94,0.35)"
                strokeDasharray="5 5"
              />
              <text x="350" y="333" textAnchor="middle" fill="#fda4af" fontSize="10" fontFamily="JetBrains Mono, monospace">
                ISOLATED SYBIL COLLUSION RING · EIGENTRUST FLOW = 0.0000
              </text>
              {sybils.slice(0, -1).map((s, idx) => {
                const a = posMap[s.agent_id];
                const b = posMap[sybils[idx + 1].agent_id];
                return (
                  <line
                    key={`syb-edge-${s.agent_id}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="rgba(244,63,94,0.5)"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                );
              })}
            </g>
          )}

          {/* Active handoff edges */}
          {activeEdges.map((e, i) => {
            const p1 = posMap[e.from];
            const p2 = posMap[e.to];
            if (!p1 || !p2) return null;
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            const markerId =
              e.color === "#38bdf8" ? "url(#arrow-sky)" : e.color === "#818cf8" ? "url(#arrow-indigo)" : "url(#arrow-emerald)";
            return (
              <g key={`edge-${i}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={globalKilled ? "rgba(244,63,94,0.35)" : e.color}
                  strokeOpacity={globalKilled ? 0.5 : 0.72}
                  strokeWidth="2"
                  className={globalKilled ? "" : "edge-animated"}
                  markerEnd={globalKilled ? "url(#arrow-rose)" : markerId}
                />
                <rect
                  x={mx - 44}
                  y={my - 9}
                  width="88"
                  height="16"
                  rx="8"
                  fill="#0a0e17"
                  stroke="rgba(148,163,184,0.22)"
                />
                <text x={mx} y={my + 3} textAnchor="middle" fill="#cbd5e1" fontSize="9.2" fontFamily="JetBrains Mono, monospace">
                  {e.label}
                </text>
              </g>
            );
          })}

          {/* Blocked adversary edges */}
          {attackEdges.map((e, i) => {
            const p1 = posMap[e.from];
            const p2 = posMap[e.to];
            if (!p1 || !p2) return null;
            const mx = (p1.x + p2.x) / 2;
            const my = (p1.y + p2.y) / 2;
            return (
              <g key={`atk-${i}`}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#f43f5e"
                  strokeOpacity="0.65"
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                  markerEnd="url(#arrow-rose)"
                />
                <text x={mx} y={my - 6} textAnchor="middle" fill="#fda4af" fontSize="9" fontFamily="JetBrains Mono, monospace">
                  {e.label}
                </text>
              </g>
            );
          })}

          {/* Agent Nodes */}
          {agents.map((agent) => {
            const pos = posMap[agent.agent_id];
            if (!pos) return null;
            const color = statusColor(agent, globalKilled);
            const isSel = selectedId === agent.agent_id;
            const isSybil = agent.agent_id.startsWith("sybil-");
            const r = isSybil ? 17 : agent.is_trust_anchor ? 27 : 24;
            return (
              <g
                key={agent.agent_id}
                className="graph-node"
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onSelect(agent.agent_id)}
              >
                {isSel && (
                  <circle r={r + 8} fill="none" stroke={color} strokeOpacity="0.42" strokeWidth="2.5" />
                )}
                <circle r={r} fill="#0f172a" stroke={color} strokeWidth={isSel ? 2.6 : 1.9} />
                {/* Reputation ring arc text */}
                <text
                  y={isSybil ? 4 : -1}
                  textAnchor="middle"
                  fill={color}
                  fontSize={isSybil ? 9.5 : 11}
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {isSybil ? agent.eigentrust_score.toFixed(1) : `${Math.round(agent.reputation_score * 100)}`}
                </text>
                {!isSybil && (
                  <text y="11" textAnchor="middle" fill="#94a3b8" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
                    REP
                  </text>
                )}
                {/* Label below */}
                <text
                  y={r + 14}
                  textAnchor="middle"
                  fill={isSel ? "#ffffff" : "#e2e8f0"}
                  fontSize={isSybil ? 9 : 11}
                  fontWeight={isSel ? "700" : "600"}
                  fontFamily="Inter, sans-serif"
                >
                  {isSybil ? agent.agent_id : agent.name}
                </text>
                {!isSybil && (
                  <text
                    y={r + 25}
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="8.8"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {agent.is_trust_anchor ? "ANCHOR · " : ""}
                    {globalKilled ? "HALTED" : agent.status}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="graph-legend">
        <span><span className="dot" style={{ background: "#38bdf8", marginRight: 5 }} />Trust Anchor (Seed)</span>
        <span><span className="dot" style={{ background: "#10b981", marginRight: 5 }} />Active Specialist</span>
        <span><span className="dot" style={{ background: "#f59e0b", marginRight: 5 }} />Paused by Operator</span>
        <span><span className="dot" style={{ background: "#f43f5e", marginRight: 5 }} />Quarantined / Adversary</span>
        <span className="dim">Click any node to inspect its signed A2A Agent Card & controls.</span>
      </div>
    </div>
  );
};
