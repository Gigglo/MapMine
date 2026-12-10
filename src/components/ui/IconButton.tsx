import { corners } from "../../theme/corners";
import { StyleSheet } from "react-native";
import type { ReactNode } from "react";
import { tap } from "./primitives";
import { ActionIcon, IconAction } from "./IconMotion";
import { useButtonSurfaces } from "./ButtonSurface";

export default function IconButton({ children, onPress, onLongPress, size = 46, label, inset = false }: {
  children: ReactNode; onPress: () => void; onLongPress?: () => void; size?: number; label: string; inset?: boolean;
}) {
  const buttons = useButtonSurfaces();
  return <IconAction accessibilityRole="button" accessibilityLabel={label}
    onLongPress={onLongPress ? () => { tap(); onLongPress(); } : undefined}
    accessibilityActions={onLongPress ? [{ name: "longpress", label: "Toggle follow location" }] : undefined}
    onAccessibilityAction={event => { if (event.nativeEvent.actionName === "longpress") onLongPress?.(); }}
    style={({ pressed }) => [styles.button, buttons.compact, inset ? styles.inset : buttons.floating,
      { width: size, height: size, borderRadius: inset ? corners.control : corners.surface }, pressed && buttons.pressed]}
    onPress={() => { tap(); onPress(); }}>
    <ActionIcon>{children}</ActionIcon>
  </IconAction>;
}
const styles = StyleSheet.create({
  button: { alignItems: "center", justifyContent: "center" },
  inset: { borderWidth: 0, backgroundColor: "transparent" },
});
