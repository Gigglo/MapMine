import { corners } from "../../theme/corners";
import { useMemo } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, type SharedValue } from "react-native-reanimated";
import { Activity, BookOpen, MapPin, Trophy } from "lucide-react-native";
import { useButtonSurfaces } from "../../components/ui/ButtonSurface";
import { Surface } from "../../components/ui/Surface";
import { tap } from "../../components/ui/primitives";
import { useColors } from "../../theme/useTheme";

const destinations = [
  { label: "Open exploration log", href: "log", Icon: BookOpen },
  { label: "Places", href: "/places", Icon: MapPin },
  { label: "Activity", href: "/activity", Icon: Activity },
  { label: "Achievements", href: "/achievements", Icon: Trophy },
] as const;

export type ExploreDestination = (typeof destinations)[number]["href"] | "/run";
export const exploreDockHeight = 54;

export default function ExploreMenu({ bottom, visibility, hidden, onSelect, onSwipeUp }: {
  bottom: number;
  visibility: SharedValue<number>;
  hidden: boolean;
  onSelect: (destination: ExploreDestination) => void;
  onSwipeUp: () => void;
}) {
  const buttons = useButtonSurfaces();
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const motion = useAnimatedStyle(() => {
    const shown = visibility.get();
    return {
      transform: [{ translateY: (1 - shown) * (bottom + exploreDockHeight + 12) }],
    };
  });

  const swipe = useMemo(() => Gesture.Pan().enabled(!hidden).activeOffsetY(-18).failOffsetX([-30, 30]).runOnJS(true)
    .onEnd(event => { if (event.translationY < -24) onSwipeUp(); }), [hidden, onSwipeUp]);

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View pointerEvents={hidden ? "none" : "box-none"}
        accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
        style={[styles.position, { bottom }, motion]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open default drawer" onPress={onSwipeUp}
          hitSlop={8} style={[styles.handle, { backgroundColor: colors.textMuted }]} />
        <Surface style={styles.bar}>
          {destinations.map(item =>
            <Pressable key={item.href} accessibilityRole="button" accessibilityLabel={item.label}
              onPress={() => { tap(); onSelect(item.href); }}
              style={({ pressed }) => [styles.item, pressed && buttons.pressed, pressed && !reducedMotion && styles.pressed]}>
              <item.Icon size={22} color={colors.text} strokeWidth={1.75} />
            </Pressable>
          )}
        </Surface>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  position: { position: "absolute", alignSelf: "center", alignItems: "center", gap: 5 },
  handle: { width: 28, height: 4, borderRadius: 2 },
  bar: {
    height: exploreDockHeight, flexDirection: "row", alignItems: "center",
    borderRadius: corners.surface, paddingHorizontal: 5, gap: 3,
  },
  item: { width: 48, height: 44, alignItems: "center", justifyContent: "center", borderRadius: corners.control },
  pressed: { transform: [{ translateY: 2 }] },
});
