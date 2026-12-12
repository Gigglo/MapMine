import { View } from "react-native";
import { formatDistance, Stat, useStyles } from "../../components/ui/primitives";
import type { RunStats } from "../../database/repository";

export const formatSpeed = (metersPerSecond: number) => `${(metersPerSecond * 3.6).toFixed(1)} km/h`;

export default function RunMetrics({ stats }: { stats: RunStats }) {
  const styles = useStyles();
  const time = stats.seconds == null ? "\u2014" :
    Math.floor(stats.seconds / 60) + ":" + String(Math.floor(stats.seconds % 60)).padStart(2, "0");
  return <>
    <View style={styles.statRow}>
      <Stat label="Distance" value={formatDistance(stats.meters)} />
      <Stat label="Moving time" value={time} />
    </View>
    <View style={styles.statRow}>
      <Stat label="Top speed" value={formatSpeed(stats.topSpeed)} />
      <Stat label="Steps" value={stats.steps?.toLocaleString() ?? "\u2014"} />
    </View>
  </>;
}
