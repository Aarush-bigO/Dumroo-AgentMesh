import React, { useEffect, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useNodesInitialized,
  type Edge,
  type Node,
} from "@xyflow/react";
import { Play, Square } from "lucide-react";
import type { AgentProfile, TaskRecord } from "../types";
import {
  AgentCardNode,
  AnimatedPacketEdge,
  OrchestratorNode,
  SybilGroupNode,
  SybilRingNode,
} from "./graph/FlowElements";

interface Props {
  agents: AgentProfile[];
  selectedId: string | null;
  onSelect: (agentId: string) => void;
  latestTask: TaskRecord | null;
  globalKilled: boolean;
}

const NODE_TYPES = {
  orchestrator: OrchestratorNode,
  agent: AgentCardNode,
  sybil: SybilRingNode,
  sybilGroup: SybilGroupNode,
};

const EDGE_TYPES = {
  packet: AnimatedPacketEdge,
};

const REPLAY_STEPS = [
  { edgeId: "e-coord-sec", nodes: ["nexus-coord", "sentinel-sec"], caption: "Step 1/4 · Autonomous discovery + Ed25519 envelope + [code:read] token → sentinel-sec" },
  { edgeId: "e-sec-forge", nodes: ["sentinel-sec", "forge-patch"], caption: "Step 2/4 · Signed AST findings handed off → forge-patch" },
  { edgeId: "e-forge-veritas", nodes: ["forge-patch", "veritas-qa"], caption: "Step 3/4 · Patch artifact sent for independent AST verification → veritas-qa" },
  { edgeId: "e-veritas-coord", nodes: ["veritas-qa", "nexus-coord"], caption: "Step 4/4 · Ed25519 CompletionReceipt returned → EigenTrust-lite updated & SHA-256 logged" },
];

const FlowCanvasInner: React.FC<Props> = ({ agents, selectedId, onSelect, globalKilled }) => {
  const [replaying, setReplaying] = useState(false);
  const [stepIdx, setStepIdx] = useState<number>(-1);
  const { fitView } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const shellRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!nodesInitialized) return;
    const runFit = () => void fitView({ padding: 0.14, duration: 0, includeHiddenNodes: false });
    runFit();
    const raf1 = requestAnimationFrame(runFit);
    const t1 = window.setTimeout(runFit, 180);
    const t2 = window.setTimeout(runFit, 480);

    const el = shellRef.current;
    const ro = el ? new ResizeObserver(() => runFit()) : null;
    if (el && ro) ro.observe(el);

    return () => {
      cancelAnimationFrame(raf1);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
    };
  }, [nodesInitialized, agents.length, fitView]);

  useEffect(() => {
    if (!replaying) return;
    setStepIdx(0);
    const id = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= REPLAY_STEPS.length - 1) {
          setReplaying(false);
          return -1;
        }
        return prev + 1;
      });
    }, 1500);
    return () => window.clearInterval(id);
  }, [replaying]);

  const activeStep = stepIdx >= 0 ? REPLAY_STEPS[stepIdx] : null;
  const sybils = useMemo(() => agents.filter((a) => a.agent_id.startsWith("sybil-")), [agents]);

  const nodes: Node[] = useMemo(() => {
    const out: Node[] = [];
    const pos: Record<string, { x: number; y: number }> = {
      "nexus-coord": { x: 266, y: 12 },
      "sentinel-sec": { x: 16, y: 158 },
      "forge-patch": { x: 270, y: 286 },
      "veritas-qa": { x: 524, y: 158 },
      "mallory-rogue": { x: -290, y: 158 },
      "shoddy-coder": { x: 830, y: 158 },
    };

    if (sybils.length > 0) {
      const avgNaive = sybils.reduce((acc, s) => acc + s.naive_avg_rating, 0) / sybils.length;
      const maxEigen = Math.max(...sybils.map((s) => s.eigentrust_score));
      out.push({
        id: "sybil-group",
        type: "sybilGroup",
        position: { x: 16, y: 422 },
        style: { width: 712, height: 96, zIndex: 0 },
        draggable: false,
        selectable: false,
        data: { count: sybils.length, naiveAvg: avgNaive, eigenScore: maxEigen },
      });
    }

    let sybIdx = 0;
    for (const agent of agents) {
      const isHighlighted = activeStep ? activeStep.nodes.includes(agent.agent_id) : false;
      const isSelected = selectedId === agent.agent_id;

      if (agent.agent_id.startsWith("sybil-")) {
        out.push({
          id: agent.agent_id,
          type: "sybil",
          position: { x: 34 + sybIdx * 138, y: 460 },
          style: { zIndex: 10 },
          data: { agent, globalKilled, isHighlighted, isSelected },
        });
        sybIdx++;
        continue;
      }

      out.push({
        id: agent.agent_id,
        type: agent.agent_id === "nexus-coord" ? "orchestrator" : "agent",
        position: pos[agent.agent_id] ?? { x: 270, y: 540 },
        style: { zIndex: 10 },
        data: { agent, globalKilled, isHighlighted, isSelected },
      });
    }
    return out;
  }, [agents, activeStep, selectedId, globalKilled, sybils]);

  const edges: Edge[] = useMemo(() => {
    const ids = new Set(agents.map((a) => a.agent_id));
    const list: Edge[] = [
      {
        id: "e-coord-sec",
        type: "packet",
        source: "nexus-coord",
        sourceHandle: "l-out",
        target: "sentinel-sec",
        data: {
          label: "discover + scan",
          color: globalKilled ? "#c98676" : "#f3ebbf",
          packet: !globalKilled,
          active: activeStep?.edgeId === "e-coord-sec",
        },
      },
      {
        id: "e-sec-forge",
        type: "packet",
        source: "sentinel-sec",
        sourceHandle: "r-out",
        target: "forge-patch",
        targetHandle: "l-in",
        data: {
          label: "signed findings",
          color: globalKilled ? "#c98676" : "#e8c6b8",
          packet: !globalKilled,
          active: activeStep?.edgeId === "e-sec-forge",
        },
      },
      {
        id: "e-forge-veritas",
        type: "packet",
        source: "forge-patch",
        sourceHandle: "r-out",
        target: "veritas-qa",
        targetHandle: "l-in",
        data: {
          label: "patch artifact",
          color: globalKilled ? "#c98676" : "#c8d0ca",
          packet: !globalKilled,
          active: activeStep?.edgeId === "e-forge-veritas",
        },
      },
      {
        id: "e-veritas-coord",
        type: "packet",
        source: "veritas-qa",
        sourceHandle: "t-out",
        target: "nexus-coord",
        targetHandle: "r-in",
        data: {
          label: "CompletionReceipt",
          color: globalKilled ? "#c98676" : "#f3ebbf",
          packet: !globalKilled,
          active: activeStep?.edgeId === "e-veritas-coord",
        },
      },
    ];

    if (ids.has("mallory-rogue")) {
      list.push({
        id: "e-mallory-sec",
        type: "packet",
        source: "mallory-rogue",
        sourceHandle: "r-out",
        target: "sentinel-sec",
        targetHandle: "l-in",
        data: { label: "spoof blocked", color: "#c98676", dashed: true },
      });
    }
    if (ids.has("shoddy-coder")) {
      list.push({
        id: "e-shoddy-veritas",
        type: "packet",
        source: "shoddy-coder",
        sourceHandle: "l-out",
        target: "veritas-qa",
        targetHandle: "r-in",
        data: { label: "slashed QA", color: "#c98676", dashed: true },
      });
    }

    for (let i = 0; i < sybils.length - 1; i++) {
      list.push({
        id: `e-syb-${i}`,
        type: "packet",
        source: sybils[i].agent_id,
        target: sybils[i + 1].agent_id,
        data: { color: "#c98676", dashed: true },
      });
    }

    return list;
  }, [agents, activeStep, globalKilled, sybils]);

  return (
    <div style={{ position: "relative" }}>
      <div className="rf-shell" ref={shellRef}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.14, duration: 0 }}
          colorMode="dark"
          minZoom={0.28}
          maxZoom={1.7}
          onNodeClick={(_, node) => {
            if (node.id !== "sybil-group") onSelect(node.id);
          }}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.1} color="rgba(148,163,184,0.16)" />
          <Controls showInteractive={false} />
        </ReactFlow>

        {/* Replay button overlay */}
        <div className="rf-replay-bar">
          <button
            className={`btn btn-sm ${replaying ? "btn-danger" : "btn-primary"}`}
            onClick={() => {
              if (replaying) {
                setReplaying(false);
                setStepIdx(-1);
              } else {
                setReplaying(true);
              }
            }}
          >
            {replaying ? <Square size={11} /> : <Play size={11} />}
            {replaying ? "Stop Replay" : "Replay Handoff"}
          </button>
          {activeStep && <div className="rf-replay-caption mono">{activeStep.caption}</div>}
        </div>
      </div>

      <div className="graph-legend">
        <span><span className="dot" style={{ background: "#f3ebbf", marginRight: 5 }} />Trust Anchor</span>
        <span><span className="dot" style={{ background: "#bcd4cb", marginRight: 5 }} />Active Specialist</span>
        <span><span className="dot" style={{ background: "#e2a462", marginRight: 5 }} />Paused</span>
        <span><span className="dot" style={{ background: "#c98676", marginRight: 5 }} />Quarantined / Adversary</span>
        <span className="dim">Drag nodes · scroll to zoom · click any card to inspect signed DID &amp; controls.</span>
      </div>
    </div>
  );
};

export const FlowCanvas: React.FC<Props> = (props) => (
  <ReactFlowProvider>
    <FlowCanvasInner {...props} />
  </ReactFlowProvider>
);
