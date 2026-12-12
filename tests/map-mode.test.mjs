import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { html } from "../src/features/map/maphtml.ts";

test("the map draws Run tracks in place and restores the last Explore view", () => {
  const layers = new Map();
  const sources = new Map();
  const events = new Map();
  const classes = new Set();
  const positions = [];
  const cameraMoves = [];
  const frames = [];
  const controls = [];
  const window = { ReactNativeWebView: { postMessage() {} } };
  let mapCount = 0;
  let gridLayer, gridTile, heatLayer;
  let zoom = 13;

  const maplibregl = {
    Map: class {
      constructor() { mapCount++; }
      addControl(_control, position) { controls.push(position); }
      removeControl() {}
      getCenter() { return { lng: 85, lat: 20 }; }
      getZoom() { return zoom; }
      getBearing() { return 15; }
      getPitch() { return 0; }
      getBounds() { return { getWest: () => 84, getEast: () => 86, getSouth: () => 19, getNorth: () => 21 }; }
      getCanvas() { return { addEventListener() {} }; }
      getContainer() { return { clientWidth: 390, clientHeight: 800, style: { removeProperty() {}, setProperty() {} } }; }
      getStyle() { return { layers: [] }; }
      stop() {}
      jumpTo(camera) { positions.push(camera); }
      easeTo(camera) { cameraMoves.push(camera); }
      fitBounds(bounds, options) { cameraMoves.push({ bounds, ...options }); }
      on() {}
      once(event, handler) { events.set(event, handler); }
      addSource(name) { sources.set(name, { setData(data) { this.data = data; } }); }
      getSource(name) { return sources.get(name); }
      addImage(name, image) { if (name === "fog-grid-tile") gridTile = image; }
      addLayer(layer) {
        layers.set(layer.id, layer.layout?.visibility ?? "visible");
        if (layer.id === "heat") heatLayer = layer;
        if (layer.id === "fog-grid") gridLayer = layer;
      }
      setPaintProperty(id, property, value) { if (id === "heat") heatLayer.paint[property] = value; }
      getLayoutProperty(layer) { return layers.get(layer); }
      setLayoutProperty(layer, _property, visibility) { layers.set(layer, visibility); }
    },
    AttributionControl: class {},
    LngLatBounds: class {
      points = [];
      extend(point) { this.points.push(point); }
      getWest() { return Math.min(...this.points.map(point => point[0])); }
      getEast() { return Math.max(...this.points.map(point => point[0])); }
      getSouth() { return Math.min(...this.points.map(point => point[1])); }
      getNorth() { return Math.max(...this.points.map(point => point[1])); }
    },
  };
  const document = {
    addEventListener() {},
    documentElement: { classList: { toggle(name, active) { if (active) classes.add(name); else classes.delete(name); } } },
  };
  const script = html.match(/<script nonce="mapmine-map">([\s\S]*?)<\/script>/)[1];
  runInNewContext(script, {
    window, document, maplibregl, Image: class {}, setTimeout() {}, clearTimeout() {},
    requestAnimationFrame(callback) { return frames.push(callback); },
  });
  events.get("load")();
  assert.equal(gridLayer.source, "fog");
  assert.equal(gridLayer.paint["fill-pattern"], "fog-grid-tile");
  const gridAlpha = (x, y) => gridTile.data[(y * gridTile.width + x) * 4 + 3];
  assert.ok(gridAlpha(15, 0) > 0);
  assert.ok(gridAlpha(7, 16) > 0);
  assert.ok(gridAlpha(0, 32) > 0);
  assert.equal(gridAlpha(0, 0), 0);
  assert.equal(gridAlpha(15, 32), 0);
  assert.equal(layers.get("fog-grid"), "visible");

  window.mapmine.receive([{ type: "mode", mode: "heatmap" }, { type: "runMode", active: true }]);
  assert.equal(layers.get("heat"), "none");
  assert.equal(classes.has("heat-mode"), false);
  assert.equal(layers.get("landmark-icons"), "none");
  assert.ok(classes.has("run-mode"));
  window.mapmine.receive([{ type: "runRoute", legs: [], fit: false }]);
  assert.equal(sources.get("run-route").data, undefined);
  assert.equal(cameraMoves.length, 0);
  const focus = { latitude: 20, longitude: 85 };
  const overlay = { top: 64, bottom: 200 };
  window.mapmine.receive([{ type: "runRoute", legs: [], focus, overlay, fit: true }]);
  assert.equal(cameraMoves[0].zoom, 17);
  assert.equal(cameraMoves[0].center[0], 85);
  assert.ok(cameraMoves[0].offset[1] < 0);
  window.mapmine.receive([{ type: "runRoute", legs: [[{ latitude: 20, longitude: 85 }]], fit: false }]);
  assert.equal(sources.get("run-route").data.features.length, 2);
  assert.equal(cameraMoves.length, 1);
  window.mapmine.receive([{ type: "runRoute", legs: [[focus, { latitude: 20.01, longitude: 85.01 }]], overlay, fit: true }]);
  assert.equal(cameraMoves[1].bounds.getEast(), 85.01);
  assert.equal(cameraMoves[1].maxZoom, 17);
  assert.ok(cameraMoves[1].padding.bottom > overlay.bottom);

  window.mapmine.receive([{ type: "runMode", active: false }]);
  assert.equal(layers.get("heat"), "visible");
  assert.ok(classes.has("heat-mode"));
  const darkRamp = heatLayer.paint["heatmap-color"];
  assert.ok(darkRamp.includes("rgba(255,218,35,0.62)"));
  assert.ok(darkRamp.includes("rgba(255,157,12,0.78)"));
  assert.ok(darkRamp.includes("rgba(213,8,24,0.95)"));
  window.mapmine.heatTheme(true);
  assert.ok(heatLayer.paint["heatmap-color"].includes("rgba(42,247,231,0.95)"));
  window.mapmine.heatTheme(false);
  assert.deepEqual(heatLayer.paint["heatmap-color"], darkRamp);
  zoom = 17;
  const points = [
    { longitude: 179.9994, latitude: 0, seconds: 8, samples: 2, neighbors: [1] },
    { longitude: -179.9994, latitude: 0, seconds: 400, samples: 90 },
    { longitude: 80, latitude: 1, seconds: 0, samples: 1 },
  ];
  window.mapmine.receive([{ type: "heat", metric: "seconds", points }]);
  const band = sources.get("heat").data.features;
  assert.ok(band.length > 8);
  assert.ok(band.every(f => Math.abs(f.geometry.coordinates[0]) > 179.99));
  assert.ok(band.every((f, i) => !i || f.properties.weight > band[i - 1].properties.weight));
  window.mapmine.receive([{ type: "heat", metric: "samples", points }]);
  const sampled = sources.get("heat").data.features;
  assert.equal(sampled.length, band.length + 1);
  assert.equal(sampled.at(-1).geometry.coordinates[0], 80);
  window.mapmine.receive([{ type: "heat", metric: "samples", points: [] }]);
  assert.equal(sources.get("heat").data.features.length, 0);
  zoom = 13;
  assert.equal(layers.get("fog"), "none");
  assert.equal(layers.get("fog-grid"), "none");
  assert.equal(layers.get("landmark-icons"), "visible");
  assert.equal(sources.get("run-route").data.features.length, 0);
  assert.equal(classes.has("run-mode"), false);
  assert.deepEqual(controls, ["top-left", "bottom-right", "top-left"]);
  assert.equal(positions[0].center.lng, 85);
  assert.equal(positions[0].zoom, 13);
  assert.equal(mapCount, 1);
  window.mapmine.receive([{ type: "mode", mode: "explore" }]);
  assert.equal(classes.has("heat-mode"), false);
  assert.equal(layers.get("fog-grid"), "visible");

  window.mapmine.receive([
    { type: "landmarks", points: [{ id: "first", latitude: 20, longitude: 85 }] },
    { type: "landmarks", points: [{ id: "latest", latitude: 21, longitude: 86 }] },
  ]);
  assert.equal(frames.length, 1);
  frames.shift()();
  assert.equal(sources.get("landmarks").data.features[0].properties.id, "latest");
});
