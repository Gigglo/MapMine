"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";

type Status = "idle" | "playing" | "over";
type ObstacleKind = "pin" | "pins" | "barrier" | "drone";

type Obstacle = {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: ObstacleKind;
  phase: number;
};

type HexPickup = {
  x: number;
  y: number;
  taken: boolean;
  bob: number;
};

type Popup = {
  x: number;
  y: number;
  text: string;
  life: number;
};

const HI_KEY = "mapmine-runner-hi";
const hiListeners = new Set<() => void>();

function subscribeHi(listener: () => void) {
  hiListeners.add(listener);
  return () => { hiListeners.delete(listener); };
}

function readHiSnapshot() {
  try {
    const raw = window.localStorage.getItem(HI_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveHiScore(value: number) {
  try {
    window.localStorage.setItem(HI_KEY, String(value));
  } catch {
    // Ignore storage errors in private browsing.
  }
  for (const listener of hiListeners) listener();
}

// 2px crisp pixel-art matrices (1 = primary ink, 2 = accent location blue)
const PIXEL = 2;

const SPRITE_STAND = [
  "....11111...",
  "...1111221..",
  "...1111111..",
  "...11111....",
  "..1111111...",
  ".1111111....",
  ".11111111...",
  ".1111111....",
  "..111111....",
  "...1111.....",
  "...11.11....",
  "...11.11....",
  "...11..1....",
  "...111.11...",
];

const SPRITE_RUN_A = [
  "....11111...",
  "...1111221..",
  "...1111111..",
  "...11111....",
  "..1111111...",
  ".1111111....",
  ".11111111...",
  ".1111111....",
  "..111111....",
  "...1111.....",
  "...11.11....",
  "..11...11...",
  "..111.......",
  "............",
];

const SPRITE_RUN_B = [
  "....11111...",
  "...1111221..",
  "...1111111..",
  "...11111....",
  "..1111111...",
  ".1111111....",
  ".11111111...",
  ".1111111....",
  "..111111....",
  "...1111.....",
  "...11.11....",
  "...11..11...",
  ".......111..",
  "............",
];

const SPRITE_DUCK_A = [
  ".......11111..",
  "......1111221.",
  ".111111111111.",
  "11111111111...",
  ".111111111....",
  "...11...11....",
  "..111....11...",
];

const SPRITE_DUCK_B = [
  ".......11111..",
  "......1111221.",
  ".111111111111.",
  "11111111111...",
  ".111111111....",
  "...11..11.....",
  "....11.111....",
];

const SPRITE_PIN = [
  "..11111..",
  ".1111111.",
  "111...111",
  "11.....11",
  "11.....11",
  "111...111",
  ".1111111.",
  ".1111111.",
  "..11111..",
  "..11111..",
  "...111...",
  "...111...",
  "....1....",
  "....1....",
  "....1....",
];

const SPRITE_BARRIER = [
  "111.111.111.11",
  "11111111111111",
  ".111.111.111.1",
  "11111111111111",
  "..11......11..",
  "..11......11..",
  "..11......11..",
  "..11......11..",
  ".1111....1111.",
];

const SPRITE_DRONE_A = [
  "111.......111.",
  "..1..111..1...",
  "...1112111....",
  "..111111111...",
  "....11111.....",
  ".....1.1......",
];

const SPRITE_DRONE_B = [
  "..1..111..1...",
  "111.11211.111.",
  "...1111111....",
  "..111111111...",
  "....11111.....",
  "..............",
];

const SPRITE_HEX = [
  "..222..",
  ".2...2.",
  "2.....2",
  "2.....2",
  "2.....2",
  ".2...2.",
  "..222..",
];

function drawSprite(
  ctx: CanvasRenderingContext2D,
  sprite: string[],
  x: number,
  y: number,
  ink: string,
  accent: string,
  scale = PIXEL,
) {
  const ox = Math.round(x);
  const oy = Math.round(y);
  for (let r = 0; r < sprite.length; r++) {
    const row = sprite[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === ".") continue;
      ctx.fillStyle = ch === "2" ? accent : ink;
      ctx.fillRect(ox + c * scale, oy + r * scale, scale, scale);
    }
  }
}

const LOGICAL_HEIGHT = 152;
const GROUND_Y = 124;
const PLAYER_X = 44;
const STAND_W = 12 * PIXEL;
const STAND_H = 14 * PIXEL;
const DUCK_W = 14 * PIXEL;
const DUCK_H = 7 * PIXEL;
const GRAVITY = 2050;
const JUMP_VELOCITY = -635;
const FAST_FALL = 3700;
const BASE_SPEED = 295;
const MAX_SPEED = 660;

const MILESTONES: { meters: number; label: string }[] = [
  { meters: 100, label: "STRAY CAT · 100m" },
  { meters: 250, label: "SIDE QUEST · 250m" },
  { meters: 500, label: "TOUCH GRASS ANY% · 500m" },
  { meters: 1000, label: "GOOGLE MAPS IS CONCERNED · 1km" },
  { meters: 2000, label: "PORSCHE FUND SECURED · 2km" },
];

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function mixHex(dark: [number, number, number], light: [number, number, number], t: number) {
  const r = Math.round(lerp(dark[0], light[0], t));
  const g = Math.round(lerp(dark[1], light[1], t));
  const b = Math.round(lerp(dark[2], light[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

export default function FooterRunner() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const highScore = useSyncExternalStore(subscribeHi, readHiSnapshot, () => 0);
  const highScoreRef = useRef(highScore);
  useEffect(() => {
    highScoreRef.current = highScore;
  }, [highScore]);

  const [status, setStatus] = useState<Status>("idle");
  const [soundOn, setSoundOn] = useState(false);
  const soundOnRef = useRef(soundOn);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const [summary, setSummary] = useState({ meters: 0, newBest: false, light: false });

  const gameRef = useRef({
    status: "idle" as Status,
    width: 720,
    playerY: GROUND_Y,
    vy: 0,
    ducking: false,
    jumpBuffer: 0,
    stride: 0,
    speed: BASE_SPEED,
    distancePx: 0,
    bonusMeters: 0,
    lastDisplayedMeters: 0,
    nextMilestoneIdx: 0,
    toastText: "",
    toastTimer: 0,
    nightMix: 0,
    spawnTimer: 0.72,
    obstacles: [] as Obstacle[],
    pickups: [] as HexPickup[],
    popups: [] as Popup[],
    trail: [] as number[],
    groundOffset: 0,
    overAt: 0,
  });

  const playTone = useCallback((freq: number, duration: number, type: OscillatorType = "square", endFreq?: number) => {
    if (!soundOnRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioRef.current) audioRef.current = new AudioCtx();
      const ctx = audioRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore audio failures.
    }
  }, []);

  const resetAndStart = useCallback((jumpOnStart: boolean) => {
    const g = gameRef.current;
    g.status = "playing";
    g.playerY = GROUND_Y;
    g.vy = jumpOnStart ? JUMP_VELOCITY : 0;
    g.ducking = false;
    g.jumpBuffer = 0;
    g.stride = 0;
    g.speed = BASE_SPEED;
    g.distancePx = 0;
    g.bonusMeters = 0;
    g.lastDisplayedMeters = 0;
    g.nextMilestoneIdx = 0;
    g.toastText = "";
    g.toastTimer = 0;
    g.nightMix = 0;
    g.spawnTimer = 0.65;
    g.obstacles = [];
    g.pickups = [];
    g.popups = [];
    g.trail = [];
    if (scoreRef.current) scoreRef.current.textContent = "00000";
    setStatus("playing");
    setSummary({ meters: 0, newBest: false, light: false });
    if (jumpOnStart) playTone(380, 0.08, "square", 620);
  }, [playTone]);

  const triggerJump = useCallback(() => {
    wrapRef.current?.focus({ preventScroll: true });
    const g = gameRef.current;
    if (g.status === "idle") {
      resetAndStart(true);
      return;
    }
    if (g.status === "over") {
      if (performance.now() - g.overAt > 260) resetAndStart(true);
      return;
    }
    if (g.playerY >= GROUND_Y - 1) {
      g.vy = JUMP_VELOCITY;
      g.ducking = false;
      playTone(380, 0.08, "square", 620);
    } else {
      g.jumpBuffer = 0.12;
    }
  }, [playTone, resetAndStart]);

  const setDuck = useCallback((active: boolean) => {
    const g = gameRef.current;
    if (g.status !== "playing") return;
    g.ducking = active;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
      gameRef.current.width = rect.width;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const focused = wrapRef.current?.contains(document.activeElement);
      const playing = gameRef.current.status === "playing";
      if (!focused && !playing) return;
      if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") {
        event.preventDefault();
        if (!event.repeat) triggerJump();
      } else if (event.code === "ArrowDown" || event.code === "KeyS") {
        event.preventDefault();
        setDuck(true);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "ArrowDown" || event.code === "KeyS") setDuck(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [triggerJump, setDuck]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let last = performance.now();

    const spawnWave = (width: number, meters: number) => {
      const g = gameRef.current;
      const roll = Math.random();
      let obs: Obstacle;
      if (meters > 110 && roll > 0.72) {
        const altitudes = [GROUND_Y - 18, GROUND_Y - 34, GROUND_Y - 56];
        const y = altitudes[Math.floor(Math.random() * altitudes.length)];
        obs = { x: width + 24, y, w: 14 * PIXEL, h: 6 * PIXEL, kind: "drone", phase: Math.random() * Math.PI * 2 };
      } else if (roll > 0.48) {
        obs = { x: width + 24, y: GROUND_Y - 9 * PIXEL, w: 14 * PIXEL, h: 9 * PIXEL, kind: "barrier", phase: 0 };
      } else if (meters > 40 && roll > 0.24) {
        obs = { x: width + 24, y: GROUND_Y - 15 * PIXEL, w: 19 * PIXEL, h: 15 * PIXEL, kind: "pins", phase: 0 };
      } else {
        obs = { x: width + 24, y: GROUND_Y - 15 * PIXEL, w: 9 * PIXEL, h: 15 * PIXEL, kind: "pin", phase: 0 };
      }
      g.obstacles.push(obs);

      if (Math.random() < 0.36) {
        const lift = obs.kind === "drone" && obs.y < GROUND_Y - 26 ? GROUND_Y - 16 : GROUND_Y - 62;
        g.pickups.push({ x: obs.x + obs.w / 2, y: lift, taken: false, bob: Math.random() * Math.PI * 2 });
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      const g = gameRef.current;
      const w = g.width || 720;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (g.status === "playing") {
        g.speed = Math.min(MAX_SPEED, BASE_SPEED + g.distancePx * 0.012);
        g.distancePx += g.speed * dt;
        const meters = Math.floor(g.distancePx / 18) + g.bonusMeters;
        if (meters !== g.lastDisplayedMeters) {
          g.lastDisplayedMeters = meters;
          if (scoreRef.current) scoreRef.current.textContent = String(meters).padStart(5, "0");
        }

        const milestone = MILESTONES[g.nextMilestoneIdx];
        if (milestone && meters >= milestone.meters) {
          g.toastText = milestone.label;
          g.toastTimer = 2.0;
          g.nextMilestoneIdx++;
          playTone(587, 0.08, "triangle", 880);
        }

        const targetMix = Math.floor(meters / 500) % 2 === 1 ? 1 : 0;
        g.nightMix += (targetMix - g.nightMix) * Math.min(1, dt * 4);
        g.groundOffset = (g.groundOffset + g.speed * dt) % 48;
        g.stride += g.speed * dt * 0.055;
        if (g.toastTimer > 0) g.toastTimer = Math.max(0, g.toastTimer - dt);

        if (g.jumpBuffer > 0) g.jumpBuffer = Math.max(0, g.jumpBuffer - dt);
        const accel = g.ducking && g.playerY < GROUND_Y ? FAST_FALL : GRAVITY;
        g.vy += accel * dt;
        g.playerY += g.vy * dt;
        if (g.playerY >= GROUND_Y) {
          g.playerY = GROUND_Y;
          g.vy = 0;
          if (g.jumpBuffer > 0) {
            g.vy = JUMP_VELOCITY;
            g.jumpBuffer = 0;
            g.ducking = false;
            playTone(380, 0.08, "square", 620);
          }
        }

        g.trail.push(g.playerY);
        if (g.trail.length > 22) g.trail.shift();

        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0) {
          spawnWave(w, meters);
          const minGapSec = Math.max(0.56, 220 / g.speed);
          g.spawnTimer = minGapSec + Math.random() * 0.65;
        }

        const groundedDuck = g.ducking && g.playerY >= GROUND_Y - 1;
        const pW = groundedDuck ? DUCK_W : STAND_W;
        const pH = groundedDuck ? DUCK_H : STAND_H;
        const px1 = PLAYER_X + 4;
        const py1 = g.playerY - pH + 4;
        const px2 = PLAYER_X + pW - 4;
        const py2 = g.playerY - 2;

        let crashed = false;
        for (const obs of g.obstacles) {
          obs.x -= g.speed * dt;
          obs.phase += dt * 8;
          if (px1 < obs.x + obs.w - 3 && px2 > obs.x + 3 && py1 < obs.y + obs.h - 2 && py2 > obs.y + 3) {
            crashed = true;
          }
        }
        g.obstacles = g.obstacles.filter(obs => obs.x + obs.w > -40);

        for (const cell of g.pickups) {
          cell.x -= g.speed * dt;
          cell.bob += dt * 4;
          if (!cell.taken) {
            const cy = cell.y + Math.sin(cell.bob) * 3;
            if (px1 < cell.x + 9 && px2 > cell.x - 9 && py1 < cy + 9 && py2 > cy - 9) {
              cell.taken = true;
              g.bonusMeters += 25;
              g.popups.push({ x: cell.x, y: cy - 8, text: "+25", life: 0.7 });
              playTone(660, 0.08, "sine", 990);
            }
          }
        }
        g.pickups = g.pickups.filter(cell => !cell.taken && cell.x > -30);

        for (const pop of g.popups) {
          pop.y -= 28 * dt;
          pop.life -= dt;
        }
        g.popups = g.popups.filter(pop => pop.life > 0);

        if (crashed) {
          g.status = "over";
          g.overAt = now;
          const finalMeters = Math.floor(g.distancePx / 18) + g.bonusMeters;
          if (scoreRef.current) scoreRef.current.textContent = String(finalMeters).padStart(5, "0");
          const isNewBest = finalMeters > highScoreRef.current;
          if (isNewBest) saveHiScore(finalMeters);
          setStatus("over");
          setSummary({ meters: finalMeters, newBest: isNewBest, light: Math.floor(finalMeters / 500) % 2 === 1 });
          playTone(210, 0.16, "sawtooth", 95);
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = g.nightMix;
      const bg = mixHex([8, 8, 8], [244, 244, 242], t);
      const ink = mixHex([232, 232, 232], [22, 22, 22], t);
      const muted = mixHex([78, 78, 78], [166, 166, 166], t);
      const accent = "#60a5fa";

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, LOGICAL_HEIGHT);

      // Minimal ground horizon + scrolling carto ticks
      ctx.fillStyle = muted;
      ctx.fillRect(0, GROUND_Y, w, 1);
      for (let x = -Math.round(g.groundOffset); x < w + 48; x += 48) {
        ctx.fillRect(x, GROUND_Y + 6, 10, 1);
        ctx.fillRect(x + 26, GROUND_Y + 11, 3, 1);
      }

      // Faint explored GPS path behind player
      if (g.trail.length > 1) {
        ctx.fillStyle = accent;
        for (let i = 0; i < g.trail.length; i += 2) {
          const tx = Math.round(PLAYER_X - (g.trail.length - 1 - i) * 3.2);
          const ty = Math.round(g.trail[i] - 5);
          ctx.fillRect(tx, ty, 2, 2);
        }
      }

      // Floating pixel hex checkpoints
      for (const cell of g.pickups) {
        const cy = cell.y + Math.sin(cell.bob) * 3;
        drawSprite(ctx, SPRITE_HEX, cell.x - 7, cy - 7, ink, accent);
      }

      // Pixel obstacles
      for (const obs of g.obstacles) {
        if (obs.kind === "pin") {
          drawSprite(ctx, SPRITE_PIN, obs.x, obs.y, ink, accent);
        } else if (obs.kind === "pins") {
          drawSprite(ctx, SPRITE_PIN, obs.x, obs.y, ink, accent);
          drawSprite(ctx, SPRITE_PIN, obs.x + 10 * PIXEL, obs.y + 4, ink, accent);
        } else if (obs.kind === "barrier") {
          drawSprite(ctx, SPRITE_BARRIER, obs.x, obs.y, ink, accent);
        } else {
          const frameSprite = Math.floor(obs.phase) % 2 === 0 ? SPRITE_DRONE_A : SPRITE_DRONE_B;
          drawSprite(ctx, frameSprite, obs.x, obs.y, ink, accent);
        }
      }

      // Pixel explorer
      const ducking = g.ducking && g.playerY >= GROUND_Y - 1;
      const step = Math.floor(g.stride) % 2 === 0;
      if (ducking) {
        drawSprite(ctx, step ? SPRITE_DUCK_A : SPRITE_DUCK_B, PLAYER_X, g.playerY - DUCK_H, ink, accent);
      } else if (g.status === "idle" || g.playerY < GROUND_Y - 1) {
        drawSprite(ctx, SPRITE_STAND, PLAYER_X, g.playerY - STAND_H, ink, accent);
      } else {
        drawSprite(ctx, step ? SPRITE_RUN_A : SPRITE_RUN_B, PLAYER_X, g.playerY - STAND_H, ink, accent);
      }

      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      for (const pop of g.popups) {
        ctx.fillStyle = accent;
        ctx.globalAlpha = Math.min(1, pop.life * 1.6);
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      if (g.toastTimer > 0) {
        ctx.fillStyle = ink;
        ctx.font = "500 11px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(g.toastText, w / 2, 22);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [playTone]);

  return (
    <div
      ref={wrapRef}
      className="runner"
      data-playing={status === "playing"}
      data-light={status === "over" && summary.light ? "true" : "false"}
      tabIndex={0}
      role="application"
      aria-label="MapMine runner mini-game. Press Space or Up Arrow to jump, Down Arrow to duck."
    >
      <div className="runner-meta">
        <span className="runner-hint">
          {status === "idle" ? "Space or tap to run · ↓ duck" : "Fog runner"}
        </span>
        <div className="runner-hud">
          <span>HI {String(highScore).padStart(5, "0")}</span>
          <span ref={scoreRef}>00000</span>
          <button
            type="button"
            className="runner-mute"
            aria-label={soundOn ? "Mute game sound" : "Enable game sound"}
            onClick={() => setSoundOn(v => !v)}
          >
            {soundOn ? <Volume2 size={13} aria-hidden="true" /> : <VolumeX size={13} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div
        className="runner-stage"
        onPointerDown={triggerJump}
        onTouchStart={event => {
          touchStartYRef.current = event.touches[0]?.clientY ?? null;
        }}
        onTouchMove={event => {
          const startY = touchStartYRef.current;
          const curY = event.touches[0]?.clientY;
          if (startY !== null && curY !== undefined && curY - startY > 18) {
            setDuck(true);
          }
        }}
        onTouchEnd={() => {
          touchStartYRef.current = null;
          setDuck(false);
        }}
      >
        <canvas ref={canvasRef} className="runner-canvas" />
        {status === "over" && (
          <div className="runner-over">
            <p>GPS LOST · {summary.meters}m{summary.newBest ? " · NEW BEST" : ""}</p>
            <button
              type="button"
              className="runner-retry"
              aria-label="Run again"
              onPointerDown={event => event.stopPropagation()}
              onClick={event => {
                event.stopPropagation();
                resetAndStart(true);
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
