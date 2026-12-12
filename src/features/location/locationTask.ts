import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { appendRunFixes } from "../../database/repository";
import { recordLocations } from "./recordLocations";
import { report, useSession } from "../../store/session";

export const locationTask = "mapmine-location";

export async function recordRun(positions: Location.LocationObject[]) {
  const draft = await appendRunFixes(positions.filter(p => !p.mocked).map(({ coords, timestamp }) => ({
    latitude: coords.latitude, longitude: coords.longitude, speed: coords.speed,
    heading: coords.heading, accuracy: coords.accuracy ?? Infinity, timestamp,
  })), useSession.getState().runSteps);
  if (draft) useSession.setState({ runUpdate: draft });
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(locationTask, async ({ data, error }) => {
  try {
    if (error) throw new Error(error.message);
    if (data) {
      const state = useSession.getState();
      if (state.runActive || !state.ready) await recordRun(data.locations).catch(report);
      await recordLocations(data.locations, true);
    }
  } catch (error) {
    if (useSession.getState().runActive) {
      report(error);
    } else if (useSession.getState().ready && useSession.getState().preferences.tracking) {
      useSession.setState({ status: "error", fix: null });
      report(error);
    } else {
      console.warn("MapMine location task failed", error);
    }
  }
});
