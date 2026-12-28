import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FileCode2,
  Fingerprint,
  Maximize2,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Type,
  ZoomIn,
} from "lucide-react";
import { Orb3D, type OrbVariant } from "./Orb3D";

interface Props {
  onOpenConsole: () => void;
  onRunTask: () => void;
}

const SWATCHES: Array<{ label: string; orb: OrbVariant; caption: string; badge: string; detail: string }> = [
  { label: "Sentinel", orb: "eclipse", caption: "5 Security Bugs Found", badge: "STEP 1 · VERIFIED SCAN", detail: "Read-only pass — cannot alter code" },
  { label: "Forge", orb: "iris", caption: "Clean Fix Proposed", badge: "STEP 2 · MINIMAL PATCH", detail: "Unsafe calls replaced & parameterized" },
  { label: "Veritas", orb: "sage", caption: "Tested · 4 / 4 Passed", badge: "STEP 3 · RECEIPT SIGNED", detail: "Independent check unlocked reputation" },
  { label: "History", orb: "pearl", caption: "Saved to Tamper-Proof Log", badge: "STEP 4 · SHA-256 SEALED", detail: "Every step & reason recorded cleanly" },
];

export const OrchestrationCanvas: React.FC<Props> = ({ onOpenConsole, onRunTask }) => {
  const [selected, setSelected] = useState(2);
  const [prompt, setPrompt] = useState("Check this Python file for security holes, fix every bug cleanly, and verify the result.");
  const activeSwatch = SWATCHES[selected];

  return (
    <motion.section
      className="band"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="band-center">
        <h2 className="band-h2 grad-blush">One task. Three teammates.</h2>
        <p className="band-sub">
          Give the network a job once. Watch specialists team up automatically, check each other&apos;s work, and sign off on the proof.
        </p>
      </div>

      <div className="orch-frame dot-matrix glass-rim">
        {/* Interactive Left Glass Tool Rail */}
        <div className="orch-rail glass-rim" role="toolbar" aria-label="Pipeline Stage">
          <button type="button" className={`orch-rail-btn ${selected === 0 ? "active" : ""}`} onClick={() => setSelected(0)} title="1. Spot Bugs"><Search size={15} /></button>
          <button type="button" className={`orch-rail-btn ${selected === 1 ? "active" : ""}`} onClick={() => setSelected(1)} title="2. Fix Code"><FileCode2 size={15} /></button>
          <button type="button" className={`orch-rail-btn ${selected === 2 ? "active" : ""}`} onClick={() => setSelected(2)} title="3. Independent QA"><ShieldCheck size={15} /></button>
          <button type="button" className={`orch-rail-btn ${selected === 3 ? "active" : ""}`} onClick={() => setSelected(3)} title="4. Sealed Log"><Fingerprint size={15} /></button>
          <button type="button" className="orch-rail-btn" onClick={onOpenConsole} title="Open Full Graph"><Type size={15} /></button>
        </div>

        {/* Mathematically Flush 5-Column Node + Bezier Connector Grid */}
        <div className="orch-grid-aligned">
          {/* Col 1: Task Input Node */}
          <div className="orch-node glass-rim">
            <div className="orch-node-head">
              <span>Describe the job</span>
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
              <span className="orch-tag orch-tag-indigo">Job Request</span>
              <span className="mono dim" style={{ fontSize: 10 }}>Auto-Routed</span>
            </div>
          </div>

          {/* Col 2: Flush 1-into-2 Bezier Splitter */}
          <svg className="orch-inline-wire" viewBox="0 0 64 280" preserveAspectRatio="none" aria-hidden="true">
            <path id="wSplitTop" d="M 2 140 C 32 140, 32 62, 62 62" fill="none" stroke="rgba(243,235,191,0.42)" strokeWidth="1.5" />
            <path id="wSplitBot" d="M 2 140 C 32 140, 32 218, 62 218" fill="none" stroke="rgba(188,212,203,0.42)" strokeWidth="1.5" />
            <circle cx="3" cy="140" r="3" fill="#f3ebbf" />
            <circle cx="61" cy="62" r="3" fill="#f3ebbf" />
            <circle cx="61" cy="218" r="3" fill="#bcd4cb" />
            <circle r="3" fill="#f3ebbf"><animateMotion dur="2.4s" repeatCount="indefinite"><mpath href="#wSplitTop" /></animateMotion></circle>
            <circle r="3" fill="#bcd4cb"><animateMotion dur="2.8s" repeatCount="indefinite"><mpath href="#wSplitBot" /></animateMotion></circle>
          </svg>

          {/* Col 3: 2 Stacked Specialist Nodes */}
          <div className="stack" style={{ gap: 16 }}>
            <div
              className={`orch-node glass-rim ${selected === 0 ? "orch-node-selected" : ""}`}
              onClick={() => setSelected(0)}
              style={{ cursor: "pointer" }}
            >
              <div className="orch-node-head">
                <span>Step 1 · Find Security Bugs</span>
                <span className="dim">•••</span>
              </div>
              <div className="orch-preview-img" style={{ background: "radial-gradient(circle at 50% 42%, rgba(232,162,122,0.22), rgba(14,12,11,0.94))" }}>
                <Orb3D variant="eclipse" size={82} speed={0.85} interactive={false} />
              </div>
              <div className="orch-node-foot">
                <span className="orch-tag orch-tag-teal">Sentinel 1</span>
                <span className="mono dim" style={{ fontSize: 10 }}>Read-Only</span>
              </div>
            </div>

            <div
              className={`orch-node glass-rim ${selected === 1 ? "orch-node-selected" : ""}`}
              onClick={() => setSelected(1)}
              style={{ cursor: "pointer" }}
            >
              <div className="orch-node-head">
                <span>Step 2 · Write Clean Fix</span>
                <span className="dim">•••</span>
              </div>
              <div className="orch-preview-img" style={{ background: "radial-gradient(circle at 50% 42%, rgba(160,196,198,0.22), rgba(14,12,11,0.94))" }}>
                <Orb3D variant="iris" size={82} speed={0.9} interactive={false} />
              </div>
              <div className="orch-node-foot">
                <span className="orch-tag orch-tag-teal">Forge 1</span>
                <span className="mono dim" style={{ fontSize: 10 }}>Patch Only</span>
              </div>
            </div>
          </div>

          {/* Col 4: Flush 2-into-1 Bezier Merger */}
          <svg className="orch-inline-wire" viewBox="0 0 64 280" preserveAspectRatio="none" aria-hidden="true">
            <path id="wMergeTop" d="M 2 62 C 32 62, 32 140, 62 140" fill="none" stroke="rgba(243,235,191,0.42)" strokeWidth="1.5" />
            <path id="wMergeBot" d="M 2 218 C 32 218, 32 140, 62 140" fill="none" stroke="rgba(232,198,184,0.42)" strokeWidth="1.5" />
            <circle cx="3" cy="62" r="3" fill="#f3ebbf" />
            <circle cx="3" cy="218" r="3" fill="#e8c6b8" />
            <circle cx="61" cy="140" r="3" fill="#f3ebbf" />
            <circle r="3" fill="#f3ebbf"><animateMotion dur="2.3s" begin="0.3s" repeatCount="indefinite"><mpath href="#wMergeTop" /></animateMotion></circle>
            <circle r="3" fill="#e8c6b8"><animateMotion dur="2.7s" begin="0.6s" repeatCount="indefinite"><mpath href="#wMergeBot" /></animateMotion></circle>
          </svg>

          {/* Col 5: Breakout Hero Verified Node */}
          <div className="orch-hero-node glass-rim">
            <div className="orch-breakout-orb">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeSwatch.label}
                  initial={{ opacity: 0, scale: 0.88, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -6 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Orb3D variant={activeSwatch.orb} size={164} speed={1.05} />
                </motion.div>
              </AnimatePresence>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`txt-${activeSwatch.label}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="mono" style={{ fontSize: 10, letterSpacing: "0.1em", color: "#f6cfa0", marginTop: 4 }}>
                  {activeSwatch.badge}
                </div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 19, fontWeight: 600, color: "#fff", marginTop: 5 }}>
                  {activeSwatch.caption}
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  {activeSwatch.detail}
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="orch-swatches">
              {SWATCHES.map((sw, idx) => (
                <button
                  key={sw.label}
                  type="button"
                  className={`orch-swatch ${idx === selected ? "active" : ""}`}
                  onClick={() => setSelected(idx)}
                  title={sw.label}
                >
                  <Orb3D variant={sw.orb} size={28} speed={0.5} interactive={false} />
                </button>
              ))}
            </div>
            <span className="orch-tag orch-tag-amber" style={{ marginTop: 12 }}>
              <Sparkles size={10} /> Verified Output
            </span>
          </div>
        </div>

        {/* Bottom Centered Glass Dock Toolbar */}
        <div className="orch-dock glass-rim">
          <button type="button" className="orch-dock-btn" onClick={() => setSelected((s) => (s + 3) % 4)} title="Previous Step"><RotateCcw size={14} /></button>
          <button type="button" className="orch-dock-btn" onClick={() => setSelected((s) => (s + 1) % 4)} title="Next Step"><ZoomIn size={14} /></button>
          <span style={{ width: 1, height: 16, background: "rgba(255,255,255,0.16)" }} />
          <button type="button" className="btn-white" style={{ padding: "6px 14px", fontSize: 12 }} onClick={onRunTask}>
            <Play size={12} /> Run Live Job
          </button>
          <button type="button" className="orch-dock-btn" onClick={onOpenConsole} title="Open Full Console">
            <Maximize2 size={14} />
          </button>
        </div>
      </div>
    </motion.section>
  );
};
