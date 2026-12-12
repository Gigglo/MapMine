"use client";

import { useRef } from "react";
import { useScrollVideoPlay } from "./useScrollVideoPlay";

export default function LaunchFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const { onPlay, onPause } = useScrollVideoPlay(video, video);

  return (
    <section id="launch-film" className="shell launch-film section-space" aria-labelledby="launch-film-heading">
      <div className="film-heading"><h2 id="launch-film-heading">MapMine in 50 seconds.</h2><a href="#upcoming">Coming next &darr;</a></div>
      <video
        ref={video}
        controls
        playsInline
        muted
        loop
        preload="metadata"
        width={1280}
        height={720}
        poster="/posters/mapmine-launch.webp"
        aria-labelledby="launch-film-heading"
        onPlay={onPlay}
        onPause={onPause}
      >
        <source src="/videos/mapmine-launch.mp4" type="video/mp4" />
        <a href="/videos/mapmine-launch.mp4">Download the MapMine launch film</a>
      </video>
    </section>
  );
}
