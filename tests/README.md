# Testing MapMine

Run `npm test` with Node.js 24 for unit and SQLite integration tests. These cover activity periods and replay geometry, GPS validation and journey recording, map messages, exploration and heatmap data, saved places and photos, achievements, landmarks, preferences, migrations, and data deletion.

Run `maestro test tests/e2e/app.yaml` on an Android test device or iOS simulator with a standalone MapMine build installed. Use a disposable test install because the flow clears MapMine's local data. The flow exercises onboarding, map layers, saving and deleting a place, all four Activity periods, achievements, and saving a profile name across relaunch.

## Tracking and layout regression checks

- On a disposable standalone build, enable precise location and keep the phone still for ten minutes. After the initial fix, verify no extra route points, distance, moving time or territory. Dwell time at a saved place should continue.
- Start a run with exploration off. Grant background access and wait for Recording. Walk a measured route with the screen locked, then switch apps and return. Verify the route, distance and recording state. Repeat with exploration enabled and check for duplicate points. Pause, move, resume and verify separate legs. Stop and confirm the location indicator clears when exploration is off.
- Deny background permission and verify the keep-open warning. Stop before the first fix and confirm no empty history entry. Interrupt another run after a GPS fix, reopen MapMine and check that the draft can be resumed or saved. Do not expect GPS delivery after force-stop.
- On narrow screens with large system text, try every font size, restart and check the saved selection. Check Run controls, Activity totals and walkthrough headings. Open Report an issue and verify the MapMine new issue form without submitting.

## Device checks with a recorded route

- Enable precise location and walk far enough to record a journey. Check that Daily shows distance, moving time, and territory. Confirm Weekly includes that day and the 30- and 90-day totals include the journey once.
- Open Run and start a recording. Verify that the trace and endpoint update as you move. Pan away, tap Fit route, then pause and resume. Verify the route stays in view and excludes the paused section. Repeat offline and reconnect to exercise the map retry.
- Finish two runs and reopen the app. In Run → History, verify both runs are listed and personal records match the highest distance, speed, and tracked step count. Open a saved run to check its map and metrics.
- Enable background location, lock the phone during a walk, and check that the journey continues. Pause tracking and verify new locations stop appearing.
- Visit a saved place or landmark and check that the visit or unlock appears once. Test the achievement story, photo picker, share sheet, and personal data export on both mobile platforms.
- Check notification permission and reminder delivery. On supported builds, add the home-screen widget and verify that it updates after recording.
