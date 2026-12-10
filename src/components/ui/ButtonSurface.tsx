import { StyleSheet } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { themedStyles, useColors } from "../../theme/useTheme";

export type ButtonKind = "primary" | "secondary" | "danger";

export const useButtonSurfaces = themedStyles(colors => StyleSheet.create({
  compact: { backgroundColor: colors.elevated, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  primary: { backgroundColor: colors.accent, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.accent },
  danger: { backgroundColor: colors.dangerSurface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.dangerBorder },
  disabled: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  floating: { backgroundColor: colors.surface },
  activeIcon: { backgroundColor: colors.accentSurface },
  pressed: { backgroundColor: colors.pressedSurface },
  primaryPressed: { backgroundColor: colors.primaryPressed, borderColor: colors.primaryPressed },
  dangerPressed: { backgroundColor: colors.dangerPressed },
  depressed: { transform: [{ scale: 0.984 }] },
}));

export function useActionButton(kind: ButtonKind, disabled = false) {
  const buttons = useButtonSurfaces();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const surface = disabled ? buttons.disabled : kind === "secondary" ? buttons.compact : buttons[kind];
  const pressedSurface = kind === "primary" ? buttons.primaryPressed : kind === "danger" ? buttons.dangerPressed : buttons.pressed;
  const foreground = disabled ? colors.textMuted : kind === "primary" ? colors.background : kind === "danger" ? colors.danger : colors.text;
  return {
    foreground,
    style: (pressed: boolean) => [surface, pressed && !disabled && pressedSurface,
      pressed && !disabled && !reduceMotion && buttons.depressed],
  };
}
