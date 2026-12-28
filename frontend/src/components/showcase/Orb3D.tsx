import React, { useEffect, useRef, useState } from "react";

export type OrbVariant = "pearl" | "eclipse" | "iris" | "sage" | "crimson";

interface Palette {
  base: [number, number, number];
  mid: [number, number, number];
  hi: [number, number, number];
  rim: string;
  glow: string;
  shadow: string;
}

const PALETTES: Record<OrbVariant, Palette> = {
  pearl: {
    base: [26, 20, 18],
    mid: [162, 142, 128],
    hi: [255, 248, 236],
    rim: "rgba(255, 232, 208, 0.55)",
    glow: "rgba(248, 228, 206, 0.34)",
    shadow: "rgba(18, 12, 10, 0.85)",
  },
  eclipse: {
    base: [16, 11, 10],
    mid: [132, 92, 70],
    hi: [248, 194, 152],
    rim: "rgba(255, 214, 178, 0.52)",
    glow: "rgba(232, 162, 122, 0.38)",
    shadow: "rgba(14, 8, 6, 0.88)",
  },
  iris: {
    base: [16, 28, 32],
    mid: [112, 152, 156],
    hi: [242, 222, 182],
    rim: "rgba(216, 242, 238, 0.48)",
    glow: "rgba(182, 216, 214, 0.34)",
    shadow: "rgba(8, 16, 18, 0.86)",
  },
  sage: {
    base: [14, 26, 21],
    mid: [122, 168, 150],
    hi: [244, 252, 246],
    rim: "rgba(206, 238, 224, 0.5)",
    glow: "rgba(188, 218, 204, 0.34)",
    shadow: "rgba(8, 16, 12, 0.86)",
  },
  crimson: {
    base: [20, 8, 11],
    mid: [158, 60, 62],
    hi: [252, 202, 186],
    rim: "rgba(244, 154, 146, 0.5)",
    glow: "rgba(201, 134, 118, 0.38)",
    shadow: "rgba(16, 5, 8, 0.88)",
  },
};

/**
 * Tileable 4-octave procedural marbling texture (periodic in X so CSS
 * background-position scrolling produces seamless, infinite 3D sphere rotation
 * on the GPU at 60-120fps with zero per-frame JS pixel math!).
 */
const TEX_CACHE = new Map<OrbVariant, string>();

function getSeamlessTexture(variant: OrbVariant): string {
  const hit = TEX_CACHE.get(variant);
  if (hit) return hit;

  const w = 256;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(w, h);
  const d = img.data;
  const pal = PALETTES[variant];
  const TAU = Math.PI * 2;

  for (let py = 0; py < h; py++) {
    const v = py / h;
    const ny = (v - 0.5) * 2;
    for (let px = 0; px < w; px++) {
      const a = (px / w) * TAU; // Periodic angle -> seamless horizontal wrap!
      // Smooth flowing silk/marble domain warp (no harsh checkerboard!)
      const warpX = Math.sin(a * 2 + v * 3.1) * 0.45 + Math.cos(a * 3 - v * 2.4) * 0.25;
      const warpY = Math.cos(a * 1 + v * 4.2) * 0.38 + Math.sin(a * 2 + v * 5.0) * 0.2;

      const o1 = Math.sin(a * 1 + (v + warpY) * 3.8 + warpX);
      const o2 = Math.cos(a * 2 - (v + warpX * 0.4) * 6.2) * 0.48;
      const o3 = Math.sin(a * 3 + (v - warpY * 0.5) * 10.5) * 0.24;
      const o4 = Math.cos(a * 5 + v * 15.0 + warpX * 2.0) * 0.11;

      const n = Math.max(0, Math.min(1, (o1 + o2 + o3 + o4 + 1.83) / 3.66));
      // Soft S-curve for rich satin obsidian veins + luminous highlights
      const swirl = n * n * (3 - 2 * n);
      const vein = Math.pow(Math.max(0, swirl - 0.52) / 0.48, 1.7);
      const poleFade = 1 - Math.pow(Math.abs(ny), 2.8) * 0.22;

      const r = (pal.base[0] * (1 - swirl) + pal.mid[0] * swirl + (pal.hi[0] - pal.mid[0]) * vein * 0.65) * poleFade;
      const g = (pal.base[1] * (1 - swirl) + pal.mid[1] * swirl + (pal.hi[1] - pal.mid[1]) * vein * 0.65) * poleFade;
      const b = (pal.base[2] * (1 - swirl) + pal.mid[2] * swirl + (pal.hi[2] - pal.mid[2]) * vein * 0.65) * poleFade;

      const i = (py * w + px) * 4;
      d[i] = Math.min(255, Math.max(0, Math.round(r)));
      d[i + 1] = Math.min(255, Math.max(0, Math.round(g)));
      d[i + 2] = Math.min(255, Math.max(0, Math.round(b)));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL("image/png");
  TEX_CACHE.set(variant, url);
  return url;
}

interface Props {
  variant: OrbVariant;
  size?: number;
  speed?: number;
  interactive?: boolean;
  shadow?: boolean;
  className?: string;
}

export const Orb3D: React.FC<Props> = React.memo(
  ({
    variant,
    size = 160,
    speed = 1,
    interactive = true,
    shadow = false,
    className = "",
  }) => {
    const [tex, setTex] = useState<string>("");
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const shineRef = useRef<HTMLDivElement | null>(null);
    const pal = PALETTES[variant];

    useEffect(() => {
      setTex(getSeamlessTexture(variant));
    }, [variant]);

    const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!interactive || !wrapRef.current || !shineRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const rx = (py - 0.5) * -18;
      const ry = (px - 0.5) * 18;
      const sx = (px * 100).toFixed(1);
      const sy = (py * 100).toFixed(1);

      wrapRef.current.style.transform = `perspective(420px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(1.045)`;
      shineRef.current.style.opacity = "1";
      shineRef.current.style.background = `radial-gradient(circle at ${sx}% ${sy}%, rgba(255,252,244,0.68) 0%, ${pal.rim} 18%, rgba(255,255,255,0.06) 44%, transparent 66%)`;
    };

    const handleLeave = () => {
      if (!interactive || !wrapRef.current || !shineRef.current) return;
      wrapRef.current.style.transform = "perspective(420px) rotateX(0deg) rotateY(0deg) scale(1)";
      shineRef.current.style.opacity = "0";
    };

    const spinSeconds = Math.max(8, Math.round(18 / Math.max(0.3, speed)));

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
        {/* Full-bleed spherical shell — ZERO dark gap ring! */}
        <div
          className="orb3d-sphere"
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            position: "relative",
            overflow: "hidden",
            boxShadow:
              size >= 60
                ? `0 0 ${Math.round(size * 0.24)}px ${pal.glow}, 0 12px 28px rgba(0,0,0,0.48)`
                : `0 0 ${Math.round(size * 0.22)}px ${pal.glow}`,
          }}
        >
          {/* Seamless GPU-composited rotating surface strip (exact 1-period translate3d loop) */}
          <div
            className="orb3d-tex"
            style={{
              backgroundImage: tex ? `url(${tex})` : undefined,
              animationDuration: `${spinSeconds}s`,
            }}
          />

          {/* Fixed studio 3D lighting: key light + deep crescent AO + grazing Fresnel rim */}
          <div
            className="orb3d-lighting"
            style={{
              background: `
                radial-gradient(circle at 30% 24%, rgba(255,250,242,0.52) 0%, rgba(255,246,232,0.14) 22%, transparent 48%),
                radial-gradient(circle at 68% 72%, ${pal.shadow} 0%, rgba(0,0,0,0.42) 38%, transparent 66%)
              `,
              boxShadow: `
                inset -${Math.round(size * 0.14)}px -${Math.round(size * 0.16)}px ${Math.round(size * 0.26)}px rgba(0,0,0,0.72),
                inset ${Math.round(size * 0.06)}px ${Math.round(size * 0.06)}px ${Math.round(size * 0.14)}px ${pal.rim}
              `,
            }}
          />

          {/* Cursor-tracking specular glass spotlight (lights up right under mouse!) */}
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
