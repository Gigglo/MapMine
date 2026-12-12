import { httpUrl } from "./site";

export const androidRelease = {
  tag: "v2",
  url: "hhttps://github.com/cynicalmindset/MapMine/releases/tag/v2.1.1",
};

export const downloads = {
  androidRelease: androidRelease.url,
  androidStore: httpUrl(process.env.MAPMINE_GOOGLE_PLAY_URL),
  iosStore: httpUrl(process.env.MAPMINE_APP_STORE_URL),
};
