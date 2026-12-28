import React, { useState } from "react";
import { ShieldCheck, ShieldAlert, SearchCheck, AlertTriangle, Send } from "lucide-react";
import type { AgentProfile, AuditEntry, AuditVerifyResult } from "../types";
import type { ManualReviewResponse } from "../api";

interface Props {
  agents: AgentProfile[];
  audit: AuditEntry[];
  integrity: AuditVerifyResult;
  onVerify: () => Promise<void>;
  onTamper: () => Promise<void>;
  onSubmitReview: (payload: {
    reviewer_agent_id: string;
    subject_agent_id: string;
    task_id: string;
    receipt_id: string;
    rating: number;
    comment: string;
  }) => Promise<ManualReviewResponse>;
}

const CATEGORIES = ["ALL", "DISCOVERY", "HANDOFF", "TRUST", "SECURITY", "ATTACK", "CONTROL", "INFO"];

export const AuditLedger: React.FC<Props> = ({ agents, audit, integrity, onVerify, onTamper, onSubmitReview }) => {
  const [cat, setCat] = useState("ALL");
  const [reviewer, setReviewer] = useState(agents[0]?.agent_id ?? "sentinel-sec");
  const [subject, setSubject] = useState(agents[1]?.agent_id ?? "forge-patch");
  const [receiptId, setReceiptId] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewOutcome, setReviewOutcome] = useState<ManualReviewResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = cat === "ALL" ? audit : audit.filter((e) => e.category === cat);

  const handleReviewTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await onSubmitReview({
        reviewer_agent_id: reviewer,
        subject_agent_id: subject,
        task_id: "manual_test_task",
        receipt_id: receiptId.trim() || "missing_receipt",
        rating,
        comment: "Manual review probe submitted by judge.",
      });
      setReviewOutcome(res);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stack">
      {/* Reputation Comparison Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Reputation Matrix · Naive Avg vs Sybil-Resistant EigenTrust-lite</div>
          <span className="mono dim" style={{ fontSize: 11 }}>{agents.length} registered agents</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Agent</th>
                <th>Owner &amp; Role</th>
                <th>Status</th>
                <th>Naive Avg (1–5)</th>
                <th>EigenTrust-lite</th>
                <th>Discovery Rep</th>
                <th>Tasks (✓ / ✗)</th>
                <th>Strikes</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.agent_id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{a.name}</div>
                    <div className="mono dim" style={{ fontSize: 10.5 }}>{a.agent_id}</div>
                  </td>
                  <td>
                    <div>{a.owner}</div>
                    <div className="dim" style={{ fontSize: 11 }}>{a.role}</div>
                  </td>
                  <td>
                    <span
                      className={`pill ${
                        a.status === "ACTIVE"
                          ? "pill-emerald"
                          : a.status === "PAUSED"
                          ? "pill-amber"
                          : "pill-rose"
                      }`}
                    >
                      {a.status}
                    </span>
                  </td>
                  <td className="mono" style={{ color: a.is_adversary && a.naive_avg_rating >= 4.5 ? "#d4b2a7" : undefined }}>
                    {a.naive_avg_rating > 0 ? a.naive_avg_rating.toFixed(2) : "—"}
                  </td>
                  <td className="mono" style={{ color: a.eigentrust_score > 0 ? "#f3ebbf" : "var(--text-dim)", fontWeight: 600 }}>
                    {a.eigentrust_score.toFixed(4)}
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 110 }}>
                      <div className="bar-track" style={{ flex: 1 }}>
                        <div
                          className={`bar-fill ${a.reputation_score >= 0.45 ? "quiet-bar-good" : "quiet-bar-bad"}`}
                          style={{
                            width: `${Math.round(a.reputation_score * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="mono" style={{ fontSize: 11 }}>{a.reputation_score.toFixed(2)}</span>
                    </div>
                  </td>
                  <td className="mono">
                    {a.tasks_completed} / {a.tasks_failed}
                  </td>
                  <td className="mono" style={{ color: a.strikes > 0 ? "#d4b2a7" : undefined }}>
                    {a.strikes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Fake-Review Tester */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Live Fake-Review Guard Tester</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              Try submitting a self-review or a 5★ review without a valid verifier-signed CompletionReceipt — watch EigenTrust-lite assign <span className="mono">weight=0.0</span> live.
            </div>
          </div>
        </div>
        <div className="card-body">
          <form
            onSubmit={handleReviewTest}
            style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
          >
            <select
              id="rev-reviewer"
              name="reviewer_agent_id"
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              className="code-editor"
              style={{ width: "auto", padding: "6px 10px", fontSize: 12 }}
            >
              {agents.map((a) => (
                <option key={a.agent_id} value={a.agent_id}>From: {a.agent_id}</option>
              ))}
            </select>
            <select
              id="rev-subject"
              name="subject_agent_id"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="code-editor"
              style={{ width: "auto", padding: "6px 10px", fontSize: 12 }}
            >
              {agents.map((a) => (
                <option key={a.agent_id} value={a.agent_id}>To: {a.agent_id}</option>
              ))}
            </select>
            <select
              id="rev-rating"
              name="rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="code-editor"
              style={{ width: "auto", padding: "6px 10px", fontSize: 12 }}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n}★</option>
              ))}
            </select>
            <input
              id="rev-receipt"
              name="receipt_id"
              type="text"
              placeholder="Receipt ID (blank = fake!)"
              value={receiptId}
              onChange={(e) => setReceiptId(e.target.value)}
              className="code-editor"
              style={{ width: 210, padding: "6px 10px", fontSize: 12 }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              <Send size={12} /> {submitting ? "Checking…" : "Submit Review"}
            </button>
          </form>
          {reviewOutcome && (
            <div
              className="probe-row"
              style={{
                marginTop: 10,
                borderColor: reviewOutcome.verified ? "rgba(16,185,129,0.45)" : "rgba(244,63,94,0.45)",
              }}
            >
              <span className={`pill ${reviewOutcome.verified ? "pill-emerald" : "pill-rose"}`}>
                {reviewOutcome.verified ? "VERIFIED & WEIGHTED" : `BLOCKED · ${reviewOutcome.rejection_reason}`}
              </span>{" "}
              <span className="mono" style={{ fontSize: 11.5, marginLeft: 8 }}>
                {reviewOutcome.reviewer_agent_id} → {reviewOutcome.subject_agent_id} ({reviewOutcome.rating}★) · weight={reviewOutcome.weight.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tamper-evident SHA-256 Ledger */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: "wrap" }}>
          <div>
            <div className="card-title">
              {integrity.valid ? (
                <ShieldCheck size={15} color="#10b981" />
              ) : (
                <ShieldAlert size={15} color="#f43f5e" />
              )}
              Bonus · Tamper-Evident SHA-256 Hash-Chained Audit Ledger
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{integrity.detail}</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-amber btn-sm" onClick={onTamper}>
              <AlertTriangle size={12} /> Simulate 1-Byte Tamper
            </button>
            <button className="btn btn-emerald btn-sm" onClick={onVerify}>
              <SearchCheck size={12} /> Verify Chain Integrity
            </button>
          </div>
        </div>

        <div className="card-body" style={{ paddingBottom: 8 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                className={`btn btn-sm ${cat === c ? "btn-primary" : ""}`}
                onClick={() => setCat(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap" style={{ maxHeight: 460, overflowY: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Seq</th>
                <th>Category</th>
                <th>Actor &amp; Action</th>
                <th>Why (Human-Readable Justification)</th>
                <th>SHA-256 Link</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => {
                const broken = !integrity.valid && integrity.broken_at_seq === entry.seq;
                return (
                  <tr
                    key={entry.seq}
                    style={broken ? { background: "rgba(244,63,94,0.18)" } : undefined}
                  >
                    <td className="mono" style={{ fontWeight: 700 }}>
                      #{entry.seq}
                    </td>
                    <td>
                      <span
                        className={`pill ${
                          entry.category === "ATTACK" || entry.category === "SECURITY"
                            ? "pill-rose"
                            : entry.category === "CONTROL"
                            ? "pill-amber"
                            : entry.category === "TRUST"
                            ? "pill-emerald"
                            : entry.category === "DISCOVERY"
                            ? "pill-sky"
                            : "pill-indigo"
                        }`}
                      >
                        {entry.category}
                      </span>
                    </td>
                    <td>
                      <div className="mono" style={{ fontWeight: 600, fontSize: 11.5 }}>{entry.action}</div>
                      <div className="dim mono" style={{ fontSize: 10.5 }}>{entry.actor_id}</div>
                    </td>
                    <td style={{ maxWidth: 440, color: broken ? "#fecdd3" : "var(--text)" }}>
                      {broken && <strong>[TAMPER DETECTED] </strong>}
                      {entry.reason}
                    </td>
                    <td className="mono dim" style={{ fontSize: 10.5 }}>
                      <div>prev: {entry.prev_hash.slice(0, 10)}…</div>
                      <div style={{ color: broken ? "#fda4af" : "#7dd3fc" }}>
                        hash: {entry.entry_hash.slice(0, 10)}…
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
