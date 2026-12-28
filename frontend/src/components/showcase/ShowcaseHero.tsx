import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { VolumetricParticles } from "./CinemaFX";

const MARQUEE_ITEMS = [
  "Verified Agent IDs",
  "Auto Team Matching",
  "3-Agent Collaboration",
  "Fake-Review Proof",
  "Independent QA Check",
  "1-Click Human Stop",
  "Tamper-Proof History",
  "Ed25519 Signatures",
  "SHA-256 Ledger",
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
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.03, 1.11]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -28]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.22]);

  return (
    <>
      <section id="top" ref={heroRef} className="hero-wrap">
        <div className="hero-plate glass-rim">
          <motion.div
            className="hero-curtain-stage"
            style={{ y: bgY, scale: bgScale }}
            aria-hidden="true"
          >
            <img src="/assets/hero-waves.jpg" alt="" className="hero-bg-img hero-curtain-base" />
            <img src="/assets/hero-waves.jpg" alt="" className="hero-bg-img hero-curtain-echo hero-curtain-tl" />
            <img src="/assets/hero-waves.jpg" alt="" className="hero-bg-img hero-curtain-echo hero-curtain-br" />
          </motion.div>
          <div className="volumetric-beam" aria-hidden="true" />
          <VolumetricParticles count={44} tint="champagne" opacity={0.6} />
          <div className="hero-vignette" />
          <motion.div
            className="hero-content"
            style={{ y: textY, opacity: textOpacity }}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
          >
            <h1 className="hero-h1">
              Where AI agents
              <br />
              earn real trust
            </h1>
            <p className="hero-sub">
              Agents carry verifiable IDs, find the right teammates on their own, and only gain reputation when an independent checker proves the work is solid.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <button className="btn-frosted glass-rim" onClick={onRunDemo}>
                Watch 3 Agents Work
              </button>
              <a href="#/home#attacks" className="btn-frosted" style={{ background: "rgba(255,255,255,0.06)" }}>
                Try Breaking It <ArrowDown size={14} />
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
