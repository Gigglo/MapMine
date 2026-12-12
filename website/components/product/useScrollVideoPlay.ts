"use client";

import { useEffect, useRef, type RefObject } from "react";

export function useScrollVideoPlay(
  videoRef: RefObject<HTMLVideoElement | null>,
  observeRef: RefObject<Element | null>,
  enabled = true,
  threshold = 0.35,
) {
  const userPaused = useRef(false);
  const automaticPause = useRef(false);

  useEffect(() => {
    const player = videoRef.current;
    const target = observeRef.current;
    if (!enabled || !player || !target || typeof IntersectionObserver === "undefined") return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;

    function sync() {
      if (!player) return;
      if (visible && !reduced.matches && !userPaused.current) {
        void player.play().catch(() => {
          if (!player.muted) {
            player.muted = true;
            void player.play().catch(() => undefined);
          }
        });
      } else if (!player.paused) {
        automaticPause.current = true;
        player.pause();
      }
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold },
    );

    observer.observe(target);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
    };
  }, [enabled, observeRef, threshold, videoRef]);

  return {
    onPlay: () => {
      userPaused.current = false;
    },
    onPause: () => {
      if (!automaticPause.current) userPaused.current = true;
      automaticPause.current = false;
    },
    resetUserPause: () => {
      userPaused.current = false;
    },
  };
}
