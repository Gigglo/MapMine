import { corners } from "../../theme/corners";
import { StyleSheet, View, type ViewProps } from "react-native";
import { themedStyles } from "../../theme/useTheme";

export function Surface({ style, ...props }: ViewProps) {
  const styles = useLocalStyles();
  return <View {...props} style={[styles.surface, style]} />;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  surface: {
    backgroundColor: colors.surface, borderRadius: corners.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
  },
}));
