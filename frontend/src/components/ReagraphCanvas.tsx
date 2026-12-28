import React, { Component, useMemo, type ReactNode } from "react";
import { GraphCanvas, darkTheme, type GraphEdge, type GraphNode } from "reagraph";
import type { AgentProfile } from "../types";

interface Props {
  agents: AgentProfile[];
  selectedId: string | null;
  onSelect: (agentId: string) => void;
  globalKilled: boolean;
}

class WebGLErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: "" };
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 36, textAlign: "center" }} className="muted">
          WebGL 3D renderer unavailable in this browser context ({this.state.message}). Switch back to{" "}
          <strong>FlowCanvas (2D)</strong> for full interactive node editing.
        </div>
      );
    }
    return this.props.children;
  }
}

export const ReagraphCanvasView: React.FC<Props> = ({ agents, selectedId, onSelect, globalKilled }) => {
  const { nodes, edges } = useMemo(() => {
    const ids = new Set(agents.map((a) => a.agent_id));
    const n: GraphNode[] = agents.map((a) => {
      const fill =
        globalKilled || a.status === "REVOKED" || a.status === "QUARANTINED"
          ? "#c98676"
          : a.status === "PAUSED"
          ? "#e2a462"
          : a.is_adversary
          ? "#fb7185"
          : a.is_trust_anchor
          ? "#f3ebbf"
          : "#bcd4cb";
      return {
        id: a.agent_id,
        label: a.agent_id.startsWith("sybil-")
          ? `${a.agent_id} (e=${a.eigentrust_score.toFixed(1)})`
          : `${a.name} (${Math.round(a.reputation_score * 100)})`,
        fill,
        size: a.agent_id.startsWith("sybil-") ? 5 : a.is_trust_anchor ? 10 : Math.max(6, a.reputation_score * 9),
      };
    });

    const e: GraphEdge[] = [
      { id: "rg-1", source: "nexus-coord", target: "sentinel-sec", label: "scan", fill: "#f3ebbf" },
      { id: "rg-2", source: "sentinel-sec", target: "forge-patch", label: "findings", fill: "#e8c6b8" },
      { id: "rg-3", source: "forge-patch", target: "veritas-qa", label: "patch", fill: "#bcd4cb" },
      { id: "rg-4", source: "veritas-qa", target: "nexus-coord", label: "receipt", fill: "#f3ebbf" },
    ];
    if (ids.has("mallory-rogue")) {
      e.push({ id: "rg-mal", source: "mallory-rogue", target: "sentinel-sec", label: "spoof blocked", fill: "#c98676" });
    }
    if (ids.has("shoddy-coder")) {
      e.push({ id: "rg-sho", source: "shoddy-coder", target: "veritas-qa", label: "slashed QA", fill: "#c98676" });
    }
    const sybils = agents.filter((a) => a.agent_id.startsWith("sybil-"));
    for (let i = 0; i < sybils.length; i++) {
      for (let j = i + 1; j < sybils.length; j++) {
        e.push({
          id: `rg-syb-${i}-${j}`,
          source: sybils[i].agent_id,
          target: sybils[j].agent_id,
          fill: "#c98676",
        });
      }
    }
    return { nodes: n, edges: e };
  }, [agents, globalKilled]);

  const theme = useMemo(
    () => ({
      ...darkTheme,
      canvas: { ...darkTheme.canvas, background: "#070a12" },
      node: {
        ...darkTheme.node,
        inactiveOpacity: 0.9,
        label: {
          ...darkTheme.node.label,
          color: "#f1f5f9",
          stroke: "#070a12",
          activeColor: "#ffffff",
        },
      },
      edge: {
        ...darkTheme.edge,
        label: {
          ...darkTheme.edge.label,
          color: "#cbd5e1",
          stroke: "#070a12",
          activeColor: "#ffffff",
        },
      },
    }),
    []
  );

  return (
    <div className="rf-shell" style={{ height: 470 }}>
      <WebGLErrorBoundary>
        <GraphCanvas
          nodes={nodes}
          edges={edges}
          theme={theme}
          layoutType="forceDirected3d"
          labelType="all"
          selections={selectedId ? [selectedId] : []}
          onNodeClick={(node) => onSelect(node.id)}
          edgeArrowPosition="end"
          animated
          cameraMode="rotate"
        />
      </WebGLErrorBoundary>
      <div className="rg-overlay mono">
        reagraph · WebGL 3D Force Graph · Drag to orbit · Scroll to zoom · Click any node to inspect
      </div>
    </div>
  );
};
