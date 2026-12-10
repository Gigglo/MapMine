import { useCallback, useEffect, useRef, useState } from "react";
import {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export function useSlideTransition(active: boolean, distance: number, onClose: () => void) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion && active ? 1 : 0);
  const closingRef = useRef(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (active && !reducedMotion) {
      progress.set(withSpring(1, { stiffness: 360, damping: 32, mass: 1, reduceMotion: ReduceMotion.System }));
    } else {
      progress.set(active ? 1 : 0);
    }
    return () => {
      closingRef.current = false;
      cancelAnimation(progress);
    };
  }, [active, progress, reducedMotion]);

  const finish = useCallback(() => {
    if (!closingRef.current) return;
    setClosing(false);
    onClose();
  }, [onClose]);

  const close = useCallback(() => {
    if (!active || closingRef.current) return;
    closingRef.current = true;
    if (reducedMotion) { finish(); return; }
    setClosing(true);
    progress.set(withTiming(0, { duration: 165, easing: Easing.in(Easing.cubic), reduceMotion: ReduceMotion.System }, finished => {
      if (finished) scheduleOnRN(finish);
    }));
  }, [active, finish, progress, reducedMotion]);

  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * distance }],
  }));
  return { close, closing, motion };
}
