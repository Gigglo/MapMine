import { usePullToRefresh } from "../../components/ui/usePullToRefresh";
import { corners } from "../../theme/corners";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import { Button, Stat, formatDistance, useStyles } from "../../components/ui/primitives";
import AnimatedNumber from "../../components/ui/AnimatedNumber";
import { readRunHistory } from "../../database/repository";
import { themedStyles } from "../../theme/useTheme";
import RunRoutePreview from "./RunRoutePreview";
import { formatSpeed } from "./RunMetrics";

const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function RunLogs({ bottomInset, onSelect }: { bottomInset: number; onSelect: (started: number) => void }) {
  const { width } = useWindowDimensions();
  const columns = width < 340 ? 2 : 3;
  const styles = useStyles();
  const local = useLocalStyles();
  const [history, setHistory] = useState<Awaited<ReturnType<typeof readRunHistory>>>();
  const pull = usePullToRefresh(async () => setHistory(await readRunHistory()));
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void readRunHistory().then(value => { if (active) setHistory(value); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);

  const padding = { paddingTop: 16, paddingBottom: bottomInset + 16 };
  if (error) return <View style={[local.content, padding]}>
    <Text style={styles.secondary}>Couldn’t load run history.</Text>
    <Button label="Retry" onPress={() => { setError(false); setAttempt(value => value + 1); }} />
  </View>;
  if (!history) return <Text style={[styles.secondary, local.content, padding]}>Loading runs…</Text>;
  if (!history.records) return <BottomSheetFlatList {...pull} data={[]} renderItem={() => null}
    contentContainerStyle={[local.content, padding]}
    ListEmptyComponent={<Text style={styles.secondary}>Finish a run to see it here.</Text>} />;
  const { records, runs } = history;
  const year = new Date().getFullYear();
  const yearMeters = runs.reduce((total, run) =>
    new Date(run.started).getFullYear() === year ? total + run.meters : total, 0);
  return <BottomSheetFlatList {...pull} key={columns} data={runs} keyExtractor={run => String(run.started)}
    numColumns={columns} initialNumToRender={3} windowSize={5}
    columnWrapperStyle={local.gridRow}
    contentContainerStyle={[local.content, padding]}
    ListHeaderComponent={<View style={local.overviewHeader}>
      <View style={local.overview}>
        <Text style={styles.secondary}>{year} distance</Text>
        <AnimatedNumber style={local.yearDistance} value={formatDistance(yearMeters)} />
      </View>
    </View>}
    ListFooterComponent={<View style={local.records}>
      <Text accessibilityRole="header" style={styles.heading}>Personal records</Text>
      <View style={styles.wrap}>
        <Stat label="Longest run" value={formatDistance(records.meters)} />
        <Stat label="Fastest speed" value={formatSpeed(records.topSpeed)} />
        <Stat label="Most steps" value={records.steps?.toLocaleString() ?? "—"} />
      </View>
    </View>}
    renderItem={({ item }) => <Pressable accessibilityRole="button"
      accessibilityLabel={`${dateTime.format(item.started)}, ${formatDistance(item.meters)}${item.hasRoute ? "" : ", no saved route"}`}
      onPress={() => onSelect(item.started)}
      style={({ pressed }) => [local.receipt, columns === 2 ? local.half : local.third, pressed && local.pressed]}>
      <View style={local.receiptDate}>
        <Text numberOfLines={1} style={local.weekday}>{weekday.format(item.started)}</Text>
        <Text numberOfLines={1} style={local.date}>{shortDate.format(item.started)}</Text>
      </View>
      <RunRoutePreview started={item.started} hasRoute={Boolean(item.hasRoute)} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={local.distance}>{formatDistance(item.meters)}</Text>
    </Pressable>}
  />;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  content: { padding: 16, gap: 12 },
  records: { padding: 15, gap: 14, borderRadius: corners.surface, backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  overviewHeader: { gap: 6 },
  overview: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  yearDistance: { color: colors.text, fontSize: 18, fontWeight: "600", fontVariant: ["tabular-nums"] },
  gridRow: { gap: 8 },
  receipt: { flex: 1, minWidth: 0, padding: 9, gap: 9, borderRadius: corners.surface, backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  half: { maxWidth: "49%" },
  third: { maxWidth: "32.5%" },
  pressed: { backgroundColor: colors.pressedSurface },
  receiptDate: { flexDirection: "row", justifyContent: "space-between", gap: 4 },
  weekday: { flexShrink: 1, color: colors.textMuted, fontSize: 10, fontWeight: "600", textTransform: "uppercase" },
  date: { color: colors.textSecondary, fontSize: 11, fontVariant: ["tabular-nums"] },
  distance: { color: colors.text, fontSize: 15, fontWeight: "600", textAlign: "center", fontVariant: ["tabular-nums"] },
}));
