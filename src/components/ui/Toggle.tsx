import { Pressable, StyleSheet, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useDerivedValue, withSpring } from "react-native-reanimated";
import { corners } from "../../theme/corners";
import { themedStyles } from "../../theme/useTheme";

export default function Toggle({ accessibilityLabel, value, disabled, onValueChange }: {
  accessibilityLabel: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const styles = useStyles();
  const thumbOffset = useDerivedValue(() => withSpring(value ? 19 : 0, {
    stiffness: 410, damping: 29, mass: 0.7, reduceMotion: ReduceMotion.System,
  }));
  const thumbMotion = useAnimatedStyle(() => ({ transform: [{ translateX: thumbOffset.get() }] }));
  return <Pressable accessibilityRole="switch" accessibilityLabel={accessibilityLabel}
    accessibilityState={{ checked: value, disabled }} disabled={disabled}
    onPress={() => onValueChange(!value)} style={styles.target}>
    {({ pressed }) => <View style={[styles.track, value && styles.checked,
      pressed && (value ? styles.checkedPressed : styles.pressed), disabled && styles.disabledTrack]}>
      <Animated.View style={[styles.thumb, value && styles.checkedThumb, disabled && styles.disabledThumb, thumbMotion]} />
    </View>}
  </Pressable>;
}

const useStyles = themedStyles(colors => StyleSheet.create({
  target: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  track: { width: 44, height: 26, padding: 3, flexDirection: "row", alignItems: "center",
    borderRadius: corners.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.elevated },
  checked: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkedPressed: { backgroundColor: colors.primaryPressed, borderColor: colors.primaryPressed },
  pressed: { backgroundColor: colors.pressedSurface },
  disabledTrack: { backgroundColor: colors.surface, borderColor: colors.border },
  thumb: { width: 17, height: 17, borderRadius: corners.detail, backgroundColor: colors.text },
  checkedThumb: { backgroundColor: colors.background },
  disabledThumb: { backgroundColor: colors.textMuted },
}));
