import { View } from "react-native";
import { formatDistance, Stat, useStyles } from "../../components/ui/primitives";
import type { RunStats } from "../../database/repository";

export const formatSpeed = (metersPerSecond: number) => `${(metersPerSecond * 3.6).toFixed(1)} km/h`;

export default function RunMetrics({ stats }: { stats: RunStats }) {
  const styles = useStyles();
  return <View style={styles.wrap}>
    <Stat label="Distance" value={formatDistance(stats.meters)} />
    <Stat label="Top speed" value={formatSpeed(stats.topSpeed)} />
    <Stat label="Steps" value={stats.steps?.toLocaleString() ?? "—"} />
  </View>;
}
