import { usePullToRefresh } from "../../components/ui/usePullToRefresh";
import { corners } from "../../theme/corners";
import { typography } from "../../theme/typography";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import BottomSheet, { BottomSheetScrollView, useBottomSheetSpringConfigs, type BottomSheetBackgroundProps } from "@gorhom/bottom-sheet";
import { Easing, interpolate, useDerivedValue, type SharedValue } from "react-native-reanimated";
import { router } from "expo-router";
import { usePostHog } from "posthog-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MapPin, X } from "lucide-react-native";
import { Button, Stat, formatArea, formatDistance, useStyles, tap } from "../../components/ui/primitives";
import IconButton from "../../components/ui/IconButton";
import { Surface } from "../../components/ui/Surface";
import { statusText, useSession } from "../../store/session";
import { useColors, themedStyles } from "../../theme/useTheme";
import type { SwipeTarget } from "../../database/repository";
import ExploreMenu, { type ExploreDestination } from "./ExploreMenu";
import PlacesScreen from "../../screens/PlacesScreen";
import ActivityScreen from "../../screens/ActivityScreen";
import AchievementsScreen from "../../screens/AchievementsScreen";

function SheetBackground({ style, pointerEvents }: BottomSheetBackgroundProps) {
  const local = useLocalStyles();
  return <Surface pointerEvents={pointerEvents} style={[style, local.background]} />;
}

const journeyDate = new Intl.DateTimeFormat(undefined, {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

const swipeDestinations: Record<SwipeTarget, ExploreDestination> = {
  Exploration: "log", Run: "/run", Places: "/places", Activity: "/activity", Achievements: "/achievements",
};

export default memo(function ExploreSummary({ position, animatedIndex, onChange, onTrack, onSave, onRun }: {
  animatedIndex: SharedValue<number>;
  position: number; onChange: (index: number) => void; onTrack: () => void; onSave: () => void; onRun: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const pull = usePullToRefresh();
  const posthog = usePostHog();
  const sheet = useRef<BottomSheet>(null);
  const [destination, setDestination] = useState<Exclude<ExploreDestination, "log" | "/run"> | null>(null);
  const { bottom } = useSafeAreaInsets();
  const snapshot = useSession(state => state.summary);
  const status = useSession(state => state.status);
  const fix = useSession(state => state.fix !== null);
  const swipeTarget = useSession(state => state.preferences.swipeTarget);
  const tracking = useSession(state => state.preferences.tracking);
  const offerBackground = useSession(state => state.backgroundAvailable && !state.backgroundTracking && state.permission === "Granted");
  const stops = useMemo(() => ["52%", "83%"], []);
  const spring = useBottomSheetSpringConfigs({ damping: 32, stiffness: 360, mass: 1, overshootClamping: false });
  const today = snapshot?.today;
  const active = status === "live";
  const canPause = tracking && ["live", "searching", "weak", "checking"].includes(status);
  const open = position >= 0;
  const dockBottom = Math.max(bottom, 10) + 6;
  const dockVisibility = useDerivedValue(() => interpolate(animatedIndex.get(), [-1, -0.68], [1, 0], "clamp"));

  const closeDrawer = useCallback(() => {
    sheet.current?.close({ duration: 165, easing: Easing.in(Easing.cubic) });
  }, []);

  const selectDestination = useCallback((value: ExploreDestination) => {
    if (value === "/run") {
      onRun();
      return;
    }
    if (value === "log") {
      setDestination(null);
      sheet.current?.snapToIndex(0);
      return;
    }
    setDestination(value);
    sheet.current?.snapToIndex(1);
    if (value !== destination) void posthog.screen(value.slice(1));
  }, [destination, onRun, posthog]);

  const openDefault = useCallback(() => selectDestination(swipeDestinations[swipeTarget]), [selectDestination, swipeTarget]);

  return <>
    <BottomSheet ref={sheet} index={-1} animatedIndex={animatedIndex} snapPoints={stops} enableDynamicSizing={false}
      detached bottomInset={dockBottom} style={local.sheet}
      animationConfigs={spring} animateOnMount={false} enablePanDownToClose backgroundComponent={SheetBackground}
      handleIndicatorStyle={local.handle} onChange={index => {
        if (index === -1) setDestination(null);
        if (index !== position) tap();
        onChange(index);
      }}>
      {destination === "/places" ? <PlacesScreen onSheetBack={closeDrawer} onShowMap={closeDrawer} /> :
        destination === "/achievements" ? <AchievementsScreen onSheetBack={closeDrawer} /> :
      <BottomSheetScrollView {...pull} key={destination ?? "explore"} keyboardShouldPersistTaps="handled" contentContainerStyle={local.content}
        accessibilityElementsHidden={!open} importantForAccessibility={open ? "auto" : "no-hide-descendants"}>
        {destination ? <View>
          {destination === "/activity" && <ActivityScreen onSheetBack={closeDrawer} />}
        </View> : <>
          <View style={local.summary}>
            <View style={styles.flex}>
              <Text accessibilityRole="header" style={local.title}>Exploration log</Text>
              <View style={local.tracking}>
                <View style={[local.status, active && local.active]} />
                <Text accessibilityLiveRegion="polite" style={[styles.secondary, styles.flex]}>{statusText[status]}</Text>
              </View>
            </View>
            <IconButton inset size={44} label="Close exploration log" onPress={closeDrawer}>
              <X color={colors.textSecondary} size={20} />
            </IconButton>
          </View>
          <View style={local.details}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button label={canPause ? "Pause" : tracking ? "Retry" : "Enable"} kind={canPause ? "secondary" : "primary"} onPress={onTrack} />
              </View>
              <View style={local.save}>
                <Button label="Save here" disabled={!fix} onPress={onSave} icon={MapPin} />
              </View>
            </View>
            {!!tracking && offerBackground && <Button label="Set up background tracking" onPress={() => router.push("/settings")} />}
            <View style={styles.section}>
              <Text accessibilityRole="header" style={local.sectionTitle}>Today</Text>
              <View style={local.group}>
                <View style={styles.statRow}>
                  <Stat label="Distance" value={formatDistance(today?.meters ?? 0)} />
                  <Stat label="New territory" value={formatArea(today?.area ?? 0)} />
                </View>
                <View style={styles.statRow}>
                  <Stat label="Cells unlocked" value={today?.cells ?? 0} />
                  <Stat label="Places visited" value={snapshot?.visitsToday ?? 0} />
                </View>
                <View style={[styles.statRow, local.totals]}>
                  <Stat label="Landmarks" value={snapshot?.metrics.landmarks ?? 0} />
                  <Stat label="Day streak" value={snapshot?.metrics.streak ?? 0} />
                </View>
              </View>
            </View>
            <Text accessibilityRole="header" style={local.sectionTitle}>Recent journeys</Text>
            {snapshot?.journeys.length ? snapshot.journeys.slice(0, 3).map(journey => <View key={journey.id} style={styles.row}>
              <Text style={[styles.secondary, styles.flex]}>{journeyDate.format(journey.started)}</Text>
              <Text style={local.journeyDistance}>{formatDistance(journey.meters)}</Text>
            </View>) : <Text style={styles.secondary}>Your journeys appear here after you start exploring.</Text>}
          </View>
        </>}
      </BottomSheetScrollView>}
    </BottomSheet>
    <ExploreMenu bottom={dockBottom} hidden={open} visibility={dockVisibility}
      onSelect={selectDestination} onSwipeUp={openDefault} />
  </>;
});

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  sheet: { marginHorizontal: 14 },
  background: { borderRadius: 18 },
  handle: { backgroundColor: colors.textMuted, width: 36, height: 4 },
  content: { paddingHorizontal: 16, paddingBottom: 24, gap: 14 },
  details: { gap: 15 },
  summary: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 57 },
  title: { ...typography.title, color: colors.text },
  sectionTitle: { ...typography.heading, color: colors.text },
  journeyDistance: { ...typography.label, color: colors.text, fontVariant: ["tabular-nums"] },
  tracking: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 3 },
  save: { flex: 1.3 },
  totals: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 12 },
  group: { padding: 14, gap: 14, borderRadius: corners.surface, backgroundColor: colors.background },
  status: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.textMuted },
  active: { backgroundColor: colors.success },
}));
