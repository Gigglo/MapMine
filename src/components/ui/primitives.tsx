import { corners } from "../../theme/corners";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { ScrollView as GestureScrollView } from "react-native-gesture-handler";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { ArrowLeft, type LucideIcon } from "lucide-react-native";
import { useColors, themedStyles } from "../../theme/useTheme";
import { typography } from "../../theme/typography";
import { useSession } from "../../store/session";
import { ActionIcon, IconAction } from "./IconMotion";
import { useActionButton, useButtonSurfaces, type ButtonKind } from "./ButtonSurface";
import { enterLift } from "./motion";
import { usePullToRefresh } from "./usePullToRefresh";

export function tap() {
  if (useSession.getState().preferences.haptics) void Haptics.selectionAsync().catch(() => undefined);
}

export function Page({ title, subtitle, action, onBack, onTitleLongPress, children, embedded = false }: {
  title: string; subtitle?: string; action?: ReactNode; onBack?: () => void; onTitleLongPress?: () => void; children?: ReactNode; embedded?: boolean;
}) {
  const buttons = useButtonSurfaces();
  const colors = useColors();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const { top, bottom } = useSafeAreaInsets();
  const { refreshControl } = usePullToRefresh(undefined, top);
  const content = <>
      <Animated.View style={styles.pageHeader} entering={reduceMotion ? undefined : enterLift}>
        {onBack && <IconAction accessibilityRole="button" accessibilityLabel="Back" onPress={() => { tap(); onBack(); }}
          style={({ pressed }) => [styles.back, buttons.compact, pressed && buttons.pressed]}>
          <ActionIcon><ArrowLeft size={21} color={colors.text} /></ActionIcon>
        </IconAction>}
        <View style={styles.flex}>
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} onLongPress={onTitleLongPress} style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.secondary}>{subtitle}</Text> : null}
        </View>
        {action}
      </Animated.View>
      {children}
  </>;
  return embedded ? <View style={styles.embedded}>{content}</View> :
    <ScrollView refreshControl={refreshControl} style={styles.page} contentContainerStyle={[styles.pageContent, { paddingTop: top + 8, paddingBottom: bottom + 24 }]}
      keyboardShouldPersistTaps="handled">{content}</ScrollView>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.section}><Text accessibilityRole="header" style={styles.heading}>{title}</Text>{children}</View>;
}

export function Card({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.card}>{children}</View>;
}

export function Button({ label, onPress, kind = "secondary", disabled = false, icon: Icon }: {
  label: string; onPress: () => void; kind?: ButtonKind; disabled?: boolean; icon?: LucideIcon;
}) {
  const button = useActionButton(kind, disabled);
  const styles = useStyles();
  const Control = Icon ? IconAction : Pressable;
  return (
    <Control accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.button, button.style(pressed)]}>
      {Icon && <ActionIcon><Icon size={17} color={button.foreground} /></ActionIcon>}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.buttonText, { color: button.foreground }]}>{label}</Text>
    </Control>
  );
}

export function Chips<T extends string>({ items, selected, onChange, horizontal = false }: {
  items: readonly T[]; selected: T; onChange: (value: T) => void; horizontal?: boolean;
}) {
  const buttons = useButtonSurfaces();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const chips = items.map(item => (
    <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: item === selected }}
      onPress={() => { tap(); onChange(item); }}
      style={({ pressed }) => [styles.chip, item === selected ? buttons.primary : buttons.compact,
        pressed && (item === selected ? buttons.primaryPressed : buttons.pressed), pressed && !reduceMotion && buttons.depressed]}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.buttonText, item === selected && styles.selectedLabel]}>{item}</Text>
    </Pressable>
  ));
  return horizontal
    ? <GestureScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.horizontalChips}>{chips}</GestureScrollView>
    : <View style={styles.chips}>{chips}</View>;
}

export function Field(props: TextInputProps) {
  const colors = useColors();
  const styles = useStyles();
  return <TextInput placeholderTextColor={colors.textSecondary} selectionColor={colors.location}
    {...props} style={[styles.field, props.style]} />;
}

export function Stat({ value, label }: { value: string | number; label: string }) {
  const styles = useStyles();
  const split = typeof value === "string" ? value.lastIndexOf(" ") : -1;
  return <View accessible accessibilityLabel={label + ", " + value} style={styles.stat}>
    <Text style={styles.statLabel}>{label}</Text>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={styles.statValue}>
      {typeof value === "string" && split > 0 ? <>{value.slice(0, split)}<Text style={styles.statUnit}>{value.slice(split)}</Text></> : value}
    </Text>
  </View>;
}

export const formatDistance = (meters: number) => meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(2)} km`;
const areaFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const formatArea = (squareMeters: number) => `${areaFormat.format(squareMeters / 1_000_000)} km²`;
export const formatTime = (seconds: number) => seconds < 3600 ? `${Math.round(seconds / 60)} min` :
  `${Math.floor(seconds / 3600)} h ${Math.floor(seconds % 3600 / 60)} min`;

export const useStyles = themedStyles(colors => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  pageContent: { paddingHorizontal: 18, gap: 20 },
  embedded: { gap: 15, paddingTop: 4 },
  pageHeader: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 },
  back: { width: 44, height: 44, borderRadius: corners.control, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  title: { ...typography.title, color: colors.text },
  heading: { ...typography.heading, color: colors.text },
  text: { ...typography.body, color: colors.text },
  secondary: { ...typography.secondary, color: colors.textSecondary },
  section: { gap: 8 },
  card: { backgroundColor: colors.surface, borderRadius: corners.surface, borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border, padding: 15, gap: 12 },
  button: { minHeight: 50, paddingHorizontal: 16, paddingVertical: 10, borderRadius: corners.surface,
    alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  buttonText: { ...typography.label, color: colors.text, fontWeight: "600", flexShrink: 1, textAlign: "center" },
  selectedLabel: { color: colors.background },
  dim: { opacity: 0.6 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  horizontalChips: { gap: 7 },
  chip: { paddingHorizontal: 12, minHeight: 44, justifyContent: "center", borderRadius: corners.surface },
  field: { backgroundColor: colors.elevated, borderRadius: corners.control, paddingHorizontal: 14, paddingVertical: 11,
    minHeight: 46, ...typography.body, color: colors.text },
  stat: { flexGrow: 1, flexBasis: 86, gap: 2 },
  statRow: { flexDirection: "row", gap: 16 },
  statLabel: { ...typography.secondary, color: colors.textSecondary },
  statUnit: { ...typography.secondary, color: colors.textSecondary, fontWeight: "500", letterSpacing: 0 },
  statValue: { ...typography.value, color: colors.text },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
}));
