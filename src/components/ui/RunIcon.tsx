import { useState } from "react";
import { Platform, StyleSheet, UIManager, View } from "react-native";
import { PersonStanding } from "lucide-react-native";
import { useReducedMotion } from "react-native-reanimated";
import LottieView from "lottie-react-native";
import runAnimation from "../../../assets/run-icon.json";
import { useColors, useLightTheme } from "../../theme/useTheme";

function monochrome(tone: number) {
  return {
    ...runAnimation,
    layers: runAnimation.layers.map(layer => ({
      ...layer,
      shapes: layer.shapes.map(group => ({
        ...group,
        it: group.it.map(shape => shape.ty === "fl" && shape.c
          ? { ...shape, c: { ...shape.c, k: [tone, tone, tone, 1] } }
          : shape),
      })),
    })),
  };
}

const lightIcon = monochrome(0.12);
const darkIcon = monochrome(0.95);

export function RunIcon({ play, inverted = false }: { play: boolean; inverted?: boolean }) {
  const colors = useColors();
  const light = useLightTheme() !== inverted;
  const reduceMotion = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const supported = Platform.OS === "web" || UIManager.hasViewManagerConfig("LottieAnimationView");

  return <View pointerEvents="none" style={styles.icon}>
    {supported && !failed
      ? <LottieView key={play && !reduceMotion ? "playing" : "still"} source={light ? lightIcon : darkIcon}
        style={styles.icon} autoPlay={play && !reduceMotion} loop={false} onAnimationFailure={() => setFailed(true)} />
      : <PersonStanding color={inverted ? colors.background : colors.text} size={22} />}
  </View>;
}

const styles = StyleSheet.create({
  icon: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
});
