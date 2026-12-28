import type { AgentProfile, AttackReport, AuditVerifyResult, DiscoveryResult, MeshState, TaskRecord } from "./types";

export interface RegisterAgentPayload {
  agent_id: string;
  name: string;
  owner: string;
  role: string;
  description: string;
  capabilities: string[];
  permission_scopes: string[];
  initial_reputation?: number;
}

export interface ManualReviewResponse {
  review_id: string;
  verified: boolean;
  weight: number;
  rejection_reason?: string | null;
  rating: number;
  reviewer_agent_id: string;
  subject_agent_id: string;
}

export const API_BASE = ((import.meta as { env?: Record<string, string> }).env?.VITE_API_BASE ?? "").replace(/\/$/, "");

export function getWsUrl(): string {
  if (API_BASE) {
    return `${API_BASE.replace(/^http/, "ws")}/ws`;
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws`;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface BenchmarkPreset {
  id: string;
  label: string;
  source: string;
  code: string;
}

export const api = {
  getState: () => req<MeshState>("/api/state"),
  getBenchmarks: () => req<BenchmarkPreset[]>("/api/benchmarks"),
  scanGithubUrl: (url: string, min_trust = 0.25) =>
    req<TaskRecord>("/api/tasks/scan-url", {
      method: "POST",
      body: JSON.stringify({ url, min_trust }),
    }),
  runTask: (code: string, title = "Security Audit & Patch Collaboration", min_trust = 0.25) =>
    req<TaskRecord>("/api/tasks/run", {
      method: "POST",
      body: JSON.stringify({ title, code, min_trust }),
    }),
  runAttack: (attackType: "impersonation" | "sybil_reviews" | "bad_work") =>
    req<AttackReport>(`/api/attacks/${attackType}`, { method: "POST" }),
  killAll: (reason = "Emergency stop triggered from Mission Control") =>
    req("/api/control/kill", { method: "POST", body: JSON.stringify({ reason }) }),
  resumeAll: (reason = "Network resumed by human operator") =>
    req("/api/control/resume", { method: "POST", body: JSON.stringify({ reason }) }),
  controlAgent: (agentId: string, action: "pause" | "resume" | "quarantine" | "revoke", reason?: string) =>
    req(`/api/control/agents/${agentId}/${action}`, {
      method: "POST",
      body: JSON.stringify({ reason: reason ?? `Operator triggered ${action}` }),
    }),
  verifyAudit: () => req<AuditVerifyResult>("/api/audit/verify"),
  simulateTamper: (seq?: number) =>
    req<{ verify_result: AuditVerifyResult }>("/api/audit/tamper-test", {
      method: "POST",
      body: JSON.stringify({
        seq: seq ?? null,
        new_reason: "TAMPERED_DEMO_PAYLOAD: Attacker attempted to rewrite ledger history",
      }),
    }),
  discoverSemantic: (q: string, min_trust = 0.25) =>
    req<DiscoveryResult>(`/api/discover/semantic?q=${encodeURIComponent(q)}&min_trust=${min_trust}`),
  registerAgent: (payload: RegisterAgentPayload) =>
    req<AgentProfile>("/api/agents/register", { method: "POST", body: JSON.stringify(payload) }),
  submitReview: (payload: {
    reviewer_agent_id: string;
    subject_agent_id: string;
    task_id: string;
    receipt_id: string;
    rating: number;
    comment: string;
  }) => req<ManualReviewResponse>("/api/reviews/submit", { method: "POST", body: JSON.stringify(payload) }),
  resetNetwork: () => req("/api/reset", { method: "POST" }),
};
