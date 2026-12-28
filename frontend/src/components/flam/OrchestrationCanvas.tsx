import React, { useState } from "react";
import {
  Box,
  FileCode2,
  Fingerprint,
  Layers,
  Maximize2,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Type,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Orb3D, type OrbVariant } from "./Orb3D";

interface Props {
  onOpenConsole: () => void;
  onRunTask: () => void;
}

const SWATCHES: Array<{ label: string; orb: OrbVariant; caption: string; badge: string }> = [
  { label: "Sentinel", orb: "eclipse", caption: "AST Scan · 5 Findings", badge: "ED25519 SIGNED" },
  { label: "Forge", orb: "iris", caption: "Clean Patch · 0 Residual", badge: "SCOPES ⊆ NARROW" },
  { label: "Veritas", orb: "sage", caption: "QA Passed · 4/4 Checks", badge: "RECEIPT MINTED" },
  { label: "Ledger", orb: "pearl", caption: "SHA-256 Chain Intact", badge: "IMMUTABLE LOG" },
];

export const OrchestrationCanvas: React.FC<Props> = ({ onOpenConsole, onRunTask }) => {
  const [selected, setSelected] = useState(2);
  const [prompt, setPrompt] = useState("Audit this Python endpoint for eval, pickle, SQLi & secrets — patch and sign receipt.");
  const activeSwatch = SWATCHES[selected];

  return (
    <section className="band">
      <div className="band-center">
        <h2 className="band-h2 grad-blush">Prompt-to-Trust Orchestration</h2>
        <p className="band-sub">
          Describe a task once. Watch agents discover autonomously, exchange signed artifacts, and mint a verifiable receipt.
        </p>
      </div>

      <div className="orch-frame dot-matrix glass-rim">
        {/* Floating Left Glass Tool Rail (Flam Prompt-Powered Creation signature!) */}
        <div className="orch-rail glass-rim" aria-hidden="true">
          <button type="button" className="orch-rail-btn active" title="Task Prompt"><Type size={15} /></button>
          <button type="button" className="orch-rail-btn" title="AST Scan"><FileCode2 size={15} /></button>
          <button type="button" className="orch-rail-btn" title="Semantic Discovery"><Search size={15} /></button>
          <button type="button" className="orch-rail-btn" title="Ed25519 Identity"><Fingerprint size={15} /></button>
          <button type="button" className="orch-rail-btn" title="3D Glass Orbs"><Box size={15} /></button>
          <button type="button" className="orch-rail-btn" title="Attenuation Layers"><Layers size={15} /></button>
          <button type="button" className="orch-rail-btn" title="QA Verification"><ShieldCheck size={15} /></button>
        </div>

        {/* SVG Bezier glowing cables with travelling gold pulse */}
        <svg className="orch-cables" viewBox="0 0 1120 460" preserveAspectRatio="none">
          <defs>
            <linearGradient id="goldCable" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
              <stop offset="50%" stopColor="rgba(243,235,191,0.58)" />
              <stop offset="100%" stopColor="rgba(232,198,184,0.42)" />
            </linearGradient>
          </defs>
          <path id="p1" d="M 300 230 C 370 230, 355 128, 420 128" fill="none" stroke="url(#goldCable)" strokeWidth="1.6" />
          <path id="p2" d="M 300 230 C 370 230, 355 332, 420 332" fill="none" stroke="url(#goldCable)" strokeWidth="1.6" />
          <path id="p3" d="M 650 128 C 720 128, 705 230, 775 230" fill="none" stroke="url(#goldCable)" strokeWidth="1.6" />
          <path id="p4" d="M 650 332 C 720 332, 705 230, 775 230" fill="none" stroke="url(#goldCable)" strokeWidth="1.6" />
          <circle r="3.5" fill="#f3ebbf"><animateMotion dur="2.6s" repeatCount="indefinite"><mpath href="#p1" /></animateMotion></circle>
          <circle r="3.5" fill="#bcd4cb"><animateMotion dur="3.0s" repeatCount="indefinite"><mpath href="#p2" /></animateMotion></circle>
          <circle r="3.5" fill="#f3ebbf"><animateMotion dur="2.4s" begin="0.4s" repeatCount="indefinite"><mpath href="#p3" /></animateMotion></circle>
          <circle r="3.5" fill="#e8c6b8"><animateMotion dur="2.8s" begin="0.7s" repeatCount="indefinite"><mpath href="#p4" /></animateMotion></circle>
        </svg>

        {/* Node Grid */}
        <div className="orch-grid">
          {/* Left: Prompt Node */}
          <div className="orch-node glass-rim">
            <div className="orch-node-head">
              <span>Enter a task</span>
              <span className="dim">•••</span>
            </div>
            <textarea
              id="orch-prompt-box"
              name="orch_prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="orch-prompt-input"
            />
            <div className="orch-node-foot">
              <span className="orch-tag orch-tag-indigo">Task Node</span>
              <span className="mono dim" style={{ fontSize: 10 }}>Ed25519 · AST</span>
            </div>
          </div>

          {/* Middle: 2 Branching Specialist Nodes */}
          <div className="stack" style={{ gap: 18 }}>
            <div className="orch-node glass-rim" onClick={() => setSelected(0)} style={{ cursor: "pointer" }}>
              <div className="orch-node-head">
                <span>Direction 1 · Discovery &amp; Scan</span>
                <span className="dim">•••</span>
              </div>
              <div className="orch-preview-img" style={{ background: "radial-gradient(circle at 50% 42%, rgba(232,162,122,0.22), rgba(14,12,11,0.94))" }}>
                <Orb3D variant="eclipse" size={86} speed={0.85} />
              </div>
              <div className="orch-node-foot">
                <span className="orch-tag orch-tag-teal">Sentinel Node</span>
                <span className="mono dim" style={{ fontSize: 10 }}>scope: code:read</span>
              </div>
            </div>

            <div className="orch-node glass-rim" onClick={() => setSelected(1)} style={{ cursor: "pointer" }}>
              <div className="orch-node-head">
                <span>Direction 2 · Patch &amp; Remediate</span>
                <span className="dim">•••</span>
              </div>
              <div className="orch-preview-img" style={{ background: "radial-gradient(circle at 50% 42%, rgba(160,196,198,0.22), rgba(14,12,11,0.94))" }}>
                <Orb3D variant="iris" size={86} speed={0.9} />
              </div>
              <div className="orch-node-foot">
                <span className="orch-tag orch-tag-teal">Forge Node</span>
                <span className="mono dim" style={{ fontSize: 10 }}>scope: patch:propose</span>
              </div>
            </div>
          </div>

          {/* Right: Breakout Hero Verified Node (Flam Node mirror!) */}
          <div className="orch-hero-node glass-rim">
            <div className="orch-breakout-orb">
              <Orb3D variant={activeSwatch.orb} size={172} speed={1.05} />
            </div>
            <div className="mono" style={{ fontSize: 10, letterSpacing: "0.1em", color: "#f6cfa0", marginTop: 4 }}>
              {activeSwatch.badge}
            </div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 19, fontWeight: 600, color: "#fff", marginTop: 4 }}>
              {activeSwatch.caption}
            </div>
            <div className="orch-swatches">
              {SWATCHES.map((sw, idx) => (
                <button
                  key={sw.label}
                  type="button"
                  className={`orch-swatch ${idx === selected ? "active" : ""}`}
                  onClick={() => setSelected(idx)}
                  title={sw.label}
                >
                  <Orb3D variant={sw.orb} size={30} speed={0.5} interactive={false} />
                </button>
              ))}
            </div>
            <span className="orch-tag orch-tag-amber" style={{ marginTop: 12 }}>
              <Sparkles size={10} /> AgentMesh Node
            </span>
          </div>
        </div>

        {/* Bottom Centered Glass Dock Toolbar */}
        <div className="orch-dock glass-rim">
          <button type="button" className="orch-dock-btn" onClick={() => setSelected((s) => (s + 3) % 4)} title="Prev"><RotateCcw size={14} /></button>
          <button type="button" className="orch-dock-btn" onClick={() => setSelected((s) => (s + 1) % 4)} title="Zoom"><ZoomIn size={14} /></button>
          <button type="button" className="orch-dock-btn" onClick={() => setSelected(2)} title="Reset"><ZoomOut size={14} /></button>
          <span style={{ width: 1, height: 16, background: "rgba(255,255,255,0.16)" }} />
          <button type="button" className="btn-white" style={{ padding: "6px 14px", fontSize: 12 }} onClick={onRunTask}>
            <Play size={12} /> Run Pipeline
          </button>
          <button type="button" className="orch-dock-btn" onClick={onOpenConsole} title="Open Full Interactive Canvas">
            <Maximize2 size={14} />
          </button>
        </div>
      </div>
    </section>
  );
};
