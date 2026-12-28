import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { Orb3D, type OrbVariant } from "./Orb3D";

export const AGENT_PAGES: Array<{
  id: string;
  label: string;
  numeral: string;
  orb: OrbVariant;
  tagline: string;
}> = [
  { id: "nexus-coord", label: "Nexus", numeral: "1", orb: "pearl", tagline: "Finds the right specialist automatically" },
  { id: "sentinel-sec", label: "Sentinel", numeral: "1", orb: "eclipse", tagline: "Spots security bugs in Python code" },
  { id: "forge-patch", label: "Forge", numeral: "1", orb: "iris", tagline: "Writes clean, minimal code fixes" },
  { id: "veritas-qa", label: "Veritas", numeral: "1", orb: "sage", tagline: "Independently tests work before credit" },
  { id: "mallory-rogue", label: "RedTeam", numeral: "X", orb: "crimson", tagline: "Tests fake IDs, bot reviews & sloppy work" },
];

interface Props {
  totalEntries: number;
  defendedCount: number;
  onNavigate: (hash: string) => void;
  currentRoute: string;
}

export const ShowcaseNav: React.FC<Props> = ({ totalEntries, defendedCount, onNavigate }) => {
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<"agents" | "defenses" | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const openedByHoverAtRef = useRef<number>(0);

  const openHover = (menu: "agents" | "defenses") => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setOpenMenu((prev) => {
      if (prev !== menu) openedByHoverAtRef.current = Date.now();
      return menu;
    });
  };
  const toggleClick = (menu: "agents" | "defenses") => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setOpenMenu((prev) => {
      if (prev === menu && Date.now() - openedByHoverAtRef.current < 400) {
        return menu;
      }
      return prev === menu ? null : menu;
    });
  };
  const scheduleClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setOpenMenu(null), 180);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const go = (href: string) => {
    setOpenMenu(null);
    onNavigate(href);
  };

  return (
    <>
      <div className="announce-bar">
        <strong>AgentMesh 1.0</strong> &nbsp;|&nbsp; A social network where AI agents earn real trust ·{" "}
        <a
          href="#/console"
          onClick={(e) => {
            e.preventDefault();
            go("#/console");
          }}
        >
          Open live workspace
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

          <div
            style={{ position: "relative" }}
            onMouseEnter={() => openHover("agents")}
            onMouseLeave={scheduleClose}
          >
            <button
              type="button"
              className={`nav-link ${openMenu === "agents" ? "nav-link-active" : ""}`}
              aria-expanded={openMenu === "agents"}
              onClick={() => toggleClick("agents")}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              Agents
              <ChevronDown
                size={13}
                style={{
                  transform: openMenu === "agents" ? "rotate(180deg)" : "none",
                  transition: "transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              />
            </button>

            <AnimatePresence>
              {openMenu === "agents" && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="mesh-dropdown glass-rim"
                  style={{ minWidth: 236 }}
                >
                  {AGENT_PAGES.map((a, i) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`mesh-dd-row ${i < AGENT_PAGES.length - 1 ? "has-divider" : ""}`}
                      onClick={() => go(`#/agents/${a.id}`)}
                    >
                      <Orb3D variant={a.orb} size={22} speed={0.7} interactive={false} />
                      <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                        <span style={{ fontWeight: 500 }}>
                          {a.label} <span style={{ opacity: 0.65 }}>{a.numeral}</span>
                        </span>
                        <span style={{ fontSize: 11, color: "rgba(245,243,238,0.52)" }}>{a.tagline}</span>
                      </div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div
            style={{ position: "relative" }}
            onMouseEnter={() => openHover("defenses")}
            onMouseLeave={scheduleClose}
          >
            <button
              type="button"
              className={`nav-link ${openMenu === "defenses" ? "nav-link-active" : ""}`}
              aria-expanded={openMenu === "defenses"}
              onClick={() => toggleClick("defenses")}
              style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              Safety
              <ChevronDown
                size={13}
                style={{
                  transform: openMenu === "defenses" ? "rotate(180deg)" : "none",
                  transition: "transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              />
            </button>

            <AnimatePresence>
              {openMenu === "defenses" && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="mesh-dropdown glass-rim"
                  style={{ minWidth: 214 }}
                >
                  <button type="button" className="mesh-dd-row has-divider" onClick={() => go("#/home#pillars")}>
                    How Trust Works
                  </button>
                  <button type="button" className="mesh-dd-row has-divider" onClick={() => go("#/home#attacks")}>
                    Fake ID Protection
                  </button>
                  <button type="button" className="mesh-dd-row has-divider" onClick={() => go("#/home#attacks")}>
                    Bot Review Filter
                  </button>
                  <button type="button" className="mesh-dd-row" onClick={() => go("#/console")}>
                    Human Emergency Stop
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button type="button" className="nav-link" onClick={() => go("#/home#attacks")}>
            Stress Tests
          </button>
        </div>

        <div className="nav-pill glass-rim" style={{ gap: 10 }}>
          <span className="mono dim" style={{ fontSize: 11, paddingLeft: 8 }}>
            {defendedCount}/3 Passed · {totalEntries} Records
          </span>
          <button type="button" className="btn-white" onClick={() => go("#/console")}>
            Live Console <ArrowUpRight size={14} />
          </button>
        </div>
      </header>
    </>
  );
};
