import { useState } from "react";
import { I18nManager, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useDerivedValue, withSpring } from "react-native-reanimated";
import { themedStyles, useColors, useLightTheme } from "../../theme/useTheme";
import { tap } from "./primitives";

export default function SegmentedControl<T extends string>({ items, selected, onChange }: {
  items: readonly [T, T]; selected: T; onChange: (item: T) => void;
}) {
  const styles = useLocalStyles();
  const colors = useColors();
  const light = useLightTheme();
  const [width, setWidth] = useState(0);
  const highlight = light ? colors.surface : colors.text;
  const selectedText = light ? colors.text : colors.background;
  const direction = I18nManager.isRTL ? -1 : 1;
  const index = selected === items[1] ? 1 : 0;
  const position = useDerivedValue(() => withSpring(index, {
    stiffness: 430, damping: 32, mass: 0.7, reduceMotion: ReduceMotion.System,
  }));
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * width / 2 * direction }],
  }));

  return <View style={[styles.track, { backgroundColor: light ? colors.text : colors.elevated }]}>
    <View style={styles.segments} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && <Animated.View pointerEvents="none" style={[styles.highlight, { backgroundColor: highlight }, motion]} />}
      {items.map(item => {
        const active = item === selected;
        return <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: active }}
          style={[styles.segment, active && !width && { backgroundColor: highlight }]}
          onPress={() => { tap(); onChange(item); }}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.label, { color: active ? selectedText : highlight }]}>
            {item}
          </Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

const useLocalStyles = themedStyles(() => StyleSheet.create({
  track: { borderRadius: 26, padding: 3 },
  segments: { flexDirection: "row" },
  highlight: { position: "absolute", start: 0, top: 0, bottom: 0, width: "50%", borderRadius: 23 },
  segment: { flex: 1, minWidth: 0, minHeight: 44, borderRadius: 23, justifyContent: "center", alignItems: "center",
    paddingHorizontal: 8, paddingVertical: 6 },
  label: { textAlign: "center", fontSize: 14, fontWeight: "600" },
}));
