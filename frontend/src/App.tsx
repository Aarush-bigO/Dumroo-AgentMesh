import React, { Suspense, useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Box,
  CheckCircle2,
  ChevronDown,
  Crown,
  FileCheck2,
  GitGraph,
  Lock,
  Network,
  OctagonAlert,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  XCircle,
} from "lucide-react";
import { api, type RegisterAgentPayload } from "./api";
import { AgentInspector } from "./components/AgentInspector";
import { AuditLedger } from "./components/AuditLedger";
import { FlowCanvas } from "./components/FlowCanvas";
import { AgentDetailPage } from "./components/showcase/AgentDetailPage";
import { AgentsBento } from "./components/showcase/AgentsBento";
import { AttacksAccordion } from "./components/showcase/AttacksAccordion";
import { FilmGrainOverlay } from "./components/showcase/CinemaFX";
import { ComparisonBento } from "./components/showcase/ComparisonBento";
import { DunesFooter } from "./components/showcase/DunesFooter";
import { OrchestrationCanvas } from "./components/showcase/OrchestrationCanvas";
import { PillarsShowcase } from "./components/showcase/PillarsShowcase";
import { ShowcaseHero } from "./components/showcase/ShowcaseHero";
import { ShowcaseNav } from "./components/showcase/ShowcaseNav";
import { SemanticDiscoveryCard } from "./components/SemanticDiscoveryCard";
import { TaskLab } from "./components/TaskLab";
import type { DiscoveryResult, MeshState } from "./types";

const LazyReagraphView = React.lazy(() =>
  import("./components/ReagraphCanvas").then((m) => ({ default: m.ReagraphCanvasView }))
);

type GraphEngine = "flow" | "webgl";

export function App() {
  const [state, setState] = useState<MeshState | null>(null);
  const [route, setRoute] = useState<string>("home");
  const [graphEngine, setGraphEngine] = useState<GraphEngine>("flow");
  const [selectedAgentId, setSelectedAgentId] = useState<string>("sentinel-sec");
  const [code, setCode] = useState<string>("");
  const [busyTask, setBusyTask] = useState(false);
  const [busyAttack, setBusyAttack] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [semanticQuery, setSemanticQuery] = useState<string>("detect SQL injection and leaked API keys");
  const [semanticRes, setSemanticRes] = useState<DiscoveryResult | null>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api.getState();
      setState(data);
      setCode((prev) => prev || data.sample_code);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to reach AgentMesh backend on :8000");
    }
  }, []);

  useEffect(() => {
    const syncHash = () => {
      const h = window.location.hash;
      if (h.startsWith("#/agents/")) {
        const id = h.replace("#/agents/", "").split("#")[0];
        setRoute(`agent:${id}`);
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      } else if (h === "#/console") {
        setRoute("console");
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      } else {
        setRoute("home");
        if (h.startsWith("#/home#")) {
          const anchor = h.split("#")[2];
          window.setTimeout(() => {
            document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" });
          }, 80);
        }
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const navigate = useCallback((href: string) => {
    if (href === "#/console") {
      window.location.hash = "#/console";
      setRoute("console");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (href.startsWith("#/agents/")) {
      window.location.hash = href;
      setRoute(`agent:${href.replace("#/agents/", "")}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (href.startsWith("#/home#")) {
      const anchor = href.split("#")[2];
      window.location.hash = "#/home";
      setRoute("home");
      window.setTimeout(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" });
      }, 90);
      return;
    }
    window.location.hash = "#/home";
    setRoute("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = () => {
      void refresh();
    };
    return () => ws.close();
  }, [refresh]);

  const handleRunTask = async () => {
    setBusyTask(true);
    try {
      const res = await api.runTask(code);
      await refresh();
      flash(`Task ${res.task_id}: ${res.status}`);
      if (route !== "console") navigate("#/console");
    } catch (e) {
      flash(e instanceof Error ? e.message : "Task failed");
    } finally {
      setBusyTask(false);
    }
  };

  const handleRunAttack = async (type: "impersonation" | "sybil_reviews" | "bad_work") => {
    setBusyAttack(type);
    try {
      const res = await api.runAttack(type);
      await refresh();
      flash(`${res.title}: ${res.verdict}`);
    } finally {
      setBusyAttack(null);
    }
  };

  const handleRunAllAttacks = async () => {
    setBusyAttack("all");
    if (route !== "home") navigate("#/home#attacks");
    try {
      await api.runAttack("impersonation");
      await api.runAttack("sybil_reviews");
      await api.runAttack("bad_work");
      await refresh();
      flash("All 3 attacks verified.");
    } finally {
      setBusyAttack(null);
    }
  };

  const handleToggleKill = async () => {
    if (!state) return;
    if (state.global_kill_switch) {
      await api.resumeAll();
      flash("Network resumed.");
    } else {
      await api.killAll();
      flash("Emergency stop engaged.");
    }
    await refresh();
  };

  const handleAgentControl = async (agentId: string, action: "pause" | "resume" | "quarantine" | "revoke") => {
    await api.controlAgent(agentId, action);
    await refresh();
    flash(`${agentId} → ${action.toUpperCase()}`);
  };

  const handleRegisterAgent = async (payload: RegisterAgentPayload) => {
    const created = await api.registerAgent(payload);
    await refresh();
    setSelectedAgentId(created.agent_id);
    flash(`Registered ${created.name}`);
  };

  const handleSubmitReview = async (payload: {
    reviewer_agent_id: string;
    subject_agent_id: string;
    task_id: string;
    receipt_id: string;
    rating: number;
    comment: string;
  }) => {
    const res = await api.submitReview(payload);
    await refresh();
    flash(res.verified ? "Verified review accepted." : `Blocked: ${res.rejection_reason}`);
    return res;
  };

  const handleSemanticDiscover = async () => {
    if (!semanticQuery.trim()) return;
    const res = await api.discoverSemantic(semanticQuery);
    setSemanticRes(res);
    if (res.selected_agent_id) {
      setSelectedAgentId(res.selected_agent_id);
      flash(`Matched ${res.selected_agent_name}`);
    }
  };

  const handleVerify = async () => {
    const res = await api.verifyAudit();
    await refresh();
    flash(res.valid ? "Audit chain intact." : `Tamper at seq #${res.broken_at_seq}`);
  };

  const handleTamper = async () => {
    const res = await api.simulateTamper();
    await refresh();
    flash(`Tamper flagged at seq #${res.verify_result.broken_at_seq}`);
  };

  const handleReset = async () => {
    await api.resetNetwork();
    await refresh();
    setSelectedAgentId("sentinel-sec");
    setSemanticRes(null);
    flash("Reset to clean genesis state.");
  };

  if (error && !state) {
    return (
      <div style={{ padding: 64, textAlign: "center" }}>
        <h2 className="grad-ivory">AgentMesh Backend Unreachable</h2>
        <p className="muted">{error}</p>
        <p className="mono dim">Start with: ./scripts/start.sh</p>
        <button className="btn-white" onClick={refresh}>Retry</button>
      </div>
    );
  }

  if (!state) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0f0f0f" }} className="mono muted">
        Initializing AgentMesh…
      </div>
    );
  }

  const selectedAgent = state.agents.find((a) => a.agent_id === selectedAgentId) ?? state.agents[0];
  const latestTask = state.tasks[0] ?? null;
  const activeCount = state.agents.filter((a) => a.status === "ACTIVE" && !a.is_adversary).length;
  const anchorCount = state.agents.filter((a) => a.is_trust_anchor).length;
  const quarantinedCount = state.agents.filter((a) => a.status === "QUARANTINED").length;
  const defendedTypes = Math.min(3, new Set(state.attacks.filter((a) => a.verdict === "DEFENDED").map((a) => a.attack_type)).size);
  const activeAgentRouteId = route.startsWith("agent:") ? route.slice(6) : null;

  const handleAgentPageAction = (agentId: string) => {
    if (agentId === "mallory-rogue") {
      void handleRunAllAttacks();
    } else if (agentId === "veritas-qa") {
      void handleVerify();
      navigate("#/console");
    } else {
      setSelectedAgentId(agentId);
      navigate("#/console");
    }
  };

  return (
    <div className="app-shell">
      <FilmGrainOverlay />

      <ShowcaseNav
        totalEntries={state.audit_integrity.total_entries}
        defendedCount={defendedTypes}
        onNavigate={navigate}
        currentRoute={route}
      />

      {state.global_kill_switch && (
        <div className="kill-banner">
          <OctagonAlert size={16} />
          <span><strong>Emergency Stop Active</strong> — All agent execution halted.</span>
          <button className="btn btn-emerald btn-sm" onClick={handleToggleKill}>
            <Play size={12} /> Resume
          </button>
        </div>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            style={{
              position: "fixed",
              bottom: 22,
              right: 24,
              zIndex: 80,
              padding: "10px 18px",
              borderRadius: 999,
              background: "rgba(22, 19, 17, 0.94)",
              backdropFilter: "blur(16px)",
              border: "1px solid rgba(240, 232, 192, 0.28)",
              color: "#f3ebbf",
              boxShadow: "0 16px 40px rgba(0,0,0,0.5)",
              fontSize: 12.5,
              fontWeight: 500,
            }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait" initial={false}>
        {/* ROUTE 1: Dedicated 3D Agent Showcase Subpage */}
        {activeAgentRouteId && (
          <motion.div
            key={`route-agent-${activeAgentRouteId}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <AgentDetailPage
              agentId={activeAgentRouteId}
              agent={state.agents.find((a) => a.agent_id === activeAgentRouteId)}
              onBack={() => navigate("#/home#agents")}
              onPrimaryAction={handleAgentPageAction}
              onControl={handleAgentControl}
              onRunAllAttacks={handleRunAllAttacks}
            />
          </motion.div>
        )}

        {/* ROUTE 2: Dedicated Developer & Judge Live Console */}
        {route === "console" && (
          <motion.div
            key="route-console"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="console-shell"
          >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", marginBottom: 24 }}>
            <div>
              <button className="btn btn-sm" onClick={() => navigate("#/home")} style={{ marginBottom: 12 }}>
                <ArrowLeft size={13} /> Back to Showcase
              </button>
              <h1 className="band-h2 grad-blush" style={{ fontSize: "clamp(1.9rem, 3.2vw, 2.7rem)" }}>
                Developer Console
              </h1>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: 13.5 }}>
                Live graph topology, AST task runner, custom agent registration, fake-review guard, and audit ledger.
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className={`pill ${wsConnected ? "pill-emerald" : "pill-amber"}`}>
                <span className="dot" style={{ background: wsConnected ? "#f3ebbf" : "#d4a874" }} />
                {wsConnected ? "LIVE" : "SYNC"}
              </span>
              <div className="segmented" role="tablist" aria-label="Graph Renderer">
                <button className={`seg-btn ${graphEngine === "flow" ? "active" : ""}`} onClick={() => setGraphEngine("flow")}>
                  <GitGraph size={12} /> 2D Flow
                </button>
                <button className={`seg-btn ${graphEngine === "webgl" ? "active" : ""}`} onClick={() => setGraphEngine("webgl")}>
                  <Box size={12} /> 3D WebGL
                </button>
              </div>
              <button className="btn btn-sm" onClick={handleReset}><RotateCcw size={12} /> Reset</button>
              <button className={`btn btn-sm ${state.global_kill_switch ? "btn-emerald" : "btn-danger"}`} onClick={handleToggleKill}>
                <OctagonAlert size={12} /> {state.global_kill_switch ? "Resume All" : "Kill All"}
              </button>
            </div>
          </div>

          <div className="telemetry-strip">
            <div className="tele-card">
              <span className="tele-label"><ShieldCheck size={11} /> Active Agents</span>
              <span className="tele-val">{activeCount}</span>
            </div>
            <div className="tele-card">
              <span className="tele-label"><Crown size={11} /> Anchors</span>
              <span className="tele-val">{anchorCount}</span>
            </div>
            <div className="tele-card">
              <span className="tele-label"><FileCheck2 size={11} /> Receipts</span>
              <span className="tele-val">{state.receipts.length}</span>
            </div>
            <div className="tele-card">
              <span className="tele-label"><ShieldAlert size={11} /> Attacks Defended</span>
              <span className="tele-val">{defendedTypes} / 3</span>
            </div>
            <div className="tele-card">
              <span className="tele-label"><ShieldOff size={11} /> Quarantined</span>
              <span className="tele-val">{quarantinedCount}</span>
            </div>
            <div className="tele-card">
              <span className="tele-label"><Lock size={11} /> Audit Chain</span>
              <span className="tele-val" style={{ fontSize: 15 }}>
                {state.audit_integrity.valid ? `Intact (${state.audit_integrity.total_entries})` : `Broken #${state.audit_integrity.broken_at_seq}`}
              </span>
            </div>
          </div>

          <div className="mission-grid" style={{ marginBottom: 22 }}>
            <div className="stack">
              <div className="card">
                <div className="card-header">
                  <div className="card-title"><Network size={14} color="#f3ebbf" /> Live Agent Topology</div>
                </div>
                <div className="card-body">
                  {graphEngine === "flow" ? (
                    <FlowCanvas agents={state.agents} selectedId={selectedAgent?.agent_id ?? null} onSelect={setSelectedAgentId} latestTask={latestTask} globalKilled={state.global_kill_switch} />
                  ) : (
                    <Suspense fallback={<div className="rf-shell" style={{ display: "grid", placeItems: "center", color: "#a3a09a" }}>Loading 3D Graph…</div>}>
                      <LazyReagraphView agents={state.agents} selectedId={selectedAgent?.agent_id ?? null} onSelect={setSelectedAgentId} globalKilled={state.global_kill_switch} />
                    </Suspense>
                  )}
                </div>
              </div>
              <TaskLab code={code} onCodeChange={setCode} onRunTask={handleRunTask} running={busyTask} latestTask={latestTask} globalKilled={state.global_kill_switch} />
            </div>

            <div className="stack">
              {selectedAgent && <AgentInspector agent={selectedAgent} onControl={handleAgentControl} onRegister={handleRegisterAgent} />}
              <SemanticDiscoveryCard query={semanticQuery} onQueryChange={setSemanticQuery} onDiscover={handleSemanticDiscover} result={semanticRes} onSelectAgent={setSelectedAgentId} />

              {/* Collapsed by default so console stays clean & breathable */}
              <details className="card console-details">
                <summary>
                  <span>Discovery Reasoning Logs</span>
                  <ChevronDown size={14} color="#a3a09a" />
                </summary>
                <div className="card-body stack" style={{ gap: 8, paddingTop: 0 }}>
                  {!latestTask || latestTask.discovery_logs.length === 0 ? (
                    <div className="muted" style={{ fontSize: 12 }}>Run a task to inspect routing decisions.</div>
                  ) : (
                    latestTask.discovery_logs.map((dl, idx) => (
                      <div key={idx} className="probe-row" style={{ marginTop: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className="mono" style={{ fontSize: 11, color: "#f3ebbf", fontWeight: 600 }}>{dl.required_capability}</span>
                          <span className="pill pill-emerald">→ {dl.selected_agent_id ?? "NONE"}</span>
                        </div>
                        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
                          {dl.candidates.map((c) => (
                            <div key={c.agent_id} style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 11, color: c.eligible ? "#f5f3ee" : "var(--text-dim)" }}>
                              {c.eligible ? <CheckCircle2 size={12} color="#f3ebbf" style={{ flexShrink: 0, marginTop: 2 }} /> : <XCircle size={12} color="#a3827a" style={{ flexShrink: 0, marginTop: 2 }} />}
                              <div><span className="mono" style={{ fontWeight: 600 }}>{c.agent_id}</span>: {c.reason}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </details>
            </div>
          </div>

          <AuditLedger agents={state.agents} audit={state.audit} integrity={state.audit_integrity} onVerify={handleVerify} onTamper={handleTamper} onSubmitReview={handleSubmitReview} />
          </motion.div>
        )}

        {/* ROUTE 3: Flagship AgentMesh Showcase Homepage */}
        {route === "home" && (
          <motion.div
            key="route-home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            <ShowcaseHero onRunDemo={handleRunTask} />
            <PillarsShowcase state={state} />
            <ComparisonBento />
            <AgentsBento agents={state.agents} onOpenAgentPage={(id) => navigate(`#/agents/${id}`)} />
            <OrchestrationCanvas onOpenConsole={() => navigate("#/console")} onRunTask={handleRunTask} />
            <AttacksAccordion attacks={state.attacks} onRunAttack={handleRunAttack} onRunAll={handleRunAllAttacks} busy={busyAttack} />
            <DunesFooter onRunAllAttacks={handleRunAllAttacks} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default App;
