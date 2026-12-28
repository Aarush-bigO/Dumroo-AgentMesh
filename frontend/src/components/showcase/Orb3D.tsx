import React, { useEffect, useRef } from "react";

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
    glow: "rgba(248, 228, 206, 0.42)",
  },
  eclipse: {
    base: [12, 10, 12],
    mid: [110, 82, 68],
    hi: [246, 188, 148],
    rim: [255, 214, 180],
    sss: [220, 118, 66],
    glow: "rgba(232, 162, 122, 0.44)",
  },
  iris: {
    base: [16, 26, 30],
    mid: [108, 144, 148],
    hi: [240, 218, 174],
    rim: [216, 240, 236],
    sss: [134, 182, 168],
    glow: "rgba(182, 216, 214, 0.4)",
  },
  sage: {
    base: [14, 24, 20],
    mid: [120, 162, 146],
    hi: [242, 250, 244],
    rim: [204, 236, 220],
    sss: [122, 192, 158],
    glow: "rgba(188, 218, 204, 0.4)",
  },
  crimson: {
    base: [18, 7, 10],
    mid: [148, 52, 54],
    hi: [252, 198, 182],
    rim: [248, 114, 118],
    sss: [232, 68, 72],
    glow: "rgba(244, 63, 94, 0.42)",
  },
};

/** 4-octave procedural fBM heightfield driving crisp Retina normal, roughness, AO & SSS maps. */
function fbm(x: number, y: number, t: number): number {
  const o1 = Math.sin(x * 2.1 + t * 0.65) * Math.cos(y * 1.9 - t * 0.42);
  const o2 = Math.sin((x * 4.2 - y * 2.7) + t * 0.85) * 0.5;
  const o3 = Math.cos((x * 8.1 + y * 6.9) - t * 0.55) * 0.28;
  const o4 = Math.sin((x * 14.5 - y * 11.2) + t * 0.35) * 0.14;
  return (o1 + o2 + o3 + o4 + 1.92) / 3.84;
}

/** ACES Filmic tone-mapping approximation for 4K cinema highlight roll-off. */
function aces(v: number): number {
  const x = Math.max(0, v);
  return Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
}

interface Props {
  variant: OrbVariant;
  size?: number;
  speed?: number;
  interactive?: boolean;
  shadow?: boolean;
  className?: string;
}

export const Orb3D: React.FC<Props> = ({
  variant,
  size = 160,
  speed = 1,
  interactive = true,
  shadow = false,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ tx: 0.52, ty: -0.38 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const res = Math.min(272, Math.max(48, Math.round(size * dpr)));
    canvas.width = res;
    canvas.height = res;
    const img = ctx.createImageData(res, res);
    const data = img.data;
    const pal = PALETTES[variant];
    const half = res / 2;
    const radius = res * 0.46;
    const eps = 0.04;
    const bumpStrength = res >= 96 ? 0.48 : 0.26;

    let raf = 0;
    let visible = true;
    let lastDraw = 0;
    const start = performance.now();

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible && !raf) {
          raf = requestAnimationFrame(draw);
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    const draw = (now: number) => {
      if (!visible) {
        raf = 0;
        return;
      }
      if (lastDraw && now - lastDraw < 33) {
        raf = requestAnimationFrame(draw);
        return;
      }
      lastDraw = now;
      const t = ((now - start) / 1000) * speed;
      const lx = pointerRef.current.tx;
      const ly = pointerRef.current.ty;
      const lz = 0.72;
      const lLen = Math.hypot(lx, ly, lz);
      const nlx = lx / lLen;
      const nly = ly / lLen;
      const nlz = lz / lLen;

      // Cool subtle bounce light from opposite bottom-left corner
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

          const lon = Math.atan2(gnx, gnz) + t * 0.36;
          const lat = Math.asin(Math.max(-1, Math.min(1, gny)));

          // Procedural height + finite-difference normal perturbation (normal map!)
          const h0 = fbm(lon * 1.15, lat * 1.85, t * 0.48);
          const hx = fbm((lon + eps) * 1.15, lat * 1.85, t * 0.48);
          const hy = fbm(lon * 1.15, (lat + eps) * 1.85, t * 0.48);
          const dHx = (hx - h0) * bumpStrength * 4.0;
          const dHy = (hy - h0) * bumpStrength * 4.0;

          let nx = gnx - dHx;
          let ny = gny - dHy;
          let nz = gnz;
          const nLen = Math.hypot(nx, ny, nz) || 1;
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;

          // Procedural roughness map: glossy veins where h0 is high, satin matte in valleys
          const roughness = 0.16 + (1 - h0) * 0.48;
          const specPow = 6 + (1 - roughness) * 68;

          // Ambient occlusion: darkens crevices & horizon grazing ring
          const cavityAO = 0.56 + 0.44 * h0;
          const edgeAO = 0.72 + 0.28 * gnz;
          const ao = cavityAO * edgeAO;

          // Primary key diffuse + wrap Subsurface Scattering (SSS)
          const rawNdotL = nx * nlx + ny * nly + nz * nlz;
          const diff = Math.max(0, rawNdotL);
          const sssWrap = Math.max(0, (rawNdotL + 0.48) / 1.48);
          const sssBand = Math.pow(sssWrap, 1.8) * (1 - diff * 0.72) * (0.45 + 0.55 * h0);

          // Bounce fill light
          const bounce = Math.max(0, nx * bx + ny * by + nz * bz) * 0.22;

          // Fresnel grazing rim + studio softbox planar specular reflection
          const fresnel = Math.pow(1 - gnz, 2.9);
          const halfX = nlx;
          const halfY = nly;
          const halfZ = nlz + 1;
          const hLen = Math.hypot(halfX, halfY, halfZ);
          const spec = Math.pow(Math.max(0, (nx * halfX + ny * halfY + nz * halfZ) / hLen), specPow);

          // Crisp elliptical studio softbox reflection (eliminates diamond artifact on 2x Retina)
          const rx = -nx * 2 * nz;
          const ry = -ny * 2 * nz;
          const sd = Math.hypot((rx - 0.34) * 2.9, (ry + 0.38) * 3.1);
          const softbox = Math.max(0, 1 - sd) * Math.max(0, 1 - sd) * (1 - roughness * 0.6) * 0.36;

          // Base albedo blend normalized [0..1]
          const swirl = Math.max(0, Math.min(1, h0 * 1.18 - 0.1));
          const ar = (pal.base[0] * (1 - swirl) + pal.mid[0] * swirl) / 255;
          const ag = (pal.base[1] * (1 - swirl) + pal.mid[1] * swirl) / 255;
          const ab = (pal.base[2] * (1 - swirl) + pal.mid[2] * swirl) / 255;

          const hr = pal.hi[0] / 255, hg = pal.hi[1] / 255, hb = pal.hi[2] / 255;
          const ssr = pal.sss[0] / 255, ssg = pal.sss[1] / 255, ssb = pal.sss[2] / 255;
          const rr = pal.rim[0] / 255, rg = pal.rim[1] / 255, rb = pal.rim[2] / 255;

          const lit = 0.08 * ao + diff * 1.05 * ao + bounce;
          let rLin = ar * lit + hr * Math.pow(diff, 1.8) * swirl * 0.65 + ssr * sssBand * 0.62 + rr * fresnel * 0.72 + (spec * 1.15 + softbox);
          let gLin = ag * lit + hg * Math.pow(diff, 1.8) * swirl * 0.65 + ssg * sssBand * 0.56 + rg * fresnel * 0.70 + (spec * 1.11 + softbox * 0.96);
          let bLin = ab * lit + hb * Math.pow(diff, 1.8) * swirl * 0.65 + ssb * sssBand * 0.48 + rb * fresnel * 0.68 + (spec * 1.04 + softbox * 0.90);

          // ACES filmic tone mapping -> sRGB
          const edgeAlpha = Math.max(0, Math.min(1, (radius - Math.sqrt(dist2)) * 1.35));
          data[idx] = Math.round(aces(rLin) * 255);
          data[idx + 1] = Math.round(aces(gLin) * 255);
          data[idx + 2] = Math.round(aces(bLin) * 255);
          data[idx + 3] = Math.round(edgeAlpha * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [variant, size, speed]);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current = { tx: x * 0.9, ty: y * 0.85 };
  };

  return (
    <div
      className={`orb3d-wrap ${className}`}
      style={{
        width: size,
        height: size,
        position: "relative",
        display: "inline-grid",
        placeItems: "center",
        filter: `drop-shadow(0 0 ${Math.round(size * 0.24)}px ${PALETTES[variant].glow})`,
      }}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        pointerRef.current = { tx: 0.52, ty: -0.38 };
      }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size, display: "block" }} />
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
            filter: "blur(6px)",
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
};
