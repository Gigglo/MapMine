import { corners } from "../theme/corners";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  interpolate, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { usePullToRefresh } from "../components/ui/usePullToRefresh";
import { Award, RefreshCw, Landmark as LandmarkIcon } from "lucide-react-native";
import IconButton from "../components/ui/IconButton";
import SegmentedControl from "../components/ui/SegmentedControl";
import { Surface } from "../components/ui/Surface";
import Panel from "../components/ui/Panel";
import { Button, Chips, useStyles, tap } from "../components/ui/primitives";
import { enterLift, enterPop, exitDrop } from "../components/ui/motion";
import type { Bounds, Mode, Place, Range } from "../database/repository";
import BadgeImage from "../features/achievements/BadgeImage";
import { milestones } from "../features/achievements/milestones";
import { eggForPoint, interfaceEggs } from "../features/easterEggs/catalog";
import { discoverEgg } from "../features/easterEggs/discovery";
import { useEggClicks } from "../features/easterEggs/useEggClicks";
import type { Point } from "../features/exploration/engine";
import { exploreDockHeight } from "../features/exploration/ExploreMenu";
import ExploreSummary from "../features/exploration/ExploreSummary";
import { simulatedCells, walkingRoute } from "../features/exploration/simulation";
import LandmarkCelebration from "../features/landmarks/LandmarkCelebration";
import { findLandmark, type Landmark } from "../features/landmarks/catalog";
import { findIndiaLandmark } from "../features/landmarks/indiaCatalog";
import type { MapCommand, MapEvent } from "../features/map/mapBridge";
import MapControls from "../features/map/MapControls";
import MapSearch from "../features/map/MapSearch";
import MapView, { type MapHandle } from "../features/map/MapView";
import MapData from "../features/map/MapData";
import PlacePanel, { type PlaceSelection } from "../features/places/PlacePanel";
import BrandImage from "../features/profile/BrandImage";
import { useBrandLogo } from "../features/profile/branding";
import { enableTracking, report, statusText, updatePreferences, useSession } from "../store/session";
import RunOverlay from "./RunScreen";
import { useColors, themedStyles } from "../theme/useTheme";

const modes: { value: Mode; label: string; description: string }[] = [
  { value: "explore", label: "Explore", description: "Reveal new territory as you travel" },
  { value: "normal", label: "Normal", description: "Full monochrome vector map" },
  { value: "heatmap", label: "Heatmap", description: "See where you spend time and travel" },
  { value: "places", label: "Places", description: "Find your saved locations" },
];
const ranges: Range[] = ["Today", "Week", "Month", "All time"];
const heatMetrics = ["Time spent", "Travel density"] as const;

export default function ExploreScreen() {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const reduceMotion = useReducedMotion();
  const { top, bottom } = useSafeAreaInsets();
  const { source: logo } = useBrandLogo();
  const map = useRef<MapHandle>(null);
  const runAutoFit = useRef(true);
  const [runMode, setRunMode] = useState(false);
  const [historyEntry, setHistoryEntry] = useState<string>();
  const { mode: entryMode, history } = useLocalSearchParams<{ mode?: string; history?: string }>();
  const didCenter = useRef(false);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState(false);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [mapMoving, setMapMoving] = useState(false);
  const focused = useIsFocused();
  const follow = useSession(state => state.following);
  const [sheet, setSheet] = useState(-1);
  const drawerIndex = useSharedValue(-1);
  const [hudHidden, setHudHidden] = useState(false);
  const [panel, setPanel] = useState<"layers" | null>(null);
  const countCompassClick = useEggClicks(interfaceEggs.compass, 6);
  const [searchPin, setSearchPin] = useState<Point | null>(null);
  const [selection, setSelection] = useState<PlaceSelection | null>(null);
  const [landmark, setLandmark] = useState<Landmark | null>(null);
  const [range, setRange] = useState<Range>("Week");
  const [heatMetric, setHeatMetric] = useState<(typeof heatMetrics)[number]>("Time spent");
  const [preview, setPreview] = useState<string[] | null>(null);
  const [previewPoint, setPreviewPoint] = useState<Point | null>(null);
  const [previewRoute, setPreviewRoute] = useState<Point[] | null>(null);
  const status = useSession(state => state.status);
  const { refreshing, onRefresh } = usePullToRefresh();
  const canFollow = useSession(state => panel === "layers" && state.fix !== null);
  const places = useSession(state => state.places);
  const target = useSession(state => state.target);
  const mode = useSession(state => state.preferences.mode);
  const tracking = useSession(state => state.preferences.tracking);
  const award = useSession(state => state.award);
  const earnedMilestone = milestones.find(item => item.id === award?.id);
  const recentLandmark = useSession(state => state.recentLandmark);
  const landmarkUnlocked = useSession(state => landmark ? state.unlockedLandmarks[landmark.id] : undefined);
  const [indiaUnlock, setIndiaUnlock] = useState<{ id: string; name: string } | null>(null);
  const unlockedName = recentLandmark ? findLandmark(recentLandmark.id)?.name ??
    (indiaUnlock?.id === recentLandmark.id ? indiaUnlock.name : "Landmark discovered") : undefined;

  const hudCollapse = useDerivedValue(() => reduceMotion ? Number(drawerIndex.get() > -0.6) :
    interpolate(drawerIndex.get(), [-1, -0.2], [0, 1], "clamp"));
  const toolbarMotion = useAnimatedStyle(() => {
    const progress = hudCollapse.get();
    return { transform: [{ translateY: -(top + 136) * progress }, { scale: 1 - 0.05 * progress }] };
  });
  const controlsMotion = useAnimatedStyle(() => {
    const progress = hudCollapse.get();
    return { transform: [{ translateX: 76 * progress }, { scale: 1 - 0.12 * progress }] };
  });

  const syncHudVisibility = useCallback((hidden: boolean) => {
    setHudHidden(hidden);
    if (hidden) Keyboard.dismiss();
  }, []);
  useAnimatedReaction(() => drawerIndex.get() > -0.9, (hidden, previous) => {
    if (hidden !== previous) scheduleOnRN(syncHudVisibility, hidden);
  });

  useEffect(() => {
    if (!previewRoute) return;
    let step = 1;
    const timer = setInterval(() => {
      setPreview(simulatedCells(previewRoute.slice(0, step + 1)));
      setPreviewPoint(previewRoute[step]);
      step++;
      if (step >= previewRoute.length) clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, [previewRoute]);

  useEffect(() => {
    if (!award) return;
    if (!recentLandmark) tap();
    const timer = setTimeout(() => useSession.setState({ award: null }), 4500);
    return () => clearTimeout(timer);
  }, [award, recentLandmark]);

  useEffect(() => {
    if (!recentLandmark) return;
    let active = true;
    if (recentLandmark.id.startsWith("india-")) void findIndiaLandmark(recentLandmark.id).then(entry => {
      if (active && entry) setIndiaUnlock({ id: entry.id, name: entry.name });
    }).catch(report);
    tap();
    const timer = setTimeout(() => useSession.setState({ recentLandmark: null, award: null }), 4700);
    return () => { active = false; clearTimeout(timer); };
  }, [recentLandmark]);

  const startRun = useCallback((entry?: string) => {
    Keyboard.dismiss();
    runAutoFit.current = true;
    setSheet(-1);
    setMapMoving(false);
    setHistoryEntry(entry);
    setRunMode(true);
  }, []);

  const exitRun = useCallback(() => {
    drawerIndex.set(-1);
    setHudHidden(false);
    setRunMode(false);
  }, [drawerIndex]);

  const retryMap = useCallback(() => {
    setReady(false);
    setFailure(false);
    map.current?.reload();
  }, []);

  useEffect(() => {
    if (entryMode !== "run") return;
    const frame = requestAnimationFrame(() => {
      startRun(history || undefined);
      router.setParams({ mode: "", history: "" });
    });
    return () => cancelAnimationFrame(frame);
  }, [entryMode, history, startRun]);

  useEffect(() => {
    if (ready && !runMode) map.current?.send({ type: "runMode", active: false });
  }, [ready, runMode]);

  const handleEvent = useCallback((event: MapEvent) => {
    switch (event.type) {
      case "ready": setReady(true); setFailure(false); setMapMoving(false); break;
      case "error": setReady(false); setFailure(true); break;
      case "gesture":
        if (runMode) { runAutoFit.current = false; break; }
        Keyboard.dismiss();
        didCenter.current = true;
        setMapMoving(true);
        if (useSession.getState().following) useSession.setState({ following: false });
        break;
      case "viewport":
        if (!runMode) { setBounds(event.bounds); setMapMoving(false); }
        break;
      case "searchPin": {
        if (searchPin) { tap(); setSelection({ point: searchPin }); }
        break;
      }
      case "hold": setSelection({ point: event.point }); break;
      case "attribution": void Linking.openURL(event.url).catch(report); break;
      case "landmark": {
        const entry = findLandmark(event.id);
        if (entry) { tap(); setLandmark(entry); }
        else void findIndiaLandmark(event.id).then(local => {
          if (local) { tap(); setLandmark(local); }
        }).catch(report);
        break;
      }
      case "place": {
        const place = useSession.getState().places.find(item => item.id === event.id);
        if (place) setSelection({ point: place, place });
        break;
      }
    }
  }, [runMode, searchPin]);

  useEffect(() => {
    if (ready) map.current?.send({ type: "searchPin", point: searchPin });
  }, [ready, searchPin]);

  useEffect(() => {
    if (!ready || runMode || !focused) return;
    function syncLocation({ fix, following, target }: ReturnType<typeof useSession.getState>) {
      const current = previewPoint ?? fix;
      const point = current ? { latitude: current.latitude, longitude: current.longitude } : null;
      const marker: MapCommand = { type: "location", point, heading: previewPoint ? null : fix?.heading ?? null, follow: following };
      if (point && !previewPoint && !didCenter.current && !target) {
        didCenter.current = true;
        map.current?.send(marker, { type: "center", point, zoom: 16 });
      } else {
        map.current?.send(marker);
      }
    }
    syncLocation(useSession.getState());
    return useSession.subscribe((state, previous) => {
      if (state.following !== previous.following || (!previewPoint && state.fix !== previous.fix)) syncLocation(state);
    });
  }, [ready, runMode, focused, previewPoint]);

  useEffect(() => {
    if (!ready || !target || runMode || !focused) return;
    didCenter.current = true;
    map.current?.send({ type: "center", point: target, zoom: 16 });
    useSession.setState({ target: null });
  }, [ready, runMode, focused, target]);

  const requestLocation = useCallback(() => {
    if (status === "blocked" || status === "off") void Linking.openSettings().catch(report);
    else void enableTracking().catch(report);
  }, [status]);

  const toggleTracking = useCallback(() => {
    if (tracking && ["live", "searching", "weak", "checking"].includes(status)) {
      void updatePreferences({ tracking: 0 }).catch(report);
    } else requestLocation();
  }, [tracking, status, requestLocation]);

  const saveCurrentLocation = useCallback(() => {
    const current = useSession.getState().fix;
    if (current) setSelection({ point: current });
  }, []);

  function locate() {
    const { fix } = useSession.getState();
    if (fix) map.current?.send({ type: "center", point: fix, zoom: 16 });
    else requestLocation();
  }

  const showPlace = useCallback((place: Place) => {
    didCenter.current = true;
    useSession.setState({ following: false, target: { latitude: place.latitude, longitude: place.longitude } });
    setPanel(null);
    setSelection(null);
    if (mode === "heatmap" || mode === "normal") void updatePreferences({ mode: "places" }).catch(report);
  }, [mode]);

  const showLandmark = useCallback((entry: Landmark) => {
    useSession.setState({ target: { latitude: entry.latitude, longitude: entry.longitude }, following: false });
  }, []);

  const showPoint = useCallback((point: Point) => {
    setSearchPin(point);
    const egg = eggForPoint(point);
    if (egg) void discoverEgg(egg);
    useSession.setState({ target: point, following: false });
  }, []);
  return <View style={local.root}>
    <View style={StyleSheet.absoluteFill}><MapView ref={map} onEvent={handleEvent} /></View>
    <MapData map={map} ready={ready} bounds={bounds} range={range} metric={heatMetric === "Time spent" ? "seconds" : "samples"}
      preview={preview} exploring={focused && !runMode && !mapMoving} />
    {!runMode && <>
      <Animated.View style={[local.top, { top: top + 12 }, toolbarMotion]}
        pointerEvents={hudHidden ? "none" : "box-none"} accessibilityElementsHidden={hudHidden}
        importantForAccessibility={hudHidden ? "no-hide-descendants" : "auto"}>
        <View style={local.toolbar}>
          <MapSearch places={places} onPlace={showPlace} onLandmark={showLandmark} onPoint={showPoint} />
          <IconButton label="Open profile" size={48} onPress={() => { Keyboard.dismiss(); router.push("/profile"); }}><BrandImage source={logo} style={local.profileLogo} /></IconButton>
        </View>
        {preview ? <Surface style={local.status}><Text style={styles.secondary}>Simulation</Text></Surface> :
          status !== "live" && <Pressable accessibilityRole="button" onPress={requestLocation} hitSlop={{ top: 6, bottom: 8 }} style={local.status}>
            <View style={local.statusDot} /><Text style={styles.secondary}>{statusText[status]}</Text>
          </Pressable>}
      </Animated.View>
      <Animated.View style={[local.controls, { top: top + 77 }, controlsMotion]}
        pointerEvents={hudHidden ? "none" : "box-none"} accessibilityElementsHidden={hudHidden}
        importantForAccessibility={hudHidden ? "no-hide-descendants" : "auto"}>
        <MapControls onReset={() => { map.current?.send({ type: "north" }); countCompassClick(); }}
          onLayers={() => { Keyboard.dismiss(); setPanel("layers"); }} onLocate={locate} following={follow}
          onRun={startRun}
          onFollow={() => { if (useSession.getState().fix) useSession.setState({ following: !follow }); else requestLocation(); }} />
      </Animated.View>
    </>}
    {!runMode && failure && <Surface style={local.error}>
      <Text style={styles.text}>The vector map couldn’t load.</Text>
      <Button label="Retry map" onPress={retryMap} />
    </Surface>}
    {!runMode && <ExploreSummary position={sheet} animatedIndex={drawerIndex} onChange={setSheet} onTrack={toggleTracking}
      onSave={saveCurrentLocation} onRun={startRun} />}
    <RunOverlay active={runMode} map={map} mapStatus={failure ? "error" : ready ? "ready" : "loading"}
      autoFit={runAutoFit} historyEntry={historyEntry} onRetry={retryMap} onExit={exitRun} />
    {!runMode && (unlockedName || (award && sheet === -1)) && <Animated.View pointerEvents="none"
      entering={reduceMotion ? undefined : enterPop} exiting={reduceMotion ? undefined : exitDrop}
      style={[local.awardPosition, { bottom: Math.max(bottom, 10) + exploreDockHeight + 16 }]}>
      <Surface accessibilityLiveRegion="polite" style={local.award}>
        {recentLandmark && <LandmarkCelebration key={recentLandmark.id + recentLandmark.timestamp} />}
        {unlockedName ? <LandmarkIcon size={22} color={colors.text} /> : earnedMilestone ?
          <BadgeImage key={earnedMilestone.id} id={earnedMilestone.id} size={34} /> : <Award size={22} color={colors.text} />}
        <View style={local.awardText}><Text style={styles.text} numberOfLines={2}>{unlockedName ?? earnedMilestone?.name}</Text>
          <Text style={styles.secondary}>{unlockedName ? "Location unlocked" : `Achievement unlocked · +${award?.xp} XP`}</Text></View>
      </Surface>
    </Animated.View>}
    {panel === "layers" && <Panel title="Map layers" onClose={() => setPanel(null)}>
      {modes.map(item => <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: mode === item.value }}
        style={[local.result, mode === item.value && local.selected]} onPress={() => { tap(); void updatePreferences({ mode: item.value }).catch(report); }}>
        <View style={styles.flex}><Text style={styles.text}>{item.label}</Text><Text style={styles.secondary}>{item.description}</Text></View>
        {mode === item.value ? <View style={local.brandDot} /> : null}
      </Pressable>)}
      {mode === "heatmap" && <>
        <Chips items={ranges} selected={range} onChange={setRange} />
        <SegmentedControl items={heatMetrics} selected={heatMetric} onChange={setHeatMetric} />
      </>}
      <Button label={refreshing ? "Refreshing..." : "Refresh map"} icon={RefreshCw} disabled={refreshing}
        onPress={() => void onRefresh()} />
      <Button label={follow ? "Turn off follow mode" : "Follow my location"} disabled={!canFollow}
        onPress={() => useSession.setState({ following: !follow })} />
      {__DEV__ && <Button label={preview ? "End simulated walk" : "Preview a simulated walk"} onPress={() => {
        if (preview) { setPreviewRoute(null); setPreview(null); setPreviewPoint(null); setPanel(null); return; }
        const origin = useSession.getState().fix ?? { latitude: bounds ? (bounds.south + bounds.north) / 2 : 20.2961,
          longitude: bounds ? (((bounds.west + bounds.east) / 2 + 180) % 360 + 360) % 360 - 180 : 85.8245 };
        const route = walkingRoute(origin);
        setPreview(simulatedCells(route.slice(0, 1)));
        setPreviewPoint(route[0]);
        setPreviewRoute(route);
        didCenter.current = true;
        useSession.setState({ following: false });
        map.current?.send({ type: "center", point: route[20], zoom: 16 });
        setPanel(null);
      }} />}
    </Panel>}
    {!runMode && searchPin && sheet === -1 && !selection && <Animated.View entering={reduceMotion ? undefined : enterLift}
      style={[local.pinActions, { bottom: Math.max(bottom, 10) + exploreDockHeight + 16 }]}>
      <Button label="Save pin" kind="primary" onPress={() => setSelection({ point: searchPin })} />
      <Button label="Clear" onPress={() => setSearchPin(null)} />
    </Animated.View>}
    {selection && <PlacePanel selection={selection} onClose={() => setSelection(null)} onMap={showPlace}
      onSaved={() => { if (selection.point === searchPin) setSearchPin(null); }} />}
    {landmark && <Panel title={landmarkUnlocked ? landmark.name : "Undiscovered landmark"} onClose={() => setLandmark(null)}>
      <Text style={styles.secondary}>{landmark.category}</Text>
      <Text style={styles.text}>{landmarkUnlocked ? `Discovered on ${new Date(landmarkUnlocked).toLocaleDateString()}` :
        "Visit in person with tracking on and stay nearby for about 24 seconds to unlock this location."}</Text>
      {landmark.id.startsWith("unesco-") && <Text accessibilityRole="link" style={styles.secondary}
        onPress={() => void Linking.openURL("https://data.unesco.org/explore/dataset/whc001/").catch(report)}>
        UNESCO World Heritage List · CC BY-SA 4.0
      </Text>}
      {landmark.id.startsWith("india-") && <Text accessibilityRole="link" style={styles.secondary}
        onPress={() => void Linking.openURL("https://www.geonames.org/").catch(report)}>GeoNames · CC BY 4.0</Text>}
      <Button label="Show on map" onPress={() => {
        didCenter.current = true;
        useSession.setState({ following: false });
        map.current?.send({ type: "center", point: { latitude: landmark.latitude, longitude: landmark.longitude }, zoom: 16 });
        setLandmark(null);
      }} />
    </Panel>}
  </View>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  pinActions: { position: "absolute", alignSelf: "center", flexDirection: "row", gap: 8, zIndex: 6 },
  root: { flex: 1, backgroundColor: colors.background },
  top: { position: "absolute", left: 16, right: 16, gap: 7, alignItems: "flex-start", zIndex: 6 },
  brandDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.text },
  toolbar: { flexDirection: "row", alignSelf: "stretch", alignItems: "flex-start", gap: 8, zIndex: 2 },
  profileLogo: { width: 38, height: 38, borderRadius: corners.control },
  status: { backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 11, paddingVertical: 5,
    overflow: "hidden", borderRadius: corners.surface, minHeight: 34 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textMuted },
  controls: { position: "absolute", right: 16 },
  error: { position: "absolute", left: 24, right: 76, top: "42%", padding: 15, gap: 8 },
  result: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48, padding: 10, borderRadius: corners.control },
  selected: { backgroundColor: colors.elevated },
  awardPosition: { position: "absolute", left: 16, maxWidth: "72%" },
  award: { flexDirection: "row", alignItems: "center", gap: 9, padding: 12, borderRadius: corners.surface },
  awardText: { flexShrink: 1 },
}));
