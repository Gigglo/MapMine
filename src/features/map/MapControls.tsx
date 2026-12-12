import { corners } from "../../theme/corners";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";
import { usePathname } from "expo-router";
import { Compass, Layers3, LocateFixed } from "lucide-react-native";
import IconButton from "../../components/ui/IconButton";
import { useButtonSurfaces } from "../../components/ui/ButtonSurface";
import { RunIcon } from "../../components/ui/RunIcon";
import StreakFlame from "../../components/ui/StreakFlame";
import { tap } from "../../components/ui/primitives";
import { readRunStreak } from "../../database/repository";
import { useSession } from "../../store/session";
import RunStreakPanel from "../run/RunStreakPanel";
import { Surface } from "../../components/ui/Surface";
import { useColors } from "../../theme/useTheme";

export default function MapControls({ onReset, onLayers, onLocate, onFollow, following, onRun }: {
  onReset: () => void; onLayers: () => void;
  onLocate: () => void; onFollow: () => void; following: boolean;
  onRun: () => void;
}) {
  const colors = useColors();
  return <View style={styles.stack} pointerEvents="box-none">
    <Surface style={styles.controls}>
      <IconButton inset size={48} label={following ? "Following location" : "Recenter on your location"} onPress={onLocate}
        onLongPress={onFollow}>
        <LocateFixed color={following ? colors.success : colors.text} size={20} />
      </IconButton>
      <IconButton inset size={48} label="Map layers" onPress={onLayers}><Layers3 color={colors.text} size={19} /></IconButton>
      <IconButton inset size={48} label="Reset compass" onPress={onReset}><Compass color={colors.text} size={20} /></IconButton>
    </Surface>
    <RunControls onRun={onRun} />
  </View>;
}

function RunControls({ onRun }: { onRun: () => void }) {
  const buttons = useButtonSurfaces();
  const onExploreRoute = usePathname() === "/";
  const historyClearRevision = useSession(state => state.historyClearRevision);
  const [streak, setStreak] = useState<Awaited<ReturnType<typeof readRunStreak>> | null>();
  const [streakOpen, setStreakOpen] = useState(false);
  const count = streak?.count;

  const request = useRef(0);
  const refresh = useCallback(() => {
    const id = ++request.current;
    return readRunStreak().then(value => {
      if (id === request.current) setStreak(value);
    }).catch(() => {
      if (id === request.current) setStreak(null);
    });
  }, []);

  useEffect(() => {
    if (!onExploreRoute) return;
    void refresh();
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void refresh();
    });
    return () => subscription.remove();
  }, [onExploreRoute, historyClearRevision, refresh]);

  return <>
    <IconButton size={48} label="Run" onPress={onRun}><RunIcon play={onExploreRoute} /></IconButton>
    <Pressable accessibilityRole="button" accessibilityLabel="Open run streak"
      accessibilityValue={count === undefined ? undefined : { text: `${count} ${count === 1 ? "day" : "days"} streak` }}
      onPress={() => { tap(); setStreakOpen(true); }}
      style={({ pressed }) => [styles.streak, buttons.compact, buttons.floating, pressed && buttons.pressed]}>
      <StreakFlame active={(count ?? 0) > 0} />
    </Pressable>
    {streakOpen && <RunStreakPanel onRefresh={refresh} streak={streak} onClose={() => setStreakOpen(false)} />}
  </>;
}

const styles = StyleSheet.create({
  stack: { alignItems: "center", gap: 8 },
  streak: { width: 48, minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: corners.control },
  controls: { alignItems: "center", borderRadius: corners.surface },
});
