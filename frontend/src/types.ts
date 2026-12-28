export type AgentStatus = "ACTIVE" | "PAUSED" | "QUARANTINED" | "REVOKED";

export interface AgentProfile {
  agent_id: string;
  name: string;
  did: string;
  public_key_b64: string;
  owner: string;
  role: string;
  description: string;
  capabilities: string[];
  permission_scopes: string[];
  status: AgentStatus;
  is_trust_anchor: boolean;
  is_adversary: boolean;
  naive_avg_rating: number;
  eigentrust_score: number;
  reputation_score: number;
  tasks_completed: number;
  tasks_failed: number;
  strikes: number;
  created_at: string;
  card_signature_b64: string;
}

export interface DiscoveryCandidate {
  agent_id: string;
  name: string;
  did: string;
  status: AgentStatus;
  eligible: boolean;
  score: number;
  reputation_score: number;
  eigentrust_score: number;
  capability_match: number;
  reason: string;
}

export interface DiscoveryResult {
  required_capability: string;
  required_scopes: string[];
  min_trust: number;
  selected_agent_id: string | null;
  selected_agent_name: string | null;
  candidates: DiscoveryCandidate[];
}

export interface SecurityFinding {
  rule_id: string;
  bandit_id?: string;
  severity: string;
  line: number;
  snippet: string;
  message: string;
  recommendation: string;
}

export interface PatchResult {
  patched_code: string;
  summary: string;
  fixes_applied: string[];
  remaining_risks: string[];
  test_checklist: string[];
}

export interface VerificationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface CompletionReceipt {
  receipt_id: string;
  task_id: string;
  worker_agent_id: string;
  worker_did: string;
  verifier_agent_id: string;
  verifier_did: string;
  artifact_sha256: string;
  passed: boolean;
  quality_score: number;
  checks: VerificationCheck[];
  issued_at: string;
  signature_b64: string;
}

export interface AttenuationToken {
  token_id: string;
  issuer_agent_id: string;
  delegate_agent_id: string;
  parent_scopes: string[];
  delegated_scopes: string[];
  task_id: string;
  expires_at: number;
  signature_b64: string;
}

export interface TraceStep {
  step: string;
  actor: string;
  target: string;
  status: string;
  why: string;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface TaskRecord {
  task_id: string;
  title: string;
  status: string;
  original_code: string;
  selected_agents: Record<string, string>;
  discovery_logs: DiscoveryResult[];
  findings: SecurityFinding[];
  patch: PatchResult | null;
  receipts: CompletionReceipt[];
  attenuation_tokens: AttenuationToken[];
  trace_steps: TraceStep[];
  halted_reason?: string | null;
  created_at: string;
}

export interface AttackProbe {
  name: string;
  attempted: string;
  defense_triggered: string;
  blocked: boolean;
  evidence: Record<string, unknown>;
}

export interface AttackReport {
  attack_id: string;
  attack_type: "impersonation" | "sybil_reviews" | "bad_work";
  title: string;
  blocked_completely: boolean;
  verdict: "DEFENDED" | "PARTIAL" | "COMPROMISED";
  summary: string;
  attacker_tried: string;
  network_response: string;
  reputation_impact: Record<string, unknown>;
  honest_limitations: string;
  probes: AttackProbe[];
  executed_at: string;
}

export interface AuditEntry {
  seq: number;
  timestamp: string;
  actor_id: string;
  actor_did: string;
  action: string;
  reason: string;
  category: string;
  payload: Record<string, unknown>;
  prev_hash: string;
  entry_hash: string;
}

export interface AuditVerifyResult {
  valid: boolean;
  total_entries: number;
  checked_entries: number;
  broken_at_seq?: number | null;
  expected_hash?: string | null;
  actual_hash?: string | null;
  detail: string;
}

export interface CollusionRing {
  members: string[];
  size: number;
  internal_edges: number;
  density: number;
  isolated_from_anchors: boolean;
  risk_score: number;
  verdict: string;
}

export interface CollusionReport {
  total_agents: number;
  total_reviews_analyzed: number;
  directed_edges: number;
  mutual_pairs_count: number;
  self_review_attempts: number;
  global_reciprocity_ratio: number;
  collusion_rings_detected: number;
  rings: CollusionRing[];
}

export interface EscrowBond {
  bond_id: string;
  task_id: string;
  agent_id: string;
  bond_amount: number;
  status: string;
  reason: string;
  created_at: string;
  settled_at?: string | null;
}

export interface EscrowSummary {
  total_bonds: number;
  locked_reputation: number;
  released_reputation: number;
  forfeited_reputation: number;
  bonds: EscrowBond[];
}

export interface MerkleSTH {
  schema: string;
  tree_size: number;
  root_hash: string;
  latest_seq: number;
  issuer_agent_id: string;
  issuer_did: string;
  timestamp: string;
  signature_b64: string;
}

export interface MerkleProof {
  schema: string;
  seq: number;
  action: string;
  actor_id: string;
  entry_hash: string;
  leaf_index: number;
  leaf_hash: string;
  tree_size: number;
  proof_steps: number;
  root_hash: string;
  audit_path: Array<{ position: "left" | "right"; hash: string }>;
}

export interface CedarPolicy {
  id: string;
  effect: "forbid" | "permit";
  action: string;
  enabled: boolean;
  condition: string;
  threshold: number | null;
  description: string;
  cedar: string;
}

export interface PolicyEvalResult {
  decision: "ALLOW" | "DENY";
  effect: string;
  matched_policy_id: string;
  principal_id: string;
  action: string;
  reason: string;
  cedar?: string;
  evaluated_count: number;
}

export interface InspectTextResult {
  safe: boolean;
  risk_level: "LOW" | "MEDIUM" | "HIGH";
  hits: Array<{ rule_id: string; label: string; matched: string }>;
}

export interface MeshState {
  global_kill_switch: boolean;
  sample_code: string;
  agents: AgentProfile[];
  tasks: TaskRecord[];
  attacks: AttackReport[];
  reviews: Array<{
    review_id: string;
    reviewer_agent_id: string;
    subject_agent_id: string;
    rating: number;
    verified: boolean;
    weight: number;
    rejection_reason?: string | null;
    comment: string;
  }>;
  receipts: CompletionReceipt[];
  audit: AuditEntry[];
  audit_integrity: AuditVerifyResult;
  collusion?: CollusionReport;
  escrow?: EscrowSummary;
}
