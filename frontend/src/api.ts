import type {
  AgentProfile,
  AttackReport,
  AuditVerifyResult,
  CedarPolicy,
  DiscoveryResult,
  InspectTextResult,
  MerkleProof,
  MerkleSTH,
  MeshState,
  PolicyEvalResult,
  TaskRecord,
} from "./types";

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

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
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
  getMerkleSTH: () => req<MerkleSTH>("/api/audit/merkle/sth"),
  getMerkleProof: (seq: number) => req<MerkleProof>(`/api/audit/merkle/proof/${seq}`),
  verifyMerkleProof: (proof: MerkleProof) =>
    req<{ valid: boolean; reason: string; seq: number; proof_steps: number }>("/api/audit/merkle/verify-proof", {
      method: "POST",
      body: JSON.stringify(proof),
    }),
  getReceiptDSSE: (receiptId: string) => req<Record<string, unknown>>(`/api/receipts/${receiptId}/dsse`),
  getAgentCardDSSE: (agentId: string) => req<Record<string, unknown>>(`/api/agents/${agentId}/card/dsse`),
  verifyDSSE: (envelope: Record<string, unknown>) =>
    req<{ valid: boolean; reason: string; keyid: string; predicateType?: string }>("/api/attestations/verify-dsse", {
      method: "POST",
      body: JSON.stringify(envelope),
    }),
  getAgentPassport: (agentId: string) => req<Record<string, unknown>>(`/api/agents/${agentId}/passport`),
  verifyPassport: (passport: Record<string, unknown>) =>
    req<{ valid: boolean; reason: string; agent_id?: string }>("/api/passports/verify", {
      method: "POST",
      body: JSON.stringify(passport),
    }),
  getPolicies: () =>
    req<{ fail_closed: boolean; supported_conditions: string[]; policies: CedarPolicy[] }>("/api/policies"),
  upsertPolicy: (rule: Partial<CedarPolicy> & { id: string; effect: "forbid" | "permit"; condition: string }) =>
    req<CedarPolicy>("/api/policies", { method: "POST", body: JSON.stringify(rule) }),
  evaluatePolicy: (principal_id: string, action: string, resource: Record<string, unknown> = {}) =>
    req<PolicyEvalResult>("/api/policies/evaluate", {
      method: "POST",
      body: JSON.stringify({ principal_id, action, resource }),
    }),
  resetPolicies: () => req("/api/policies/reset", { method: "POST" }),
  inspectText: (text: string) =>
    req<InspectTextResult>("/api/security/inspect-text", { method: "POST", body: JSON.stringify({ text }) }),
  scanGithubRepo: (repo: string, max_files = 2) =>
    req<{ repo: string; files_scanned: number; results: Array<{ path: string; task_id: string; status: string; findings: number }> }>(
      "/api/tasks/scan-repo",
      { method: "POST", body: JSON.stringify({ repo, max_files }) }
    ),
  resetNetwork: () => req("/api/reset", { method: "POST" }),
};
