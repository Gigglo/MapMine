const key = process.env.EXPO_PUBLIC_CARTO_API_KEY;
const landmarkMarkerZoom = 11;
const styleUrl = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json" +
  (key ? "?key=" + encodeURIComponent(key) : "");

export const html = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-mapmine-map' https://unpkg.com; style-src 'unsafe-inline' https://unpkg.com; connect-src https://*.cartocdn.com; img-src data: blob: https://*.cartocdn.com; worker-src blob:; child-src blob:; form-action 'none'; base-uri 'none'">
<script src="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.js"
  integrity="sha384-GfxBM9x46BaAFxtCq39Fxir8fNZ4VDnwgfi6Kzi5/F1tAFsm0amuuV8kd+Pxzuf/" crossorigin="anonymous"></script>
<link href="https://unpkg.com/maplibre-gl@5.6.0/dist/maplibre-gl.css" rel="stylesheet"
  integrity="sha384-Nq6PQ+9vJPvw7U/VfDELyrWoGQMsy0gi6QShhaSrGzkpF5KkM40csg2leky+YMTd" crossorigin="anonymous">
<style>
html, body, #map { margin: 0; background: #101010; width: 100%; height: 100%; overflow: hidden; }
.maplibregl-ctrl-top-left { top: 192px; }
.maplibregl-ctrl-bottom-right { bottom: var(--run-bottom-inset, 0px); }
.search-pin { width: 26px; height: 26px; border: 2px solid #111; border-radius: 8px 8px 8px 2px;
  background: #fff; box-shadow: 0 2px 5px #000b; z-index: 3; cursor: pointer; }
.search-pin::after { content: ""; display: block; width: 8px; height: 8px; margin: auto; border-radius: 50%; background: #151515; }
.place-photo { width: 38px; height: 38px; box-sizing: border-box; padding: 2px; border: 1px solid #fff;
  border-radius: 9px; background: #111; box-shadow: 0 2px 6px #000b; cursor: pointer; z-index: 2; }
.place-photo.dimmed { opacity: 0.2; }
.place-photo img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 6px; pointer-events: none; }
.maplibregl-canvas { filter: grayscale(1); }
.light-map, .light-map body, .light-map #map { background: #efefef; }
.light-map .maplibregl-canvas { filter: grayscale(1) invert(1); }
.heat-mode .maplibregl-canvas { filter: none; }
.light-map.heat-mode .maplibregl-canvas { filter: invert(1); }
.run-mode .search-pin, .run-mode .place-photo, .run-mode .player-marker { display: none; }
.player-marker { z-index: 3; width: 30px; height: 34px; pointer-events: none; filter: drop-shadow(0 2px 3px #000c); }
.player-marker::before, .player-marker::after { content: ""; position: absolute; background: #101010; inset: 0; clip-path: polygon(50% 3%, 96% 91%, 50% 70%, 4% 91%); }
.player-marker::after { background: #f5f5f5; inset: 4px 5px 5px; }
</style>
</head>
<body>
<div id="map"></div>
<script nonce="mapmine-map">
(() => {
  const send = (type, data) => window.ReactNativeWebView?.postMessage(JSON.stringify({ type, ...data }));
  document.addEventListener("click", event => {
    const link = event.target.closest?.(".maplibregl-ctrl-attrib a");
    if (!link) return;
    event.preventDefault();
    send("attribution", { url: link.href });
  });
  try {
    const map = new maplibregl.Map({
      container: "map", style: ${JSON.stringify(styleUrl)}, center: [85.825, 20.263],
      zoom: 12, maxZoom: 20, maxPitch: 0, attributionControl: false
    });
    let run = false;
    let hasRunRoute = false;
    let explorationMode = "explore";
    let explorationCamera;
    const attribution = new maplibregl.AttributionControl({ compact: true });
    map.addControl(attribution, "top-left");

    function applyExplorationMode() {
      document.documentElement.classList.toggle("heat-mode", !run && explorationMode === "heatmap");
      for (const layer of ["fog", "fog-grid", "frontier", "frontier-dots", "heat", "places", "place-icons", "landmark-icons"]) {
        const show = !run && (layer === "landmark-icons" || (layer === "place-icons" ? explorationMode === "places" :
          layer === "places" ? ["explore", "places"].includes(explorationMode) :
          layer === "heat" ? explorationMode === "heatmap" : explorationMode === "explore"));
        const visibility = show ? "visible" : "none";
        if ((map.getLayoutProperty(layer, "visibility") ?? "visible") !== visibility) {
          map.setLayoutProperty(layer, "visibility", visibility);
        }
      }
    }

    function setRunMode(active) {
      if (run === active) return;
      clearTimeout(hold);
      map.stop();
      if (active) explorationCamera = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
      run = active;
      document.documentElement.classList.toggle("run-mode", active);
      map.removeControl(attribution);
      map.addControl(attribution, active ? "bottom-right" : "top-left");
      applyExplorationMode();
      if (!active) {
        if (hasRunRoute) map.getSource("run-route").setData(collection());
        hasRunRoute = false;
        map.getContainer().style.removeProperty("--run-bottom-inset");
        if (explorationCamera) map.jumpTo({ ...explorationCamera, padding: { top: 0, right: 0, bottom: 0, left: 0 } });
        explorationCamera = undefined;
        updatePhotoOverlap();
      }
    }
    const collection = (features = []) => ({ type: "FeatureCollection", features });
    const feature = (type, coordinates, properties = {}) => ({ type: "Feature", geometry: { type, coordinates }, properties });
    const coords = point => [point.longitude, point.latitude];
    let searchPin;
    let marker, markerFrame, ready = false, hold, startedAt, held = false;
    const timeout = setTimeout(() => { if (!ready) send("error"); }, 20000);
    function viewport() {
      const b = map.getBounds();
      send("viewport", { bounds: {
        west: b.getWest(), east: b.getEast(), south: Math.max(-90, b.getSouth()),
        north: Math.min(90, b.getNorth()), zoom: map.getZoom()
      } });
    }
    function fog(polygons, anchor) {
      const wrap = lng => lng + 360 * Math.round((anchor - lng) / 360);
      const rings = polygons.map(polygon => polygon.map(ring => ring.map(([lng, lat]) => [wrap(lng), lat])));
      const shell = [[anchor-180,-85.05],[anchor+180,-85.05],[anchor+180,85.05],[anchor-180,85.05],[anchor-180,-85.05]];
      const inner = rings.flatMap(polygon => polygon.slice(1)).map(ring => feature("Polygon", [ring]));
      map.getSource("fog").setData(collection([feature("Polygon", [shell, ...rings.map(polygon => polygon[0])]), ...inner]));
      map.getSource("frontier").setData(collection(rings.flatMap(polygon => polygon.map(ring => feature("LineString", ring)))));
    }
    function runRoute(legs, fit, overlay, focus) {
      const bounds = new maplibregl.LngLatBounds();
      const centerLongitude = map.getCenter().lng;
      let longitude;
      let endpoint;
      const features = legs.filter(leg => leg.length).map(leg => {
        const points = leg.map(point => {
          const anchor = longitude ?? centerLongitude;
          longitude = point.longitude + 360 * Math.round((anchor - point.longitude) / 360);
          const coordinate = [longitude, Math.max(-85.05, Math.min(85.05, point.latitude))];
          bounds.extend(coordinate);
          endpoint = coordinate;
          return coordinate;
        });
        return points.length === 1 ? feature("Point", points[0]) : feature("LineString", points);
      });
      if (endpoint) features.push(feature("Point", endpoint, { endpoint: true }));
      if (hasRunRoute || features.length) map.getSource("run-route").setData(collection(features));
      hasRunRoute = features.length > 0;
      const container = map.getContainer();
      if (overlay) container.style.setProperty("--run-bottom-inset", overlay.bottom + "px");
      if (!fit || (!endpoint && !focus)) return;

      const height = container.clientHeight;
      const desiredPadding = Math.min(48, Math.floor(Math.min(container.clientWidth, height) / 5));
      const top = overlay?.top ?? 0;
      const bottom = overlay?.bottom ?? 0;
      const verticalScale = Math.min(1, Math.max(0, height - 32) / Math.max(1, top + bottom + desiredPadding * 2));
      const padding = {
        top: Math.floor((top + desiredPadding) * verticalScale),
        bottom: Math.floor((bottom + desiredPadding) * verticalScale),
        left: desiredPadding, right: desiredPadding
      };
      if (!endpoint || (bounds.getWest() === bounds.getEast() && bounds.getSouth() === bounds.getNorth())) {
        const center = endpoint ?? [
          focus.longitude + 360 * Math.round((centerLongitude - focus.longitude) / 360),
          Math.max(-85.05, Math.min(85.05, focus.latitude))
        ];
        map.easeTo({ center, offset: [0, (padding.top - padding.bottom) / 2], zoom: 17, duration: 350 });
      } else {
        map.fitBounds(bounds, { padding, maxZoom: 17, duration: 350, linear: true });
      }
    }
    function location(point, heading, follow) {
      cancelAnimationFrame(markerFrame);
      if (!point) { marker?.remove(); marker = undefined; updatePhotoOverlap(); return; }
      const [lng, lat] = coords(point);
      const hasHeading = typeof heading === "number" && Number.isFinite(heading) && heading >= 0;
      if (!marker) {
        const element = document.createElement("div");
        element.className = "player-marker";
        marker = new maplibregl.Marker({ element, rotationAlignment: "map" })
          .setLngLat([lng, lat]).setRotation(hasHeading ? heading : 0).addTo(map);
      } else {
        const old = marker.getLngLat();
        const delta = (lng - old.lng + 540) % 360 - 180;
        const rotation = marker.getRotation();
        const turn = hasHeading ? ((heading - rotation) % 360 + 540) % 360 - 180 : 0;
        const destination = map.project([old.lng + delta, lat]);
        const origin = map.project(old);
        if (Math.hypot(destination.x - origin.x, destination.y - origin.y) < 1 && Math.abs(turn) < 2) {
          // Track the latest coordinate without requesting a frame for subpixel movement.
          if (delta || lat !== old.lat || turn) marker.setLngLat([old.lng + delta, lat]).setRotation(rotation + turn);
        } else {
          const start = performance.now();
          const animate = now => {
            const t = Math.min(1, (now - start) / 550);
            const ease = t * t * (3 - 2 * t);
            marker.setLngLat([old.lng + delta * ease, old.lat + (lat - old.lat) * ease])
              .setRotation(rotation + turn * ease);
            updatePhotoOverlap();
            if (t < 1) markerFrame = requestAnimationFrame(animate);
          };
          markerFrame = requestAnimationFrame(animate);
        }
      }
      updatePhotoOverlap();
      if (follow) {
        const center = map.getCenter();
        const target = [lng + 360 * Math.round((center.lng - lng) / 360), lat];
        const from = map.project(center);
        const to = map.project(target);
        if (Math.hypot(from.x - to.x, from.y - to.y) >= 6) map.easeTo({ center: target, duration: 650 });
      }
    }
    function iconImage(name, uri) {
      const image = new Image();
      image.onload = () => { if (!map.hasImage(name)) map.addImage(name, image, { pixelRatio: 2 }); };
      image.src = uri;
    }
    const placePhotos = new Map();
    let landmarkPoints = [];
    let photoFrame, landmarkFrame;
    function updatePhotoOverlap() {
      if (run || !placePhotos.size || photoFrame !== undefined) return;
      photoFrame = requestAnimationFrame(() => {
        photoFrame = undefined;
        if (run) return;
        const player = marker?.getLngLat();
        const screen = player && map.project(player);
        for (const { marker: photo, element } of placePhotos.values()) {
          if (element.hidden) continue;
          if (!player) { element.classList.remove("dimmed"); continue; }
          const { lng, lat } = photo.getLngLat();
          const point = map.project({ lng: lng + 360 * Math.round((player.lng - lng) / 360), lat });
          element.classList.toggle("dimmed", Math.abs(screen.x - point.x) < 35 && Math.abs(screen.y - (point.y - 8)) < 36);
        }
      });
    }
    function renderLandmarks() {
      if (landmarkFrame !== undefined) return;
      landmarkFrame = requestAnimationFrame(() => {
        landmarkFrame = undefined;
        const visiblePhotos = Array.from(placePhotos.values()).filter(entry => !entry.element.hidden);
        const covered = point => !point.discovered && visiblePhotos.some(({ point: photo }) =>
          Math.abs(point.latitude - photo.latitude) < 0.00032 &&
          Math.abs((point.longitude - photo.longitude + 540) % 360 - 180) < 0.00032);
        map.getSource("landmarks").setData(collection(landmarkPoints.filter(point => !covered(point)).map(point =>
          feature("Point", coords(point), { id: point.id, icon: point.discovered ? "landmark-found" : "landmark-mystery" }))));
      });
    }
    function showPlacePhoto(photo) {
      const previous = placePhotos.get(photo.id);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "place-photo";
      button.setAttribute("aria-label", "Open " + photo.name);
      button.addEventListener("click", event => {
        event.stopPropagation();
        send("place", { id: photo.id });
      });
      const image = document.createElement("img");
      image.alt = "";
      image.draggable = false;
      image.onload = () => {
        if (placePhotos.get(photo.id)?.element !== button) return;
        button.hidden = false;
        updatePhotoOverlap();
        renderLandmarks();
      };
      image.onerror = () => {
        if (placePhotos.get(photo.id)?.element !== button) return;
        placePhotos.get(photo.id).marker.remove();
        placePhotos.delete(photo.id);
        renderLandmarks();
      };
      button.hidden = true;
      button.appendChild(image);
      previous?.marker.remove();
      const pin = new maplibregl.Marker({ element: button, offset: [0, -8] }).setLngLat(coords(photo)).addTo(map);
      placePhotos.set(photo.id, { marker: pin, point: photo, element: button });
      image.src = "data:image/jpeg;base64," + photo.jpeg;
    }
    function landmarkBadge(path, ink, border) {
      return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 28 28">' +
        '<circle cx="14" cy="14" r="12" fill="#1c1c1c" stroke="' + border + '" stroke-width="1.4"/>' +
        '<path d="' + path + '" fill="none" stroke="' + ink + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    }
    // The light basemap is inverted by CSS. Pre-invert just the ramp so
    // the same density always reads yellow, orange, then red.
    let lightHeat = false;
    function heatRamp() {
      const color = (r, g, b, alpha) => "rgba(" +
        (lightHeat ? [255-r, 255-g, 255-b] : [r, g, b]).join(",") + "," + alpha + ")";
      return ["interpolate", ["linear"], ["heatmap-density"],
        0, color(255, 225, 55, 0), 0.045, color(255, 225, 55, 0.24),
        0.15, color(255, 218, 35, 0.62), 0.32, color(255, 157, 12, 0.78),
        0.54, color(255, 87, 8, 0.86), 0.78, color(248, 35, 12, 0.91),
        1, color(213, 8, 24, 0.95)];
    }
    function heatTheme(light) {
      if (lightHeat === light) return;
      lightHeat = light;
      if (ready) map.setPaintProperty("heat", "heatmap-color", heatRamp());
    }
    function drawHeat(points, metric) {
      const scale = 512 * 2 ** map.getZoom() / 360;
      const features = [];
      const weights = points.map(point => {
        const value = point[metric];
        if (!(value > 0)) return 0;
        return Math.min(1, 0.15 + 0.85 * Math.log1p(value) / Math.log1p(metric === "seconds" ? 600 : 120));
      });
      points.forEach((point, i) => {
        const weight = weights[i];
        if (!weight) return;
        features.push(feature("Point", coords(point), { weight }));
        for (const index of point.neighbors || []) {
          const other = points[index];
          if (!weights[index]) continue;
          const dx = (other.longitude - point.longitude + 540) % 360 - 180;
          const dy = other.latitude - point.latitude;
          const pixels = scale * Math.hypot(dx, dy / Math.max(0.08, Math.cos(point.latitude * Math.PI / 180)));
          const steps = Math.min(128, Math.ceil(pixels / 24));
          for (let k = 1; k < steps; k++) {
            const t = k / steps;
            features.push(feature("Point", [(point.longitude + t * dx + 540) % 360 - 180,
              point.latitude + dy * t], { weight: weight + (weights[index] - weight) * t }));
          }
        }
      });
      map.getSource("heat").setData(collection(features));
    }
    window.mapmine = { heatTheme, receive(commands) {
      if (!ready) return;
      commands.forEach(command => {
        switch (command.type) {
          case "searchPin": {
            searchPin?.remove();
            searchPin = undefined;
            if (!command.point) break;
            const button = document.createElement("button");
            button.type = "button";
            button.className = "search-pin";
            button.setAttribute("aria-label", "Save this pin");
            button.addEventListener("click", event => { event.stopPropagation(); send("searchPin"); });
            searchPin = new maplibregl.Marker({ element: button, anchor: "bottom" })
              .setLngLat(coords(command.point)).addTo(map);
            break;
          }
          case "north": map.easeTo({ bearing: 0, duration: 400 }); break;
          case "center": map.flyTo({ center: coords(command.point), zoom: command.zoom ?? map.getZoom(), essential: false }); break;
          case "location": location(command.point, command.heading, command.follow); break;
          case "fog": fog(command.polygons, command.anchor); break;
          case "runMode": setRunMode(command.active); break;
          case "runRoute": if (run) runRoute(command.legs, command.fit, command.overlay, command.focus); break;
          case "heat":
            drawHeat(command.points, command.metric);
            break;
          case "places":
            map.getSource("places").setData(collection(command.places.map(place =>
              feature("Point", coords(place), { id: place.id, icon: "place-" + place.icon }))));
            break;
          case "placeGlyphs":
            for (const [name, uri] of Object.entries(command.images)) {
              iconImage("place-" + name, uri);
            }
            break;
          case "placePhoto":
            showPlacePhoto(command.photo);
            break;
          case "visiblePlacePhotos": {
            let removed = false;
            for (const [id, entry] of placePhotos) {
              if (command.ids.includes(id)) continue;
              entry.marker.remove();
              placePhotos.delete(id);
              removed = true;
            }
            if (removed) renderLandmarks();
            break;
          }
          case "landmarks":
            landmarkPoints = command.points;
            renderLandmarks();
            break;
          case "mode":
            explorationMode = command.mode;
            applyExplorationMode();
            break;
        }
      });
    }};
    map.on("error", () => { if (!ready && !map.isStyleLoaded()) send("error"); });
    map.once("load", () => {
      clearTimeout(timeout);
      for (const layer of map.getStyle().layers) {
        const id = layer.id.toLowerCase();
        if (layer.type !== "line" || !/road|street|highway|motorway|transportation/.test(id)) continue;
        const color = /casing|outline/.test(id) ? "#292929" : /motorway|highway/.test(id) ? "#D0D0D0" :
          /primary|major/.test(id) ? "#AAAAAA" : /secondary/.test(id) ? "#909090" :
          /minor|service/.test(id) ? "#555555" : "#777777";
        map.setPaintProperty(layer.id, "line-color", color);
      }
      {
        map.addSource("run-route", { type: "geojson", data: collection() });
        const layout = { "line-cap": "round", "line-join": "round" };
        map.addLayer({ id: "run-route-outline", type: "line", source: "run-route", layout,
          paint: { "line-color": "#121212", "line-width": 5.5, "line-blur": 1.2, "line-opacity": 0.8 } });
        map.addLayer({ id: "run-route-line", type: "line", source: "run-route", layout,
          paint: { "line-color": "#D8D8D8", "line-width": 3.5, "line-blur": 0.4 } });
        map.addLayer({ id: "run-route-point", type: "circle", source: "run-route",
          filter: ["all", ["==", ["geometry-type"], "Point"], ["!", ["has", "endpoint"]]],
          paint: { "circle-radius": 4, "circle-color": "#D8D8D8", "circle-stroke-color": "#161616", "circle-stroke-width": 1.5 } });
        map.addLayer({ id: "run-route-endpoint", type: "circle", source: "run-route", filter: ["has", "endpoint"],
          paint: { "circle-radius": 5, "circle-color": "#161616", "circle-stroke-color": "#D8D8D8", "circle-stroke-width": 2 } });
      }
      for (const name of ["fog", "frontier", "heat", "places", "landmarks"]) {
        map.addSource(name, { type: "geojson", data: collection() });
      }
      map.addLayer({ id: "fog", type: "fill", source: "fog", paint: { "fill-color": "#070707", "fill-opacity": 0.84, "fill-antialias": false } });
      const gridWidth = 32;
      const gridHeight = 64;
      const gridPixels = new Uint8Array(gridWidth * gridHeight * 4);
      // Alternate half-width offsets so the hexagon edges meet across the tile seams.
      for (let y = 0; y < gridHeight; y++) {
        const halfWidth = gridWidth / 2;
        const row = (y + 0.5) % (gridHeight / 2);
        const slopeHeight = gridHeight / 6;
        const spread = Math.min(1, Math.max(0, row / slopeHeight - 1)) * halfWidth;
        const center = y < gridHeight / 2 ? halfWidth : gridWidth;
        const edges = [(center - spread) % gridWidth, (center + spread) % gridWidth];
        for (let x = 0; x < gridWidth; x++) {
          const distance = Math.min(...edges.map(edge => {
            const delta = Math.abs(x + 0.5 - edge);
            return Math.min(delta, gridWidth - delta);
          }));
          const alpha = Math.round(36 * Math.max(0, 1 - distance));
          if (alpha) gridPixels.set([100, 100, 100, alpha], (y * gridWidth + x) * 4);
        }
      }
      map.addImage("fog-grid-tile", { width: gridWidth, height: gridHeight, data: gridPixels });
      map.addLayer({ id: "fog-grid", type: "fill", source: "fog", minzoom: 10,
        paint: { "fill-pattern": "fog-grid-tile", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 10, 0, 13, 1],
          "fill-antialias": false } });
      map.addLayer({ id: "frontier", type: "line", source: "frontier", paint: {
        "line-color": "#101010", "line-opacity": 0.75, "line-width": 7, "line-blur": 5
      } });
      map.addLayer({ id: "frontier-dots", type: "line", source: "frontier", layout: { "line-cap": "round" }, paint: {
        "line-color": "#eeeeee", "line-opacity": 0.9, "line-width": 2, "line-dasharray": [0.15, 2.2]
      } });
      map.addLayer({ id: "heat", type: "heatmap", source: "heat", layout: { visibility: "none" }, paint: {
        "heatmap-weight": ["get", "weight"],
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 6, 0.35, 11, 0.85, 14, 1.55, 17, 1.35, 20, 1],
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 4, 16, 11, 29, 14, 46, 17, 68, 20, 94],
        "heatmap-color": heatRamp()
      } });
      map.addLayer({ id: "places", type: "circle", source: "places", paint: {
        "circle-radius": 6, "circle-color": "#f5f5f5", "circle-stroke-color": "#101010", "circle-stroke-width": 3
      } });
      map.addLayer({ id: "place-icons", type: "symbol", source: "places", layout: {
        visibility: "none", "icon-image": ["get", "icon"]
      } });
      iconImage("landmark-mystery", landmarkBadge("M10.5 10.5a3.5 3.5 0 1 1 5.8 2.6c-1.4 1.2-2.3 1.5-2.3 3.3m0 3.6h.01", "#f5f5f5", "#a0a0a0"));
      iconImage("landmark-found", landmarkBadge("m9 14 3.3 3.4 6.7-7", "#ffffff", "#d0d0d0"));
      map.addLayer({ id: "landmark-icons", type: "symbol", source: "landmarks", minzoom: ${landmarkMarkerZoom}, layout: {
        "icon-image": ["get", "icon"], "icon-padding": 4
      } });
      fog([], 0);
      ready = true;
      send("ready");
      viewport();
    });
    map.on("movestart", event => { if (event.originalEvent) send("gesture"); });
    map.on("zoom", updatePhotoOverlap);
    map.on("rotate", updatePhotoOverlap);
    map.on("moveend", () => { if (ready && !run) viewport(); });
    const canvas = map.getCanvas();
    canvas.addEventListener("pointerdown", event => {
      if (run) return;
      if (!event.isPrimary) { clearTimeout(hold); return; }
      held = false;
      startedAt = [event.clientX, event.clientY];
      hold = setTimeout(() => {
        const box = canvas.getBoundingClientRect();
        const point = map.unproject([startedAt[0] - box.left, startedAt[1] - box.top]).wrap();
        held = true;
        send("hold", { point: { latitude: point.lat, longitude: point.lng } });
      }, 600);
    });
    canvas.addEventListener("pointermove", event => {
      if (startedAt && Math.hypot(event.clientX - startedAt[0], event.clientY - startedAt[1]) > 9) clearTimeout(hold);
    });
    for (const name of ["pointerup", "pointercancel", "pointerleave"]) {
      canvas.addEventListener(name, () => { clearTimeout(hold); startedAt = undefined; });
    }
    canvas.addEventListener("contextmenu", event => event.preventDefault());
    map.on("click", event => {
      if (run || !ready || held) return;
      const [landmark] = map.queryRenderedFeatures(event.point, { layers: ["landmark-icons"] });
      if (landmark) { send("landmark", { id: landmark.properties.id }); return; }
      const [place] = map.queryRenderedFeatures(event.point, { layers: ["place-icons", "places"] });
      if (place) send("place", { id: place.properties.id });
    });
  } catch { send("error"); }
})();
</script>
</body>
</html>`;

