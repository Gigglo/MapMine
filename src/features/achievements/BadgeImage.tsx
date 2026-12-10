import { corners } from "../../theme/corners";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Trophy } from "lucide-react-native";
import { useColors, themedStyles } from "../../theme/useTheme";
import { badges } from "./badges";
import type { Milestone } from "./milestones";

export default function BadgeImage({ id, size, muted = false, onReady }: {
  id: Milestone["id"]; size?: number; muted?: boolean; onReady?: () => void;
}) {
  const colors = useColors();
  const local = useLocalStyles();
  const [failed, setFailed] = useState(false);
  const source = badges[id];
  return <View style={[local.frame, size === undefined ? local.image :
    { width: size, height: size, borderRadius: corners.control }, muted && local.muted]}>
    {!source || failed ? <View onLayout={onReady}><Trophy size={size === undefined ? 34 : size * 0.46} color={colors.text} /></View>
      : <Image source={source} style={local.image} resizeMode="cover" fadeDuration={0} onLoad={onReady}
        accessible={false} onError={() => setFailed(true)} />}
  </View>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  frame: { backgroundColor: colors.elevated, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  image: { width: "100%", height: "100%" },
  muted: { opacity: 0.65 },
}));
