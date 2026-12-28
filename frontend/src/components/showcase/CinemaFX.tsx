import React, { useEffect, useRef } from "react";

/**
 * Shared procedural SVG film grain overlay — removes 8-bit gradient banding
 * and gives every #0f0f0f surface genuine analog cinema texture.
 */
export const FilmGrainOverlay: React.FC = () => (
  <svg
    aria-hidden="true"
    className="film-grain-overlay"
    width="100%"
    height="100%"
    xmlns="http://www.w3.org/2000/svg"
  >
    <filter id="agentmesh-cinema-grain">
      <feTurbulence
        type="fractalNoise"
        baseFrequency="0.72"
        numOctaves="3"
        stitchTiles="stitch"
      />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="100%" height="100%" filter="url(#agentmesh-cinema-grain)" opacity="0.045" />
  </svg>
);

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

/**
 * Unified drifting volumetric bokeh dust field — every particle shares
 * identical physics, soft radial falloff, depth-scaled size, and ACES warm grade.
 */
export const VolumetricParticles: React.FC<ParticleProps> = ({
  count = 44,
  tint = "champagne",
  opacity = 0.65,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : 600;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const [cr, cg, cb] = TINT_RGB[tint];
    const particles = Array.from({ length: count }, (_, i) => {
      const seed = (i + 1) * 1.6180339;
      const depth = 0.35 + ((seed * 7.13) % 1) * 0.65;
      return {
        x: ((seed * 13.37) % 1),
        y: ((seed * 29.71) % 1),
        depth,
        r: (0.8 + depth * 2.1),
        vy: 0.008 + depth * 0.016,
        swayAmp: 0.004 + depth * 0.008,
        swaySpeed: 0.35 + (i % 5) * 0.14,
        phase: seed * Math.PI * 2,
      };
    });

    let raf = 0;
    const t0 = performance.now();

    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      const w = canvas.clientWidth || 1;
      const h = canvas.clientHeight || 1;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        const yy = ((p.y - t * p.vy) % 1 + 1) % 1;
        const xx = p.x + Math.sin(t * p.swaySpeed + p.phase) * p.swayAmp;
        const px = xx * w;
        const py = yy * h;
        const pulse = 0.55 + 0.45 * Math.sin(t * 0.9 + p.phase);
        const alpha = p.depth * pulse * opacity * 0.58;

        const g = ctx.createRadialGradient(px, py, 0, px, py, p.r * 3.2);
        g.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`);
        g.addColorStop(0.35, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.45).toFixed(3)})`);
        g.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [count, tint, opacity]);

  return <canvas ref={ref} aria-hidden="true" className="volumetric-particles" />;
};
