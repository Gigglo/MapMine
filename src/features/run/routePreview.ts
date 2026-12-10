import type { Point } from "../exploration/engine";

export const previewWidth = 96;
export const previewHeight = 64;

export function runRoutePreview(legs: Point[][]) {
  let previousLongitude: number | undefined;
  let longitude = 0;
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  const stride = Math.max(1, Math.ceil(legs.reduce((count, leg) => count + leg.length, 0) / 300));
  const projected = legs.map(leg => {
    const points: { x: number; y: number }[] = [];
    for (const [index, point] of leg.entries()) {
      longitude = previousLongitude === undefined ? point.longitude :
        longitude + ((point.longitude - previousLongitude + 540) % 360 - 180);
      previousLongitude = point.longitude;
      const latitude = Math.min(85.051128, Math.max(-85.051128, point.latitude)) * Math.PI / 180;
      const x = longitude * Math.PI / 180;
      const y = -Math.asinh(Math.tan(latitude));
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (index % stride === 0 || index === leg.length - 1) points.push({ x, y });
    }
    return points;
  }).filter(leg => leg.length);
  if (!projected.length) return [];

  const padding = 7;
  const scale = Math.min((previewWidth - 2 * padding) / (right - left), (previewHeight - 2 * padding) / (bottom - top));
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;

  return projected.map(leg => {
    const points = leg.map(({ x, y }) => ({
      x: previewWidth / 2 + (Number.isFinite(scale) ? (x - centerX) * scale : 0),
      y: previewHeight / 2 + (Number.isFinite(scale) ? (y - centerY) * scale : 0),
    }));
    const { x, y } = points[0];
    const path = points.map((point, i) => `${i ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join("");
    return { x, y, path: points.some(point => point.x !== x || point.y !== y) ? path : null };
  });
}
