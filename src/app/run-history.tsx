import { Redirect, useLocalSearchParams } from "expo-router";

export default function RunHistoryRoute() {
  const { started } = useLocalSearchParams<{ started?: string }>();
  return <Redirect href={{ pathname: "/", params: { mode: "run", history: started ?? "open" } }} />;
}
