"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

export default function MapBackdrop({ src }: { src: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start end", "end start"] });
  const offset = useTransform(scrollYProgress, [0, 1], [-18, 18]);
  const reduced = useReducedMotion();
  return <div className="hero-backdrop" ref={frame} aria-hidden="true">
    <motion.div className="hero-map" style={{ y: reduced ? 0 : offset }}>
      <svg viewBox="0 0 1500 900" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
        <image href={src} width="1500" height="900" />
        <path className="map-track" d="M320 718L405 806L521 652L595 544L655 412L675 311L858 330L865 253L1030 268L1040 175L1185 190"
          fill="none" stroke="#eee" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 9" />
        {[[531,638],[974,262]].map(([x,y]) => <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="23" fill="#60a5fa" opacity=".23"/><circle r="9" fill="#60a5fa" stroke="white" strokeWidth="3"/>
        </g>)}
      </svg>
    </motion.div>
    <div className="map-north">N<svg width="16" height="20" viewBox="0 0 16 20"><path fill="currentColor" d="M8 0 16 20 8 16 0 20Z"/></svg></div>
    <span className="map-coordinates">20.2728&deg; N &nbsp;85.8385&deg; E</span>
  </div>;
}
