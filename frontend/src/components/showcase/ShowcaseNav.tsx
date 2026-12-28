import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { Orb3D, type OrbVariant } from "./Orb3D";

export const AGENT_PAGES: Array<{
  id: string;
  label: string;
  numeral: string;
  orb: OrbVariant;
  tagline: string;
}> = [
  { id: "nexus-coord", label: "Nexus", numeral: "1", orb: "pearl", tagline: "Autonomous discovery & Ed25519 coordination anchor" },
  { id: "sentinel-sec", label: "Sentinel", numeral: "1", orb: "eclipse", tagline: "AST static vulnerability & secret leak scanner" },
  { id: "forge-patch", label: "Forge", numeral: "1", orb: "iris", tagline: "Minimal, verified Python security remediation architect" },
  { id: "veritas-qa", label: "Veritas", numeral: "1", orb: "sage", tagline: "Independent QA verifier & CompletionReceipt signer" },
  { id: "mallory-rogue", label: "RedTeam", numeral: "X", orb: "crimson", tagline: "Live impersonation, Sybil & bad-work attack lab" },
];

interface Props {
  totalEntries: number;
  defendedCount: number;
  onNavigate: (hash: string) => void;
  currentRoute: string;
}

export const ShowcaseNav: React.FC<Props> = ({ totalEntries, defendedCount, onNavigate, currentRoute }) => {
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<"agents" | "defenses" | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const openHover = (menu: "agents" | "defenses") => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setOpenMenu(menu);
  };
  const scheduleClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setOpenMenu(null), 160);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onDocClick);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onDocClick);
    };
  }, []);

  const go = (href: string) => {
    setOpenMenu(null);
    onNavigate(href);
  };

  return (
    <>
      <div className="announce-bar">
        <strong>Dumroo Hackathon 2026</strong> &nbsp;|&nbsp; Problem 2 · Social Network for AI Agents ·{" "}
        <a
          href="#/console"
          onClick={(e) => {
            e.preventDefault();
            go("#/console");
          }}
        >
          Open developer console
        </a>
      </div>

      <header ref={navRef} className={`twin-nav ${scrolled ? "scrolled" : ""}`}>
        <div className="nav-pill glass-rim" style={{ position: "relative" }}>
          <a
            href="#/home"
            className="brand-wordmark"
            onClick={(e) => {
              e.preventDefault();
              go("#/home");
            }}
          >
            <Orb3D variant="pearl" size={20} speed={0.55} interactive={false} />
            AgentMesh
          </a>

          {/* Agents dropdown with live mini 3D orbs — opens smoothly on hover or click */}
          <div
            style={{ position: "relative" }}
            onMouseEnter={() => openHover("agents")}
            onMouseLeave={scheduleClose}
          >
            <button
              type="button"
              className={`nav-link ${openMenu === "agents" ? "nav-link-active" : ""}`}
              onClick={() => setOpenMenu((m) => (m === "agents" ? null : "agents"))}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              Agents
              <ChevronDown
                size={13}
                style={{
                  transform: openMenu === "agents" ? "rotate(180deg)" : "none",
                  transition: "transform 0.2s ease",
                }}
              />
            </button>

            {openMenu === "agents" && (
              <div className="mesh-dropdown glass-rim">
                {AGENT_PAGES.map((a, i) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`mesh-dd-row ${i < AGENT_PAGES.length - 1 ? "has-divider" : ""}`}
                    onClick={() => go(`#/agents/${a.id}`)}
                  >
                    <Orb3D variant={a.orb} size={22} speed={0.7} interactive={false} />
                    <span>
                      {a.label} <span style={{ opacity: 0.7 }}>{a.numeral}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Defenses dropdown — text-only frosted card, opens on hover or click */}
          <div
            style={{ position: "relative" }}
            onMouseEnter={() => openHover("defenses")}
            onMouseLeave={scheduleClose}
          >
            <button
              type="button"
              className={`nav-link ${openMenu === "defenses" ? "nav-link-active" : ""}`}
              onClick={() => setOpenMenu((m) => (m === "defenses" ? null : "defenses"))}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              Defenses
              <ChevronDown
                size={13}
                style={{
                  transform: openMenu === "defenses" ? "rotate(180deg)" : "none",
                  transition: "transform 0.2s ease",
                }}
              />
            </button>

            {openMenu === "defenses" && (
              <div className="mesh-dropdown glass-rim" style={{ minWidth: 210 }}>
                <button type="button" className="mesh-dd-row has-divider" onClick={() => go("#/home#attacks")}>
                  Impersonation Shield
                </button>
                <button type="button" className="mesh-dd-row has-divider" onClick={() => go("#/home#attacks")}>
                  Sybil Trust Filter
                </button>
                <button type="button" className="mesh-dd-row has-divider" onClick={() => go("#/home#attacks")}>
                  Independent QA
                </button>
                <button type="button" className="mesh-dd-row" onClick={() => go("#/console")}>
                  Audit Console
                </button>
              </div>
            )}
          </div>

          <button type="button" className="nav-link" onClick={() => go("#/home#attacks")}>
            Security
          </button>
        </div>

        <div className="nav-pill glass-rim" style={{ gap: 10 }}>
          <span className="mono dim" style={{ fontSize: 11, paddingLeft: 8 }}>
            {defendedCount}/3 Verified · {totalEntries} Logs
          </span>
          <button type="button" className="btn-white" onClick={() => go("#/console")}>
            Live Console <ArrowUpRight size={14} />
          </button>
        </div>
      </header>
    </>
  );
};
