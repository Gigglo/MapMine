import type { TextProps } from "react-native";
import Animated, { ReduceMotion, useReducedMotion, withSpring } from "react-native-reanimated";

const spring = { stiffness: 420, damping: 35, mass: 0.7, reduceMotion: ReduceMotion.System };

function enterNumber() {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: 4 }] },
    animations: { transform: [
      { translateY: withSpring(0, spring) },
    ] },
  };
}

export default function AnimatedNumber({ value, children, ...props }: TextProps & { value: string | number }) {
  const reducedMotion = useReducedMotion();
  return <Animated.Text {...props} key={reducedMotion ? undefined : value} entering={reducedMotion ? undefined : enterNumber}>
    {children ?? value}
  </Animated.Text>;
}
