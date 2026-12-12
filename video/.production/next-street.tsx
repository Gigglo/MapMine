import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,

  staticFile,
  useCurrentFrame,
  delayRender,
  continueRender,
} from "remotion";
import { CityMap } from "./components/CityMap";
import { Credit, Logo } from "./components/Design";
import { ease, mix, ramp } from "./animations/motion";

const ink = "#19172d",
  iris = "#6840d0",
  mist = "#c7baff",
  pearl = "#f8f7fd";
const abs: CSSProperties = { position: "absolute" };
const row: CSSProperties = { display: "flex", alignItems: "center" };
const center: CSSProperties = { ...row, justifyContent: "center" };
const muted = "#b8bac6";
const panel: CSSProperties = {
  background: "#242529",
  border: "1px solid #ffffff21",
  borderRadius: 24,
  padding: 23,
};
const fine: CSSProperties = { fontSize: 19, color: muted, fontWeight: 460, letterSpacing: -0.3 };
const rise = (f: number, at = 0, n = 20) => 1 - (1 - ramp(f, at, at + n)) ** 4;
const pop = (f: number, at = 0, n = 20) => {
  const x = ramp(f, at, at + n) - 1;
  return 1 + 2.3 * x * x * x + 1.3 * x * x;
};
const floatIn = (f: number, at = 0): CSSProperties => ({
  opacity: ramp(f, at, at + 7),
  transform: "translateY(" + (1 - rise(f, at, 22)) * 54 + "px)",
});
const type = (f: number, at: number, s: string, step = 2) =>
  s.substring(0, Math.floor(Math.max(0, f - at) / step));
function At({
  x = 960,
  y = 540,
  s = 1,
  r = 0,
  a = 1,
  children,
  style,
}: {
  x?: number;
  y?: number;
  s?: number;
  r?: number;
  a?: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        ...abs,
        left: x,
        top: y,
        width: "max-content",
        opacity: a,
        transform: `translate(-50%,-50%) rotate(${r}deg) scale(${s})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
function Words({
  text,
  f,
  delay = 0,
  size = 110,
  color = ink,
  step = 3,
}: {
  text: string;
  f: number;
  delay?: number;
  size?: number;
  color?: string;
  step?: number;
}) {
  return (
    <div
      style={{
        fontSize: size,
        lineHeight: 1.06,
        fontWeight: 510,
        letterSpacing: "-.061em",
        whiteSpace: "nowrap",
        color,
      }}
    >
      {text.split(" ").map((word, i) => {
        const t = f - delay - i * step;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              overflow: "hidden",
              verticalAlign: "bottom",
              padding: ".07em .09em .14em",
              margin: "-.07em 0 -.14em",
              marginLeft: i ? ".055em" : "-.09em",
            }}
          >
            <span
              style={{
                display: "block",
                opacity: ramp(t, 0, 6),
                transform: `translateY(${(1 - rise(t, 0, 19)) * 110}%)`,
              }}
            >
              {word}
            </span>
          </span>
        );
      })}
    </div>
  );
}
function Sky({ f, night = false }: { f: number; night?: boolean }) {
  const d = Math.sin(f / 87) * 11;
  return (
    <AbsoluteFill
      style={{
        background: night
          ? `radial-gradient(ellipse 70% 85% at ${82 + d}% 110%,#735de0,transparent 82%),radial-gradient(ellipse 60% 55% at 8% -5%,#253969,transparent 85%),#0b0b19`
          : `radial-gradient(ellipse 60% 61% at ${12 + d}% 109%,#ad8afa,transparent 83%),radial-gradient(ellipse 56% 78% at ${99 - d}% 91%,#ffca9f,transparent 80%),radial-gradient(ellipse 51% 55% at ${66 + d}% -17%,#98c9ff,transparent 87%),#fbfaff`,
      }}
    />
  );
}
function Icon({ name, size = 26, c = "currentColor" }: { name: string; size?: number; c?: string }) {
  const paths: Record<string, string> = {
    pin: "M20 10C20 15 12 22 12 22S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    route: "M2 12H7L10 4L14 20L17 12H22",
    layers: "M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17",
    heart: "M12 21C9 18 2 14 2 8C2 2 9 1 12 6C15 1 22 2 22 8C22 14 15 18 12 21Z",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15L21 21",
    star: "M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z",
    share: "M12 16V2M6 8l6-6 6 6M4 12v9h16v-9",
    check: "M3 13L9 19L21 5",
    flag: "M5 22V3Q10 1 14 4Q17 6 21 3V14Q17 17 14 15Q9 12 5 14",
    home: "M2 11L12 2L22 11M5 9V21H10V15H14V21H19V9",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={c}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Device({ children, tilt = 0, pitch = 0 }: { children: ReactNode; tilt?: number; pitch?: number }) {
  return (
    <div
      style={{
        width: 448,
        height: 910,
        padding: 5,
        boxSizing: "border-box",
        borderRadius: 70,
        transform: `perspective(2000px) rotateY(${tilt}deg) rotateX(${pitch}deg)`,
        boxShadow:
          "0 0 0 1px #41414b, 2px 3px 1px #12111c, 0 24px 32px -12px #14112c43, 0 70px 96px -30px #27153e44",
        background:
          "linear-gradient(112deg,#64626f,#f2f2fc 4%,#838391 11%,#34343b 35%,#c7c6d3 50%,#54525f 73%,#efeff6 90%,#6b6877)",
      }}
    >
      {[166, 238, 319].map((v, i) => (
        <div
          key={v}
          style={{
            ...abs,
            left: -4,
            top: v,
            width: 5,
            height: i ? 62 : 38,
            background: "linear-gradient(#34343b,#93909b,#33313c)",
            borderRadius: 4,
          }}
        />
      ))}
      <div
        style={{
          height: "100%",
          background: "#060608",
          borderRadius: 65,
          padding: 11,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            height: "100%",
            background: "#16171b",
            color: "#fff",
            borderRadius: 55,
            position: "relative",
            overflow: "hidden",
            fontSize: 22,
            letterSpacing: -0.5,
          }}
        >
          {children}
          <div
            style={{
              ...abs,
              top: 0,
              left: 0,
              right: 0,
              height: 62,
              background: "linear-gradient(#101016b0,transparent)",
              ...row,
              justifyContent: "space-between",
              padding: "0 32px",
              fontSize: 18,
              fontWeight: 620,
            }}
          >
            <span>9:41</span>
            <div
              style={{
                width: 117,
                height: 33,
                borderRadius: 30,
                background: "#050507",
                ...abs,
                left: 149,
                top: 13,
              }}
            />
            <svg width="65" height="17" viewBox="0 0 65 17" fill="#fff">
              <path d="M0 15V11H4V15ZM6 15V8H10V15ZM12 15V5H16V15ZM18 15V2H22V15Z" />
              <rect x="34" y="2" width="27" height="13" rx="4" stroke="white" fill="none" />
              <rect x="36" y="4" width="22" height="9" rx="2" />
              <path d="M63 6h2v5h-2Z" />
            </svg>
          </div>
          <At y={862} x={208}>
            <div style={{ width: 133, height: 5, borderRadius: 9, background: "#ffffffce" }} />
          </At>
          <AbsoluteFill
            style={{
              background: "linear-gradient(122deg,#ffffff10,transparent 36%,transparent 72%,#ffffff05)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
function Lake({ w = 350 }: { w?: number }) {
  return (
    <svg
      width={w}
      height={w * 0.62}
      viewBox="0 0 400 248"
      style={{ display: "block", borderRadius: w * 0.055 }}
    >
      <defs>
        <linearGradient id="skyline" x2="0" y2="1">
          <stop stopColor="#56549e" />
          <stop offset=".56" stopColor="#fea785" />
          <stop offset="1" stopColor="#ffe09e" />
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="#ffbd8a" />
          <stop offset="1" stopColor="#6b689d" />
        </linearGradient>
      </defs>
      <rect width="400" height="248" fill="url(#skyline)" />
      <circle cx="246" cy="123" r="43" fill="#fff2b9" />
      <path d="M0 64Q47 72 92 120L142 90L224 142L302 118L360 83L400 96V180H0" fill="#a96784" />
      <path d="M0 100L40 90L148 133L194 128L262 150L345 128L400 104V180H0" fill="#584d78" />
      <path d="M0 155H400V248H0" fill="url(#lake)" />
      {Array.from({ length: 21 }, (_, i) => (
        <rect
          key={i}
          x={225 + Math.sin(i * 4) * 18}
          y={156 + i * 3.8}
          width={40 - i * 1.35}
          height={1.8}
          fill="#ffe3ac"
          opacity={1 - i * 0.035}
        />
      ))}
      <path
        d="M0 134Q100 163 162 164L70 171L0 169ZM400 139L318 162L400 166M0 199Q93 199 155 233L235 248H0M400 183Q319 200 301 217L365 214L271 248H400"
        fill="#262441"
      />
      {[
        [17, 118],
        [41, 83],
        [71, 56],
        [379, 76],
        [356, 55],
        [389, 102],
      ].map(([x, h]) => (
        <path
          key={x}
          transform={`translate(${x} 211) scale(${h / 100})`}
          d="M0 -105L-18 -59L-10 -62L-25 -30L-14 -34L-31 -4H-3V10H3V-4H31L14 -34L25 -30L10 -62L18 -59Z"
          fill="#24213e"
        />
      ))}
      <path
        d="M118 61q8-2 12 5 4-9 13-9M155 47q6-1 9 4 2-6 10-7"
        fill="none"
        stroke="#302843"
        strokeWidth="2"
      />
    </svg>
  );
}

function Tap({ f, x, y }: { f: number; x: number; y: number }) {
  const k = ramp(f, 0, 16);
  return (
    <At x={x} y={y} s={0.2 + 2 * k} a={f < 0 ? 0 : 1 - k}>
      <div
        style={{ width: 55, height: 55, borderRadius: 60, border: "2px solid #fff", background: "#ffffff50" }}
      />
    </At>
  );
}
function CTA({ label, done, f }: { label: string; done: string; f: number }) {
  return (
    <div
      style={{
        ...center,
        gap: 9,
        background: f < 0 ? "#fff" : "#c7f9dc",
        color: "#171721",
        fontWeight: 620,
        fontSize: 21,
        height: 60,
        borderRadius: 17,
        position: "relative",
        transform: `scale(${1 - 0.04 * Math.sin(ramp(f, -3, 5) * Math.PI)})`,
      }}
    >
      {f >= 0 && <Icon name="check" size={22} />}
      {f < 0 ? label : done}
      <Tap f={f} x={231} y={30} />
    </div>
  );
}
type Mode = "map" | "run" | "spot" | "heat" | "profile" | "share" | "rank";
function User({ i = 0, w = 62 }: { i?: number; w?: number }) {
  return (
    <div
      style={{
        ...center,
        borderRadius: "100%",
        width: w,
        height: w,
        color: ink,
        fontSize: w * 0.36,
        fontWeight: 640,
        letterSpacing: "-.05em",
        background: [
          "linear-gradient(140deg,#ffd48d,#ff9d97)",
          "linear-gradient(140deg,#dbd5ff,#ab93ef)",
          "linear-gradient(160deg,#bffaf7,#72c3da)",
          "linear-gradient(165deg,#f7ecc9,#a1c082)",
        ][i],
      }}
    >
      {["AR", "MI", "RK", "ZA"][i]}
    </div>
  );
}
function Online({ mode, f }: { mode: Mode; f: number }) {
  const rank = mode === "rank",
    profile = mode === "profile",
    shift = ease(f, 53, 72);
  return (
    <AbsoluteFill
      style={{
        padding: "85px 23px 32px",
        background: "radial-gradient(ellipse 96% 50% at 100% -8%,#56458e,transparent),#15141d",
      }}
    >
      <div style={{ ...row, gap: 13, fontSize: 29, fontWeight: 630, letterSpacing: -1.3 }}>
        <Logo size={40} />
        {rank ? "Local leaderboard" : profile ? "Create profile" : "Share a spot"}
      </div>
      {profile ? (
        <div style={{ marginTop: 44 }}>
          <div style={{ ...center, transform: `scale(${pop(f, 0, 25)})` }}>
            <User w={136} />
          </div>
          <div style={{ textAlign: "center", color: mist, marginTop: 14, fontSize: 18 }}>Edit avatar</div>
          {["Name", "Username", "Home city"].map((s, i) => (
            <div key={s} style={{ marginTop: 25, ...floatIn(f, 4 + i * 3) }}>
              <div style={fine}>{s}</div>
              <div style={{ ...panel, borderRadius: 14, padding: "16px 18px", marginTop: 9, height: 32 }}>
                {[type(f, 11, "Aria Rao"), type(f, 29, "@aria.runs"), "Bhubaneswar"][i]}
              </div>
            </div>
          ))}
          <div style={{ marginTop: 35 }}>
            <CTA label="Create profile" done="Profile created" f={f - 76} />
          </div>
        </div>
      ) : rank ? (
        <div>
          <div style={{ ...row, gap: 6, color: mist, marginTop: 28, fontWeight: 520, fontSize: 22 }}>
            <Icon name="pin" size={23} /> Forest Park
          </div>
          <div style={{ ...fine, marginTop: 9 }}>5 km · Fastest runs this week</div>
          <div style={{ ...panel, marginTop: 27, background: "linear-gradient(127deg,#373057,#2c273f)" }}>
            <div style={{ ...fine, color: mist }}>Your best time</div>
            <div
              style={{
                ...row,
                gap: 15,
                fontSize: 52,
                fontWeight: 570,
                letterSpacing: -2.5,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              22:{String(Math.round(54 - 36 * shift)).padStart(2, "0")}
              <span style={{ fontSize: 17, letterSpacing: 0, color: "#a6ffcc", opacity: shift }}>
                ↑ 1 place
              </span>
            </div>
          </div>
          <div style={{ position: "relative", marginTop: 24 }}>
            {["Aria Rao", "Mira I.", "Rohan K.", "Zoya A."].map((name, i) => {
              const place = [2 - shift, 0, 1 + shift, 3][i];
              return (
                <div
                  key={name}
                  style={{
                    ...abs,
                    top: place * 89,
                    left: 0,
                    right: 0,
                    height: 78,
                    borderRadius: 17,
                    ...row,
                    gap: 12,
                    padding: "0 14px",
                    background: i ? "#23222e" : "#d6ccff",
                    color: i ? "white" : ink,
                    fontSize: 20,
                    zIndex: i ? 0 : 2,
                    ...floatIn(f, 4 + i * 3),
                  }}
                >
                  <b style={{ width: 17 }}>{Math.round(place) + 1}</b>
                  <User i={i} w={43} />
                  <span style={{ flex: 1 }}>{i ? name : "Aria · You"}</span>
                  <b>{["22:" + Math.round(54 - 36 * shift), "21:46", "22:37", "23:09"][i]}</b>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div style={{ ...row, gap: 14, margin: "39px 0 25px" }}>
            <User />
            <div>
              <b>Aria Rao</b>
              <div style={fine}>@aria.runs</div>
            </div>
          </div>
          <div style={{ ...floatIn(f, 1) }}>
            <Lake w={370} />
          </div>
          <div style={{ fontWeight: 590, fontSize: 30, marginTop: 25 }}>Lake lookout</div>
          <div style={{ ...fine, marginTop: 6 }}>Bhubaneswar</div>
          <div style={{ height: 90, fontSize: 22, lineHeight: 1.32, marginTop: 19 }}>
            {type(f, 9, "Best view at sunset. Bring chai!", 1.45)}
          </div>
          <div style={{ ...row, gap: 10, marginBottom: 24, ...fine }}>
            <Icon name="heart" size={21} c={mist} />
            Shared with friends
          </div>
          <CTA label="Share with friends" done="Sent to friends" f={f - 74} />
        </>
      )}
    </AbsoluteFill>
  );
}
export function Screen({ mode, f, p }: { mode: Mode; f: number; p: number }) {
  if (mode === "profile" || mode === "rank" || mode === "share") return <Online mode={mode} f={f} />;
  const map = mode === "map",
    run = mode === "run",
    heat = mode === "heat";
  const dist = 4.63 + 0.37 * p;
  return (
    <>
      <CityMap
        id={"street-" + mode}
        aspect={416 / 878}
        zoom={map ? 1.32 : 1.14}
        progress={p}
        fog={map ? 0.62 : 0.04}
        marker={!heat}
        pulse={(f % 27) / 27}
      />
      {heat && (
        <svg viewBox="0 0 416 878" style={{ ...abs, inset: 0 }}>
          <defs>
            <filter id="hot">
              <feGaussianBlur stdDeviation="13" />
            </filter>
          </defs>
          <g filter="url(#hot)">
            {["#ffe944", "#ff8a00", "#fa1616"].map((color, i) => (
              <path
                key={color}
                d="M-24 725 Q108 549 132 407 L148 346 Q251 357 351 367 L360 285 L353 175"
                fill="none"
                stroke={color}
                strokeWidth={[112, 72, 40][i]}
                opacity={0.88}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - ease(f, 1 + i * 3, 64)}
              />
            ))}
            {[
              [149, 348],
              [350, 363],
              [354, 177],
            ].map(([x, y], i) => (
              <g key={x} transform={`translate(${x} ${y}) scale(${pop(f, 33 + i * 12, 24)})`}>
                <circle r="69" fill="#ffbf13" opacity=".68" />
                <circle r="48" fill="#ff5700" />
                <circle r="31" fill="#e80909" />
              </g>
            ))}
          </g>
        </svg>
      )}
      <div style={{ ...abs, top: 68, left: 17, right: 17, ...row, gap: 10 }}>
        <div
          style={{ ...panel, padding: "15px 17px", borderRadius: 17, ...row, gap: 10, flex: 1, fontSize: 20 }}
        >
          <Icon name={map ? "search" : run ? "route" : heat ? "layers" : "pin"} size={22} />
          {map ? "Search the map" : run ? "Run" : heat ? "Heatmap" : "Saved places"}
        </div>
        <Logo size={55} />
      </div>
      {map && (
        <div
          style={{
            ...abs,
            right: 16,
            top: 144,
            ...panel,
            padding: 13,
            borderRadius: 14,
            display: "grid",
            gap: 20,
          }}
        >
          <Icon name="pin" />
          <Icon name="layers" />
          <Icon name="route" />
        </div>
      )}
      <div
        style={{
          ...abs,
          left: 14,
          right: 14,
          bottom: 32,
          ...panel,
          ...(mode === "spot" ? floatIn(f, 9) : {}),
        }}
      >
        {map ? (
          <>
            <div style={{ ...row, gap: 9, fontWeight: 580, fontSize: 24 }}>Exploration log</div>
            <div style={{ ...fine, marginTop: 7 }}>Today · {(p * 2.48).toFixed(2)} km explored</div>
            <div style={{ ...row, justifyContent: "space-between", marginTop: 23, padding: "0 12px" }}>
              {["flag", "pin", "route", "star"].map((name) => (
                <Icon key={name} name={name} />
              ))}
            </div>
          </>
        ) : run ? (
          <>
            <div style={{ ...row, gap: 10, marginBottom: 20, ...fine }}>
              <div style={{ width: 10, height: 10, background: "#a1d8a6", borderRadius: "100%" }} />
              Recording
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
              {[
                ["Distance", dist.toFixed(2) + " km"],
                [
                  "Moving time",
                  Math.floor((1480 + p * 110) / 60) +
                    ":" +
                    String(Math.floor(1480 + p * 110) % 60).padStart(2, "0"),
                ],
                ["Top speed", "14.2 km/h"],
                ["Steps", Math.round(5360 + 432 * p).toLocaleString("en-US")],
              ].map(([label, value]) => (
                <div key={label}>
                  <div style={fine}>{label}</div>
                  <div
                    style={{
                      fontSize: 28,
                      fontWeight: 560,
                      marginTop: 3,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {value}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ ...row, gap: 12, marginTop: 26 }}>
              {["Pause", "Stop"].map((s, i) => (
                <div
                  key={s}
                  style={{
                    ...center,
                    background: i ? "#492c32" : "white",
                    color: i ? "#ffc1c4" : ink,
                    height: 55,
                    borderRadius: 16,
                    flex: 1,
                    fontWeight: 580,
                  }}
                >
                  {s}
                </div>
              ))}
            </div>
          </>
        ) : heat ? (
          <>
            <b>Time spent</b>
            <div
              style={{
                height: 10,
                borderRadius: 6,
                margin: "20px 0 8px",
                background: "linear-gradient(90deg,#ffdf23,#ff8416,#f11)",
              }}
            />
            <div style={{ ...fine, ...row, justifyContent: "space-between" }}>
              <span>Less</span>
              <span>More</span>
            </div>
          </>
        ) : (
          <>
            <Lake w={340} />
            <div style={{ fontSize: 29, fontWeight: 610, margin: "19px 0 6px" }}>Lake lookout</div>
            <div style={{ ...fine, marginBottom: 22 }}>Favourite · Bhubaneswar</div>
            <CTA label="Save place" done="Place saved" f={f - 58} />
          </>
        )}
      </div>
    </>
  );
}

const lens: CSSProperties = {
  background: "#ffffffc9",
  border: "2px solid #fff",
  boxShadow: "0 22px 54px #3c235122, inset 0 0 28px #fff9",
  borderRadius: 36,
  padding: 24,
};
function Intro({ f }: { f: number }) {
  const fly = ease(f, 65, 105);
  const move = rise(f, -8, 65);
  const scatter = rise(f, 175, 45) * (1 - ease(f, 264, 299));
  return (
    <>
      {f < 105 && (
        <At
          y={mix(554, 687, move) + fly * 1280}
          s={mix(2.9, 1.33, move) + fly * 1.7}
          r={-14 + 12 * move + fly * 14}
        >
          <Device tilt={-18 + move * 23} pitch={28 - 23 * move}>
            <Screen mode="map" f={f} p={0.38 + 0.54 * ramp(f, 0, 94)} />
          </Device>
        </At>
      )}
      {f >= 85 && f < 196 && (
        <At y={535 - 130 * ease(f, 166, 192)} a={1 - ease(f, 166, 190)}>
          <Words text="You know the way home." f={f - 89} size={104} />
          <At x={540} y={197} a={rise(f, 110)}>
            <svg width="820" height="111" viewBox="0 0 820 111">
              <path
                d="M40 64H210 Q280 64 314 33T422 44T496 67H746"
                fill="none"
                stroke={iris}
                strokeWidth="5"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset={1 - ease(f, 109, 153)}
              />
              <circle cx="40" cy="64" r="11" fill={iris} />
            </svg>
            <At x={765} y={61} s={pop(f, 141)}>
              <Icon name="home" size={55} c={iris} />
            </At>
          </At>
        </At>
      )}
      {f >= 175 && f < 300 && (
        <>
          {[
            [-670, -339, -13],
            [16, -451, 4],
            [731, -295, 11],
            [-781, 206, 9],
            [706, 316, -10],
            [-270, 416, -6],
            [356, 420, 7],
            [-440, -358, 11],
          ].map(([x, y, r], i) => (
            <At
              key={i}
              x={960 + x * (1.63 - 0.63 * scatter)}
              y={540 + y * (1.64 - 0.64 * scatter) + Math.sin(f * 0.054 + i) * 10}
              r={r * scatter}
              a={scatter}
              s={0.7 + 0.3 * scatter}
            >
              <div style={{ ...lens, padding: i === 0 ? 10 : 25 }}>
                {i === 0 ? (
                  <Lake w={280} />
                ) : i === 1 ? (
                  <div style={{ ...row, gap: 18, fontSize: 34 }}>
                    <Icon name="pin" size={38} c={iris} />
                    Forest Park
                  </div>
                ) : i === 4 ? (
                  <div style={{ height: 202, width: 256, overflow: "hidden", borderRadius: 18 }}>
                    <CityMap id="mini" progress={0.6} aspect={1.3} fog={0.12} />
                  </div>
                ) : i === 5 ? (
                  <div style={{ display: "flex", alignItems: "end", gap: 13 }}>
                    {[30, 80, 66, 90, 111, 78, 117].map((h, k) => (
                      <div
                        key={k}
                        style={{
                          height: h * rise(f, 195 + k * 2),
                          width: 21,
                          background: k === 6 ? iris : "#c6b6ef",
                          borderRadius: 8,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <Icon
                    size={i === 7 ? 49 : 83}
                    name={["", "", "route", "heart", "", "", "layers", "star"][i]}
                    c={iris}
                  />
                )}
              </div>
            </At>
          ))}
          <At a={1 - ease(f, 256, 281)} y={471}>
            <Words text="What’s down" f={f - 180} size={118} />
          </At>
          <At a={1 - ease(f, 259, 284)} y={601}>
            <Words text="the next street?" f={f - 190} size={118} color={iris} />
          </At>
        </>
      )}
      {f >= 270 && (
        <At
          s={pop(f, 271, 24) * (1 + 0.06 * ramp(f, 295, 346) + 6 * ease(f, 343, 364))}
          a={1 - ease(f, 344, 360)}
        >
          <div style={{ ...center, gap: 35 }}>
            <div style={{ transform: `rotate(${-20 * (1 - rise(f, 270))}deg)` }}>
              <Logo size={174} />
            </div>
            <div style={{ overflow: "hidden", width: 633 * ease(f, 288, 312) }}>
              <Words text="MapMine" f={f - 289} size={147} />
            </div>
          </div>
        </At>
      )}
    </>
  );
}
const shots = [
  {
    at: 12,
    end: 17,
    mode: "map",
    first: "Walk a little.",
    second: "Reveal a lot.",
    caption: "Uncover the streets you explore.",
  },
  {
    at: 17,
    end: 21,
    mode: "run",
    first: "Go for a run.",
    second: "Keep the route.",
    caption: "Track distance, moving time and steps.",
  },
  {
    at: 21,
    end: 25,
    mode: "spot",
    first: "Worth going",
    second: "back for?",
    caption: "Save a spot with a photo and a note.",
  },
  {
    at: 25,
    end: 28.5,
    mode: "heat",
    first: "See where",
    second: "you linger.",
    caption: "Your heatmap shows time spent.",
  },
  {
    at: 34,
    end: 38,
    mode: "profile",
    first: "Create your",
    second: "profile.",
    caption: "Pick a name, an avatar and a home city.",
  },
  {
    at: 38,
    end: 42,
    mode: "share",
    first: "Share your",
    second: "favourite spots.",
    caption: "Send a place to friends who’d love it.",
  },
  {
    at: 42,
    end: 46.5,
    mode: "rank",
    first: "Race the",
    second: "locals.",
    caption: "Climb the Forest Park 5K leaderboard.",
  },
] as const;
function Demo({ index, f }: { index: number; f: number }) {
  const data = shots[index],
    { mode, first, second, caption } = data;
  const online = index >= 4,
    left = index === 1 || index === 3 || index === 5;
  const t = f - data.at * 30,
    n = (data.end - data.at) * 30,
    enter = rise(t, -10, 33),
    exit = ease(t, n - 15, n + 7);
  const dir = left ? -1 : 1;
  const x = left ? 490 : 1430;
  const push =
    mode === "profile" || mode === "spot" || mode === "rank" ? ease(t, 26, 50) * (1 - ease(t, 83, 107)) : 0;
  const s = 1.004 + 0.046 * ramp(t, 0, n) + 0.34 * (1 - enter) + exit * 0.19 + push * 0.39;
  const progress = mode === "heat" ? 0.72 : mode === "spot" ? 0.64 : mix(0.04, 1, ease(t, 0, n - 24));
  const titleX = left ? 887 : 142;
  const reveal = (at: number) => rise(t, at, 19) * (1 - ease(t, n - 25, n - 7));
  const angle = dir * (4 * (1 - ramp(t, 0, n)) + 12 * (1 - enter) + 16 * exit);
  return (
    <>
      <At
        x={x + dir * ((1 - enter) * 705 + exit * 790)}
        y={542 + (1 - enter) * 143 - exit * 140 - push * (mode === "rank" ? 92 : 170)}
        s={s}
        r={angle}
      >
        <Device tilt={-dir * (9 + 13 * (1 - enter) - ramp(t, 0, n) * 11)} pitch={4 - 6 * ramp(t, 0, n)}>
          <Screen mode={mode} f={t} p={progress} />
        </Device>
      </At>
      <div
        style={{
          ...abs,
          left: titleX,
          top: online ? 362 : 350,
          opacity: 1 - ease(t, n - 15, n),
          transform: `translateX(${-dir * exit * 320}px)`,
        }}
      >
        <Words text={first} f={t} delay={1} size={online ? 105 : 113} color={online ? "#fff" : ink} />
        <Words text={second} f={t} delay={9} size={online ? 105 : 113} color={online ? mist : iris} />
        <div
          style={{
            marginTop: 36,
            fontSize: 38,
            fontWeight: 440,
            letterSpacing: -1.4,
            color: online ? "#e0deef" : "#514e61",
            ...floatIn(t, 20),
          }}
        >
          {caption}
        </div>
      </div>
      {mode === "map" && (
        <At x={1175} y={666} a={reveal(51)} s={pop(t, 51)} r={-5}>
          <div style={{ ...lens, ...row, gap: 18, padding: "22px 34px", fontSize: 33, fontWeight: 570 }}>
            <Icon name="layers" size={38} c={iris} />
            {(progress * 0.18).toFixed(2)} km² unlocked
          </div>
        </At>
      )}
      {mode === "run" && (
        <At x={690} y={360} a={reveal(35)} s={pop(t, 35)} r={3}>
          <div style={{ ...lens, ...row, gap: 17, fontWeight: 630, fontSize: 45, letterSpacing: -2 }}>
            <Icon name="route" size={49} c={iris} />
            {(4.63 + 0.37 * progress).toFixed(2)} km
          </div>
        </At>
      )}
      {mode === "spot" && (
        <At x={1395} y={389 - 260 * push} a={reveal(15) * (1 - ease(t, 26, 41))} s={pop(t, 15) * 1.15}>
          <div
            style={{
              ...center,
              width: 86,
              height: 86,
              borderRadius: 60,
              background: "#fff",
              boxShadow: "0 5px 20px #0006",
            }}
          >
            <Icon name={t > 58 ? "heart" : "pin"} size={48} c={iris} />
          </div>
        </At>
      )}
      {mode === "share" &&
        [0, 1, 2].map((i) => (
          <At
            key={i}
            x={686 + i * 75}
            y={288 - Math.sin(i) * 42}
            s={pop(t, 77 + i * 3)}
            a={reveal(75 + i * 3)}
          >
            <div style={{ padding: 4, background: "white", borderRadius: "100%" }}>
              <User i={i + 1} w={83} />
            </div>
          </At>
        ))}
      {mode === "rank" && (
        <At x={1100} y={340} s={pop(t, 69)} a={reveal(69)} r={-8}>
          <div style={{ ...lens, ...row, gap: 12, color: ink, fontSize: 36, fontWeight: 610 }}>
            <Icon name="star" size={43} c={iris} />
            2nd place
          </div>
        </At>
      )}
    </>
  );
}

function Trio({ f }: { f: number }) {
  const out = ease(f, 57, 80);
  return (
    <>
      <At y={174 - out * 290} a={1 - out}>
        <Words text="Your city. Your map." f={f + 3} size={112} />
      </At>
      {(["run", "spot", "map"] as const).map((m, i) => {
        const d = [-1, 1, 0][i];
        const k = rise(f, i * 3 - 6, 32);
        return (
          <At
            key={i}
            x={960 + d * (422 + out * 350)}
            y={831 + Math.abs(d) * 98 + 650 * (1 - k) + out * 780}
            s={d ? 1 : 1.09}
            r={d * (11 + (1 - k) * 16)}
          >
            <Device tilt={-d * 10}>
              <Screen mode={m} f={80 + f} p={0.66 + 0.003 * f} />
            </Device>
          </At>
        );
      })}
    </>
  );
}
function Next({ f }: { f: number }) {
  const show = rise(f, 9, 26),
    out = ease(f, 75, 96);
  return (
    <At y={540 - out * 360} s={0.86 + 0.14 * show + 0.17 * out} a={1 - out} style={{ textAlign: "center" }}>
      <div
        style={{
          ...floatIn(f, 2),
          fontSize: 34,
          color: mist,
          letterSpacing: 6,
          fontWeight: 510,
          marginBottom: 32,
        }}
      >
        A FIRST LOOK
      </div>
      <Words text="MapMine Online" f={f} delay={10} size={159} color="#fff" step={8} />
      <div style={{ fontSize: 43, letterSpacing: -1.4, color: "#efedff", marginTop: 38, ...floatIn(f, 29) }}>
        Your city, together.
      </div>
    </At>
  );
}
function End({ f }: { f: number }) {
  return (
    <>
      <At s={0.87 + 0.13 * rise(f, 0, 32)} a={rise(f, 0, 18)} y={469}>
        <div style={{ ...row, gap: 31 }}>
          <Logo size={153} />
          <Words text="MapMine" f={f - 4} size={148} color="white" />
        </div>
      </At>
      <At y={665}>
        <Words text="The world is yours to discover." f={f - 15} step={2} size={54} color="#e6e3ff" />
      </At>
      <At y={851} a={rise(f, 33)}>
        <div style={{ color: "#ddd9ff", fontWeight: 480, fontSize: 27, letterSpacing: -0.7 }}>
          github.com/Gigglo/MapMine
        </div>
      </At>
    </>
  );
}
function Film() {
  const f = useCurrentFrame(),
    sec = f / 30;
  const [font] = useState(() => delayRender("Geist"));
  useEffect(() => {
    const face = new FontFace("Geist", "url(" + staticFile("brand/geist.woff2") + ")", { weight: "100 900" });
    face.load().then((loaded) => {
      document.fonts.add(loaded);
      continueRender(font);
    });
  }, [font]);
  const index = shots.findIndex((s) => sec >= s.at && sec < s.end);
  const night = ease(f, 906, 942);
  return (
    <AbsoluteFill
      style={{ background: "#0c0c17", fontFamily: "Geist, sans-serif", overflow: "hidden", color: ink }}
    >
      <AbsoluteFill style={{ opacity: 1 - ease(f, 1481, 1499) }}>
        {night < 1 && <Sky f={f} />}
        {night > 0 && (
          <AbsoluteFill style={{ opacity: night }}>
            <Sky f={f} night />
            <svg width="1920" height="1080" style={abs}>
              {Array.from({ length: 13 }, (_, i) => (
                <path
                  key={i}
                  d={`M-60 ${820 + i * 31} Q430 ${450 + i * 45} 950 ${925 + i * 18} T2040 ${775 + i * 23 + Math.sin(f * 0.021) * 91}`}
                  stroke="#dfdfff"
                  strokeWidth={1.6}
                  opacity={0.16}
                  fill="none"
                />
              ))}
            </svg>
          </AbsoluteFill>
        )}
        {sec < 12 && <Intro f={f} />}
        {index >= 0 && <Demo index={index} f={f} />}
        {sec >= 28.5 && sec < 31 && <Trio f={f - 855} />}
        {sec >= 31 && sec < 34 && <Next f={f - 930} />}
        {sec >= 34 && sec < 46.5 && (
          <div
            style={{
              ...abs,
              top: 54,
              left: 66,
              ...row,
              gap: 15,
              fontSize: 25,
              letterSpacing: 0.3,
              fontWeight: 530,
              color: "#f8f6ff",
            }}
          >
            <div style={{ width: 11, height: 11, borderRadius: 9, background: mist }} />
            MapMine Online <span style={{ color: mist, marginLeft: 5 }}> / &nbsp; Preview</span>
          </div>
        )}
        {sec >= 46.5 && <End f={f - 1395} />}
        {(sec < 3.5 || (sec > 6 && sec < 9.6) || (sec >= 12 && sec < 31)) && <Credit light={false} />}
      </AbsoluteFill>
      <Audio src={staticFile("audio/next-film.wav")} />
    </AbsoluteFill>
  );
}
export function Root() {
  return (
    <Composition
      id="NextStreet"
      component={Film}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={1500}
    />
  );
}
