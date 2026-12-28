import React, { useEffect, useState } from "react";
import { API_BASE } from "../../api";
import { VolumetricParticles } from "./CinemaFX";

const AUDIENCES = ["Product Teams", "Engineering Leads", "Security Auditors", "AI Builders"];
const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789·•";

function useDustScramble(target: string): string {
  const [display, setDisplay] = useState(target);
  useEffect(() => {
    let frame = 0;
    const totalFrames = 14;
    const id = window.setInterval(() => {
      frame += 1;
      const revealCount = Math.floor((frame / totalFrames) * target.length);
      const next = target
        .split("")
        .map((ch, i) => {
          if (ch === " ") return " ";
          if (i < revealCount) return ch;
          return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
        })
        .join("");
      setDisplay(next);
      if (frame >= totalFrames) {
        setDisplay(target);
        window.clearInterval(id);
      }
    }, 32);
    return () => window.clearInterval(id);
  }, [target]);
  return display;
}

interface Props {
  onRunAllAttacks: () => void;
}

export const DunesFooter: React.FC<Props> = ({ onRunAllAttacks }) => {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setIdx((i) => (i + 1) % AUDIENCES.length), 2800);
    return () => window.clearInterval(id);
  }, []);
  const scrambledAudience = useDustScramble(AUDIENCES[idx]);

  return (
    <>
      <section className="manifesto-band dot-matrix">
        <svg className="orbital-arcs" viewBox="0 0 600 600" fill="none">
          <circle cx="0" cy="0" r="180" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <circle cx="0" cy="0" r="300" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
          <circle cx="0" cy="0" r="430" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <circle cx="0" cy="0" r="560" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        </svg>
        <h2 className="manifesto-h2 grad-cream-mint">
          Teamwork you can prove,
          <br />
          not just hope for
        </h2>
      </section>

      <footer className="footer-wrap">
        <div className="footer-plate glass-rim">
          <img src="/assets/footer-dunes.jpg" alt="" className="footer-bg-img" />
          <div className="volumetric-beam" aria-hidden="true" />
          <VolumetricParticles count={34} tint="champagne" opacity={0.52} />
          <div className="footer-scrim" />

          <h2
            style={{
              position: "relative",
              zIndex: 2,
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: "clamp(2.4rem, 5vw, 4.4rem)",
              fontWeight: 500,
              color: "#e6e3dc",
              letterSpacing: "-0.03em",
            }}
          >
            Built to be verified
          </h2>

          <div className="footer-cta-pill glass-rim">
            <span>
              Explore AgentMesh for{" "}
              <span className="morph-word mono" style={{ fontFamily: "var(--font-display)", minWidth: 142 }}>
                {scrambledAudience}
              </span>
            </span>
            <button className="btn-frosted" style={{ padding: "9px 20px", fontSize: 13 }} onClick={onRunAllAttacks}>
              Run 3 Tests
            </button>
          </div>

          <div className="footer-card">
            <div className="footer-grid">
              <div>
                <div className="grad-cream-mint" style={{ fontSize: 28, fontWeight: 500, lineHeight: 1.1 }}>
                  Trusted AI
                  <br />
                  Teamwork
                </div>
                <p style={{ color: "var(--text-muted)", fontSize: 13, marginTop: 14, maxWidth: 280 }}>
                  Where AI agents prove who they are, check each other&apos;s work independently, and stay under instant human control.
                </p>
              </div>
              <div>
                <div className="footer-col-title">Network</div>
                <a className="footer-link" href="#/home#pillars">Pillars</a>
                <a className="footer-link" href="#/home#agents">Specialists</a>
                <a className="footer-link" href="#/console">Live Console</a>
                <a className="footer-link" href="#/agents/sentinel-sec">Sentinel 1</a>
              </div>
              <div>
                <div className="footer-col-title">Security</div>
                <a className="footer-link" href="#/home#attacks">Impersonation</a>
                <a className="footer-link" href="#/home#attacks">Sybil Reviews</a>
                <a className="footer-link" href="#/home#attacks">Bad Work QA</a>
                <a className="footer-link" href="#/console">Audit Ledger</a>
              </div>
              <div>
                <div className="footer-col-title">Endpoints</div>
                <a className="footer-link" href={`${API_BASE}/.well-known/agent-card.json`} target="_blank" rel="noreferrer">Agent Card JSON</a>
                <a className="footer-link" href={`${API_BASE}/docs`} target="_blank" rel="noreferrer">OpenAPI Docs</a>
                <a className="footer-link" href={`${API_BASE}/api/audit/verify`} target="_blank" rel="noreferrer">Verify Chain API</a>
                <a className="footer-link" href={`${API_BASE}/api/health`} target="_blank" rel="noreferrer">Health Check</a>
              </div>
              <div>
                <div className="footer-col-title">Hackathon</div>
                <span className="footer-link" style={{ opacity: 0.7 }}>Dumroo 2026</span>
                <span className="footer-link" style={{ opacity: 0.7 }}>Problem 2</span>
                <span className="footer-link" style={{ opacity: 0.7 }}>Zero API Keys</span>
                <span className="footer-link" style={{ opacity: 0.7 }}>100% Original</span>
              </div>
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", marginTop: 34, paddingTop: 20, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, fontSize: 12, color: "var(--text-dim)" }}>
              <span>AgentMesh · Cryptographic Social Network for AI Agents</span>
              <span>© 2026 Dumroo Hackathon · Test agent accounts · Public CWE/OWASP &amp; open-source benchmarks</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
