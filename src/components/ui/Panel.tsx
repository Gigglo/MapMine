import { corners } from "../../theme/corners";
import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { useColors, themedStyles } from "../../theme/useTheme";
import { useStyles } from "./primitives";
import { Surface } from "./Surface";
import { ActionIcon, IconAction } from "./IconMotion";
import { useButtonSurfaces } from "./ButtonSurface";
import { useSlideTransition } from "./useSlideTransition";

export default function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const buttons = useButtonSurfaces();
  const colors = useColors();
  const styles = useStyles();
  const panel = useLocalStyles();
  const { bottom, top } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { close, closing, motion } = useSlideTransition(true, height, onClose);
  return <Modal animationType="none" onRequestClose={close} statusBarTranslucent visible>
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={panel.root}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss panel" onPress={close} style={StyleSheet.absoluteFill} />
      <Animated.View pointerEvents={closing ? "none" : "box-none"} style={[panel.position, motion]}>
        <Surface accessibilityViewIsModal
          style={[panel.surface, { marginBottom: Math.max(10, bottom), marginTop: top + 12 }]}>
          <View style={panel.header}>
            <Text accessibilityRole="header" style={[styles.title, styles.flex]}>{title}</Text>
            <IconAction accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={({ pressed }) => [panel.close, buttons.compact, pressed && buttons.pressed]}>
              <ActionIcon><X size={20} color={colors.text} /></ActionIcon>
            </IconAction>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={panel.content}>{children}</ScrollView>
        </Surface>
      </Animated.View>
    </KeyboardAvoidingView>
  </Modal>;
}

const useLocalStyles = themedStyles(colors => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  position: { flex: 1, justifyContent: "flex-end" },
  surface: { borderRadius: corners.surface, marginHorizontal: 12, maxHeight: "88%" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, gap: 12 },
  close: { width: 44, height: 44, borderRadius: corners.control, alignItems: "center", justifyContent: "center" },
  content: { padding: 16, paddingTop: 8, gap: 12 },
}));
