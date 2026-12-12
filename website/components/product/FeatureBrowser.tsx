"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Map, MapPin, Flame, ChartNoAxesColumn, Trophy } from "lucide-react";

const icons = [Map, MapPin, Flame, ChartNoAxesColumn, Trophy];

export default function FeatureBrowser({ items, children }: {
  items: { category: string; title: string; description: string }[];
  children: ReactNode[];
}) {
  const [index, select] = useState(0);
  const trackRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const scrollLockRef = useRef<{ targetY: number; timer: number } | null>(null);

  useEffect(() => {
    let rafId = 0;

    const updateFromScroll = () => {
      rafId = 0;
      const track = trackRef.current;
      const sticky = stickyRef.current;
      if (!track || !sticky) return;

      const lock = scrollLockRef.current;
      if (lock) {
        if (Math.abs(window.scrollY - lock.targetY) < 8) {
          window.clearTimeout(lock.timer);
          scrollLockRef.current = null;
        } else {
          return;
        }
      }

      const travel = track.offsetHeight - sticky.offsetHeight;
      if (travel <= 40) return;

      const stickyTop = Number.parseFloat(getComputedStyle(sticky).top) || 0;
      const rect = track.getBoundingClientRect();
      const elapsed = stickyTop - rect.top;
      const progress = Math.max(0, Math.min(1, elapsed / travel));
      const next = Math.min(items.length - 1, Math.floor(progress * items.length));
      select(prev => (prev === next ? prev : next));
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (scrollLockRef.current) window.clearTimeout(scrollLockRef.current.timer);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [items.length]);

  useEffect(() => {
    const strip = optionsRef.current;
    const btn = strip?.children[index] as HTMLElement | undefined;
    if (!strip || !btn || strip.scrollWidth <= strip.clientWidth) return;
    const targetLeft = btn.offsetLeft - (strip.clientWidth - btn.offsetWidth) / 2;
    strip.scrollLeft = Math.max(0, Math.min(strip.scrollWidth - strip.clientWidth, targetLeft));
  }, [index]);

  function handleSelect(i: number) {
    select(i);
    const track = trackRef.current;
    const sticky = stickyRef.current;
    if (!track || !sticky) return;
    const travel = track.offsetHeight - sticky.offsetHeight;
    if (travel <= 40) return;

    const stickyTop = Number.parseFloat(getComputedStyle(sticky).top) || 0;
    const trackDocTop = track.getBoundingClientRect().top + window.scrollY;
    const targetProgress = (i + 0.45) / items.length;
    const targetY = trackDocTop - stickyTop + targetProgress * travel;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (scrollLockRef.current) window.clearTimeout(scrollLockRef.current.timer);
    if (reduced) {
      scrollLockRef.current = null;
    } else {
      const timer = window.setTimeout(() => {
        scrollLockRef.current = null;
      }, 850);
      scrollLockRef.current = { targetY, timer };
    }
    window.scrollTo({ top: targetY, behavior: reduced ? "auto" : "smooth" });
  }

  const current = items[index];

  return (
    <section ref={trackRef} className="features-track section-space shell" id="features" aria-label="Features">
      <div ref={stickyRef} className="features">
        <div ref={optionsRef} className="feature-options" role="group" aria-label="Choose a feature">
          {items.map(({ category }, i) => {
            const Icon = icons[i];
            return (
              <button
                type="button"
                key={category}
                aria-pressed={i === index}
                onClick={() => handleSelect(i)}
              >
                <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                {category}
              </button>
            );
          })}
        </div>
        <article className="feature">
          <div className="feature-copy" key={`copy-${index}`} aria-live="polite">
            <h2>{current.title}</h2>
            <p>{current.description}</p>
          </div>
          <div className="feature-card" key={`card-${index}`}>
            {children[index]}
          </div>
        </article>
      </div>
    </section>
  );
}
