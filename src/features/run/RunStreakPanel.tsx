import { corners } from "../../theme/corners";
import { useCallback, useEffect, useRef } from "react";
import { BackHandler, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Check } from "lucide-react-native";
import { BottomSheetBackdrop, BottomSheetModal, BottomSheetScrollView, type BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { ReduceMotion, useReducedMotion, withDelay, withSpring } from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { Button, useStyles } from "../../components/ui/primitives";
import StreakFlame from "../../components/ui/StreakFlame";
import AnimatedNumber from "../../components/ui/AnimatedNumber";
import { Surface } from "../../components/ui/Surface";
import type { readRunStreak } from "../../database/repository";
import { useColors, themedStyles } from "../../theme/useTheme";
import { precedingDay } from "../exploration/engine";

const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const fullDate = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const celebrationSpring = { stiffness: 350, damping: 19, mass: 0.75, reduceMotion: ReduceMotion.System };

function enterBadge() {
  "worklet";
  return {
    initialValues: { transform: [{ scale: 0.76 }, { translateY: 8 }] },
    animations: { transform: [
      { scale: withSpring(1, celebrationSpring) },
      { translateY: withSpring(0, celebrationSpring) },
    ] },
  };
}

function enterConfetti() {
  "worklet";
  return {
    initialValues: { transform: [{ scale: 0.64 }, { rotate: "-9deg" }] },
    animations: { transform: [
      { scale: withDelay(60, withSpring(1, celebrationSpring), ReduceMotion.System) },
      { rotate: withDelay(60, withSpring("0deg", celebrationSpring), ReduceMotion.System) },
    ] },
  };
}

const enterDays = Array.from({ length: 7 }, (_, index) => {
  const delay = 140 + index * 26;
  return function enterDay() {
    "worklet";
    return {
      initialValues: { transform: [{ scale: 0.82 }, { translateY: 6 }] },
      animations: { transform: [
        { scale: withDelay(delay, withSpring(1, celebrationSpring), ReduceMotion.System) },
        { translateY: withDelay(delay, withSpring(0, celebrationSpring), ReduceMotion.System) },
      ] },
    };
  };
});

function StreakBackdrop(props: BottomSheetBackdropProps) {
  return <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.32} pressBehavior="close" />;
}

function StreakConfetti({ animate }: { animate: boolean }) {
  const colors = useColors();
  return <Animated.View pointerEvents="none" style={StyleSheet.absoluteFill}
    entering={animate ? enterConfetti : undefined}>
    <Svg width="100%" height="100%" viewBox="0 0 320 136" accessible={false}>
      <Path d="M16 50c9-8 25-7 25 3 0 5-10 6-10-2 0-8 9-11 20-10M256 35c12 8 10 18 1 18-7 0-8-9 0-11 9-2 18 3 22 9M29 105c3-9 10-12 17-11M283 91c-2 7-7 12-15 14"
        fill="none" stroke={colors.border} strokeWidth={2} strokeLinecap="round" />
      <Path d="m55 21 6 5m-38 48 7-2m61 25-4 6m139-75 4-7m31 58 7 2m23-17 6-4"
        fill="none" stroke={colors.border} strokeWidth={2} strokeLinecap="round" />
      <Rect x={70} y={56} width={7} height={7} rx={1} fill={colors.elevated} transform="rotate(-24 73 59)" />
      <Rect x={244} y={101} width={9} height={6} rx={1} fill={colors.border} transform="rotate(33 248 104)" />
      <Rect x={287} y={23} width={7} height={7} rx={1} fill={colors.elevated} transform="rotate(27 290 26)" />
      <Circle cx={64} cy={97} r={2.5} fill={colors.border} />
      <Circle cx={233} cy={59} r={2.5} fill={colors.border} />
      <Circle cx={295} cy={106} r={3} fill={colors.elevated} />
    </Svg>
  </Animated.View>;
}

export default function RunStreakPanel({ streak, onClose }: {
  streak: Awaited<ReturnType<typeof readRunStreak>> | null | undefined;
  onClose: () => void;
}) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const styles = useStyles();
  const local = useLocalStyles();
  const sheet = useRef<BottomSheetModal>(null);
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const close = useCallback(() => sheet.current?.dismiss(), []);
  const ranToday = Boolean(streak?.days.includes(streak.today));

  useEffect(() => {
    sheet.current?.present();
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => back.remove();
  }, [close]);

  return <BottomSheetModal ref={sheet} enablePanDownToClose topInset={top + 8}
    maxDynamicContentSize={Math.max(0, height - top - 16)} backdropComponent={StreakBackdrop}
    backgroundStyle={local.background} handleIndicatorStyle={local.handle} onDismiss={onClose}>
    <BottomSheetScrollView accessibilityViewIsModal contentContainerStyle={[local.content, { paddingBottom: bottom + 16 }]}>
      <Text accessibilityRole="header" style={styles.title}>Run streak</Text>
      {streak ? <Surface style={local.card}>
        <View style={local.hero}>
          <StreakConfetti animate={!reduceMotion} />
          <Animated.View style={local.summary} entering={reduceMotion ? undefined : enterBadge}>
            <StreakFlame size={27} active={streak.count > 0} />
            <AnimatedNumber style={local.count} value={streak.count} />
          </Animated.View>
          <Text style={local.title}>{streak.count === 1 ? "Day" : "Days"} in a row</Text>
        </View>
        <Text style={[styles.secondary, local.status, ranToday && local.completedText]}>
          {ranToday ? "You logged a run today." : streak.count > 0
            ? "Finish a run today to keep your streak." : "Finish a run to start your streak."}
        </Text>
        <View style={local.tracker}>
          <View style={local.weekHeader}>
            <Text style={local.weekTitle}>Last 7 days</Text>
            <Text style={local.weekCount}>{streak.days.length} of 7 complete</Text>
          </View>
          <View style={local.week}>
            {Array.from({ length: 7 }, (_, index) => {
              const day = precedingDay(streak.today, 6 - index);
              const date = new Date(day + "T12:00:00");
              const complete = streak.days.includes(day);
              const today = day === streak.today;
              return <View key={day} accessible style={local.day}
                accessibilityLabel={`${fullDate.format(date)}${today ? ", today" : ""}, ${complete ? "run completed" : "no completed run"}`}>
                <Animated.View entering={reduceMotion ? undefined : enterDays[index]}
                  style={[local.mark, complete && local.complete, today && local.todayMark]}>
                  {complete ? <Check size={16} strokeWidth={2.4} color={colors.success} /> : <View style={local.dash} />}
                </Animated.View>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[local.dayLabel, today && local.todayLabel]}>
                  {today ? "Today" : weekday.format(date)}
                </Text>
              </View>;
            })}
          </View>
        </View>
      </Surface> : <Text accessibilityLiveRegion="polite" style={styles.secondary}>
        {streak === null ? "Couldn’t load your run streak." : "Loading streak…"}
      </Text>}
      <Button kind="primary" label="Done" onPress={close} />
    </BottomSheetScrollView>
  </BottomSheetModal>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  background: { borderRadius: corners.surface, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
  handle: { backgroundColor: colors.textMuted },
  content: { paddingHorizontal: 16, paddingTop: 6, gap: 12 },
  card: { backgroundColor: colors.background, padding: 14, gap: 12 },
  hero: { minHeight: 120, alignItems: "center", justifyContent: "center", gap: 8 },
  summary: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth,
    borderRadius: corners.surface, minWidth: 76, minHeight: 64, paddingHorizontal: 10 },
  count: { color: colors.text, fontSize: 40, fontWeight: "700", letterSpacing: -1.2, fontVariant: ["tabular-nums"] },
  title: { color: colors.text, fontSize: 16, fontWeight: "600", textAlign: "center" },
  status: { textAlign: "center" },
  completedText: { color: colors.success },
  tracker: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 12, gap: 10 },
  weekHeader: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 4 },
  weekTitle: { color: colors.text, fontSize: 14, fontWeight: "600" },
  weekCount: { color: colors.textMuted, fontSize: 12, fontVariant: ["tabular-nums"] },
  week: { flexDirection: "row", gap: 4 },
  day: { flex: 1, minWidth: 0, alignItems: "center", gap: 6 },
  dayLabel: { color: colors.textMuted, fontSize: 11 },
  todayLabel: { color: colors.text, fontWeight: "700" },
  mark: { width: "100%", maxWidth: 36, height: 32, borderRadius: corners.control,
    backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
    alignItems: "center", justifyContent: "center" },
  complete: { backgroundColor: colors.elevated },
  todayMark: { borderColor: colors.textMuted },
  dash: { width: 8, height: 1, backgroundColor: colors.textMuted },
}));
