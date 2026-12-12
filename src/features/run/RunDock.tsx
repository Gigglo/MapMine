import { corners } from "../../theme/corners";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { CalendarCheck, List, Map, Maximize } from "lucide-react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { tap } from "../../components/ui/primitives";
import { useActionButton, useButtonSurfaces, type ButtonKind } from "../../components/ui/ButtonSurface";
import { Surface } from "../../components/ui/Surface";
import { ActionIcon, IconAction } from "../../components/ui/IconMotion";
import { RunIcon } from "../../components/ui/RunIcon";
import { enterLift } from "../../components/ui/motion";
import { themedStyles, useColors } from "../../theme/useTheme";

export function RunDockSurface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Surface style={[local.surface, style]}>{children}</Surface>;
}

export function RunDockGroup({ children }: { children: ReactNode }) {
  return <RunDockSurface style={local.group}>{children}</RunDockSurface>;
}

const icons = { logs: List, map: Map, streak: CalendarCheck, fit: Maximize };
export function RunDockButton({ icon, label, onPress, selected }: {
  icon: keyof typeof icons;
  label: string; onPress: () => void; selected?: boolean;
}) {
  const buttons = useButtonSurfaces();
  const colors = useColors();
  const Glyph = icons[icon];

  return <IconAction accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
    onPress={() => { tap(); onPress(); }}
    style={({ pressed }) => [local.button, selected && buttons.activeIcon, pressed && buttons.pressed]}>
    <ActionIcon><Glyph size={19} color={colors.text} /></ActionIcon>
  </IconAction>;
}

export function RunTextButton({ label, accessibilityLabel, onPress, kind = "secondary", disabled, showRunner }: {
  label: string; accessibilityLabel?: string; onPress: () => void; kind?: ButtonKind; disabled?: boolean; showRunner?: boolean;
}) {
  const labels = useLabels();
  const button = useActionButton(kind, disabled);
  const reduceMotion = useReducedMotion();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ disabled }} disabled={disabled}
    onPress={() => { tap(); onPress(); }}
    style={({ pressed }) => [local.textButton, button.style(pressed)]}>
    {showRunner && <RunIcon play inverted={kind === "primary"} />}
    <Animated.Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} key={label} entering={reduceMotion ? undefined : enterLift}
      style={[labels.label, { color: button.foreground }]}>{label}</Animated.Text>
  </Pressable>;
}

const local = StyleSheet.create({
  surface: { borderRadius: corners.surface },
  group: { flexDirection: "row", flexWrap: "wrap", maxWidth: "100%", alignItems: "center", gap: 4, padding: 4 },
  button: { width: 44, height: 44, borderRadius: corners.control, alignItems: "center", justifyContent: "center" },
  textButton: { minHeight: 50, minWidth: 64, flexShrink: 1, paddingHorizontal: 10, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 4, borderRadius: corners.surface },
});

const useLabels = themedStyles(() => StyleSheet.create({
  label: { flexShrink: 1, fontSize: 14, fontWeight: "600", textAlign: "center" },
}));
