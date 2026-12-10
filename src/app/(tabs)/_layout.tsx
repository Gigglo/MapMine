import { Tabs } from "expo-router";
import { useColors } from "../../theme/useTheme";

export default function TabLayout() {
  const colors = useColors();
  return <Tabs detachInactiveScreens={false} backBehavior="firstRoute"
    tabBar={() => null} screenOptions={{ headerShown: false, animation: "none", sceneStyle: { backgroundColor: colors.background } }}>
    <Tabs.Screen name="index" options={{ title: "Explore" }} />
    <Tabs.Screen name="places" options={{ title: "Places" }} />
    <Tabs.Screen name="activity" options={{ title: "Activity" }} />
    <Tabs.Screen name="run" options={{ title: "Run" }} />
    <Tabs.Screen name="achievements" options={{ title: "Achievements" }} />
  </Tabs>;
}
