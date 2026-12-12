import type { TextStyle } from "react-native";

export const typography = {
  title: { fontSize: 20, lineHeight: 26, letterSpacing: -0.4, fontWeight: "600" },
  heading: { fontSize: 17, lineHeight: 23, letterSpacing: -0.2, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 22 },
  secondary: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: "500" },
  value: { fontSize: 22, lineHeight: 28, letterSpacing: -0.45, fontWeight: "600", fontVariant: ["tabular-nums"] },
} satisfies Record<string, TextStyle>;
