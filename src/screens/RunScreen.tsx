import { corners } from "../theme/corners";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Alert, AppState, Platform, BackHandler, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { BottomSheetBackdrop, BottomSheetModal, type BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import { Pedometer } from "expo-sensors";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { ArrowLeft, Trash2 } from "lucide-react-native";
import { Button, useStyles } from "../components/ui/primitives";
import IconButton from "../components/ui/IconButton";
import { useSlideTransition } from "../components/ui/useSlideTransition";
import { discardDraft, beginLeg, pauseLeg, readDraft, deleteRun, readRun, readRunStreak, saveRun, type SavedRun } from "../database/repository";
import RunMetrics from "../features/run/RunMetrics";
import RunStreakPanel from "../features/run/RunStreakPanel";
import { RunDockButton, RunDockGroup, RunDockSurface, RunTextButton } from "../features/run/RunDock";
import { validFix, type Point } from "../features/exploration/engine";
import type { MapHandle } from "../features/map/MapView";
import { report, useSession } from "../store/session";
import { themedStyles, useColors } from "../theme/useTheme";
import { stepDelta } from "../features/run/steps";
import RunLogs from "../features/run/RunLogs";

type RunStatus = "idle" | "starting" | "recording" | "paused" | "saving" | "finished";
type Draft = { seconds?: number | null; started: number; legs: Point[][]; meters: number; topSpeed: number; steps: number | null };
const noLegs: Point[][] = [];
const emptyRun: Draft = { seconds: 0, started: 0, legs: [], meters: 0, topSpeed: 0, steps: null };
type Recording = {
  stepListener?: ReturnType<typeof AppState.addEventListener>;
  pedometer?: ReturnType<typeof Pedometer.watchStepCount>;
};
const savedRunDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

async function stepAvailability(isCurrent: () => boolean) {
  try {
    if (!await Pedometer.isAvailableAsync()) return "Step counting is unavailable on this device.";
    if (!isCurrent()) return "";
    const permission = await Pedometer.getPermissionsAsync();
    if (permission.granted) return "";
    if (!isCurrent()) return "";
    if (permission.canAskAgain && (await Pedometer.requestPermissionsAsync()).granted) return "";
    return "Allow motion access in your device settings to count steps.";
  } catch {
    return "Step counting is unavailable on this device.";
  }
}

export default function RunOverlay({ active, map, mapStatus, autoFit, historyEntry, onRetry, onExit }: {
  active: boolean;
  map: RefObject<MapHandle | null>;
  mapStatus: "loading" | "ready" | "error";
  autoFit: RefObject<boolean>;
  historyEntry?: string;
  onRetry: () => void;
  onExit: () => void;
}) {
  const styles = useStyles();
  const local = useLocalStyles();
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const recording = useRef<Recording | null>(null);
  const draft = useRef<Draft>(emptyRun);
  const background = useSession(state => state.backgroundTracking);
  const gpsStatus = useSession(state => state.status);
  const saving = useRef(false);
  const [status, setStatus] = useState<RunStatus>("idle");
  const [message, setMessage] = useState("");
  const [stepMessage, setStepMessage] = useState("");
  const [run, setRun] = useState(emptyRun);
  const [streak, setStreak] = useState<Awaited<ReturnType<typeof readRunStreak>> | null>();
  const [showStreak, setShowStreak] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [runHistoryRevision, setRunHistoryRevision] = useState(0);
  const [selectedRun, setSelectedRun] = useState<SavedRun | null>(null);
  const deletionInProgress = useRef(false);
  const [deletingRun, setDeletingRun] = useState(false);
  const historyRequest = useRef(0);
  const openedHistoryEntry = useRef<string | undefined>(undefined);
  const activeRef = useRef(false);
  const [metricsHeight, setMetricsHeight] = useState(0);
  const [dockHeight, setDockHeight] = useState(52);
  const historyClearRevision = useSession(state => state.historyClearRevision);
  const streakRequest = useRef(0);
  const shownRun = selectedRun ?? run;
  const legs = selectedRun ? selectedRun.legs ?? noLegs : run.legs;
  const liveFix = useSession(state => active && !selectedRun && !legs.length ? state.fix : null);
  const dockBottom = Math.max(bottom, 12);
  const dockInset = dockBottom + dockHeight + 12;
  const headerInset = top + 64;
  const mapBottomInset = dockInset + metricsHeight + 8;

  const refreshStreak = useCallback(() => {
    const request = ++streakRequest.current;
    return readRunStreak().then(value => {
      if (request === streakRequest.current) setStreak(value);
    }).catch(() => {
      if (request === streakRequest.current) setStreak(null);
    });
  }, []);

  const pause = useCallback(() => {
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    useSession.setState({ runActive: false, runSteps: null, runUpdate: null });
    void pauseLeg(draft.current.steps).catch(report);
    current.stepListener?.remove();
    current.pedometer?.remove();
    setStatus(status => status === "starting" || status === "recording" ? "paused" : status);
  }, []);

  useEffect(() => {
    let mounted = true;
    void readDraft().then(saved => {
      if (!mounted || !saved || recording.current || draft.current.started) return;
      draft.current = saved;
      setRun(saved);
      if (saved.since && useSession.getState().runActive) {
        recording.current = {};
        setStatus("recording");
      } else {
        void pauseLeg(saved.steps).catch(report);
        setStatus("paused");
        setMessage("Run recovered. Resume or stop to save.");
      }
    }).catch(report);
    return () => { mounted = false; };
  }, []);

  useEffect(() => useSession.subscribe((state, previous) => {
    const update = state.runUpdate;
    if (update && update !== previous.runUpdate && recording.current && update.started === draft.current.started) {
      draft.current = { ...update, steps: draft.current.steps };
      setRun(draft.current);
    }
    if (state.historyClearRevision === previous.historyClearRevision) return;
    pause();
    draft.current = emptyRun;
    setRun(emptyRun);
    setMessage("");
    setStepMessage("");
    setStatus("idle");
    historyRequest.current++;
    setSelectedRun(null);
    refreshStreak();
  }), [pause, refreshStreak]);

  useFocusEffect(useCallback(() => {
    if (!active) return;
    activeRef.current = true;
    const streakLoad = typeof requestIdleCallback === "function"
      ? requestIdleCallback(refreshStreak, { timeout: 500 })
      : null;
    const streakTimer = streakLoad === null ? setTimeout(refreshStreak, 200) : undefined;
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") refreshStreak();
    });
    return () => {
      if (streakLoad !== null) cancelIdleCallback(streakLoad);
      clearTimeout(streakTimer);
      subscription.remove();
      streakRequest.current++;
      historyRequest.current++;
      activeRef.current = false;
    };
  }, [active, refreshStreak]));

  useEffect(() => {
    const focus = liveFix && validFix(liveFix, Date.now())
      ? { latitude: liveFix.latitude, longitude: liveFix.longitude } : undefined;
    if (active && metricsHeight > 0 && mapStatus === "ready") map.current?.send(
      { type: "runMode", active: true },
      { type: "runRoute", legs, focus, fit: autoFit.current, overlay: { top: headerInset, bottom: mapBottomInset } },
    );
  }, [active, autoFit, headerInset, legs, liveFix, map, mapBottomInset, mapStatus, metricsHeight]);

  const leaveRun = useCallback(() => {
    historyRequest.current++;
    setSelectedRun(null);
    setHistoryOpen(false);
    setShowStreak(false);
    onExit();
  }, [onExit]);
  const { close: closeRun, closing, motion } = useSlideTransition(active, 24, leaveRun);

  useEffect(() => {
    if (!active || historyOpen || showStreak) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      closeRun();
      return true;
    });
    return () => back.remove();
  }, [active, historyOpen, showStreak, closeRun]);

  async function start() {
    if (recording.current || saving.current) return;
    openMap();
    const current: Recording = {};
    recording.current = current;
    setMessage("");
    setStepMessage("");
    setStatus("starting");
    if (status === "finished") {
      draft.current = emptyRun;
      setRun(emptyRun);
    }
    function fail(message: string) {
      if (recording.current !== current) return;
      pause();
      setMessage(message);
    }

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (recording.current !== current) return;
      if (!permission.granted) {
        fail(permission.canAskAgain ? "Allow location access to record a run." : "Enable location access in your device settings to record a run.");
        return;
      }
      const isCurrent = () => recording.current === current;
      const stepError = await stepAvailability(isCurrent);
      if (!isCurrent()) return;
      setStepMessage(stepError);
      if (await TaskManager.isAvailableAsync()) {
        const access = await Location.getBackgroundPermissionsAsync();
        if (isCurrent() && !access.granted && access.canAskAgain) {
          const allow = await new Promise<boolean>(resolve => Alert.alert("Record with the screen locked?",
            "MapMine uses background location to record your route while the screen is locked or another app is open. Choose Always or Allow all the time in location settings.",
            [{ text: "Keep app open", onPress: () => resolve(false) },
              { text: "Continue", onPress: () => resolve(true) }]));
          if (allow && isCurrent()) await Location.requestBackgroundPermissionsAsync().catch(() => undefined);
        }
      }
      if (!isCurrent()) return;
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (recording.current !== current) return;
      if (!servicesEnabled) {
        fail("Turn on location services to record a run.");
        return;
      }
      if (!draft.current.started) {
        draft.current = { ...emptyRun, started: Date.now() };
        setRun(draft.current);
      }
      await beginLeg(draft.current, Date.now());
      if (!isCurrent()) return;
      useSession.setState({ runActive: true, runSteps: draft.current.steps, runUpdate: null });
      if (!stepError) {
        try {
          let segmentSteps = 0;
          const started = Date.now();
          const applySteps = ({ steps }: { steps: number }) => {
            if (!isCurrent()) return;
            const added = stepDelta(segmentSteps, steps, Date.now() - started, Platform.OS === "android");
            if (!added) return;
            segmentSteps += added;
            const route = draft.current;
            draft.current = { ...route, steps: (route.steps ?? 0) + added };
            useSession.setState({ runSteps: draft.current.steps });
            setRun(draft.current);
          };
          current.pedometer = Pedometer.watchStepCount(applySteps);
          if (Platform.OS === "ios") {
            current.stepListener = AppState.addEventListener("change", state => {
              if (state === "active" && isCurrent()) {
                void Pedometer.getStepCountAsync(new Date(started), new Date()).then(applySteps)
                  .catch(() => { if (isCurrent()) setStepMessage("Background steps may be incomplete."); });
              }
            });
          }
          draft.current = { ...draft.current, steps: draft.current.steps ?? 0 };
          setRun(draft.current);
        } catch {
          setStepMessage("Step counting is unavailable on this device.");
        }
      }
      setStatus("recording");
    } catch {
      fail("Location is unavailable. Check your settings and try again.");
    }
  }

  function fitRoute() {
    autoFit.current = true;
    map.current?.send({ type: "runRoute", legs, fit: true, overlay: { top: headerInset, bottom: mapBottomInset } });
  }

  function openMap() {
    if (!selectedRun) return;
    historyRequest.current++;
    autoFit.current = true;
    setSelectedRun(null);
  }

  function openLogs() {
    historyRequest.current++;
    setHistoryOpen(true);
  }

  const showSavedRun = useCallback((started: number) => {
    const request = ++historyRequest.current;
    void readRun(started).then(saved => {
      if (request !== historyRequest.current || !activeRef.current) return;
      if (!saved) throw new Error("Saved run unavailable");
      autoFit.current = true;
      setSelectedRun(saved);
      setHistoryOpen(false);
    }).catch(() => {
      if (request === historyRequest.current && activeRef.current) {
        setMessage("Could not open the saved run. Try again from Run History.");
        setHistoryOpen(false);
      }
    });
  }, [autoFit]);

  function confirmDeleteRun(started: number) {
    Alert.alert("Delete this run?", "This permanently removes the run and its saved route.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete run", style: "destructive", onPress: () => void removeSavedRun(started) },
    ]);
  }

  async function removeSavedRun(started: number) {
    if (deletionInProgress.current) return;
    deletionInProgress.current = true;
    setDeletingRun(true);
    const request = historyRequest.current;
    try {
      await deleteRun(started);
      if (draft.current.started === started) {
        draft.current = emptyRun;
        setRun(emptyRun);
        setStatus("idle");
        setMessage("");
        setStepMessage("");
      }
      setSelectedRun(current => current?.started === started ? null : current);
      setRunHistoryRevision(revision => revision + 1);
      if (activeRef.current) {
        refreshStreak();
        if (request === historyRequest.current) openLogs();
      }
    } catch {
      if (activeRef.current) Alert.alert("Couldn’t delete run", "Try again from the saved run.");
    } finally {
      deletionInProgress.current = false;
      setDeletingRun(false);
    }
  }

  useEffect(() => {
    if (!active) {
      openedHistoryEntry.current = undefined;
      return;
    }
    if (!historyEntry || openedHistoryEntry.current === historyEntry) return;
    const frame = requestAnimationFrame(() => {
      openedHistoryEntry.current = historyEntry;
      const started = Number(historyEntry);
      if (Number.isSafeInteger(started) && started > 0) showSavedRun(started);
      else setHistoryOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, historyEntry, showSavedRun]);

  async function finish() {
    if (saving.current) return;
    saving.current = true;
    pause();
    setMessage("");
    setStatus("saving");
    fitRoute();
    try {
      const latest = await readDraft();
      if (latest?.started === draft.current.started) {
        draft.current = { ...latest, steps: draft.current.steps };
        setRun(draft.current);
      }
      if (!draft.current.legs.length && !draft.current.steps) {
        await discardDraft(draft.current.started);
        draft.current = emptyRun;
        setRun(emptyRun);
        setStatus("idle");
        setStepMessage("");
        setMessage("No GPS points or steps recorded.");
        return;
      }
      await saveRun({ ...draft.current, ended: Date.now() });
      setStatus("finished");
      if (activeRef.current) { openLogs(); refreshStreak(); }
    } catch {
      setMessage("Couldn’t save this run. Tap Stop run to retry.");
      setStatus("paused");
    } finally {
      saving.current = false;
    }
  }

  const runMessage = message || (status === "recording" && ["off", "blocked", "denied", "error"].includes(gpsStatus)
    ? "GPS unavailable. Check location settings." : "") || (status === "starting" ? "Connecting to GPS…" :
    status === "recording" ? (legs.length ? "Recording" : "Waiting for an accurate GPS fix…") :
    status === "paused" ? "Paused" : status === "saving" ? "Saving run…" :
    status === "finished" ? "Run saved" : "Start to record your route.");
  const recordingRun = status === "recording";

  if (!active) return null;

  return <Animated.View pointerEvents={closing ? "none" : "box-none"} style={[StyleSheet.absoluteFill, motion]}>
    <View pointerEvents="box-none" style={[local.header, { top: top + 8 }]}>
      <RunDockGroup>
        <IconButton inset size={44} label="Back to Explore" onPress={closeRun}>
          <ArrowLeft size={21} color={colors.text} />
        </IconButton>
        <Text accessibilityRole="header" style={[styles.title, local.title]}>Run</Text>
      </RunDockGroup>
      {legs.length > 0 && mapStatus === "ready" && <RunDockGroup>
        <RunDockButton icon="fit" label="Fit route" onPress={fitRoute} />
      </RunDockGroup>}
    </View>
    <View pointerEvents="box-none" style={[local.summary, { bottom: dockInset }]}
      onLayout={event => setMetricsHeight(event.nativeEvent.layout.height)}>
      <RunDockSurface style={local.controls}>
        <View pointerEvents={selectedRun || mapStatus === "error" ? "auto" : "none"} style={local.metrics}>
          <Text accessibilityLiveRegion="polite" style={styles.secondary}>
            {selectedRun ? savedRunDate.format(selectedRun.started) : runMessage}
          </Text>
          {recordingRun && !selectedRun && !background &&
            <Text style={styles.secondary}>Keep MapMine open. Allow background location for locked screens.</Text>}
          {recordingRun && !selectedRun && !!legs.length && !run.meters &&
            <Text style={styles.secondary}>Confirming movement. Distance updates after about 35 m.</Text>}
          <RunMetrics stats={shownRun} />
          {!!selectedRun && legs.length === 0 && <Text style={styles.secondary}>GPS route unavailable for this run.</Text>}
          {!selectedRun && !!stepMessage && <Text accessibilityLiveRegion="polite" style={styles.secondary}>{stepMessage}</Text>}
          {mapStatus === "error" && <View style={styles.row}>
            <Text style={[styles.secondary, styles.flex]}>The route map couldn’t load.</Text>
            <Button label="Retry map" onPress={onRetry} />
          </View>}
          {selectedRun && <Button label={deletingRun ? "Deleting run…" : "Delete run"} kind="danger"
            disabled={deletingRun} icon={Trash2}
            onPress={() => confirmDeleteRun(selectedRun.started)} />}
        </View>
      </RunDockSurface>
    </View>
    <View pointerEvents="box-none" style={[local.dock, { bottom: dockBottom }]}
      onLayout={event => setDockHeight(event.nativeEvent.layout.height)}>
      <RunDockGroup>
        <RunDockButton icon="logs" label="Run logs" selected={historyOpen} onPress={openLogs} />
        <RunDockButton icon="map" label="Run map" selected={!historyOpen && !selectedRun} onPress={openMap} />
        <RunDockButton icon="streak" label={streak ? `Run streak, ${streak.count} days` : "Run streak"} onPress={() => {
          refreshStreak();
          setShowStreak(true);
        }} />
      </RunDockGroup>
      {!selectedRun && <View style={local.recordActions}>
        <RunTextButton kind="primary" showRunner={status === "idle" || status === "finished"}
          accessibilityLabel={recordingRun ? "Pause run" : status === "paused" ? "Resume run" : undefined}
          label={recordingRun ? "Pause" : status === "paused" ? "Resume" :
          status === "starting" ? "Starting…" : status === "saving" ? "Saving…" : "Start run"}
          disabled={status === "starting" || status === "saving"} onPress={recordingRun ? pause : () => void start()} />
        {(recordingRun || status === "paused") && <RunTextButton accessibilityLabel="Stop run" label="Stop" kind="danger"
          onPress={() => void finish()} />}
      </View>}
    </View>
    {showStreak && <RunStreakPanel onRefresh={refreshStreak} streak={streak} onClose={() => setShowStreak(false)} />}
    {historyOpen && <RunHistoryDrawer key={historyClearRevision} revision={runHistoryRevision}
      onSelect={showSavedRun} onClose={() => {
        historyRequest.current++;
        setHistoryOpen(false);
      }} />}
  </Animated.View>;
}

function HistoryBackdrop(props: BottomSheetBackdropProps) {
  return <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.32} />;
}

function RunHistoryDrawer({ revision, onSelect, onClose }: {
  revision: number; onSelect: (started: number) => void; onClose: () => void;
}) {
  const local = useLocalStyles();
  const styles = useStyles();
  const sheet = useRef<BottomSheetModal>(null);
  const stops = useMemo(() => ["76%"], []);
  const { bottom, top } = useSafeAreaInsets();
  useEffect(() => {
    sheet.current?.present();
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      sheet.current?.dismiss();
      return true;
    });
    return () => back.remove();
  }, []);

  return <BottomSheetModal ref={sheet} snapPoints={stops} enableDynamicSizing={false}
    enablePanDownToClose topInset={top} onDismiss={onClose} backdropComponent={HistoryBackdrop} backgroundStyle={local.history}>
    <View style={local.historyHeader}>
      <Text accessibilityRole="header" style={styles.title}>Run history</Text>
      <Button label="Done" onPress={() => sheet.current?.dismiss()} />
    </View>
    <RunLogs key={revision} bottomInset={bottom} onSelect={onSelect} />
  </BottomSheetModal>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  history: { borderRadius: corners.surface, backgroundColor: colors.surface },
  historyHeader: { paddingHorizontal: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  header: { position: "absolute", left: 12, right: 12, flexDirection: "row", justifyContent: "space-between" },
  title: { fontSize: 17, marginLeft: 4, marginRight: 16 },
  summary: { position: "absolute", left: 12, right: 12 },
  controls: { borderRadius: corners.surface },
  metrics: { gap: 10, paddingHorizontal: 16, paddingVertical: 13 },
  dock: { position: "absolute", left: 12, right: 12, flexDirection: "row", flexWrap: "wrap",
    alignItems: "center", justifyContent: "center", gap: 8 },
  recordActions: { flexDirection: "row", maxWidth: "100%", justifyContent: "center", gap: 6 },
}));
