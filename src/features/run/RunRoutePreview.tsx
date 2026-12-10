import { memo, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { MapPinOff } from "lucide-react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { readRun } from "../../database/repository";
import { useColors } from "../../theme/useTheme";
import { previewHeight, previewWidth, runRoutePreview } from "./routePreview";

export default memo(function RunRoutePreview({ started, hasRoute }: { started: number; hasRoute: boolean }) {
  const colors = useColors();
  const [preview, setPreview] = useState<ReturnType<typeof runRoutePreview>>();

  useEffect(() => {
    if (!hasRoute) return;
    let active = true;
    void readRun(started).then(run => {
      if (active) setPreview(runRoutePreview(run?.legs ?? []));
    }).catch(() => { if (active) setPreview([]); });
    return () => { active = false; };
  }, [started, hasRoute]);

  return <View pointerEvents="none" style={styles.preview}>
    {hasRoute && preview?.length ? <Svg width="100%" height="100%" viewBox={`0 0 ${previewWidth} ${previewHeight}`}>
      {preview.map(({ path, x, y }, index) => path
        ? <Path key={index} d={path} stroke={colors.text} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : <Circle key={index} cx={x} cy={y} r={2} fill={colors.text} />)}
    </Svg> : (!hasRoute || preview) && <MapPinOff size={20} color={colors.textMuted} />}
  </View>;
});

const styles = StyleSheet.create({
  preview: { width: "100%", aspectRatio: 1.5, alignItems: "center", justifyContent: "center" },
});
