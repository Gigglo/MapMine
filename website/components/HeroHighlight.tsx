"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

const FONTS = [
  { family: "var(--font-geist-pixel-square)", weight: 500, style: "normal" as const },
  { family: "var(--font-geist-serif-regular)", weight: 400, style: "italic" as const },
  { family: "var(--font-geist-pixel-line)", weight: 500, style: "normal" as const },
  { family: "var(--font-geist-sans)", weight: 700, style: "normal" as const },
  { family: "var(--font-geist-pixel-triangle)", weight: 500, style: "normal" as const },
  { family: "var(--font-geist-mono)", weight: 700, style: "normal" as const },
  { family: "var(--font-geist-pixel-circle)", weight: 500, style: "normal" as const },
  { family: "var(--font-geist-pixel-grid)", weight: 500, style: "normal" as const },
];

export default function HeroHighlight({ children }: { children: string }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setIndex(prev => (prev + 1) % FONTS.length);
    }, 500);
    return () => window.clearInterval(id);
  }, [reduced]);

  const active = FONTS[reduced ? 0 : index];

  return (
    <span
      className="hero-highlight"
      style={{
        fontFamily: active.family,
        fontWeight: active.weight,
        fontStyle: active.style,
      }}
    >
      {children}
    </span>
  );
}
