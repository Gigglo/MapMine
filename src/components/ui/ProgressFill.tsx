import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

export default function ProgressFill({ fraction, color }: { fraction: number; color: string }) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion ? fraction : 0);

  useEffect(() => {
    progress.set(withTiming(fraction, { duration: 300, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [fraction, progress]);

  const motion = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.get() }] }));
  return <Animated.View style={[styles.fill, { backgroundColor: color }, motion]} />;
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%", transformOrigin: "left center", borderRadius: 2 },
});
