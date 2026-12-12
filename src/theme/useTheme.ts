import { useWindowDimensions } from "react-native";
import { useSession } from "../store/session";
import { colors as darkColors, lightColors } from "./color";

export function useLightTheme() {
  return useSession(state => state.preferences.theme === "light");
}

export function useColors() {
  return useLightTheme() ? lightColors : darkColors;
}

export function themedStyles<T>(create: (colors: typeof darkColors) => T) {
  const dark = create(darkColors);
  const light = create(lightColors);
  const cache = new Map<string, T>();
  return function useThemedStyles() {
    const theme = useLightTheme();
    const size = useSession(state => state.preferences.fontSize);
    const { width } = useWindowDimensions();
    const scale = size === "Auto" ? (width < 370 ? 0.86 : width < 410 ? 0.94 : 1)
      : { Small: 0.85, Regular: 1, Large: 1.15 }[size];
    const base = theme ? light : dark;
    if (scale === 1) return base;
    const key = String(theme) + scale;
    if (!cache.has(key)) {
      const styles = Object.entries(base as Record<string, { fontSize?: number; lineHeight?: number }>);
      cache.set(key, Object.fromEntries(styles.map(([name, style]) => [name, style.fontSize ? {
        ...style, fontSize: Math.round(style.fontSize * scale),
        ...(style.lineHeight && { lineHeight: Math.round(style.lineHeight * scale) }),
      } : style])) as T);
    }
    return cache.get(key)!;
  };
}
