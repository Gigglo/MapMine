import assert from "node:assert/strict";
import { test } from "node:test";
import { previewHeight, previewWidth, runRoutePreview } from "../src/features/run/routePreview.ts";

test("run thumbnails fit an antimeridian crossing without joining paused legs", () => {
  const thumbnail = runRoutePreview([
    [{ latitude: 0, longitude: 179.999 }, { latitude: 0, longitude: -179.999 }],
    [{ latitude: 0.001, longitude: 179.999 }, { latitude: 0.001, longitude: -179.999 }],
  ]);
  assert.equal(thumbnail.length, 2);
  for (const leg of thumbnail) {
    assert.match(leg.path, /^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/);
    assert.ok(leg.x > 0 && leg.x < previewWidth);
    assert.ok(leg.y > 0 && leg.y < previewHeight);
  }
  assert.ok(thumbnail[0].y - thumbnail[1].y > 30);
});

test("run thumbnails show a dot for stationary tracks and stay empty for missing GPS", () => {
  const point = { latitude: 20, longitude: 85 };
  assert.deepEqual(runRoutePreview([[], [point, point]]), [{ x: previewWidth / 2, y: previewHeight / 2, path: null }]);
  assert.deepEqual(runRoutePreview([[]]), []);
});
