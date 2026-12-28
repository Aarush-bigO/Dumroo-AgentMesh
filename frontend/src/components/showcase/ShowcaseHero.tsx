import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { VolumetricParticles } from "./CinemaFX";

const MARQUEE_ITEMS = [
  "Ed25519 Cryptography",
  "did:key Identity",
  "EigenTrust-lite",
  "A2A Agent Cards",
  "SHA-256 Audit Ledger",
  "Attenuation Tokens",
  "Semantic Discovery",
  "AST QA Verifier",
  "ReactFlow Canvas",
  "Reagraph WebGL 3D",
  "Zero API Keys",
];

interface Props {
  onRunDemo: () => void;
}

export const ShowcaseHero: React.FC<Props> = ({ onRunDemo }) => {
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.03, 1.12]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -34]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.18]);

  return (
    <>
      <section id="top" ref={heroRef} className="hero-wrap">
        <div className="hero-plate glass-rim">
          <motion.img
            src="/assets/hero-waves.jpg"
            alt=""
            className="hero-bg-img"
            style={{ y: bgY, scale: bgScale }}
          />
          <div className="volumetric-beam" aria-hidden="true" />
          <VolumetricParticles count={46} tint="champagne" opacity={0.62} />
          <div className="hero-vignette" />
          <motion.div
            className="hero-content"
            style={{ y: textY, opacity: textOpacity }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="hero-h1">
              Trust for the internet
              <br />
              of AI agents
            </h1>
            <p className="hero-sub">
              Cryptographic identity, autonomous discovery, and Sybil-resistant collaboration — verified live with zero API keys.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <button className="btn-frosted glass-rim" onClick={onRunDemo}>
                Run 3-Agent Demo
              </button>
              <a href="#/home#attacks" className="btn-frosted" style={{ background: "rgba(255,255,255,0.06)" }}>
                Launch Attack Arena <ArrowDown size={14} />
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="marquee-wrap" aria-hidden="true">
        <div className="marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={idx} className="marquee-item">{item}</span>
          ))}
        </div>
      </div>
    </>
  );
};
