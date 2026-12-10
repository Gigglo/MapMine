import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { Compass } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStyles } from "../../components/ui/primitives";
import { enterPop, exitDrop } from "../../components/ui/motion";
import Panel from "../../components/ui/Panel";
import { Surface } from "../../components/ui/Surface";
import { readEasterEggs } from "../../database/repository";
import { useColors, themedStyles } from "../../theme/useTheme";
import { eggs, interfaceEggs } from "./catalog";
import { discoverEgg, useEggToast } from "./discovery";

export function EggToast() {
  const colors = useColors();
  const styles = useStyles();
  const local = useLocalStyles();
  const reduceMotion = useReducedMotion();
  const egg = useEggToast(state => state.egg);
  const { top } = useSafeAreaInsets();
  useEffect(() => {
    if (!egg) return;
    const timer = setTimeout(() => useEggToast.setState({ egg: null }), 6500);
    return () => clearTimeout(timer);
  }, [egg]);
  if (!egg) return null;
  return <Animated.View pointerEvents="none" style={[local.toastPosition, { top: top + 10 }]}
    entering={reduceMotion ? undefined : enterPop} exiting={reduceMotion ? undefined : exitDrop}>
    <Surface accessibilityLiveRegion="polite" style={local.toast}>
      <Compass size={20} color={colors.text} />
      <View style={styles.flex}>
        <Text style={styles.heading}>{egg.title}</Text>
        <Text style={styles.secondary}>{egg.text}</Text>
      </View>
    </Surface>
  </Animated.View>;
}

export function EggJournal({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const [found, setFound] = useState<string[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void discoverEgg(interfaceEggs.journal).then(readEasterEggs).then(rows => {
      if (active) setFound(rows.map(row => row.id));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  return <Panel title="Field journal" onClose={onClose}>
    {failed ? <Text style={styles.secondary}>Could not open the journal.</Text> : !found
      ? <Text style={styles.secondary}>Opening the journal...</Text> : <>
        <Text style={styles.secondary}>{found.length} of {eggs.length} discoveries</Text>
        {found.map(id => {
          const egg = eggs.find(item => item.id === id);
          return egg && <View key={id} style={local.entry}>
            <Text style={styles.heading}>{egg.title}</Text><Text style={styles.secondary}>{egg.text}</Text>
          </View>;
        })}
      </>}
  </Panel>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  toastPosition: { position: "absolute", left: 16, right: 16, zIndex: 30, elevation: 12 },
  toast: { flexDirection: "row", gap: 12, alignItems: "center", padding: 14 },
  entry: { paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 3 },
}));
