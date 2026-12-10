import { Redirect } from "expo-router";

export default function RunRoute() {
  return <Redirect href={{ pathname: "/", params: { mode: "run" } }} />;
}
