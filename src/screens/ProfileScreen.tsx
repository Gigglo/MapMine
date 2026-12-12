import Toggle from "../components/ui/Toggle";
import { corners } from "../theme/corners";
import { useState } from "react";
import { Alert, Linking, Modal, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Bell, BookOpen, Download, Mail, Settings2, Star } from "lucide-react-native";
import IconButton from "../components/ui/IconButton";
import { ActionIcon, IconAction } from "../components/ui/IconMotion";
import ProgressFill from "../components/ui/ProgressFill";
import AnimatedNumber from "../components/ui/AnimatedNumber";
import { Button, Card, Chips, Field, Page, Section, formatArea, formatDistance, useStyles } from "../components/ui/primitives";
import { clearHistory, swipeTargets, type Mode } from "../database/repository";
import { levelFor, milestones } from "../features/achievements/milestones";
import { interfaceEggs } from "../features/easterEggs/catalog";
import { EggJournal } from "../features/easterEggs/EggSurfaces";
import { useEggClicks } from "../features/easterEggs/useEggClicks";
import NotificationPanel from "../features/engagement/NotificationPanel";
import Walkthrough from "../features/onboarding/Walkthrough";
import BrandImage from "../features/profile/BrandImage";
import { chooseBrandLogo, resetBrandLogo, useBrandLogo } from "../features/profile/branding";
import { removeCachedExport, sharePersonalData } from "../features/profile/personalExport";
import { enableTracking, refresh, report, statusText, updatePreferences, useSession } from "../store/session";
import { useColors, themedStyles } from "../theme/useTheme";

const retention = ["7 days", "30 days", "90 days"] as const;
const modes = ["Explore", "Normal", "Heatmap", "Places"] as const;
const contactEmail = "yashguptaadfg@gmail.com";
const areaDecimal = new Intl.NumberFormat().formatToParts(1.1).find(part => part.type === "decimal")?.value ?? ".";

type ProfileMetric = { label: string; value: string | number; detail?: string };

function measurement(text: string, decimal = ".") {
  const unitStart = text.lastIndexOf(" ");
  const decimalStart = text.slice(0, unitStart).lastIndexOf(decimal);
  const detailStart = decimalStart === -1 ? unitStart : decimalStart;
  return { value: text.slice(0, detailStart), detail: text.slice(detailStart) };
}

function ProfileStats({ items }: { items: ProfileMetric[] }) {
  const local = useLocalStyles();
  return <View style={local.statsCard}>
    {items.map(({ label, value, detail }, index) =>
      <View key={label} accessible accessibilityLabel={`${label}, ${value}${detail ?? ""}`}
        style={[local.statRow, index > 0 && local.statDivider]}>
        <Text style={local.statLabel}>{label}</Text>
        <AnimatedNumber value={`${value}${detail ?? ""}`} numberOfLines={1} adjustsFontSizeToFit
          minimumFontScale={0.8} style={local.statValue}>
          {value}{detail && <Text style={local.statDetail}>{detail}</Text>}
        </AnimatedNumber>
      </View>
    )}
  </View>;
}

export default function ProfileScreen({ settings = false }: { settings?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const { source: logo, custom } = useBrandLogo();
  const preferences = useSession(state => state.preferences);
  const summary = useSession(state => state.summary);
  const status = useSession(state => state.status);
  const backgroundTracking = useSession(state => state.backgroundTracking);
  const backgroundAvailable = useSession(state => state.backgroundAvailable);
  const permission = useSession(state => state.permission);
  const savedPlaces = useSession(state => state.places.length);
  const [name, setName] = useState(preferences.name);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [journalOpen, setJournalOpen] = useState(false);
  const countLogoClick = useEggClicks(interfaceEggs.logo, 5);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const xp = summary?.unlocked.reduce((total, award) => total + award.xp, 0) ?? 0;
  const level = levelFor(xp);

  async function execute(work: () => Promise<void | string>, message: string) {
    setBusy(true);
    setFeedback("");
    try { setFeedback((await work()) ?? message); }
    catch { setFeedback("The operation could not be completed. Try again."); }
    finally { setBusy(false); }
  }

  function confirm(reset: boolean) {
    Alert.alert(reset ? "Reset exploration?" : "Clear location history?",
      reset ? "This deletes territory, landmark discoveries, statistics, achievements, and recorded location activity. Saved places stay on this device."
        : "This deletes GPS samples, heatmap records, journeys, saved runs, and visits. Discovered territory and aggregate exploration totals are kept.", [
        { text: "Cancel", style: "cancel" },
        { text: reset ? "Reset" : "Clear", style: "destructive", onPress: () => void execute(async () => {
          await updatePreferences({ tracking: 0 });
          await removeCachedExport();
          await clearHistory(reset);
          useSession.setState(state => ({
            award: null,
            historyClearRevision: state.historyClearRevision + 1,
            ...(reset ? { unlockedLandmarks: {}, recentLandmark: null } : {}),
          }));
          await refresh();
        }, reset ? "Exploration reset. Tracking is paused." : "Location history cleared. Tracking is paused.") },
      ]);
  }

  return <Page title={settings ? "Settings" : "Profile"}
    action={!settings && <IconButton size={44} label="Notifications" onPress={() => setShowNotifications(true)}>
      <Bell size={19} color={colors.text} />
    </IconButton>}
    onBack={() => router.canGoBack() ? router.back() : router.replace("/")}>
    {!settings ? <>
      <Card>
        <View style={styles.row}>
          <IconAction accessibilityRole="button" accessibilityLabel="MapMine logo" onPress={countLogoClick} onLongPress={() => setJournalOpen(true)}>
            <ActionIcon><BrandImage source={logo} style={{ width: 56, height: 56, borderRadius: corners.control }} /></ActionIcon>
          </IconAction>
          <View style={styles.flex}>
            <Text style={styles.heading}>{preferences.name}</Text>
            <AnimatedNumber value={xp} style={styles.secondary}>Level {level} · {xp.toLocaleString()} XP</AnimatedNumber>
            <View accessibilityLabel={`${250 - xp % 250} XP to next level`} style={local.track}>
              <ProgressFill key={level} fraction={(xp % 250) / 250} color={colors.text} />
            </View>
          </View>
        </View>
      </Card>
      <Section title="Today">
        <ProfileStats items={[
          { label: "Distance", ...measurement(formatDistance(summary?.today.meters ?? 0)) },
          { label: "New territory", ...measurement(formatArea(summary?.today.area ?? 0), areaDecimal) },
          { label: "Places visited", value: (summary?.visitsToday ?? 0).toLocaleString() },
        ]} />
      </Section>
      <Section title="Lifetime">
        <ProfileStats items={[
          { label: "Travelled", ...measurement(formatDistance(summary?.metrics.meters ?? 0)) },
          { label: "Discovered", ...measurement(formatArea(summary?.metrics.squareMeters ?? 0), areaDecimal) },
          { label: "Day streak", value: (summary?.metrics.streak ?? 0).toLocaleString() },
          { label: "Landmarks", value: (summary?.metrics.landmarks ?? 0).toLocaleString() },
          { label: "Explored cells", value: (summary?.metrics.cells ?? 0).toLocaleString() },
          { label: "Achievements", value: summary?.unlocked.length ?? 0, detail: `/${milestones.length}` },
          { label: "Saved places", value: savedPlaces.toLocaleString() },
          { label: "Places visited", value: (summary?.metrics.places ?? 0).toLocaleString() },
        ]} />
      </Section>
      <Button label="Settings" onPress={() => router.push("/settings")} icon={Settings2} />
      <Button label="Star MapMine on GitHub" icon={Star}
        onPress={() => void Linking.openURL("https://github.com/Gigglo/MapMine").catch(report)} />
    </> : <>
      <Section title="Profile name">
        <Field value={name} onChangeText={setName} accessibilityLabel="Profile name" maxLength={60} />
        <Button label="Save name" disabled={!name.trim() || name.trim() === preferences.name}
          onPress={() => void execute(() => updatePreferences({ name: name.trim() }), "Name saved.")} />
      </Section>
      <Section title="Location tracking">
        <Card>
          <Text style={styles.text}>{statusText[status]}</Text>
          <Text style={styles.secondary}>Foreground permission · {permission === "Unknown" ? "Not requested" : permission}</Text>
          <Text style={styles.secondary}>Allow background location to record journeys and reveal territory while your screen is locked or another app is open. Precise history stays on this device until you share an export.</Text>
          <Button label={preferences.tracking ? "Pause tracking" : "Enable tracking"}
            onPress={() => void (preferences.tracking ? updatePreferences({ tracking: 0 }) : enableTracking()).catch(report)} />
          {preferences.tracking === 1 && permission === "Granted" && backgroundAvailable && (
            backgroundTracking ? <Text style={styles.secondary}>Background tracking is on.</Text> : <>
              <Button label="Allow background location" onPress={() => useSession.setState(state => ({
                backgroundTrackingAttempt: state.backgroundTrackingAttempt + 1,
              }))} />
              <Button label="Open location settings" onPress={() => void Linking.openSettings().catch(report)} />
            </>
          )}
          {status === "denied" && <Button label="Request location permission" onPress={() => void enableTracking().catch(report)} />}
          {(status === "blocked" || status === "off") && <Button label="Open device settings" onPress={() => void Linking.openSettings().catch(report)} />}
        </Card>
      </Section>
      <Section title="Appearance and feedback">
        <Card>
          <View style={styles.row}>
            <Text style={[styles.text, styles.flex]}>Light theme</Text>
            <Toggle accessibilityLabel="Light theme" value={preferences.theme === "light"} disabled={savingTheme}
              onValueChange={value => {
                setSavingTheme(true);
                void updatePreferences({ theme: value ? "light" : "dark" }).catch(report)
                  .finally(() => setSavingTheme(false));
              }} />
          </View>
        </Card>
        <Text style={styles.heading}>Font size</Text>
        <Text style={styles.secondary}>Auto adjusts to your screen width.</Text>
        <Chips items={["Auto", "Small", "Regular", "Large"] as const} selected={preferences.fontSize}
          onChange={fontSize => void updatePreferences({ fontSize }).catch(report)} />
        <Card>
          <View style={styles.row}>
            <BrandImage source={logo} style={{ width: 48, height: 48, borderRadius: corners.control }} />
            <View style={styles.flex}><Text style={styles.text}>App logo</Text><Text style={styles.secondary}>Shown in your profile and on the map.</Text></View>
          </View>
          <Button label="Choose logo" disabled={busy} onPress={() => void execute(chooseBrandLogo, "")} />
          {custom && <Button label="Restore MapMine logo" disabled={busy}
            onPress={() => void execute(resetBrandLogo, "Logo restored.")} />}
        </Card>
        <Text style={styles.heading}>Open on swipe up</Text>
        <Text style={styles.secondary}>Swipe up from the bottom bar on the map to open your default view.</Text>
        <Chips items={swipeTargets} selected={preferences.swipeTarget} horizontal
          onChange={swipeTarget => void updatePreferences({ swipeTarget }).catch(report)} />
        <Text style={styles.heading}>Preferred map layer</Text>
        <Chips items={modes} selected={modes.find(mode => mode.toLowerCase() === preferences.mode) ?? "Explore"}
          onChange={value => void updatePreferences({ mode: value.toLowerCase() as Mode }).catch(report)} />
        <Button label={preferences.haptics ? "Turn haptics off" : "Turn haptics on"}
          onPress={() => void updatePreferences({ haptics: preferences.haptics ? 0 : 1 }).catch(report)} />
      </Section>
      <Section title="Help">
        <Button label="Report an issue" onPress={() => void Linking.openURL("https://github.com/Gigglo/MapMine/issues/new").catch(report)} />
        <Button label="App walkthrough" icon={BookOpen} onPress={() => setWalkthroughOpen(true)} />
        <Button label={contactEmail} icon={Mail}
          onPress={() => void Linking.openURL(`mailto:${contactEmail}`).catch(() => {
            Alert.alert("Could not open your email app", contactEmail);
          })} />
      </Section>
      <Section title="Notifications">
        <Button label="Manage reminders and alerts" onPress={() => setShowNotifications(true)}
          icon={Bell} />
      </Section>
      <Section title="Privacy and data">
        <Text style={styles.secondary}>GPS samples and saved run routes follow this limit. Run summaries and personal records stay until you clear location history.</Text>
        <Chips items={retention} selected={retention.find(value => parseInt(value, 10) === preferences.retention) ?? "30 days"}
          onChange={value => void execute(() => updatePreferences({ retention: parseInt(value, 10) }), "Retention updated.")} />
        <Button label="Export personal data" disabled={busy} onPress={() => void execute(async () =>
          await sharePersonalData() ? undefined : "File sharing is unavailable on this device.", "Export file prepared.")}
          icon={Download} />
        <Button label="Clear location history" disabled={busy} kind="danger" onPress={() => confirm(false)} />
        <Button label="Reset exploration progress" disabled={busy} kind="danger" onPress={() => confirm(true)} />
      </Section>
    </>}
    {feedback ? <Text accessibilityLiveRegion="polite" style={styles.secondary}>{feedback}</Text> : null}
    {journalOpen && <EggJournal onClose={() => setJournalOpen(false)} />}
    {walkthroughOpen && <Modal visible animationType="none" onRequestClose={() => setWalkthroughOpen(false)}>
      <Walkthrough onFinish={() => setWalkthroughOpen(false)} />
    </Modal>}
    {showNotifications && <NotificationPanel onClose={() => setShowNotifications(false)} />}
  </Page>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  statsCard: { backgroundColor: colors.surface, borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: corners.surface, paddingHorizontal: 14 },
  statRow: { flexDirection: "row", alignItems: "baseline", gap: 12, paddingVertical: 12 },
  statDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  statLabel: { flex: 1, fontSize: 14, color: colors.textSecondary },
  statValue: { maxWidth: "55%", textAlign: "right", fontSize: 16, fontWeight: "600",
    fontVariant: ["tabular-nums"], color: colors.text },
  statDetail: { color: colors.textMuted, fontSize: 13, fontWeight: "500" },
  track: { height: 4, backgroundColor: colors.elevated, borderRadius: 3, marginTop: 7, overflow: "hidden" },
}));
