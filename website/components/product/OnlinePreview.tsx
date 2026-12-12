"use client";

import { Play } from "lucide-react";
import { useRef, useState } from "react";
import { useScrollVideoPlay } from "./useScrollVideoPlay";

const chapters = [
  { start: 3, title: "Create your profile", detail: "Pick a username, add a photo and set your home city." },
  { start: 7, title: "Share favourite spots", detail: "Send friends a saved place with a note about the best time to visit." },
  { start: 11, title: "Climb local leaderboards", detail: "Compare your 5K time with runners in the same park each week." },
];

export default function OnlinePreview() {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);
  const { onPlay, onPause, resetUserPause } = useScrollVideoPlay(video, video);

  function playFrom(start: number) {
    const player = video.current;
    if (!player) return;
    setError(false);
    resetUserPause();
    player.currentTime = start;
    player.play().catch(reason => {
      if (reason.name !== "AbortError") setError(true);
    });
  }

  return <section id="upcoming" className="shell section-space online" aria-labelledby="online-heading">
    <p className="eyebrow">Upcoming features</p>
    <h2 id="online-heading">MapMine Online</h2>
    <p className="online-intro">A 19-second preview of what’s planned for MapMine. These features aren’t available in the app yet.</p>
    <div className="online-grid">
      <div>
        <video ref={video} controls playsInline muted loop preload="metadata" width={1024} height={576}
          aria-label="MapMine Online concept trailer" poster="/posters/mapmine-online.webp"
          src="/videos/mapmine-online.mp4" onError={() => setError(true)} onPlay={onPlay} onPause={onPause} />
        {error && <p role="alert">Playback unavailable. <a href="/videos/mapmine-online.mp4">Open the trailer</a></p>}
      </div>
      <ol>
        {chapters.map(({ start, title, detail }) => <li key={start}>
          <button type="button" onClick={() => playFrom(start)}>
            <span><strong>{title}</strong>{detail}</span>
            <span className="chapter-time"><Play size={12} aria-hidden="true" /><span className="sr-only">Play from </span>0:{String(start).padStart(2, "0")}</span>
          </button>
        </li>)}
      </ol>
    </div>
  </section>;
}
