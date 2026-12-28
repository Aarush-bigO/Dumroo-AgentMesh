import React, { useEffect, useRef, useState } from "react";

export type OrbVariant = "pearl" | "eclipse" | "iris" | "sage" | "crimson";

interface Palette {
  base: [number, number, number];
  mid: [number, number, number];
  hi: [number, number, number];
  rim: [number, number, number];
  sss: [number, number, number];
  glow: string;
}

const PALETTES: Record<OrbVariant, Palette> = {
  pearl: {
    base: [24, 19, 17],
    mid: [148, 128, 116],
    hi: [252, 246, 236],
    rim: [255, 228, 204],
    sss: [232, 168, 124],
    glow: "rgba(248, 228, 206, 0.36)",
  },
  eclipse: {
    base: [12, 10, 12],
    mid: [110, 82, 68],
    hi: [246, 188, 148],
    rim: [255, 214, 180],
    sss: [220, 118, 66],
    glow: "rgba(232, 162, 122, 0.38)",
  },
  iris: {
    base: [16, 26, 30],
    mid: [108, 144, 148],
    hi: [240, 218, 174],
    rim: [216, 240, 236],
    sss: [134, 182, 168],
    glow: "rgba(182, 216, 214, 0.34)",
  },
  sage: {
    base: [14, 24, 20],
    mid: [120, 162, 146],
    hi: [242, 250, 244],
    rim: [204, 236, 220],
    sss: [122, 192, 158],
    glow: "rgba(188, 218, 204, 0.34)",
  },
  crimson: {
    base: [18, 7, 10],
    mid: [148, 52, 54],
    hi: [252, 198, 182],
    rim: [248, 114, 118],
    sss: [232, 68, 72],
    glow: "rgba(201, 134, 118, 0.36)",
  },
};

function fbm(x: number, y: number): number {
  const o1 = Math.sin(x * 2.1 + 0.8) * Math.cos(y * 1.9 - 0.5);
  const o2 = Math.sin(x * 4.2 - y * 2.7 + 1.1) * 0.5;
  const o3 = Math.cos(x * 8.1 + y * 6.9 - 0.7) * 0.28;
  const o4 = Math.sin(x * 14.5 - y * 11.2 + 0.4) * 0.14;
  return (o1 + o2 + o3 + o4 + 1.92) / 3.84;
}

function aces(v: number): number {
  const x = Math.max(0, v);
  return Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
}

/**
 * Shared in-memory PBR sphere cache: renders each (variant, resolution bucket)
 * ONCE on demand, then stamps via GPU-composited <img>/canvas with ZERO
 * per-frame CPU raytracing loops. Keeps the entire app locked at 60-120fps.
 */
const ORB_CACHE = new Map<string, string>();

function getCachedOrbUrl(variant: OrbVariant, res: number): string {
  const key = `${variant}:${res}`;
  const hit = ORB_CACHE.get(key);
  if (hit) return hit;

  const canvas = document.createElement("canvas");
  canvas.width = res;
  canvas.height = res;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(res, res);
  const data = img.data;
  const pal = PALETTES[variant];
  const half = res / 2;
  const radius = res * 0.46;
  const eps = 0.04;
  const bumpStrength = res >= 120 ? 0.46 : 0.28;

  const lx = 0.52, ly = -0.38, lz = 0.72;
  const lLen = Math.hypot(lx, ly, lz);
  const nlx = lx / lLen, nly = ly / lLen, nlz = lz / lLen;
  const bx = -0.62, by = 0.58, bz = 0.52;

  for (let py = 0; py < res; py++) {
    const dy = py - half;
    for (let px = 0; px < res; px++) {
      const dx = px - half;
      const dist2 = dx * dx + dy * dy;
      const r2 = radius * radius;
      const idx = (py * res + px) * 4;
      if (dist2 > r2) {
        data[idx + 3] = 0;
        continue;
      }

      const gnx = dx / radius;
      const gny = dy / radius;
      const gnz = Math.sqrt(Math.max(0, 1 - gnx * gnx - gny * gny));

      const lon = Math.atan2(gnx, gnz);
      const lat = Math.asin(Math.max(-1, Math.min(1, gny)));

      const h0 = fbm(lon * 1.15, lat * 1.85);
      const hx = fbm((lon + eps) * 1.15, lat * 1.85);
      const hy = fbm(lon * 1.15, (lat + eps) * 1.85);

      let nx = gnx - (hx - h0) * bumpStrength * 4.0;
      let ny = gny - (hy - h0) * bumpStrength * 4.0;
      let nz = gnz;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      const roughness = 0.16 + (1 - h0) * 0.48;
      const specPow = 6 + (1 - roughness) * 68;
      const ao = (0.56 + 0.44 * h0) * (0.72 + 0.28 * gnz);

      const rawNdotL = nx * nlx + ny * nly + nz * nlz;
      const diff = Math.max(0, rawNdotL);
      const sssWrap = Math.max(0, (rawNdotL + 0.48) / 1.48);
      const sssBand = Math.pow(sssWrap, 1.8) * (1 - diff * 0.72) * (0.45 + 0.55 * h0);
      const bounce = Math.max(0, nx * bx + ny * by + nz * bz) * 0.22;

      const fresnel = Math.pow(1 - gnz, 2.9);
      const hLen = Math.hypot(nlx, nly, nlz + 1);
      const spec = Math.pow(Math.max(0, (nx * nlx + ny * nly + nz * (nlz + 1)) / hLen), specPow);

      const rx = -nx * 2 * nz;
      const ry = -ny * 2 * nz;
      const sd = Math.hypot((rx - 0.34) * 2.9, (ry + 0.38) * 3.1);
      const softbox = Math.max(0, 1 - sd) * Math.max(0, 1 - sd) * (1 - roughness * 0.6) * 0.36;

      const swirl = Math.max(0, Math.min(1, h0 * 1.18 - 0.1));
      const ar = (pal.base[0] * (1 - swirl) + pal.mid[0] * swirl) / 255;
      const ag = (pal.base[1] * (1 - swirl) + pal.mid[1] * swirl) / 255;
      const ab = (pal.base[2] * (1 - swirl) + pal.mid[2] * swirl) / 255;

      const hr = pal.hi[0] / 255, hg = pal.hi[1] / 255, hb = pal.hi[2] / 255;
      const ssr = pal.sss[0] / 255, ssg = pal.sss[1] / 255, ssb = pal.sss[2] / 255;
      const rr = pal.rim[0] / 255, rg = pal.rim[1] / 255, rb = pal.rim[2] / 255;

      const lit = 0.08 * ao + diff * 1.05 * ao + bounce;
      const rLin = ar * lit + hr * Math.pow(diff, 1.8) * swirl * 0.65 + ssr * sssBand * 0.62 + rr * fresnel * 0.72 + (spec * 1.15 + softbox);
      const gLin = ag * lit + hg * Math.pow(diff, 1.8) * swirl * 0.65 + ssg * sssBand * 0.56 + rg * fresnel * 0.70 + (spec * 1.11 + softbox * 0.96);
      const bLin = ab * lit + hb * Math.pow(diff, 1.8) * swirl * 0.65 + ssb * sssBand * 0.48 + rb * fresnel * 0.68 + (spec * 1.04 + softbox * 0.90);

      const edgeAlpha = Math.max(0, Math.min(1, (radius - Math.sqrt(dist2)) * 1.35));
      data[idx] = Math.round(aces(rLin) * 255);
      data[idx + 1] = Math.round(aces(gLin) * 255);
      data[idx + 2] = Math.round(aces(bLin) * 255);
      data[idx + 3] = Math.round(edgeAlpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL("image/png");
  ORB_CACHE.set(key, url);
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
    interactive = true,
    shadow = false,
    className = "",
  }) => {
    const [src, setSrc] = useState<string>("");
    const wrapRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      // 2 clean resolution buckets keep memory tiny and crisp on Retina
      const bucket = size <= 64 ? 88 : 224;
      setSrc(getCachedOrbUrl(variant, bucket));
    }, [variant, size]);

    const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!interactive || !wrapRef.current) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
      const y = ((e.clientY - rect.top) / rect.height - 0.5) * -14;
      wrapRef.current.style.transform = `perspective(420px) rotateY(${x.toFixed(1)}deg) rotateX(${y.toFixed(1)}deg) scale(1.03)`;
    };

    const handleLeave = () => {
      if (!interactive || !wrapRef.current) return;
      wrapRef.current.style.transform = "perspective(420px) rotateY(0deg) rotateX(0deg) scale(1)";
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
          boxShadow: size >= 64 ? `0 0 ${Math.round(size * 0.28)}px ${PALETTES[variant].glow}` : undefined,
          transition: interactive ? "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)" : undefined,
        }}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
      >
        {src && (
          <img
            src={src}
            alt=""
            draggable={false}
            style={{ width: size, height: size, display: "block", borderRadius: "50%" }}
          />
        )}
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
