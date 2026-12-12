"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useScrollVideoPlay } from "./useScrollVideoPlay";

export default function VideoShowcase({ sources, title, fallback }: {
  sources: { webm?: string; mp4?: string; poster?: string }; title: string; fallback: ReactNode;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!wrapper.current || typeof IntersectionObserver === "undefined") return;
    const preload = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setEnabled(true); preload.disconnect(); }
    }, { rootMargin: "160px" });
    preload.observe(wrapper.current);
    return () => preload.disconnect();
  }, []);

  useEffect(() => {
    if (enabled && video.current) video.current.load();
  }, [enabled]);

  const { onPlay, onPause } = useScrollVideoPlay(video, wrapper, enabled && !failed, 0.45);

  return <div ref={wrapper} className="video-showcase">
    {failed || (!enabled && !sources.poster) ? fallback : <video ref={video} playsInline muted loop controls preload="none" poster={sources.poster}
      aria-label={title} onError={() => setFailed(true)} onPlay={onPlay} onPause={onPause}>
      {enabled && sources.webm && <source src={sources.webm} type="video/webm" />}
      {enabled && sources.mp4 && <source src={sources.mp4} type="video/mp4" />}
    </video>}
  </div>;
}
