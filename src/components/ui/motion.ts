import { Easing, ReduceMotion, withSpring, withTiming } from "react-native-reanimated";

const liftSpring = { stiffness: 380, damping: 29, mass: 0.8, reduceMotion: ReduceMotion.System };

export function enterLift() {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: 8 }] },
    animations: { transform: [{ translateY: withSpring(0, liftSpring) }] },
  };
}

export function enterPop() {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: 10 }, { scale: 0.94 }] },
    animations: { transform: [
      { translateY: withSpring(0, liftSpring) },
      { scale: withSpring(1, liftSpring) },
    ] },
  };
}

export function exitDrop() {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: 0 }, { scale: 1 }] },
    animations: { transform: [
      { translateY: withTiming(10, { duration: 125, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.System }) },
      { scale: withTiming(0.96, { duration: 125, reduceMotion: ReduceMotion.System }) },
    ] },
  };
}
