import React, { useEffect, useRef, useState } from "react";

let GRAIN_TILE_URL: string | null = null;

function getGrainTileUrl(): string {
  if (GRAIN_TILE_URL) return GRAIN_TILE_URL;
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 14;
  }
  ctx.putImageData(img, 0, 0);
  GRAIN_TILE_URL = c.toDataURL("image/png");
  return GRAIN_TILE_URL;
}

/**
 * Zero-cost pre-tiled canvas film grain — replaces heavy full-screen SVG
 * feTurbulence filter so scrolling stays locked at 60-120fps.
 */
export const FilmGrainOverlay: React.FC = React.memo(() => {
  const [tile, setTile] = useState<string>("");
  useEffect(() => {
    setTile(getGrainTileUrl());
  }, []);
  if (!tile) return null;
  return (
    <div
      aria-hidden="true"
      className="film-grain-overlay"
      style={{
        backgroundImage: `url(${tile})`,
        backgroundRepeat: "repeat",
        backgroundSize: "128px 128px",
      }}
    />
  );
});

interface ParticleProps {
  count?: number;
  tint?: "champagne" | "bronze" | "sage" | "crimson";
  opacity?: number;
}

const TINT_RGB: Record<NonNullable<ParticleProps["tint"]>, [number, number, number]> = {
  champagne: [243, 232, 198],
  bronze: [236, 196, 158],
  sage: [204, 230, 218],
  crimson: [248, 178, 174],
};

function makeBokehSprite(rgb: [number, number, number]): HTMLCanvasElement {
  const s = 24;
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const ctx = c.getContext("2d");
  if (ctx) {
    const [r, g, b] = rgb;
    const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.85)`);
    grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, 0.32)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  }
  return c;
}

/**
 * GPU-friendly bokeh dust field:
 * - Pre-renders 1 tiny 24x24 bokeh sprite (zero per-frame gradient allocation)
 * - Auto-pauses completely via IntersectionObserver when off-screen
 * - Runs at smooth 30fps cap so scroll & Spring physics get full main-thread headroom
 */
export const VolumetricParticles: React.FC<ParticleProps> = React.memo(
  ({ count = 28, tint = "champagne", opacity = 0.55 }) => {
    const ref = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      const canvas = ref.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const cappedCount = Math.min(28, count);
      const sprite = makeBokehSprite(TINT_RGB[tint]);

      const resize = () => {
        const parent = canvas.parentElement;
        const w = parent ? parent.clientWidth : window.innerWidth;
        const h = parent ? parent.clientHeight : 600;
        canvas.width = Math.max(1, Math.floor(w));
        canvas.height = Math.max(1, Math.floor(h));
      };
      resize();
      window.addEventListener("resize", resize);

      const particles = Array.from({ length: cappedCount }, (_, i) => {
        const seed = (i + 1) * 1.6180339;
        const depth = 0.35 + ((seed * 7.13) % 1) * 0.65;
        return {
          x: (seed * 13.37) % 1,
          y: (seed * 29.71) % 1,
          depth,
          size: (3 + depth * 6.5) * 2,
          vy: 0.008 + depth * 0.014,
          swayAmp: 0.004 + depth * 0.007,
          swaySpeed: 0.35 + (i % 5) * 0.14,
          phase: seed * Math.PI * 2,
        };
      });

      let raf = 0;
      let visible = true;
      let lastDraw = 0;
      const t0 = performance.now();

      const observer = new IntersectionObserver(
        (entries) => {
          visible = entries[0]?.isIntersecting ?? true;
          if (visible && !raf) {
            raf = requestAnimationFrame(frame);
          }
        },
        { threshold: 0.01 }
      );
      observer.observe(canvas);

      const frame = (now: number) => {
        if (!visible) {
          raf = 0;
          return;
        }
        if (now - lastDraw >= 33) {
          lastDraw = now;
          const t = (now - t0) / 1000;
          const w = canvas.width || 1;
          const h = canvas.height || 1;
          ctx.clearRect(0, 0, w, h);

          for (const p of particles) {
            const yy = (((p.y - t * p.vy) % 1) + 1) % 1;
            const xx = p.x + Math.sin(t * p.swaySpeed + p.phase) * p.swayAmp;
            const pulse = 0.55 + 0.45 * Math.sin(t * 0.9 + p.phase);
            ctx.globalAlpha = p.depth * pulse * opacity * 0.65;
            ctx.drawImage(sprite, xx * w - p.size * 0.5, yy * h - p.size * 0.5, p.size, p.size);
          }
          ctx.globalAlpha = 1;
        }
        raf = requestAnimationFrame(frame);
      };

      raf = requestAnimationFrame(frame);
      return () => {
        if (raf) cancelAnimationFrame(raf);
        observer.disconnect();
        window.removeEventListener("resize", resize);
      };
    }, [count, tint, opacity]);

    return <canvas ref={ref} aria-hidden="true" className="volumetric-particles" />;
  }
);
