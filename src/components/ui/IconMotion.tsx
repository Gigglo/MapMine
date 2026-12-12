import { createContext, useContext, type ReactNode } from "react";
import { Pressable, type PressableProps } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
  type SharedValue } from "react-native-reanimated";

const IconProgress = createContext<SharedValue<number> | null>(null);

export function IconAction({ children, onPressIn, onPressOut, ...props }: PressableProps) {
  const progress = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  return <IconProgress.Provider value={progress}>
    <Pressable {...props} onPressIn={event => {
      if (!reduceMotion) progress.set(withTiming(1, { duration: 70, reduceMotion: ReduceMotion.System }));
      onPressIn?.(event);
    }} onPressOut={event => {
      if (!reduceMotion) progress.set(withSpring(0, { stiffness: 460, damping: 35, mass: 0.7, reduceMotion: ReduceMotion.System }));
      onPressOut?.(event);
    }}>{children}</Pressable>
  </IconProgress.Provider>;
}

export function ActionIcon({ children }: { children: ReactNode }) {
  const progress = useContext(IconProgress);
  const style = useAnimatedStyle(() => {
    const pressed = progress?.get() ?? 0;
    return { transform: [{ translateY: 0.75 * pressed }, { scale: 1 - 0.055 * pressed }] };
  });
  return <Animated.View pointerEvents="none" style={style}>{children}</Animated.View>;
}
