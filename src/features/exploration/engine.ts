import { cellArea, gridDisk, latLngToCell, UNITS } from "h3-js";

export type Point = { latitude: number; longitude: number };
export type Fix = Point & {
  timestamp: number;
  accuracy: number;
  speed: number | null;
  heading: number | null;
};

export const exploration = {
  resolution: 11,
  unlockRings: 1,
  maxAccuracy: 35,
  maxGap: 60_000,
  maxSpeed: 75,
};

export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const dy = (b.latitude - a.latitude) * rad;
  const dx = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dy / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dx / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function validPoint(point: Point) {
  return Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

export function validFix(fix: Fix, now: number) {
  return validPoint(fix) && Number.isFinite(fix.accuracy) &&
    fix.accuracy > 0 && fix.accuracy <= exploration.maxAccuracy &&
    Number.isFinite(fix.timestamp) && fix.timestamp >= now - 30_000 &&
    fix.timestamp <= now + 5_000 && (fix.speed === null ||
      (Number.isFinite(fix.speed) && fix.speed <= exploration.maxSpeed));
}

export function segment(previous: Fix | null, fix: Fix) {
  if (!previous) return { meters: 0, seconds: 0, jump: false };
  const elapsed = fix.timestamp - previous.timestamp;
  if (elapsed <= 0) return { meters: 0, seconds: 0, jump: true };
  const meters = distance(previous, fix);
  if (meters > exploration.maxSpeed * elapsed / 1000 + previous.accuracy + fix.accuracy) {
    return { meters: 0, seconds: 0, jump: true };
  }
  if (elapsed > exploration.maxGap) return { meters: 0, seconds: 0, jump: false };
  // Negative speed means unavailable. Without speed, require separation
  // beyond both reported error radii and a plausible walking pace.
  const measured = fix.speed !== null && fix.speed >= 0;
  const moving = measured ? fix.speed! >= 0.5 : meters >= elapsed * 0.00045;
  const noise = (previous.accuracy + fix.accuracy) * (measured ? 0.7 : 1.15);
  return {
    meters: moving && meters >= Math.max(measured ? 5 : 10, noise) ? meters : 0,
    seconds: elapsed / 1000,
    jump: false,
  };
}

export type Motion = { trail: Fix[]; moving: boolean; from?: Fix };

// Keep uncredited samples separate from the saved route. Starting motion
// needs more evidence than continuing an already established track.
export function trackMotion(state: Motion | undefined, fix: Fix, limit = exploration.maxSpeed) {
  const idle = { trail: [fix], moving: false };
  const none = (motion: Motion) => ({ motion, meters: 0, seconds: 0 });
  const prior = state?.trail.at(-1);
  if (!state || !prior || fix.timestamp - prior.timestamp > exploration.maxGap) return none(idle);
  if (fix.timestamp <= prior.timestamp || segment(prior, fix).jump) return none(state);
  if (distance(prior, fix) < 0.01) return none(idle);
  const speed = fix.speed;
  if (speed !== null && speed >= 0 && (speed < 0.5 || speed > limit)) return none(idle);

  const trail = [...state.trail, fix].filter(p => fix.timestamp - p.timestamp <= exploration.maxGap).slice(-32);
  const lastSpeed = state.trail[0].speed;
  const slowed = speed !== null && speed >= 0 && lastSpeed !== null && speed < lastSpeed * 0.55;
  const moving = state.moving && !slowed && trail[0] === state.trail[0] &&
    fix.timestamp - trail[0].timestamp <= 24000;
  const pending = none({ trail, moving, from: state.from });
  const measured = speed !== null && speed >= 0;
  // A fix can drift to either side of the true position even while the
  // provider reports walking speed. Clear the entire drift diameter first.
  const minimum = moving ? (measured && speed >= 1.2 ? 7 : 12) : (measured ? 32 : 35);
  const count = moving ? 2 : measured ? 5 : 6;
  if (trail.length < count) return pending;

  // Try shorter windows too, so waiting at a traffic light does not
  // contribute time when motion resumes.
  const lastStart = moving ? 0 : trail.length - count;
  for (let i = 0; i <= lastStart; i++) {
    const start = trail[i];
    const seconds = (fix.timestamp - start.timestamp) / 1000;
    const meters = distance(start, fix);
    const rate = meters / seconds;
    if (meters < Math.max(minimum, (start.accuracy + fix.accuracy) * (moving ? 0.8 : 1.2)) ||
        rate < 0.5 || rate > limit || (!moving && seconds < 4)) continue;
    // A sudden return toward the last accepted segment can be a GPS
    // bounce. Require a fresh departure before counting a reversal.
    if (moving && state.from && distance(state.from, fix) < distance(state.from, start)) {
      return none({ trail, moving: false });
    }
    let uncertainty = start.accuracy;
    // Compare the path at a coarser cadence for slow walks. Summing
    // every two-second wobble can make a straight path look erratic.
    const stride = Math.max(1, Math.floor((trail.length - i - 1) / 4));
    let pathPoint = start;
    let path = 0;
    let expected = 0;
    let measuredSeconds = 0;
    let middle = false;
    let consistent = true;
    for (let j = i + 1; j < trail.length; j++) {
      const point = trail[j];
      uncertainty += point.accuracy;
      const before = trail[j - 1];
      const dt = (point.timestamp - before.timestamp) / 1000;
      const step = distance(before, point);
      if ((j - i) % stride === 0 || j === trail.length - 1) {
        path += distance(pathPoint, point);
        pathPoint = point;
      }
      if (point.speed !== null && point.speed >= 0) {
        expected += point.speed * dt;
        measuredSeconds += dt;
      }
      const fraction = (point.timestamp - start.timestamp) / (seconds * 1000);
      const progress = distance(start, point) / meters;
      if (fraction >= 0.2 && fraction <= 0.8 && progress >= 0.2 && progress <= 0.8) middle = true;
      // A jump on the last reading must not turn a cloud of stationary
      // samples into apparent travel, even with optimistic accuracy.
      const tolerance = Math.max(moving ? 0.35 : 0.23, Math.min(0.5, point.accuracy / meters));
      if (Math.abs(progress - fraction) > tolerance || dt > 20 ||
          (!moving && step > meters * (dt / seconds + tolerance))) consistent = false;
    }
    if (!moving && meters < 2.6 * uncertainty / (trail.length - i)) continue;
    if (!consistent || (!moving && !middle) || path > meters * (moving ? 1.65 : 1.45)) continue;
    // Inconsistent speed availability is common indoors. Require a
    // longer baseline before accepting such a departure.
    if (!moving && measuredSeconds < seconds &&
        (meters < 35 || trail.length - i < 6)) continue;
    if (measuredSeconds > 0) {
      const average = expected / measuredSeconds;
      if (rate > average * 1.55 + 0.3 || rate < average * 0.55) continue;
    }
    return { motion: { trail: [fix], moving: true, from: start }, meters, seconds };
  }
  return pending;
}

export function territory(fix: Point, previous?: Point, meters = 0) {
  const cells = new Set<string>();
  const steps = Math.max(1, Math.ceil(meters / 15));
  const delta = previous ? (fix.longitude - previous.longitude + 540) % 360 - 180 : 0;
  for (let index = 1; index <= steps; index++) {
    const part = index / steps;
    const latitude = previous ? previous.latitude + (fix.latitude - previous.latitude) * part : fix.latitude;
    const longitude = previous ? (previous.longitude + delta * part + 540) % 360 - 180 : fix.longitude;
    for (const cell of gridDisk(latLngToCell(latitude, longitude, exploration.resolution), exploration.unlockRings)) {
      cells.add(cell);
    }
  }
  return [...cells];
}

export function area(cell: string) {
  return cellArea(cell, UNITS.m2);
}

export function dayKey(timestamp = Date.now()) {
  const date = new Date(timestamp);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, "0")).join("-");
}

export function precedingDay(day: string, offset: number) {
  const [year, month, date] = day.split("-").map(Number);
  return dayKey(new Date(year, month - 1, date - offset, 12).getTime());
}

export function streak(days: string[], today = dayKey()) {
  const visited = new Set(days);
  let offset = visited.has(today) ? 0 : 1;
  const start = offset;
  while (visited.has(precedingDay(today, offset))) offset++;
  return offset - start;
}

export type VisitState = { entered: number; last: number; seconds: number; recorded: boolean };

export function detectVisit(state: VisitState | undefined, fix: Fix, place: Point, radius: number, dwellMs: number) {
  const meters = distance(fix, place);
  if (meters > radius + (state ? Math.min(fix.accuracy, radius / 2) : 0)) return null;
  if (!state && fix.accuracy > radius / 2) return null;
  const gap = state ? fix.timestamp - state.last : 0;
  const continuous = Boolean(state && gap > 0 && gap <= exploration.maxGap);
  const sameVisit = state && (continuous || state.recorded);
  const entered = sameVisit ? state.entered : fix.timestamp;
  const recorded = Boolean(sameVisit && state.recorded);
  const seconds = (sameVisit ? state.seconds : 0) + (continuous ? gap / 1000 : 0);
  const unlock = !recorded && seconds * 1000 >= dwellMs;
  return { entered, last: fix.timestamp, seconds, recorded: recorded || unlock, unlock };
}

