import React, { useEffect, useState } from "react";
import { CheckCircle2, Globe, Play, ShieldAlert, XCircle, KeyRound, FileCheck2 } from "lucide-react";
import { api, type BenchmarkPreset } from "../api";
import type { TaskRecord } from "../types";
import { SecurityDiff } from "./SecurityDiff";
import { TraceWaterfall } from "./TraceWaterfall";

interface Props {
  code: string;
  onCodeChange: (c: string) => void;
  onRunTask: () => Promise<void>;
  running: boolean;
  latestTask: TaskRecord | null;
  globalKilled: boolean;
}

export const TaskLab: React.FC<Props> = ({
  code,
  onCodeChange,
  onRunTask,
  running,
  latestTask,
  globalKilled,
}) => {
  const [subTab, setSubTab] = useState<"diff" | "udiff" | "trace" | "receipts">("diff");
  const [presets, setPresets] = useState<BenchmarkPreset[]>([]);
  const [ghUrl, setGhUrl] = useState("");
  const [ghBusy, setGhBusy] = useState(false);
  const [ghMsg, setGhMsg] = useState<string | null>(null);

  useEffect(() => {
    void api.getBenchmarks().then(setPresets).catch(() => {});
  }, []);

  const handleScanUrl = async () => {
    if (!ghUrl.trim()) return;
    setGhBusy(true);
    setGhMsg(null);
    try {
      const rec = await api.scanGithubUrl(ghUrl.trim());
      onCodeChange(rec.original_code);
      setGhMsg(`Scanned live file: ${rec.findings.length} finding(s) (${rec.status})`);
      window.location.hash = "#/console";
    } catch (e) {
      setGhMsg(e instanceof Error ? e.message : "Failed to fetch URL");
    } finally {
      setGhBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <Play size={14} color="#f3ebbf" />
          3-Agent Live Collaboration Lab · Real AST Security Audit &amp; Patch
        </div>
        <button className="btn btn-primary btn-sm" onClick={onRunTask} disabled={running}>
          <Play size={13} />
          {running ? "Running Pipeline..." : globalKilled ? "Test Kill-Switch Halt" : "Run 3-Agent Task"}
        </button>
      </div>
      <div className="card-body stack" style={{ gap: 14 }}>
        {/* Real public CWE/OWASP benchmark presets + allowlisted GitHub raw .py scanner */}
        <div className="stack" style={{ gap: 8 }}>
          {presets.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <span className="metric-label" style={{ marginRight: 4 }}>CWE Benchmarks:</span>
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onCodeChange(p.code)}
                  title={p.source}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <Globe size={13} color="#a3a09a" style={{ flexShrink: 0 }} />
            <input
              id="github-raw-url"
              name="github_raw_url"
              type="url"
              className="code-editor"
              style={{ padding: "6px 10px", fontSize: 11.5 }}
              placeholder="Optional: paste any public https://raw.githubusercontent.com/.../file.py URL to audit live"
              value={ghUrl}
              onChange={(e) => setGhUrl(e.target.value)}
            />
            <button type="button" className="btn btn-sm" onClick={handleScanUrl} disabled={ghBusy || !ghUrl.trim()}>
              {ghBusy ? "Fetching…" : "Scan URL"}
            </button>
          </div>
          {ghMsg && <div className="mono dim" style={{ fontSize: 11 }}>{ghMsg}</div>}
        </div>

        <div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span className="metric-label">Submitted Python Code (editable — try adding your own bug!)</span>
            <span className="mono dim" style={{ fontSize: 11 }}>
              No API key required · real Python AST verifier
            </span>
          </div>
          <textarea
            id="code-snippet-editor"
            name="code_snippet"
            className="code-editor"
            rows={14}
            value={code}
            onChange={(e) => onCodeChange(e.target.value)}
            spellCheck={false}
          />
        </div>

        {latestTask && (
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="mono" style={{ fontWeight: 700 }}>{latestTask.task_id}</span>
                <span
                  className={`pill ${latestTask.status === "COMPLETED"
                    ? "pill-emerald"
                    : latestTask.status === "HALTED"
                      ? "pill-amber"
                      : "pill-rose"
                    }`}
                >
                  {latestTask.status}
                </span>
                {latestTask.findings.length > 0 && (
                  <span className="pill pill-sky">{latestTask.findings.length} Findings</span>
                )}
              </div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                <button className={`btn btn-sm ${subTab === "diff" ? "btn-primary" : ""}`} onClick={() => setSubTab("diff")}>
                  Findings &amp; Patch
                </button>
                <button className={`btn btn-sm ${subTab === "udiff" ? "btn-primary" : ""}`} onClick={() => setSubTab("udiff")}>
                  Security Diff
                </button>
                <button className={`btn btn-sm ${subTab === "trace" ? "btn-primary" : ""}`} onClick={() => setSubTab("trace")}>
                  Trace Waterfall
                </button>
                <button className={`btn btn-sm ${subTab === "receipts" ? "btn-primary" : ""}`} onClick={() => setSubTab("receipts")}>
                  Receipts &amp; Tokens
                </button>
              </div>
            </div>

            {latestTask.halted_reason && (
              <div className="probe-row" style={{ borderColor: "rgba(245,158,11,0.45)", background: "rgba(245,158,11,0.08)", marginBottom: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#fcd34d", fontWeight: 600 }}>
                  <ShieldAlert size={14} /> Human Control Halted Execution
                </div>
                <div className="muted" style={{ marginTop: 4 }}>{latestTask.halted_reason}</div>
              </div>
            )}

            {subTab === "diff" && latestTask.patch && (
              <div className="stack" style={{ gap: 12 }}>
                {latestTask.selected_agents.patcher === "shoddy-coder" && (
                  <div className="probe-row" style={{ borderColor: "rgba(186,112,98,0.4)", background: "rgba(186,112,98,0.08)", marginTop: 0 }}>
                    <span className="mono" style={{ fontSize: 11.5, color: "#e4afa4", fontWeight: 500 }}>
                      Adversarial test run ({latestTask.title}) — rejected by veritas-qa
                    </span>
                  </div>
                )}
                <div className="two-col">
                  <div>
                    <div className="metric-label" style={{ marginBottom: 6 }}>
                      {latestTask.selected_agents.analyst || "sentinel-sec"} Findings ({latestTask.findings.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 280, overflowY: "auto" }}>
                      {latestTask.findings.length === 0 ? (
                        <div className="probe-row muted">No security vulnerabilities detected.</div>
                      ) : (
                        latestTask.findings.map((f, idx) => (
                          <div key={idx} className="probe-row" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                              <span className="mono" style={{ fontSize: 11, fontWeight: 700, color: f.severity === "CRITICAL" ? "#e4b4a8" : "#d4a874" }}>
                                {f.rule_id}{f.bandit_id ? ` · ${f.bandit_id}` : ""} · L{f.line}
                              </span>
                              <span className={`pill ${f.severity === "CRITICAL" ? "pill-rose" : "pill-amber"}`}>
                                {f.severity}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, marginTop: 3 }}>{f.message}</div>
                            <div className="mono dim" style={{ fontSize: 10.5, marginTop: 2 }}>{f.snippet}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="metric-label" style={{ marginBottom: 6 }}>
                      {latestTask.selected_agents.patcher === "shoddy-coder"
                        ? "shoddy-coder Submitted Output (REJECTED)"
                        : `${latestTask.selected_agents.patcher || "forge-patch"} Patched Python Output`}
                    </div>
                    <pre
                      className="code-block"
                      style={{
                        maxHeight: 280,
                        overflowY: "auto",
                        color: latestTask.status === "FAILED" ? "#e4b4a8" : "#f3ebbf",
                      }}
                    >
                      {latestTask.patch.patched_code}
                    </pre>
                  </div>
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  <strong style={{ color: "var(--text)" }}>Patch Summary:</strong> {latestTask.patch.summary}
                </div>
              </div>
            )}

            {subTab === "udiff" && latestTask.patch && (
              <SecurityDiff before={latestTask.original_code} after={latestTask.patch.patched_code} />
            )}

            {subTab === "trace" && (
              <TraceWaterfall steps={latestTask.trace_steps} />
            )}

            {subTab === "receipts" && (
              <div className="stack" style={{ gap: 10 }}>
                <div>
                  <div className="metric-label" style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                    <FileCheck2 size={12} /> Ed25519 Signed Completion Receipts
                  </div>
                  <div className="two-col">
                    {latestTask.receipts.map((r) => (
                      <div key={r.receipt_id} className="probe-row" style={{ marginTop: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className="mono" style={{ fontWeight: 700 }}>{r.worker_agent_id}</span>
                          <span className={`pill ${r.passed ? "pill-emerald" : "pill-rose"}`}>
                            {r.passed ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                            {Math.round(r.quality_score * 100)}% QA
                          </span>
                        </div>
                        <div className="mono dim" style={{ fontSize: 10.5, marginTop: 4 }}>
                          {r.receipt_id} · verifier={r.verifier_agent_id}
                        </div>
                        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
                          {r.checks.map((c, i) => (
                            <div key={i} style={{ fontSize: 11.5, color: c.passed ? "#f3ebbf" : "#e4b4a8" }}>
                              {c.passed ? "✓" : "✗"} <strong>{c.name}:</strong> {c.detail}
                            </div>
                          ))}
                        </div>
                        <div className="mono dim" style={{ fontSize: 10, marginTop: 6, wordBreak: "break-all" }}>
                          sig: {r.signature_b64.slice(0, 44)}...
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {latestTask.attenuation_tokens.length > 0 && (
                  <div>
                    <div className="metric-label" style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                      <KeyRound size={12} /> Bonus: Capability-Scoped Attenuation Tokens (Scopes Narrowed Only)
                    </div>
                    <div className="two-col">
                      {latestTask.attenuation_tokens.map((t) => (
                        <div key={t.token_id} className="probe-row" style={{ marginTop: 0 }}>
                          <div className="mono" style={{ fontWeight: 600, fontSize: 11.5 }}>
                            {t.issuer_agent_id} → {t.delegate_agent_id}
                          </div>
                          <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>
                            Parent: <span className="mono">[{t.parent_scopes.join(", ")}]</span>
                          </div>
                          <div style={{ fontSize: 11, color: "#d9cbb3", marginTop: 2 }}>
                            Delegated (⊆): <span className="mono">[{t.delegated_scopes.join(", ")}]</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
