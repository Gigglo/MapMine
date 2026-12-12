import { memo, useMemo, useState } from "react";
import { Pressable, SectionList, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { BottomSheetSectionList } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Share2, Trophy } from "lucide-react-native";
import { router } from "expo-router";
import { usePullToRefresh } from "../components/ui/usePullToRefresh";
import { corners } from "../theme/corners";
import { useColors, themedStyles } from "../theme/useTheme";
import { Card, Page, useStyles, tap } from "../components/ui/primitives";
import { Surface } from "../components/ui/Surface";
import IconButton from "../components/ui/IconButton";
import Panel from "../components/ui/Panel";
import ProgressFill from "../components/ui/ProgressFill";
import AnimatedNumber from "../components/ui/AnimatedNumber";
import type { Unlock } from "../database/repository";
import BadgeImage from "../features/achievements/BadgeImage";
import AchievementStory, { type EarnedStory } from "../features/achievements/AchievementStory";
import { advancedMilestones, coreMilestones, levelFor, milestones, type Milestone } from "../features/achievements/milestones";
import { useSession } from "../store/session";
import { interfaceEggs } from "../features/easterEggs/catalog";
import { discoverEgg } from "../features/easterEggs/discovery";

const groups = [
  { title: "Milestones", items: coreMilestones },
  { title: "Long-term challenges", items: advancedMilestones },
] as const;

function progressText(progress: number) {
  return progress > 0 && progress < 0.01 ? "<1%" : `${Math.floor(progress * 100)}%`;
}

function AchievementStatus({ item, award, progress }: { item: Milestone; award?: Unlock; progress: number }) {
  const colors = useColors();
  const local = useLocalStyles();
  if (award) return <View style={local.earnedRow}>
    <Check size={13} color={colors.success} />
    <Text style={local.earnedLabel}>Earned</Text>
    <Text style={local.meta}>+{award.xp.toLocaleString()} XP</Text>
  </View>;

  return <>
    <Text style={local.meta}>{progressText(progress)} complete · {item.xp.toLocaleString()} XP</Text>
    <View style={local.track}><View style={[local.fill, { width: `${progress * 100}%` }]} /></View>
  </>;
}

const AchievementTile = memo(function AchievementTile({ item, award, progress, columns, onSelect, onShare }: {
  item: Milestone;
  award?: Unlock;
  progress: number;
  columns: number;
  onSelect: (item: Milestone) => void;
  onShare: (story: EarnedStory) => void;
}) {
  const colors = useColors();
  const local = useLocalStyles();
  return <Surface style={[local.tile, columns === 3 ? local.third : local.half]}>
    <Pressable accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${award ? "earned" : progressText(progress) + " complete"}`}
      style={({ pressed }) => [local.tileButton, pressed && local.pressed]}
      onPress={() => { tap(); onSelect(item); }}>
      <View style={local.cover}><BadgeImage id={item.id} muted={!award} /></View>
      <View style={local.caption}>
        <Text numberOfLines={2} style={local.name}>{item.name}</Text>
        <AchievementStatus item={item} award={award} progress={progress} />
      </View>
    </Pressable>
    {award && <View style={local.share}>
      <IconButton size={44} label={`Share ${item.name}`} onPress={() => onShare({ milestone: item, award })}>
        <Share2 size={17} color={colors.text} />
      </IconButton>
    </View>}
  </Surface>;
});

export default function AchievementsScreen({ onSheetBack }: { onSheetBack?: () => void } = {}) {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const { width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const columns = width >= 640 ? 3 : 2;
  const pull = usePullToRefresh(undefined, onSheetBack ? 0 : top);
  const Gallery = onSheetBack ? BottomSheetSectionList : SectionList;
  const summary = useSession(state => state.summary);
  const [story, setStory] = useState<EarnedStory | null>(null);
  const [selected, setSelected] = useState<Milestone | null>(null);
  const unlocked = summary?.unlocked;
  const awards = useMemo(() => new Map(unlocked?.map(award => [award.id, award])), [unlocked]);
  const sections = useMemo(() => groups.map(({ title, items }) => ({
    title,
    data: Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
      items.slice(row * columns, (row + 1) * columns)),
  })), [columns]);
  const xp = unlocked?.reduce((total, item) => total + item.xp, 0) ?? 0;
  const level = levelFor(xp);
  const levelXp = xp % 250;
  const earnedCount = milestones.filter(item => awards.has(item.id)).length;
  const selectedAward = selected ? awards.get(selected.id) : undefined;

  function progressFor(item: Milestone) {
    return Math.min(1, (summary?.metrics[item.metric] ?? 0) / item.target);
  }

  const header = <View style={local.galleryHeader}>
    <Page title="Achievements" onTitleLongPress={() => void discoverEgg(interfaceEggs.achievements)}
      embedded onBack={onSheetBack ?? (() => router.navigate("/"))} />
    <Card>
      <View style={styles.row}>
        <View style={local.badge}><Trophy size={23} color={colors.text} /></View>
        <View style={styles.flex}>
          <AnimatedNumber accessibilityRole="header" style={local.level} value={level}>Level {level}</AnimatedNumber>
          <AnimatedNumber style={local.meta} value={xp}>{xp.toLocaleString()} total XP</AnimatedNumber>
        </View>
        <View style={local.collection}>
          <AnimatedNumber style={local.collectionCount} value={earnedCount}>
            {earnedCount}<Text style={local.meta}> / {milestones.length}</Text>
          </AnimatedNumber>
          <Text style={local.meta}>Unlocked</Text>
        </View>
      </View>
      <View accessible accessibilityRole="progressbar" accessibilityLabel="XP to next level"
        accessibilityValue={{ min: 0, max: 250, now: levelXp }} style={local.levelProgress}>
        <View style={local.levelTrack}><ProgressFill key={level} fraction={levelXp / 250} color={colors.chartHighlight} /></View>
        <Text style={local.meta}>{250 - levelXp} XP to next level</Text>
      </View>
    </Card>
  </View>;

  return <>
    <Gallery {...pull} key={columns} sections={sections} keyExtractor={row => row[0].id}
      style={[styles.flex, !onSheetBack && styles.page]}
      contentContainerStyle={[local.gallery, !onSheetBack && { paddingTop: top + 12, paddingBottom: bottom + 24 }]}
      stickySectionHeadersEnabled={false} ListHeaderComponent={header}
      renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={[styles.heading, local.sectionTitle]}>
        {section.title}
      </Text>}
      initialNumToRender={5} maxToRenderPerBatch={5} windowSize={5}
      renderItem={({ item: row }) => <View style={local.galleryRow}>
        {row.map(item => <AchievementTile key={item.id} item={item} award={awards.get(item.id)}
          progress={progressFor(item)} columns={columns} onSelect={setSelected} onShare={setStory} />)}
      </View>} />
    {selected && <Panel title={selected.name} onClose={() => setSelected(null)}>
      <View style={styles.row}>
        <BadgeImage key={selected.id} id={selected.id} size={72} muted={!selectedAward} />
        <View style={[styles.flex, local.detail]}>
          <Text style={styles.text}>{selected.description}</Text>
          <AchievementStatus item={selected} award={selectedAward} progress={progressFor(selected)} />
        </View>
      </View>
      {selectedAward && <Text style={styles.secondary}>Earned {new Date(selectedAward.timestamp).toLocaleDateString()}</Text>}
    </Panel>}
    {story && <AchievementStory key={story.award.id} {...story} onClose={() => setStory(null)} />}
  </>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  gallery: { paddingHorizontal: 16, paddingBottom: 24 },
  galleryHeader: { gap: 12, marginBottom: 14 },
  sectionTitle: { marginTop: 4, marginBottom: 8 },
  galleryRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  badge: { width: 44, height: 44, borderRadius: corners.control, backgroundColor: colors.elevated,
    alignItems: "center", justifyContent: "center" },
  level: { color: colors.text, fontSize: 20, fontWeight: "700" },
  collection: { alignItems: "flex-end" },
  collectionCount: { color: colors.text, fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
  levelProgress: { gap: 6 },
  levelTrack: { height: 5, borderRadius: 2, overflow: "hidden", backgroundColor: colors.elevated },
  tile: { flex: 1, minWidth: 0, overflow: "hidden" },
  half: { maxWidth: "49%" },
  third: { maxWidth: "32.7%" },
  tileButton: { flex: 1 },
  cover: { width: "100%", aspectRatio: 1, backgroundColor: colors.elevated },
  caption: { paddingHorizontal: 10, paddingVertical: 8, gap: 6 },
  name: { color: colors.text, fontSize: 15, fontWeight: "600" },
  meta: { color: colors.textSecondary, fontSize: 12, fontVariant: ["tabular-nums"] },
  earnedRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 },
  earnedLabel: { color: colors.success, fontSize: 12, fontWeight: "600" },
  share: { position: "absolute", top: 6, right: 6, zIndex: 1 },
  detail: { gap: 6 },
  pressed: { backgroundColor: colors.pressedSurface },
  track: { height: 3, borderRadius: 2, overflow: "hidden", backgroundColor: colors.elevated },
  fill: { backgroundColor: colors.chartHighlight, height: "100%", borderRadius: 2 },
}));
