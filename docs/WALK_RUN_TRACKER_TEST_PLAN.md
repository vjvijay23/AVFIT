# AVFIT Walking and Running Tracker Test Plan

**Version:** 1.0  
**Prepared:** 12 December 2026  
**Scope:** Android GPS walk/run recording, route rendering, activity summary, save/discard, and history/dashboard persistence.

## 1. Test objective

Show that a walk or run records only credible location movement, draws the path the user actually took, calculates internally consistent metrics, survives pause/background transitions, and persists the same activity that the user reviewed. A passing emulator test does not prove real GPS accuracy; distance and route acceptance must include physical-device outdoor runs.

## 2. System behavior under test

- The activity screen selects **Run** or **Walk** and starts a high-accuracy location session.
- Android requires foreground location and notification access for tracking; background behavior also depends on OS permission and battery policy.
- GPS points with accuracy worse than 25 m are rejected. Stationary drift below 2.5 m with reported/calculated speed below 0.4 m/s is rejected. A point implying over 45 m/s is rejected as an impossible jump.
- Distance uses the incremental Haversine distance between accepted points. Pace is not meaningful until there is enough distance/time; zero distance must never produce infinity, NaN, or a fabricated pace.
- The save flow requires at least two route points and more than 5 m of distance. The route and summary are persisted with the activity.
- Walking Analyzer has its own foreground-service flow; include the screen-off cases for that flow separately from the regular Run/Walk activity recorder.

## 3. Test setup and evidence

### Devices

1. Android emulator with a controllable mock GPS route for deterministic state and UI checks.
2. At least one physical Android device with GPS outdoors; preferably a second device from another manufacturer/Android version for background and battery behavior.
3. For physical distance comparison, use a measured 1 km course or a trusted reference logger. Record the reference, weather/sky visibility, device model, Android version, and permission/battery settings.

### Capture for every run

- App/build version, device model, Android version, selected activity type.
- Start/end time, reference route/distance, AVFIT distance, elapsed and active duration, pace, calories, accepted route point count if available.
- Permission state, GPS quality, screen state, battery optimization state, and any warning/error text.
- Screenshots of live tracking, saved summary, and history/dashboard entry; capture map route as well.

### Test rules

- Run both **Walk** and **Run** for every shared tracking case unless the case is explicitly walk-only (Walking Analyzer).
- Repeat deterministic mock-location cases three times. Repeat physical accuracy cases three times per device; compare the median to the reference to reduce one-off satellite variation.
- Never use a stationary indoor emulator result to claim outdoor GPS accuracy.

## 4. Acceptance thresholds

These are QA targets, to be confirmed against field data before release; they are not a promise of GPS-grade survey accuracy.

- Open-sky measured 1 km route: median distance error ≤ 5%; no individual run > 10% without an explainable GPS-loss event.
- Urban route with turns: median distance error ≤ 10%; no straight-line chord replacing a traveled loop or turn. Map polyline follows recorded fixes and remains geographically plausible.
- Stationary 5-minute session: added distance ≤ 10 m and no saved route activity.
- Invalid/low-accuracy fixes and impossible jumps add zero distance and do not become route vertices.
- Paused time adds no active duration or distance. Resume continues the same session and route without a synthetic connecting jump.
- Summary consistency: `avg pace (sec/km) = active duration seconds / distance km` within display rounding; zero/very short distance uses the app’s unavailable/zero state, never an extreme pace.
- Save writes exactly one activity with the selected sport, reviewed metrics, and route; discard writes none. Reopening history shows the same record and route.
- Do not fail a real GPS test solely because a cold start takes longer than a fixed number of seconds. Instead record time-to-first-fix under the current environment; require visible acquisition state, no fake route/distance before a valid fix, and eventual recovery after signal returns.

## 5. Test cases

| ID | Priority | Scenario and procedure | Expected result |
|---|---|---|---|
| GPS-01 | P0 | Fresh install; select Run, grant precise location and notifications, start outdoors with clear sky. | Session starts once; status changes to recording; location marker appears after a valid fix; counters begin at zero and update from real movement. |
| GPS-02 | P0 | Repeat GPS-01 with Walk selected. | Same behavior; activity type remains Walk through summary/save/history. |
| GPS-03 | P0 | Deny location permission; attempt start. Repeat with approximate-only permission if the OS offers it. | Tracking does not claim to be recording without required access. Explain the missing permission and offer a recovery path; no activity or fabricated route is saved. |
| GPS-04 | P1 | Deny notification permission / disable device location, then start. | The app reports the required setup clearly; no silent or false “GPS acquired” state. Re-enable and retry successfully. |
| GPS-05 | P0 | Start indoors or with GPS disabled, wait, then move outdoors/enable GPS. | Weak/no-fix message is shown; timer behavior follows the product’s defined start semantics; distance/pace remain unavailable until valid movement; service recovers without restarting or inventing a route. |
| GPS-06 | P0 | Feed stationary mock fixes with realistic jitter for 5 minutes (including small <2.5 m moves and low speed). | No meaningful distance accumulation; no route zigzag; save is blocked when the route/distance minimum is unmet. |
| GPS-07 | P0 | Feed fixes with accuracy 26–100 m between valid points. | These fixes do not add distance or route vertices. UI can show weak accuracy but does not present rejected points as confirmed route. |
| GPS-08 | P0 | Inject one abrupt coordinate jump implying >45 m/s, then normal nearby fixes. | Jump is rejected; no huge distance spike, route chord, or corrupted pace; later valid fixes resume from the last accepted point. |
| GPS-09 | P0 | Simulate a walk/run along a rectangular loop with 90-degree turns; compare to reference. | Map displays the sequence of turns and loop, not one straight start-to-end segment. Distance meets the applicable field threshold. |
| GPS-10 | P0 | Walk a measured 1 km, then run a measured 1 km on open sky; repeat each three times. | Correct sport label; median distance error within open-sky target; pace/duration are plausible and consistent. Walk and run must not use the wrong selected sport’s label or limits. |
| GPS-11 | P1 | Follow a route that retraces the same road, then closes a loop at the start. | Retraced distance is counted when physically traveled; map preserves the out-and-back/closed loop; no deduplication by coordinate that removes real movement. |
| GPS-12 | P0 | Start, remain still for 2 minutes, then walk/run a short measured route. | No material stationary drift; moving portion is recorded. Pace is unavailable before enough valid movement, then becomes finite and correctly formatted. |
| GPS-13 | P0 | Pause while moving; continue moving for 2 minutes; resume and continue for 1 minute. | Paused interval adds no distance/active time; timer reflects active-time semantics; route does not bridge across the pause as an artificial straight jump; resumed recording works. |
| GPS-14 | P1 | Pause, wait several minutes, then finish while still paused. | Final summary is stable; paused time is excluded from active duration; service and location watch stop. |
| GPS-15 | P0 | Record while screen is on, turn screen off for 5 minutes, move a known route, wake screen. Repeat with battery optimization enabled and disabled. | Foreground notification remains present and meaningful; recording continues subject to granted OS permissions; route and counters catch up; any OEM/battery restriction is explained instead of hidden. |
| GPS-16 | P1 | Switch to another app, return; then lock/unlock. | Session remains active; no reset/duplicate points on return; elapsed and active time are consistent. |
| GPS-17 | P0 | Finish with zero movement / fewer than two valid route points / ≤5 m. | Save is blocked with a clear “waiting for GPS route” explanation; user can continue or cancel; no zero-distance activity is persisted. |
| GPS-18 | P0 | Finish valid walk/run; review route and metrics; save once. | Summary matches the live session; exactly one activity is saved with correct sport, times, distance, calories, elevation, splits where applicable, and route; activity appears in history/dashboard. |
| GPS-19 | P0 | Finish valid session and choose discard; confirm discard. | Session is discarded; no history/dashboard/community item or backend record is created. Canceling the discard prompt preserves the active session. |
| GPS-20 | P1 | Tap Finish twice quickly / navigate away during save / retry after transient save failure. | No duplicate activity. User sees save status/error; retry is safe and does not produce two records. |
| GPS-21 | P0 | Open the saved activity from history and dashboard; compare with the just-saved summary. | Distance, pace, duration, elevation, sport, and route persist and display consistently; route is not lost or replaced by a straight line. |
| GPS-22 | P1 | Share the saved activity to community; open the post, then return to activity. | Shared card uses the saved activity’s values and route preview; privacy selection is respected; sharing does not create or alter a second activity. |
| GPS-23 | P1 | Run 60 minutes with several hundred/thousand mock route points and frequent turns. | No crash or unbounded UI slowdown; live rendering may sample points but final saved route retains sufficient full-resolution coordinates; memory and map remain responsive. |
| GPS-24 | P1 | Cross midnight/timezone boundary; change system time zone before opening history. | Start/end timestamps remain correctly ordered and duration does not depend on display timezone; displayed local date/time is understandable. |
| GPS-25 | P1 | Force-stop/reboot during a session, then relaunch. | Behavior is explicit and safe: either recover a resumable session with correct counters/route or explain that it ended and avoid saving a corrupt partial record. Never silently create a phantom route. |
| WA-01 | P0 | Start the dedicated Walking Analyzer, lock screen, walk a known short route, unlock, pause/resume, finish. | Its foreground service continues with screen off when permissions allow; status/notification and route stay in sync; paused interval is excluded; final walk summary is correct. |
| WA-02 | P1 | Trigger temporary location-unavailable/timeout, then restore GPS. | Temporary loss shows a warning while session remains recoverable; updates resume after a valid fix without a false connector segment. Permission-denied error remains terminal until permission is restored. |

## 6. Data and calculation checks

For each deterministic route fixture, independently calculate expected point-to-point Haversine distance. Compare the sum over accepted segments with the service distance; rejected points must contribute exactly zero. Then check:

1. `activeDuration = elapsedDuration - pausedDuration` (within timer rounding).
2. `averagePace = activeDuration / distanceKm`; `averageSpeedKmh = distanceKm / activeDurationHours`.
3. Split distances sum to total distance within rounding; split times sum to active duration within rounding.
4. Route first/last points correspond to first/last accepted fixes. Every accepted point is ordered by timestamp; no rejected point is present.
5. Display rounding may change only presentation, not persisted raw route/metrics.
6. Calories and elevation are estimates; verify nonnegative, finite values and consistent source inputs, not medical/altimeter precision.

## 7. Release gates

Do not release if any P0 case fails, if a route is visibly a false straight chord on a turn/loop fixture, if stationary drift produces a material workout, if pause time inflates active metrics, or if save/discard/history disagree. P1 failures require triage and a documented decision before release. Run GPS-10 and GPS-15 on physical hardware; emulator-only evidence is insufficient for a Play Store readiness claim.

## 8. Suggested execution order

1. Deterministic unit/fixture checks for distance filtering, pace edge cases, route ordering, and splits.
2. Emulator permission, state transition, route-loop, pause/resume, save/discard, and history cases.
3. Physical open-sky measured walk/run cases.
4. Physical screen-off, battery optimization, weak-signal recovery, and second-device compatibility cases.
5. Regression pass on dashboard/history/community and final P0 release gate review.
