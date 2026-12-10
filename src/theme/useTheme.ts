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
  return function useThemedStyles() {
    return useLightTheme() ? light : dark;
  };
}
