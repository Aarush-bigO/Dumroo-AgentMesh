import React, { useRef } from "react";

export type OrbVariant = "pearl" | "eclipse" | "iris" | "sage" | "crimson";

interface OrbTheme {
  core: string;
  body: string;
  highlight: string;
  wispA: string;
  wispB: string;
  rimTop: string;
  rimBot: string;
  glow: string;
}

const THEMES: Record<OrbVariant, OrbTheme> = {
  // Fable 2 inspired warm rose-pearl / dark obsidian porcelain
  pearl: {
    core: "#14100f",
    body: "#6d5b54",
    highlight: "#f7ece3",
    wispA: "rgba(255, 244, 232, 0.34)",
    wispB: "rgba(214, 178, 158, 0.28)",
    rimTop: "rgba(255, 242, 230, 0.62)",
    rimBot: "rgba(182, 134, 112, 0.28)",
    glow: "rgba(244, 224, 206, 0.30)",
  },
  // Warm antique bronze / dark amber obsidian
  eclipse: {
    core: "#120a07",
    body: "#744b35",
    highlight: "#f7d4b2",
    wispA: "rgba(255, 212, 168, 0.38)",
    wispB: "rgba(196, 112, 62, 0.30)",
    rimTop: "rgba(255, 222, 186, 0.58)",
    rimBot: "rgba(194, 118, 72, 0.28)",
    glow: "rgba(228, 156, 108, 0.34)",
  },
  // Iridescent champagne-silver & deep slate teal
  iris: {
    core: "#0c1416",
    body: "#4c6c70",
    highlight: "#eef3ec",
    wispA: "rgba(232, 246, 242, 0.34)",
    wispB: "rgba(218, 198, 158, 0.28)",
    rimTop: "rgba(228, 246, 244, 0.56)",
    rimBot: "rgba(188, 164, 128, 0.24)",
    glow: "rgba(184, 218, 214, 0.30)",
  },
  // Soft sage-jade pearl / forest obsidian
  sage: {
    core: "#0b1410",
    body: "#4b6f60",
    highlight: "#f0f7f2",
    wispA: "rgba(232, 248, 238, 0.34)",
    wispB: "rgba(148, 196, 174, 0.26)",
    rimTop: "rgba(220, 246, 232, 0.56)",
    rimBot: "rgba(132, 178, 158, 0.26)",
    glow: "rgba(176, 218, 198, 0.30)",
  },
  // Deep dusty rosewood / ruby obsidian
  crimson: {
    core: "#14080a",
    body: "#7a3136",
    highlight: "#f6cfc4",
    wispA: "rgba(255, 206, 194, 0.34)",
    wispB: "rgba(188, 86, 86, 0.30)",
    rimTop: "rgba(252, 194, 184, 0.56)",
    rimBot: "rgba(176, 88, 86, 0.28)",
    glow: "rgba(201, 122, 114, 0.34)",
  },
};

interface Props {
  variant: OrbVariant;
  size?: number;
  speed?: number;
  interactive?: boolean;
  shadow?: boolean;
  className?: string;
}

/**
 * Pure GPU vector porcelain-glass 3D orb:
 * - Zero canvas pixelation & zero diagonal noise stripes (8K sharp at every DPI)
 * - Smooth silky light-wisp orbital rotation via GPU transform
 * - Real cursor-tracking glossy specular shine + subtle 3D tilt
 * - Zero lag (0 JS RAF loops!)
 */
export const Orb3D: React.FC<Props> = React.memo(
  ({
    variant,
    size = 160,
    speed = 1,
    interactive = true,
    shadow = false,
    className = "",
  }) => {
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const shineRef = useRef<HTMLDivElement | null>(null);
    const t = THEMES[variant];
    const spinSec = Math.max(9, Math.round(16 / Math.max(0.3, speed)));
    const isLarge = size >= 64;

    const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!interactive || !wrapRef.current || !shineRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const rx = (py - 0.5) * -16;
      const ry = (px - 0.5) * 16;
      const sx = (px * 100).toFixed(1);
      const sy = (py * 100).toFixed(1);

      wrapRef.current.style.transform = `perspective(420px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(1.045)`;
      shineRef.current.style.opacity = "1";
      shineRef.current.style.background = `radial-gradient(circle at ${sx}% ${sy}%, rgba(255,252,246,0.72) 0%, ${t.wispA} 20%, rgba(255,255,255,0.04) 48%, transparent 70%)`;
    };

    const handleLeave = () => {
      if (!interactive || !wrapRef.current || !shineRef.current) return;
      wrapRef.current.style.transform = "perspective(420px) rotateX(0deg) rotateY(0deg) scale(1)";
      shineRef.current.style.opacity = "0";
    };

    return (
      <div
        ref={wrapRef}
        className={`orb3d-wrap ${size >= 96 ? "orb3d-float" : ""} ${className}`}
        style={{
          width: size,
          height: size,
          position: "relative",
          display: "inline-grid",
          placeItems: "center",
          borderRadius: "50%",
          transition: interactive ? "transform 0.24s cubic-bezier(0.16, 1, 0.3, 1)" : undefined,
        }}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
      >
        {/* Full-bleed porcelain sphere — sharp 8K vector gradients at every zoom */}
        <div
          className="orb3d-porcelain"
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            position: "relative",
            overflow: "hidden",
            background: `
              radial-gradient(68% 66% at 68% 30%, ${t.highlight} 0%, ${t.body} 46%, ${t.core} 86%),
              radial-gradient(100% 100% at 24% 82%, ${t.core} 0%, transparent 65%),
              ${t.core}
            `,
            boxShadow: isLarge
              ? `0 0 ${Math.round(size * 0.26)}px ${t.glow}, 0 18px 40px rgba(0,0,0,0.56)`
              : `0 0 ${Math.round(size * 0.28)}px ${t.glow}, 0 4px 12px rgba(0,0,0,0.42)`,
          }}
        >
          {/* Rotating silky internal silk-smoke wisps (GPU transform: rotate — zero stripes!) */}
          <div
            className="orb3d-silk-rot"
            style={{ animationDuration: `${spinSec}s` }}
          >
            <span
              className="orb3d-wisp"
              style={{
                background: `radial-gradient(58% 42% at 64% 34%, ${t.wispA} 0%, transparent 72%)`,
              }}
            />
            <span
              className="orb3d-wisp orb3d-wisp-b"
              style={{
                background: `radial-gradient(52% 38% at 34% 66%, ${t.wispB} 0%, transparent 70%)`,
              }}
            />
          </div>

          {/* Smooth dark crescent shading on left-bottom + soft key sheen on upper-right */}
          <div
            className="orb3d-lighting"
            style={{
              background: `
                radial-gradient(75% 75% at 72% 24%, rgba(255,250,245,0.42) 0%, rgba(255,244,234,0.08) 32%, transparent 58%),
                radial-gradient(90% 90% at 18% 82%, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.34) 44%, transparent 72%)
              `,
              boxShadow: `
                inset ${Math.round(size * 0.08)}px -${Math.round(size * 0.1)}px ${Math.round(size * 0.22)}px rgba(0,0,0,0.68),
                inset -${Math.round(size * 0.04)}px ${Math.round(size * 0.04)}px ${Math.round(size * 0.1)}px ${t.rimTop},
                inset 0 0 ${Math.round(size * 0.06)}px ${t.rimBot}
              `,
            }}
          />

          {/* Crisp curved glass specular highlight */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              top: "13%",
              right: "18%",
              width: "30%",
              height: "18%",
              borderRadius: "50%",
              background: "radial-gradient(ellipse at center, rgba(255,253,248,0.62) 0%, rgba(255,250,240,0.12) 55%, transparent 78%)",
              transform: "rotate(26deg)",
              pointerEvents: "none",
            }}
          />

          {/* Cursor-tracking specular glass shine */}
          {interactive && (
            <div ref={shineRef} className="orb3d-cursor-shine" />
          )}
        </div>

        {shadow && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              bottom: -Math.round(size * 0.08),
              left: "16%",
              right: "16%",
              height: Math.round(size * 0.14),
              borderRadius: "50%",
              background: "radial-gradient(ellipse at center, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0) 72%)",
              pointerEvents: "none",
            }}
          />
        )}
      </div>
    );
  }
);
