import { corners } from "../theme/corners";
import { ActionIcon, IconAction } from "../components/ui/IconMotion";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Footprints, Grid2X2, Landmark, MapPin, ScanLine, Timer, type LucideIcon } from "lucide-react-native";
import { router } from "expo-router";
import { Button, Card, Page, Section, formatArea, formatDistance, useStyles, tap } from "../components/ui/primitives";
import SegmentedControl from "../components/ui/SegmentedControl";
import AnimatedNumber from "../components/ui/AnimatedNumber";
import StreakFlame from "../components/ui/StreakFlame";
import { enterLift } from "../components/ui/motion";
import { readActivityRange, readDayActivity } from "../database/repository";
import { activityPeriods, activityWindow, summarizeActivity, type ActivityPeriod } from "../features/activity/activityStats";
import { dayKey } from "../features/exploration/engine";
import { useSession } from "../store/session";
import { interfaceEggs } from "../features/easterEggs/catalog";
import { discoverEgg } from "../features/easterEggs/discovery";
import { useColors, themedStyles } from "../theme/useTheme";

const series = ["Distance", "Area"] as const;
const periods = Object.keys(activityPeriods) as ActivityPeriod[];
const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dateAtNoon = (day: string) => new Date(day + "T12:00:00");

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  if (!minutes) return seconds ? Math.floor(seconds) + " s" : "0 min";
  return minutes >= 60 ? Math.floor(minutes / 60) + " h " + minutes % 60 + " min" : minutes + " min";
}

function ActivityBar({ ratio, selected }: { ratio: number; selected: boolean }) {
  const local = useLocalStyles();
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withTiming(ratio, { duration: 260, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [fill, ratio]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleY: fill.get() }] }));
  return <Animated.View style={[local.bar, selected && local.barSelected, motion]} />;
}

type Metric = { label: string; value: string | number } & ({ Icon: LucideIcon } | { streakActive: boolean });

function ActivityTiles({ items }: { items: readonly Metric[] }) {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  return <View style={local.tiles}>{items.map((item, index) =>
    <View key={item.label} style={[local.tile, items.length % 2 === 1 && index === items.length - 1 && local.wideTile]}>
      <View style={local.tileIcon}>
        {"Icon" in item ? <item.Icon size={17} color={colors.text} strokeWidth={1.8} />
          : <StreakFlame active={item.streakActive} size={17} />}
      </View>
      <AnimatedNumber style={local.tileValue} value={item.value} />
      <Text style={styles.secondary}>{item.label}</Text>
    </View>
  )}</View>;
}

function HeadlineValue({ value }: { value: string }) {
  const local = useLocalStyles();
  const unitStart = value.lastIndexOf(" ");
  return <AnimatedNumber style={local.total} value={value}>
    {value.slice(0, unitStart)}<Text style={local.unit}> {value.slice(unitStart + 1)}</Text>
  </AnimatedNumber>;
}

export default function ActivityScreen({ onSheetBack }: { onSheetBack?: () => void } = {}) {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const today = dayKey();
  const [selectedDate, setSelectedDate] = useState<string>();
  const [period, setPeriod] = useState<ActivityPeriod>("Daily");
  const [periodOpen, setPeriodOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const caretRotation = useDerivedValue(() => withTiming(periodOpen ? 1 : 0, {
    duration: 160, reduceMotion: ReduceMotion.System,
  }));
  const caretMotion = useAnimatedStyle(() => ({ transform: [{ rotate: `${caretRotation.get() * 180}deg` }] }));
  const [pagesBack, setPagesBack] = useState(0);
  const [metric, setMetric] = useState<(typeof series)[number]>("Distance");
  const [history, setHistory] = useState<{ key: string; data: Awaited<ReturnType<typeof readActivityRange>> | null }>();
  const [activity, setActivity] = useState<{ day: string; data: Awaited<ReturnType<typeof readDayActivity>> }>();
  const [failedDay, setFailedDay] = useState("");
  const [reload, setReload] = useState(0);
  const snapshot = useSession(state => state.summary);
  const historyRevision = useSession(state => state.historyRevision);

  const window = useMemo(() => activityWindow(today, period, pagesBack), [today, period, pagesBack]);
  const { start, end } = window;
  const rangeKey = start + "/" + end;
  const daily = period === "Daily";
  const periodLabel = daily && pagesBack === 0 ? "Today" : period;
  const selectedPeriod = daily && pagesBack > 0 ? undefined : period;
  const showDay = daily || period === "Weekly";
  const day = selectedDate && selectedDate >= start && selectedDate <= end ? selectedDate : end;
  const rangeRevision = useSession(state => state.latestRecordedDay &&
    state.latestRecordedDay >= start && state.latestRecordedDay <= end ? state.revision : 0);
  const dayRevision = useSession(state => state.latestRecordedDay === day ? state.sampleRevision : 0);

  useEffect(() => {
    if (daily) return;
    let active = true;
    void readActivityRange(start, end).then(data => { if (active) setHistory({ key: rangeKey, data }); })
      .catch(() => { if (active) setHistory({ key: rangeKey, data: null }); });
    return () => { active = false; };
  }, [daily, start, end, rangeKey, historyRevision, rangeRevision, reload]);

  useEffect(() => {
    if (!showDay) return;
    let active = true;
    void readDayActivity(day).then(data => {
      if (active) { setActivity({ day, data }); setFailedDay(""); }
    }).catch(() => { if (active) setFailedDay(day); });
    return () => { active = false; };
  }, [showDay, day, dayRevision, historyRevision, reload]);

  function selectDate(value: string) {
    tap();
    setSelectedDate(value);
  }

  function changePage(delta: number) {
    tap();
    setPagesBack(current => Math.max(0, current + delta));
    setSelectedDate(undefined);
  }

  function selectPeriod(value: ActivityPeriod) {
    tap();
    setPeriodOpen(false);
    if (value === period && (value !== "Daily" || pagesBack === 0)) return;
    setPeriod(value);
    setPagesBack(0);
    setSelectedDate(undefined);
  }

  const selected = activity?.day === day ? activity.data : undefined;
  const range = history?.key === rangeKey ? history.data : undefined;
  const chart = useMemo(() => range ? summarizeActivity(range.days, window) : undefined, [range, window]);
  const field = metric === "Distance" ? "meters" : "area";
  const values = chart?.buckets.map(bucket => bucket[field]) ?? [];
  const max = Math.max(1, ...values);
  const format = metric === "Distance" ? formatDistance : formatArea;

  const periodTiles: Metric[] = chart && range ? [
    { label: "Distance", value: formatDistance(chart.totals.meters), Icon: Footprints },
    { label: "Territory", value: formatArea(chart.totals.area), Icon: ScanLine },
    { label: "Moving time", value: duration(chart.totals.seconds), Icon: Timer },
    { label: "Places visited", value: range.visits, Icon: MapPin },
  ] : [];
  const activeDays = range?.days.filter(row => row[field] > 0).length ?? 0;

  return <Page title="Activity" onTitleLongPress={() => void discoverEgg(interfaceEggs.activity)} embedded={Boolean(onSheetBack)} onBack={onSheetBack ?? (() => router.navigate("/"))}>
    <View style={local.overview}>
      <View style={[styles.row, local.rangeHeader]}>
        <Text accessibilityRole="header" style={[styles.heading, styles.flex]}>Activity stats</Text>
        <IconAction accessibilityRole="button" accessibilityLabel={`Activity period, ${periodLabel}`}
          accessibilityState={{ expanded: periodOpen }} onPress={() => { tap(); setPeriodOpen(open => !open); }}
          style={local.periodButton}>
          <Text style={styles.buttonText}>{periodLabel}</Text>
          <ActionIcon><Animated.View style={caretMotion}><ChevronDown color={colors.text} size={16} /></Animated.View></ActionIcon>
        </IconAction>
      </View>
      {periodOpen && <Animated.View style={local.periodMenu} entering={reduceMotion ? undefined : enterLift}>{periods.map(option => (
        <Pressable key={option} accessibilityRole="button"
          accessibilityState={{ selected: option === selectedPeriod }}
          onPress={() => selectPeriod(option)}
          style={[local.periodOption, option === selectedPeriod && local.journeySelected]}>
          <Text style={[styles.text, styles.flex]}>{option === "Daily" ? "Today" : option}</Text>
          {option === selectedPeriod && <Check color={colors.text} size={16} />}
        </Pressable>
      ))}</Animated.View>}
      <View style={[styles.row, local.rangeHeader]}>
        <Text style={[styles.secondary, styles.flex]}>
          {daily ? dayFormat.format(dateAtNoon(end)) : `${shortDate.format(dateAtNoon(start))} – ${shortDate.format(dateAtNoon(end))}`}
        </Text>
        <IconAction accessibilityRole="button" accessibilityLabel="Previous activity period" style={local.icon} onPress={() => changePage(1)}>
          <ActionIcon><ChevronLeft color={colors.text} size={19} /></ActionIcon>
        </IconAction>
        <IconAction accessibilityRole="button" accessibilityLabel="Next activity period" accessibilityState={{ disabled: pagesBack === 0 }}
          disabled={pagesBack === 0} style={local.icon} onPress={() => changePage(-1)}>
          <ActionIcon><ChevronRight color={pagesBack ? colors.text : colors.textMuted} size={19} /></ActionIcon>
        </IconAction>
      </View>
      {!daily && (range === null ? <>
        <Text style={styles.secondary}>Could not load activity stats.</Text>
        <Button label="Retry stats" onPress={() => setReload(value => value + 1)} />
      </> : range && chart ? <>
        <View style={local.headline}>
          <HeadlineValue value={format(chart.totals[field])} />
          <Text style={styles.secondary}>
            {metric === "Distance" ? "Distance travelled" : "Territory unlocked"}{" \u00b7 "}{activeDays} {activeDays === 1 ? "active day" : "active days"}
          </Text>
        </View>
        <SegmentedControl items={series} selected={metric} onChange={setMetric} />
        {window.bucketDays > 1 && <Text style={styles.secondary}>{window.bucketDays}-day totals</Text>}
        <View style={local.bars}>{chart.buckets.map(({ first, last }, index) => {
          const active = showDay && first === day;
          const label = first === last ? dayFormat.format(dateAtNoon(first))
            : `${shortDate.format(dateAtNoon(first))} – ${shortDate.format(dateAtNoon(last))}`;
          const description = `${label}, ${format(values[index])}`;
          const bar = <>
            <View style={local.barTrack}>
              <ActivityBar ratio={Math.max(2 / 72, values[index] / max)} selected={active} />
            </View>
            <Text style={[local.dayLabel, active && local.activeLabel]}>
              {showDay ? weekday.format(dateAtNoon(first)) : dateAtNoon(first).getDate()}
            </Text>
          </>;
          return showDay ? <Pressable key={first} accessibilityRole="button" accessibilityState={{ selected: active }}
            accessibilityLabel={description} style={local.column} onPress={() => selectDate(first)}>{bar}</Pressable>
            : <View key={first} accessible accessibilityLabel={description} style={local.column}>{bar}</View>;
        })}</View>
      </> : <Text accessibilityLiveRegion="polite" style={styles.secondary}>Loading activity stats…</Text>)}
    </View>
    {periodTiles.length > 0 && <Section title="Period breakdown">
      <ActivityTiles items={periodTiles} />
    </Section>}
    {showDay && <View style={local.dayDetails}>
      {!daily && <Text accessibilityRole="header" style={styles.heading}>{dayFormat.format(dateAtNoon(day))}</Text>}
      {failedDay === day ? <Card><Text style={styles.secondary}>Could not load activity.</Text>
        <Button label="Retry" onPress={() => { setFailedDay(""); setReload(value => value + 1); }} /></Card>
        : !selected ? <Card><Text accessibilityLiveRegion="polite" style={styles.secondary}>Loading activity…</Text></Card>
        : <View style={local.stack}>
          <View style={local.dayHeadline}>
            <HeadlineValue value={formatDistance(selected.stats?.meters ?? 0)} />
            <Text style={styles.secondary}>Distance recorded</Text>
          </View>
          <ActivityTiles items={[
            { label: "Moving time", value: duration(selected.stats?.seconds ?? 0), Icon: Timer },
            { label: "Territory", value: formatArea(selected.stats?.area ?? 0), Icon: ScanLine },
            { label: "Places visited", value: selected.visits, Icon: MapPin },
          ]} />
          {selected.journeys.length > 0 && <Card>
            <Text accessibilityRole="header" style={styles.heading}>Journeys</Text>
            {selected.journeys.map(journey => <View key={journey.id} style={local.journey}>
              <View style={styles.flex}><Text style={styles.text}>{timeFormat.format(journey.started)}</Text>
                <Text style={styles.secondary}>{duration(journey.seconds)} moving</Text></View>
              <Text style={styles.text}>{formatDistance(journey.meters)}</Text>
            </View>)}
          </Card>}
        </View>}
    </View>}
    <Section title="Lifetime">
      <ActivityTiles items={[
        { label: "Distance", value: formatDistance(snapshot?.metrics.meters ?? 0), Icon: Footprints },
        { label: "Territory", value: formatArea(snapshot?.metrics.squareMeters ?? 0), Icon: ScanLine },
        { label: "Day streak", value: snapshot?.metrics.streak ?? 0, streakActive: (snapshot?.metrics.streak ?? 0) > 0 },
        { label: "Unique cells", value: (snapshot?.metrics.cells ?? 0).toLocaleString(), Icon: Grid2X2 },
        { label: "Places visited", value: snapshot?.metrics.places ?? 0, Icon: MapPin },
        { label: "Landmarks", value: snapshot?.metrics.landmarks ?? 0, Icon: Landmark },
      ]} />
    </Section>
  </Page>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  stack: { gap: 12 },
  rangeHeader: { gap: 1 },
  periodButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: colors.border, borderRadius: corners.surface },
  periodMenu: { borderWidth: 1, borderColor: colors.border, borderRadius: corners.surface, overflow: "hidden" },
  periodOption: { minHeight: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  icon: { width: 44, height: 44, justifyContent: "center", alignItems: "center" },
  overview: { gap: 12, paddingBottom: 8 },
  headline: { gap: 4 },
  dayHeadline: { gap: 4, paddingVertical: 6 },
  dayDetails: { gap: 8 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { flexBasis: "48%", flexGrow: 1, maxWidth: "50%", minHeight: 106, padding: 12, gap: 5,
    backgroundColor: colors.surface, borderRadius: corners.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  wideTile: { flexBasis: "100%", maxWidth: "100%" },
  tileIcon: { width: 30, height: 30, borderRadius: corners.control, backgroundColor: colors.elevated,
    alignItems: "center", justifyContent: "center", marginBottom: 3 },
  tileValue: { color: colors.text, fontSize: 19, fontWeight: "600", fontVariant: ["tabular-nums"] },
  journey: { flexDirection: "row", alignItems: "center", padding: 9, gap: 8, borderRadius: corners.surface },
  journeySelected: { backgroundColor: colors.elevated },
  total: { color: colors.text, fontSize: 48, fontWeight: "600", letterSpacing: -1.8, fontVariant: ["tabular-nums"] },
  unit: { color: colors.textSecondary, fontSize: 19, fontWeight: "500", letterSpacing: 0 },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 4, marginTop: 3 },
  column: { flex: 1, alignItems: "center", gap: 7 },
  barTrack: { width: "68%", maxWidth: 24, height: 72, overflow: "hidden", justifyContent: "flex-end" },
  bar: { width: "100%", height: "100%", transformOrigin: "center bottom", backgroundColor: colors.textMuted, borderRadius: 5 },
  barSelected: { backgroundColor: colors.chartHighlight },
  dayLabel: { color: colors.textSecondary, fontSize: 11 },
  activeLabel: { color: colors.text, fontWeight: "700" },
}));
