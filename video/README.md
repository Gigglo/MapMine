# MapMine launch film

## Studio

Run `npm run render:studio` in this folder for the 40-second 1080p master at `out/MapMine-Studio.mp4`. To select installed Chrome, append `-- --browser-executable="<path to Chrome>"`. The composition lives in `.production/studio.tsx` and shares the phone and screens with Next Street.

`python audio/studio.py` regenerates the stereo score with NumPy. After rendering, `python audio/export_studio.py` uses imageio-ffmpeg to create `out/MapMine-Studio-Online.mp4` from second 21 and replace the two website films and posters. The Online chapter starts are 3, 7 and 11 seconds into the excerpt.

## Next Street

The new 50-second film is a separate Remotion entry at 1920 by 1080, 30 fps. The first 31 seconds introduce the app. The last 19 seconds preview an online concept with a public profile, shared favourites and a weekly Forest Park 5K leaderboard. The profile, locations, run times and rankings are illustrative. No live account or service is connected.

From this folder, run `npm run render:next` after installing dependencies. The included stereo score can be regenerated with `python audio/next_film.py` and NumPy. The scene source is `.production/next-street.tsx`. The output is `out/MapMine-Next-Street.mp4`. To use an installed browser, append `-- --browser-executable="<path to Chrome>"`.

## Original launch compositions

Both original Remotion compositions run for 45 seconds at 60 fps. MapMineLaunch is 1920 × 1080 and MapMineVertical is 1080 × 1920.

Run these commands from this directory with Node.js 22 or newer.

```sh
npm ci
npm run studio
npm run typecheck
npm run render:landscape
npm run render:vertical
```

The exports are saved as `out/mapmine-launch.mp4` and `out/mapmine-vertical.mp4`. To render with an installed Chromium-based browser, pass `--browser-executable` to the CLI. To render a sample, pass `--frames=0-180`.

Scene offsets are in `.production/config/timing.ts`. The scene layouts and content live in `.production/scenes/`, and the shared masked word reveal is in `.production/components/Design.tsx`. The map uses a simulated Bhubaneswar route, and the phone interface uses reconstructed UI with demo data.

The default soundtrack is an original 120 BPM instrumental with three quiet typing cues in the opening. The two place unlocks illustrate discoveries along the simulated route. To regenerate the audio, run `python audio/launch_mix.py` with NumPy installed. To use another track, place it in `public/audio/` and set the `music` input prop.

MapMine supplied the logo, badge, and Bhubaneswar basemap. Basemap © OpenStreetMap contributors and © CARTO, with attribution on screen. Geist is available under the SIL Open Font License.
