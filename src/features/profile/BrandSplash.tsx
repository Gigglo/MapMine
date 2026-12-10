import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import Animated, {
  Easing, FadeIn, FadeOut, ReduceMotion, cancelAnimation, useAnimatedStyle, useReducedMotion,
  useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { tap } from "../../components/ui/primitives";
import { useSession } from "../../store/session";

const INTRO_HOLD_MS = 860;
const LOADING_DELAY_MS = 440;
const CURTAIN_DELAY_MS = 100;
const CURTAIN_EXIT_MS = 340;
const WIPE_WIDTH = 148;
const LOADING_TRACK_WIDTH = 112;
const LOADING_PILL_WIDTH = 42;

const wordmarkEase = Easing.bezier(0.16, 1, 0.3, 1);
const lineEase = Easing.bezier(0.22, 1, 0.36, 1);
const curtainEase = Easing.bezier(0.76, 0, 0.24, 1);
const walkthroughExit = FadeOut.duration(220).easing(Easing.out(Easing.cubic)).reduceMotion(ReduceMotion.System);

export default function BrandSplash({ ready, onLayout, onEnter, onRetry }: {
  ready: boolean; onLayout: () => void; onEnter: () => void; onRetry?: () => void;
}) {
  const walkthroughPending = useSession(state => !state.preferences.walkthroughSeen);
  const { height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const shownRef = useRef(false);
  const exitingRef = useRef(false);
  const completedRef = useRef(false);
  const fallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;

  const [laidOut, setLaidOut] = useState(false);
  const [introDone, setIntroDone] = useState(Boolean(reducedMotion));
  const [showLoading, setShowLoading] = useState(false);
  const [exitingVisual, setExitingVisual] = useState(false);

  const curtainOffset = useSharedValue(Math.max(height, 900) / 2 + 48);
  const wordmarkY = useSharedValue(reducedMotion ? 0 : 54);
  const wordmarkOpacity = useSharedValue(reducedMotion ? 1 : 0.15);
  const lockupOpacity = useSharedValue(1);
  const lockupScale = useSharedValue(1);
  const wipeX = useSharedValue(reducedMotion ? WIPE_WIDTH : -WIPE_WIDTH);
  const splitLineScale = useSharedValue(0);
  const splitLineOpacity = useSharedValue(0);
  const curtainProgress = useSharedValue(0);
  const shimmerProgress = useSharedValue(0);

  const completeEnter = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (fallbackRef.current) {
      clearTimeout(fallbackRef.current);
      fallbackRef.current = null;
    }
    onEnterRef.current();
  }, []);

  useEffect(() => {
    curtainOffset.set(Math.max(height, 900) / 2 + 48);
  }, [height, curtainOffset]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.height;
    if (measured > 0) curtainOffset.set(Math.max(measured, height, 900) / 2 + 48);
    if (shownRef.current) return;
    shownRef.current = true;
    setLaidOut(true);
    onLayout();
    if (reducedMotion) {
      setIntroDone(true);
      return;
    }
    wipeX.set(withSequence(
      withTiming(0, { duration: 220, easing: lineEase, reduceMotion: ReduceMotion.System }),
      withDelay(70, withTiming(WIPE_WIDTH, { duration: 220, easing: lineEase, reduceMotion: ReduceMotion.System })),
    ));
    wordmarkY.set(withDelay(60, withTiming(0, { duration: 380, easing: wordmarkEase, reduceMotion: ReduceMotion.System })));
    wordmarkOpacity.set(withDelay(60, withTiming(1, {
      duration: 280, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System,
    })));
  }, [curtainOffset, height, onLayout, reducedMotion, wipeX, wordmarkOpacity, wordmarkY]);

  useEffect(() => {
    if (!laidOut || introDone) return;
    const timer = setTimeout(() => setIntroDone(true), reducedMotion ? 0 : INTRO_HOLD_MS);
    return () => clearTimeout(timer);
  }, [laidOut, introDone, reducedMotion]);

  useEffect(() => {
    if (!laidOut || ready || onRetry) {
      setShowLoading(false);
      return;
    }
    const timer = setTimeout(() => setShowLoading(true), LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [laidOut, ready, onRetry]);

  useEffect(() => {
    if (!showLoading || ready || onRetry || reducedMotion) {
      cancelAnimation(shimmerProgress);
      shimmerProgress.set(0);
      return;
    }
    shimmerProgress.set(0);
    shimmerProgress.set(withRepeat(
      withTiming(1, { duration: 920, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System }),
      -1,
      false,
    ));
    return () => cancelAnimation(shimmerProgress);
  }, [showLoading, ready, onRetry, reducedMotion, shimmerProgress]);

  useEffect(() => {
    if (!ready || !laidOut || !introDone || exitingRef.current) return;
    exitingRef.current = true;
    if (reducedMotion || walkthroughPending) {
      completeEnter();
      return;
    }
    setExitingVisual(true);
    lockupOpacity.set(withTiming(0, { duration: 150, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
    lockupScale.set(withTiming(1.04, { duration: 160, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
    splitLineScale.set(withTiming(1, { duration: 170, easing: lineEase, reduceMotion: ReduceMotion.System }));
    splitLineOpacity.set(withSequence(
      withTiming(0.95, { duration: 70, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }),
      withDelay(90, withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System })),
    ));
    curtainProgress.set(withDelay(
      CURTAIN_DELAY_MS,
      withTiming(1, { duration: CURTAIN_EXIT_MS, easing: curtainEase, reduceMotion: ReduceMotion.System }, finished => {
        if (finished) scheduleOnRN(completeEnter);
      }),
    ));
    fallbackRef.current = setTimeout(completeEnter, CURTAIN_DELAY_MS + CURTAIN_EXIT_MS + 180);
  }, [
    ready, laidOut, introDone, reducedMotion, walkthroughPending, completeEnter,
    lockupOpacity, lockupScale, splitLineScale, splitLineOpacity, curtainProgress,
  ]);

  useEffect(() => () => {
    if (fallbackRef.current) clearTimeout(fallbackRef.current);
    cancelAnimation(wordmarkY);
    cancelAnimation(wordmarkOpacity);
    cancelAnimation(lockupOpacity);
    cancelAnimation(lockupScale);
    cancelAnimation(wipeX);
    cancelAnimation(splitLineScale);
    cancelAnimation(splitLineOpacity);
    cancelAnimation(curtainProgress);
    cancelAnimation(shimmerProgress);
  }, [wordmarkY, wordmarkOpacity, lockupOpacity, lockupScale, wipeX, splitLineScale, splitLineOpacity, curtainProgress, shimmerProgress]);

  const topCurtainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -curtainProgress.get() * curtainOffset.get() }],
  }));
  const bottomCurtainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: curtainProgress.get() * curtainOffset.get() }],
  }));
  const lockupStyle = useAnimatedStyle(() => ({
    opacity: lockupOpacity.get(),
    transform: [{ scale: lockupScale.get() }],
  }));
  const wordmarkStyle = useAnimatedStyle(() => ({
    opacity: wordmarkOpacity.get(),
    transform: [{ translateY: wordmarkY.get() }],
  }));
  const wipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: wipeX.get() }],
  }));
  const splitLineStyle = useAnimatedStyle(() => ({
    opacity: splitLineOpacity.get(),
    transform: [{ scaleX: splitLineScale.get() }],
  }));
  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -LOADING_PILL_WIDTH + shimmerProgress.get() * (LOADING_TRACK_WIDTH + LOADING_PILL_WIDTH) }],
  }));

  return <Animated.View accessibilityViewIsModal={!ready && !exitingVisual}
    pointerEvents={ready || exitingVisual ? "none" : "auto"}
    exiting={walkthroughPending && !reducedMotion ? walkthroughExit : undefined}
    onLayout={handleLayout}
    style={[StyleSheet.absoluteFill, local.root]}>
    <Animated.View pointerEvents="none" style={[local.curtain, local.topCurtain, topCurtainStyle]} />
    <Animated.View pointerEvents="none" style={[local.curtain, local.bottomCurtain, bottomCurtainStyle]} />
    <Animated.View pointerEvents="none" style={[local.splitLine, splitLineStyle]} />

    <Animated.View style={[local.lockup, lockupStyle]}>
      <View style={local.wordmarkMask}>
        <Animated.Text accessibilityRole="header" numberOfLines={1} style={[local.wordmark, wordmarkStyle]}>
          MapMine
        </Animated.Text>
      </View>
      {!reducedMotion && <View pointerEvents="none" style={local.wipeTrack}>
        <Animated.View style={[local.wipeBar, wipeStyle]} />
      </View>}
      {!ready && !onRetry && showLoading && <Animated.View
        entering={reducedMotion ? undefined : FadeIn.duration(180)}
        exiting={reducedMotion ? undefined : FadeOut.duration(120)}
        accessible accessibilityLabel="Opening your map" accessibilityLiveRegion="polite"
        style={local.loadingTrack}>
        {reducedMotion
          ? <View style={local.loadingStatic} />
          : <Animated.View style={[local.loadingPill, shimmerStyle]} />}
      </Animated.View>}
    </Animated.View>

    {!ready && onRetry && <View style={[local.status, { bottom: Math.max(bottom, 16) + 20 }]}>
      <Text accessibilityLiveRegion="polite" style={local.errorText}>Could not open your local map data.</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Retry"
        onPress={() => { tap(); onRetry(); }}
        style={({ pressed }) => [local.retryButton, pressed && local.retryPressed]}>
        <Text style={local.retryLabel}>Retry</Text>
      </Pressable>
    </View>}
  </Animated.View>;
}

const local = StyleSheet.create({
  root: { alignItems: "center", justifyContent: "center", zIndex: 20 },
  curtain: { position: "absolute", left: 0, right: 0, height: "50.3%", backgroundColor: "#000000" },
  topCurtain: { top: 0 },
  bottomCurtain: { bottom: 0 },
  splitLine: {
    position: "absolute", top: "50%", left: 0, right: 0, height: 1.5,
    marginTop: -0.75, backgroundColor: "#FFFFFF",
  },
  lockup: { alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  wordmarkMask: { overflow: "hidden", paddingVertical: 4 },
  wordmark: {
    color: "#FFFFFF", fontSize: 46, lineHeight: 54, fontWeight: "700",
    letterSpacing: -1.9, textAlign: "center", includeFontPadding: false,
  },
  wipeTrack: {
    position: "absolute", bottom: -8, width: WIPE_WIDTH, height: 2, overflow: "hidden",
  },
  wipeBar: { width: WIPE_WIDTH, height: 2, backgroundColor: "#FFFFFF" },
  loadingTrack: {
    position: "absolute", bottom: -26, width: LOADING_TRACK_WIDTH, height: 2,
    borderRadius: 1, backgroundColor: "#262626", overflow: "hidden",
  },
  loadingPill: { width: LOADING_PILL_WIDTH, height: 2, borderRadius: 1, backgroundColor: "#FFFFFF" },
  loadingStatic: { width: "45%", height: 2, backgroundColor: "#FFFFFF" },
  status: { position: "absolute", left: 24, right: 24, alignItems: "center", gap: 12 },
  errorText: { color: "#A3A3A3", fontSize: 14, lineHeight: 20, textAlign: "center" },
  retryButton: {
    minHeight: 48, minWidth: 140, paddingHorizontal: 24, borderRadius: 999,
    backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center",
  },
  retryPressed: { backgroundColor: "#D4D4D4", transform: [{ scale: 0.984 }] },
  retryLabel: { color: "#000000", fontSize: 15, fontWeight: "600" },
});
