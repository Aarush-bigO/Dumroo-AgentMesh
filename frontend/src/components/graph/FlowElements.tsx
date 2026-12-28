import React, { useMemo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  Handle,
  Position,
  getSmoothStepPath,
  type EdgeProps,
  type NodeProps,
} from "@xyflow/react";
import { Crown, ShieldAlert, ShieldCheck, KeyRound, PauseCircle, Ban } from "lucide-react";
import type { AgentProfile } from "../../types";

export interface MeshNodeData extends Record<string, unknown> {
  agent: AgentProfile;
  globalKilled: boolean;
  isHighlighted: boolean;
  isSelected: boolean;
}

export interface SybilGroupData extends Record<string, unknown> {
  count: number;
  naiveAvg: number;
  eigenScore: number;
}

function accentFor(agent: AgentProfile, globalKilled: boolean): string {
  if (globalKilled || agent.status === "REVOKED" || agent.status === "QUARANTINED") return "#c98676";
  if (agent.status === "PAUSED") return "#d4a874";
  if (agent.is_adversary) return "#c98676";
  if (agent.is_trust_anchor) return "#f3ebbf";
  return "#c8d0ca";
}

function StatusIcon({ agent, globalKilled }: { agent: AgentProfile; globalKilled: boolean }) {
  if (globalKilled || agent.status === "REVOKED") return <Ban size={11} />;
  if (agent.status === "QUARANTINED" || agent.is_adversary) return <ShieldAlert size={11} />;
  if (agent.status === "PAUSED") return <PauseCircle size={11} />;
  if (agent.is_trust_anchor) return <Crown size={11} />;
  return <ShieldCheck size={11} />;
}

export const OrchestratorNode: React.FC<NodeProps> = ({ data }) => {
  const { agent, globalKilled, isHighlighted, isSelected } = data as MeshNodeData;
  const color = accentFor(agent, globalKilled);

  return (
    <div
      className={`rf-card rf-orchestrator ${isSelected ? "rf-selected" : ""} ${isHighlighted ? "rf-active-step" : ""}`}
      style={{ borderColor: color, boxShadow: isHighlighted ? `0 0 28px ${color}66` : isSelected ? `0 0 0 2px ${color}55` : undefined }}
    >
      <Handle type="target" position={Position.Left} className="rf-handle" />
      <Handle type="target" position={Position.Right} id="r-in" className="rf-handle" />
      <Handle type="source" position={Position.Bottom} className="rf-handle" />
      <Handle type="source" position={Position.Left} id="l-out" className="rf-handle" />
      <Handle type="source" position={Position.Right} id="r-out" className="rf-handle" />

      <div className="rf-card-top">
        <span className="rf-badge" style={{ color, borderColor: `${color}66`, background: `${color}1c` }}>
          <StatusIcon agent={agent} globalKilled={globalKilled} />
          ANCHOR · {globalKilled ? "HALTED" : agent.status}
        </span>
        <span className="mono rf-rep-chip" style={{ color }}>
          {Math.round(agent.reputation_score * 100)}
        </span>
      </div>
      <div className="rf-name">{agent.name}</div>
      <div className="rf-sub mono">{agent.owner} · {agent.role}</div>
      <div className="rf-bar">
        <div style={{ width: `${Math.round(agent.reputation_score * 100)}%`, background: color }} />
      </div>
      <div className="rf-footer mono">
        <span><KeyRound size={9} style={{ display: "inline", marginRight: 3 }} />{agent.did.slice(16, 26)}…</span>
        <span>e={agent.eigentrust_score.toFixed(3)}</span>
      </div>
    </div>
  );
};

export const AgentCardNode: React.FC<NodeProps> = ({ data }) => {
  const { agent, globalKilled, isHighlighted, isSelected } = data as MeshNodeData;
  const color = accentFor(agent, globalKilled);

  return (
    <div
      className={`rf-card ${isSelected ? "rf-selected" : ""} ${isHighlighted ? "rf-active-step" : ""}`}
      style={{
        borderColor: color,
        boxShadow: isHighlighted ? `0 0 28px ${color}66` : isSelected ? `0 0 0 2px ${color}55` : undefined,
      }}
    >
      <Handle type="target" position={Position.Top} className="rf-handle" />
      <Handle type="target" position={Position.Left} id="l-in" className="rf-handle" />
      <Handle type="target" position={Position.Right} id="r-in" className="rf-handle" />
      <Handle type="source" position={Position.Top} id="t-out" className="rf-handle" />
      <Handle type="source" position={Position.Bottom} className="rf-handle" />
      <Handle type="source" position={Position.Right} id="r-out" className="rf-handle" />
      <Handle type="source" position={Position.Left} id="l-out" className="rf-handle" />

      <div className="rf-card-top">
        <span className="rf-badge" style={{ color, borderColor: `${color}55`, background: `${color}18` }}>
          <StatusIcon agent={agent} globalKilled={globalKilled} />
          {globalKilled
            ? "HALTED"
            : agent.status === "QUARANTINED"
            ? "QUARANTINED"
            : agent.is_adversary
            ? `ADV · ${agent.status}`
            : agent.is_trust_anchor
            ? `ANCHOR · ${agent.status}`
            : agent.status}
        </span>
        <span className="mono rf-rep-chip" style={{ color }}>
          {Math.round(agent.reputation_score * 100)}
        </span>
      </div>
      <div className="rf-name">{agent.name}</div>
      <div className="rf-sub mono">{agent.capabilities[0] || agent.role}</div>
      <div className="rf-bar">
        <div style={{ width: `${Math.max(2, Math.round(agent.reputation_score * 100))}%`, background: color }} />
      </div>
      <div className="rf-footer mono">
        <span>✓{agent.tasks_completed} / ✗{agent.tasks_failed}</span>
        <span>e={agent.eigentrust_score.toFixed(3)}</span>
      </div>
    </div>
  );
};

export const SybilRingNode: React.FC<NodeProps> = ({ data }) => {
  const { agent, isSelected } = data as MeshNodeData;
  return (
    <div
      className={`rf-sybil-pill ${isSelected ? "rf-selected" : ""}`}
      title={`${agent.name} · Naive=${agent.naive_avg_rating.toFixed(2)}★ vs EigenTrust=${agent.eigentrust_score.toFixed(4)}`}
    >
      <Handle type="target" position={Position.Left} className="rf-handle-hidden" />
      <Handle type="source" position={Position.Right} className="rf-handle-hidden" />
      <div className="mono" style={{ fontSize: 10.5, fontWeight: 700, color: "#fda4af" }}>{agent.agent_id}</div>
      <div className="mono" style={{ fontSize: 9, color: "#94a3b8" }}>
        e={agent.eigentrust_score.toFixed(2)} · ★{agent.naive_avg_rating.toFixed(1)}
      </div>
    </div>
  );
};

export const SybilGroupNode: React.FC<NodeProps> = ({ data }) => {
  const { count, naiveAvg, eigenScore } = data as SybilGroupData;
  return (
    <div className="rf-sybil-group">
      <div className="rf-sybil-group-header mono">
        <span>ISOLATED SYBIL COLLUSION RING ({count} ACCOUNTS)</span>
        <span>
          NAIVE: <strong style={{ color: "#fda4af" }}>{naiveAvg.toFixed(2)}★</strong> · EIGENTRUST:{" "}
          <strong style={{ color: "#6ee7b7" }}>{eigenScore.toFixed(4)}</strong>
        </span>
      </div>
    </div>
  );
};

export interface MeshEdgeData extends Record<string, unknown> {
  label?: string;
  color?: string;
  dashed?: boolean;
  active?: boolean;
  packet?: boolean;
}

export const AnimatedPacketEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}) => {
  const edgeData = (data ?? {}) as MeshEdgeData;
  const color = edgeData.color || "#38bdf8";
  const dashed = Boolean(edgeData.dashed);
  const active = Boolean(edgeData.active);
  const packet = Boolean(edgeData.packet);

  const [edgePath, labelX, labelY] = useMemo(
    () =>
      getSmoothStepPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
        borderRadius: 16,
      }),
    [sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition]
  );

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: color,
          strokeWidth: active ? 3.2 : dashed ? 1.7 : 2.1,
          strokeOpacity: active ? 1 : dashed ? 0.72 : 0.78,
          strokeDasharray: dashed ? "6 5" : undefined,
          filter: active ? `drop-shadow(0 0 8px ${color})` : undefined,
        }}
      />
      {packet && !dashed && (
        <circle r={active ? 5 : 3.5} fill={color} style={{ filter: `drop-shadow(0 0 6px ${color})` }}>
          <animateMotion dur={active ? "1.1s" : "2.8s"} repeatCount="indefinite" path={edgePath} />
        </circle>
      )}
      {edgeData.label && (
        <EdgeLabelRenderer>
          <div
            className={`rf-edge-label mono ${dashed ? "rf-edge-label-danger" : ""} ${active ? "rf-edge-label-active" : ""}`}
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              borderColor: active ? color : undefined,
              color: active ? "#ffffff" : undefined,
            }}
          >
            {edgeData.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};
