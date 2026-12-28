import React, { useState } from "react";
import { Pause, Play, Plus, ShieldOff, X } from "lucide-react";
import type { AgentProfile } from "../types";
import type { RegisterAgentPayload } from "../api";

interface Props {
  agent: AgentProfile;
  onControl: (agentId: string, action: "pause" | "resume" | "quarantine" | "revoke") => Promise<void>;
  onRegister: (payload: RegisterAgentPayload) => Promise<void>;
}

export const AgentInspector: React.FC<Props> = ({ agent, onControl, onRegister }) => {
  const [showForm, setShowForm] = useState(false);
  const [agentId, setAgentId] = useState("aegis-audit");
  const [name, setName] = useState("Aegis Specialist");
  const [owner, setOwner] = useState("Judge Sandbox");
  const [role, setRole] = useState("Security Specialist");
  const [desc, setDesc] = useState("Audits Python code for SQL injection, eval, pickle deserialization, and secret leaks.");
  const [caps, setCaps] = useState("security_scan");
  const [scopes, setScopes] = useState("code:read");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await onRegister({
        agent_id: agentId.trim().toLowerCase(),
        name: name.trim(),
        owner: owner.trim(),
        role: role.trim(),
        description: desc.trim(),
        capabilities: caps.split(",").map((s) => s.trim()).filter(Boolean),
        permission_scopes: scopes.split(",").map((s) => s.trim()).filter(Boolean),
        initial_reputation: 0.55,
      });
      setShowForm(false);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Failed to register agent");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">{agent.name}</div>
          <div className="mono dim" style={{ fontSize: 10.5 }}>
            {agent.owner} · {agent.role}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <span
            className={`pill ${
              agent.status === "ACTIVE" ? "pill-emerald" : agent.status === "PAUSED" ? "pill-amber" : "pill-rose"
            }`}
          >
            {agent.status}
          </span>
          <button
            className="btn btn-sm"
            onClick={() => setShowForm((v) => !v)}
            title="Register a new Ed25519 agent live"
          >
            {showForm ? <X size={12} /> : <Plus size={12} />}
            {showForm ? "Close" : "Add Agent"}
          </button>
        </div>
      </div>

      <div className="card-body stack" style={{ gap: 12 }}>
        {showForm ? (
          <form onSubmit={handleSubmit} className="stack" style={{ gap: 8 }}>
            <div className="metric-label" style={{ color: "#7dd3fc" }}>
              Register Custom Agent (auto-generates Ed25519 did:key)
            </div>
            <div className="two-col" style={{ gap: 8 }}>
              <input
                id="reg-agent-id"
                name="agent_id"
                className="code-editor"
                style={{ padding: "6px 9px", fontSize: 11.5 }}
                placeholder="agent-id"
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                required
              />
              <input
                id="reg-agent-name"
                name="agent_name"
                className="code-editor"
                style={{ padding: "6px 9px", fontSize: 11.5 }}
                placeholder="Display Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="two-col" style={{ gap: 8 }}>
              <input
                id="reg-agent-owner"
                name="agent_owner"
                className="code-editor"
                style={{ padding: "6px 9px", fontSize: 11.5 }}
                placeholder="Owner"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                required
              />
              <input
                id="reg-agent-role"
                name="agent_role"
                className="code-editor"
                style={{ padding: "6px 9px", fontSize: 11.5 }}
                placeholder="Role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
              />
            </div>
            <input
              id="reg-agent-desc"
              name="agent_description"
              className="code-editor"
              style={{ padding: "6px 9px", fontSize: 11.5 }}
              placeholder="Expertise description (used by semantic discovery)"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              required
            />
            <div className="two-col" style={{ gap: 8 }}>
              <input
                id="reg-agent-caps"
                name="agent_capabilities"
                className="code-editor"
                style={{ padding: "6px 9px", fontSize: 11.5 }}
                placeholder="capabilities (comma-sep)"
                value={caps}
                onChange={(e) => setCaps(e.target.value)}
                required
              />
              <input
                id="reg-agent-scopes"
                name="agent_scopes"
                className="code-editor"
                style={{ padding: "6px 9px", fontSize: 11.5 }}
                placeholder="scopes (comma-sep)"
                value={scopes}
                onChange={(e) => setScopes(e.target.value)}
                required
              />
            </div>
            {err && <div style={{ fontSize: 11.5, color: "#fda4af" }}>{err}</div>}
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? "Signing Agent Card…" : "Mint Ed25519 Key & Register"}
            </button>
          </form>
        ) : (
          <>
            <div className="muted" style={{ fontSize: 12 }}>{agent.description}</div>

            <div className="metric-box">
              <div className="metric-label">Cryptographic Identity (did:key Ed25519)</div>
              <div className="mono" style={{ fontSize: 10.5, wordBreak: "break-all", marginTop: 3, color: "#f3ebbf" }}>
                {agent.did}
              </div>
            </div>

            <div className="kv-grid">
              <div className="metric-box">
                <div className="metric-label">Discovery Rep</div>
                <div className="metric-val">{agent.reputation_score.toFixed(2)}</div>
              </div>
              <div className="metric-box">
                <div className="metric-label">EigenTrust-lite</div>
                <div className="metric-val" style={{ color: agent.eigentrust_score > 0 ? "#f3ebbf" : "var(--text-dim)" }}>
                  {agent.eigentrust_score.toFixed(4)}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">Naive Avg</div>
                <div className="metric-val" style={{ color: agent.is_adversary && agent.naive_avg_rating >= 4.5 ? "#d4b2a7" : undefined }}>
                  {agent.naive_avg_rating > 0 ? `${agent.naive_avg_rating.toFixed(2)}★` : "—"}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">Tasks ✓ / ✗ · Strikes</div>
                <div className="metric-val" style={{ fontSize: 14 }}>
                  {agent.tasks_completed} / {agent.tasks_failed} · {agent.strikes}
                </div>
              </div>
            </div>

            <div>
              <div className="metric-label" style={{ marginBottom: 5 }}>Capabilities</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {agent.capabilities.map((c) => (
                  <span key={c} className="pill pill-indigo">{c}</span>
                ))}
              </div>
            </div>

            <div>
              <div className="metric-label" style={{ marginBottom: 5 }}>Permission Scopes</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {agent.permission_scopes.map((s) => (
                  <span key={s} className="pill pill-sky">{s}</span>
                ))}
              </div>
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <div className="metric-label" style={{ marginBottom: 6 }}>Human Control Actions</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {agent.status === "ACTIVE" ? (
                  <button className="btn btn-amber btn-sm" onClick={() => onControl(agent.agent_id, "pause")}>
                    <Pause size={12} /> Pause Agent
                  </button>
                ) : (
                  <button className="btn btn-emerald btn-sm" onClick={() => onControl(agent.agent_id, "resume")}>
                    <Play size={12} /> Resume Agent
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => onControl(agent.agent_id, "quarantine")}>
                  <ShieldOff size={12} /> Quarantine
                </button>
                <button className="btn btn-sm" onClick={() => onControl(agent.agent_id, "revoke")}>
                  Revoke Key
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
