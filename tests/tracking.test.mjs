import { test } from "node:test";
import assert from "node:assert/strict";
import { trackMotion, validFix } from "../src/features/exploration/engine.ts";
import { stepDelta } from "../src/features/run/steps.ts";

const gps = (t, x, speed, y = 0, accuracy = 5) => ({
  timestamp: 1700000000000 + t * 1000, latitude: x / 111194.92664,
  longitude: y / 111194.92664, accuracy, speed, heading: null,
});

function replay(points, limit) {
  let motion, meters = 0, seconds = 0;
  for (const fix of points) {
    if (!validFix(fix, fix.timestamp)) continue;
    const next = trackMotion(motion, fix, limit);
    motion = next.motion;
    meters += next.meters;
    seconds += next.seconds;
  }
  return { meters, seconds };
}
const still = { meters: 0, seconds: 0 };
const samples = (n, create) => Array.from({ length: n }, (_, i) => create(i));

test("one hour at rest with 9m oscillation and false GPS speed never earns distance or moving time", () => {
  for (const speed of [null, -1, 0, 0.9, 2]) {
    for (const dt of [2, 4]) {
      assert.deepEqual(replay(samples(3600 / dt + 1, i => gps(i * dt, 9 * Math.sin(i / 3), speed))), still);
    }
  }
});

test("seeded stationary stress: random scatter, changing accuracy, drift, dropouts and spikes", () => {
  for (let seed = 1; seed <= 1000; seed++) {
    let v = seed;
    const random = () => (v = Math.imul(v, 1664525) + 1013904223 >>> 0) / 4294967296;
    const fixes = samples(1800, i => {
      const r = random() * 16;
      const theta = random() * Math.PI * 2;
      const speed = [null, -1, 0, 0.1, 1.5, 0.8][Math.floor(random() * 6)];
      return gps(i * 2, r * Math.cos(theta) + (i % 89 === 0 ? 80 : 0), speed,
        r * Math.sin(theta), 3 + random() * 20);
    });
    assert.deepEqual(replay(fixes, 13), still, "seed " + seed);
  }
});

test("no credit for an isolated spike, a GPS relocation or an impossible run", () => {
  for (const speed of [null, 0, 1.5, 8]) {
    for (const duration of [1, 2, 5, 20]) {
      const fixes = samples(60, i => gps(i * 4, i >= 10 && i < 10 + duration ? 35 : 0, speed));
      assert.deepEqual(replay(fixes, 13), still);
    }
  }
  assert.deepEqual(replay(samples(100, i => gps(i * 2, i * 40, 20)), 13), still);
});

test("walking and running keep all confirmed intervals across different sampling rates", () => {
  for (const dt of [2, 4, 5]) {
    for (const pace of [0.8, 1.4, 3, 5]) {
      for (const speed of [pace, null, -1]) {
        const fixes = samples(600 / dt + 1, i => gps(i * dt, i * dt * pace, speed));
        const { meters, seconds } = replay(fixes, 13);
        assert.ok(Math.abs(meters - 600 * pace) < 17, JSON.stringify({ dt, pace, speed, meters }));
        assert.ok(Math.abs(seconds - 600) <= 16);
      }
    }
  }
});

test("waiting and missing signal do not count as moving time", () => {
  const walk = (t, x) => samples(31, i => gps(t + 4 * i, x + i * 8, 2));
  const route = [...walk(0, 0), ...samples(150, i => gps(124 + i * 4, 240, 0)),
    ...walk(724, 240), ...walk(960, 2000)];
  const result = replay(route);
  assert.ok(Math.abs(result.meters - 720) < 0.1);
  assert.equal(result.seconds, 360);
  assert.deepEqual(replay(route.flatMap((f, i) => [f, f, route[Math.max(i - 1, 0)]])), result);
});

test("step counts ignore Android baseline, duplicate batches, regressions and impossible readings", () => {
  for (const android of [true, false]) {
    const baseline = Number(android);
    let total = 0;
    for (let i = 0; i <= 10000; i++) {
      for (const steps of [NaN, Infinity, -1, 1.5, i + baseline, i + baseline, i - 1, 1e8]) {
        total += stepDelta(total, steps, i * 500, android);
      }
      assert.equal(total, i);
    }
    assert.equal(stepDelta(0, 1200 + baseline, 600000, android), 1200);
    assert.equal(stepDelta(1200, 1200 + baseline, 600001, android), 0);
  }
});

test("noisy slow walks and runs retain distance and moving time", () => {
  for (const speed of [0.8, 1.4, 3, 5]) {
    for (const noise of [1, 2, 3]) {
      let v = 123;
      const jitter = () => noise * (2 * (v = Math.imul(v, 1664525) + 1013904223 >>> 0) / 4294967296 - 1);
      const fixes = samples(601, i => gps(i * 2, i * 2 * speed + jitter(), speed, jitter()));
      const { meters, seconds } = replay(fixes, 13);
      const ratio = meters / (speed * 1200);
      const details = JSON.stringify({ speed, noise, ratio, seconds });
      assert.ok(Math.abs(ratio - 1) < 0.08, details);
      assert.ok(seconds >= 1080 && seconds <= 1200, details);
    }
  }
});

test("a walk followed by one hour of drift stops accruing time and distance", () => {
  const walk = samples(31, i => gps(4 * i, i * 8, 2));
  for (const speed of [null, 0, 0.9]) {
    const rest = samples(900, i => gps(124 + i * 4, 240 + 9 * Math.sin((i + 1) / 3), speed));
    assert.deepEqual(replay([...walk, ...rest]), replay(walk));
  }
});

test("persistent bogus walking speed across 100 hours of stationary scatter", () => {
  for (const speed of [1.5, null, 0.9]) {
    let v = 42;
    const rand = () => (v = Math.imul(v, 1664525) + 1013904223 >>> 0) / 4294967296;
    const fixes = samples(30000, i => {
      const r = 15 * rand(), angle = 6.28 * rand();
      return gps(i * 4, r * Math.cos(angle), speed, r * Math.sin(angle));
    });
    assert.deepEqual(replay(fixes), still);
  }
});

test("back-and-forth GPS bounce after genuine travel cannot accumulate kilometres", () => {
  const walk = samples(31, i => gps(4 * i, i * 8, 2));
  const bounce = samples(900, i => gps(124 + i * 4, 240 + (i % 2 ? 6 : -6), 3));
  assert.deepEqual(replay([...walk, ...bounce]), replay(walk));
});
