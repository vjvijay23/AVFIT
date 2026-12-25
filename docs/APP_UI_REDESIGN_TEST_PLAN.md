# AVFIT Full UI Redesign Test Plan

**Branch:** `codex/cafe-cal-ui-redesign`  
**Scope:** All reachable mobile app screens and the user flows between them. Visual direction comes from the supplied NOURIQ nutrition tracker reference: clear calorie-first hierarchy, meal imagery and readable food breakdowns, compact macro tracking, ink/plum surfaces, coral actions, sage accents, and a soft neutral light canvas. Existing app behavior and backend contracts remain in scope for regression checks and must not be changed by the UI redesign.

The workbook includes source/asset contracts for every listed page plus Android logo, launcher, adaptive icon, splash, meal-card composition, theme and backend-scope checks. These automated contracts verify code/asset wiring. The manual and device scenarios below remain explicitly **Not Run** until observed on an emulator or device; a static check or APK build is not a substitute for visual/runtime execution.

## Latest execution snapshot — 12 Dec 2026

- Source and asset contract suite: **214 / 214 passed**.
- GPS functional regression suite: **20 / 20 passed**.
- TypeScript check: **passed**.
- APK: release build succeeded and signature verification passed (`com.avfit.app`, version `1.1.39`).
- Device/manual scenarios in this plan: **67 Not Run**. No AVD is configured in this environment and the ADB daemon did not start, so those visual and interaction cases need execution on a working emulator or device before calling the full UI acceptance suite complete.
- Backend/API source was not changed.

## Page inventory

| ID | Screen / route | Coverage |
|---|---|---|
| P01 | Welcome / AuthWelcome | Branding, account entry points |
| P02 | Sign up | Required fields, date, phone, OTP handoff |
| P03 | Login | PIN, biometric action, recovery |
| P04 | OTP verification | Invalid/valid OTP and next route |
| P05 | Set PIN | Validation and completion |
| P06 | Fitness onboarding | Profile, goal, equipment, nutrition and privacy steps |
| P07 | Home / Dashboard | Today progress, recommendations, shortcuts |
| P08 | Move / Activity tracker | Sport selection, start, GPS, history |
| P09 | Live walking analyzer | GPS state, route, pause/resume, finish |
| P10 | Record activity | Session name/type and save/discard transition |
| P11 | Activity summary | Route, metrics, visibility and community sharing |
| P12 | Activity history/detail | Saved activity metrics and map |
| P13 | Train / Workout library | Equipment/category filtering and exercise selection |
| P14 | Gym workout | Exercise sets, reps, weight and save |
| P15 | Exercise details | Detail modal/screen, guide/video fallback |
| P16 | Food scanner | Meal dropdown, camera/gallery and analysis states |
| P17 | Nutrition | Intake, targets, manual meals, filters and saved diary |
| P18 | Diet plan | Generated week, day selection and meal schedule |
| P19 | AI training plan | Recommendation, step-by-step details and start workout |
| P20 | Community | Feed, post, like, comments and privacy |
| P21 | Achievements | Summary, filters, trophy details and sharing |
| P22 | Profile & settings | Profile edits, photo, theme, health connections and logout |

## Entry conditions and execution rules

- Record the app build, device/API level, display size, theme, test account state, network state, and backend fixture before each run.
- Use disposable test accounts and seeded records. Do not publish real health or GPS data during test execution.
- For device testing, use at least a small Android viewport (360 × 740 dp) and a larger viewport (412 × 915 dp); repeat theme-sensitive cases in Light and Dark modes.
- Capture actual behavior and evidence for every case. A case passes only when the expected result is observed with no clipping, inaccessible control, crash, incorrect navigation, or backend regression.
- Test expected values against the same source record and units. GPS cases require a controlled/mock route or a recorded walk in an open-sky location; simulator location alone cannot validate real-world accuracy.
- All cases start as **Not Run**. Do not mark a manual/device case passed based only on static inspection or a successful build.

## Functional and visual cases

| ID | Page | Scenario / steps | Expected result | Actual result | Status | Type | Priority |
|---|---|---|---|---|---|---|---|
| GEN-01 | All pages | Open every route on the small viewport and scroll to the end. | Safe areas, headers, bottom navigation and fixed actions do not overlap; all content is reachable. |  | Not Run | Manual | P1 |
| GEN-02 | All pages | Switch System, Light and Dark theme; revisit every route. | Theme follows the selected preference/system setting; text and icons remain legible; no stale colors remain. |  | Not Run | Manual | P1 |
| GEN-03 | All pages | Check every primary, secondary, disabled, loading, empty and error state. | States have clear contrast and labels; text is not clipped or hidden on surfaces. |  | Not Run | Manual | P1 |
| GEN-04 | All pages | Tap each visible control using touch exploration and screen reader labels. | Controls have meaningful accessible names/states and usable touch targets; decorative artwork is not announced as a control. |  | Not Run | Manual | P1 |
| AUTH-01 | P01 Welcome | Launch signed-out and open Sign up, then return and open Login. | Both entry points open the correct screens; back navigation returns to Welcome. |  | Not Run | Manual | P1 |
| AUTH-02 | P02 Sign up | Submit empty form, malformed phone, invalid date/age and unchecked terms. | Inline validation blocks submission and identifies the field; no OTP request is sent. |  | Not Run | Manual | P1 |
| AUTH-03 | P02 Sign up | Submit valid profile and phone with terms accepted. | One OTP request is sent; OTP screen receives the selected phone and signup context; loading prevents duplicate submits. |  | Not Run | Manual | P1 |
| AUTH-04 | P04 OTP | Submit incorrect, expired and incomplete OTP values. | Invalid values show recoverable errors; signup/login state is retained; no success navigation occurs. |  | Not Run | Manual | P1 |
| AUTH-05 | P04 OTP | Submit a valid OTP for signup and for login recovery. | Signup proceeds to PIN/onboarding as designed; recovery proceeds to PIN reset; no route mix-up occurs. |  | Not Run | Manual | P1 |
| AUTH-06 | P03 Login | Submit empty/invalid phone and PIN, then a valid PIN. | Invalid input is blocked with an understandable error; valid credentials enter Main once. |  | Not Run | Manual | P1 |
| AUTH-07 | P03 Login | Request SMS recovery and cancel biometric prompt. | Recovery opens OTP flow; cancelled/unsupported biometrics leave PIN login available without a crash. |  | Not Run | Manual | P1 |
| AUTH-08 | P05 Set PIN | Enter too-short/mismatched PIN, then a valid matching PIN. | Validation prevents unsafe PIN save; valid PIN saves and continues to the intended next route. |  | Not Run | Manual | P1 |
| ONB-01 | P06 Onboarding | Move through steps, go Back, and select goal, equipment, diet, frequency and privacy. | Step state is preserved when moving back/forward; selections are visible and toggle correctly. |  | Not Run | Manual | P1 |
| ONB-02 | P06 Onboarding | Enter out-of-range profile values and finish with valid values. | Invalid values are blocked; valid profile saves once and opens Main with saved preferences. |  | Not Run | Manual | P1 |
| HOME-01 | P07 Dashboard | Load with signed-in profile and with an empty/new account. | Dashboard loads without crash; empty data uses helpful empty states and never presents fabricated saved records as real. |  | Not Run | Manual | P1 |
| HOME-02 | P07 Dashboard | Compare Daily activity steps, calories and active minutes with source records. | One compact daily summary presents the large values, unit labels and activity rings; totals match saved activity/device data and missing integrations are labeled unavailable rather than shown as false zeros. |  | Not Run | Manual | P1 |
| HOME-03 | P07 Dashboard | Open AI training recommendation, advance each step, close, then reopen. | Short interactive details advance in order; close/back preserves the dashboard; no long text block or dead-end appears. |  | Not Run | Manual | P1 |
| HOME-04 | P07 Dashboard | Tap workout, nutrition, scan, community and profile shortcuts. | Each shortcut opens its matching route and returns to the same dashboard state. |  | Not Run | Manual | P1 |
| MOVE-01 | P08 Move | Select Run, Walk, Ride and Hike, then start each session. | Selected sport remains selected and the Start label/activity type match it. |  | Not Run | Manual | P1 |
| MOVE-02 | P08/P09 GPS | Deny location permission and attempt to record. | App explains the missing permission and offers a recoverable settings/retry path; no fake route or distance is added. |  | Not Run | Manual | P1 |
| MOVE-03 | P09 GPS | Grant permission outdoors and wait for first valid fix. | GPS state, accuracy and last update reflect location callbacks; no stale/demo coordinate is presented as live. |  | Not Run | Manual | P1 |
| MOVE-04 | P09 GPS | Feed stationary jitter, low-accuracy points and impossible jumps. | Noise is rejected; distance/pace stay plausible; rejected fixes do not draw straight-line route segments. |  | Not Run | Automated + device | P1 |
| MOVE-05 | P09 GPS | Record a controlled route with turns, pause, move while paused, resume, then finish. | Route follows accepted points in order; paused movement adds no distance; resume anchors cleanly; elapsed time follows the pause policy. |  | Not Run | Automated + device | P1 |
| MOVE-06 | P09/P11 | Finish a valid session and save it. | Summary shows matching type, duration, distance, pace, calories and route; one history record and one dashboard total are added. |  | Not Run | Manual | P1 |
| MOVE-07 | P09/P11 | Finish and discard a session; start another session. | Discard adds no saved activity or totals; a new session starts with fresh route and metrics. |  | Not Run | Manual | P1 |
| MOVE-08 | P08/P12 | Open a saved activity from history and open its map. | Saved route and metrics match the original summary; missing routes are clearly labeled without fabricating a map path. |  | Not Run | Manual | P1 |
| MOVE-09 | P11 Summary | Change activity name/notes and visibility; save/share to community. | Summary details persist once; selected visibility is respected; a share creates one community post with correct activity data. |  | Not Run | Manual | P1 |
| TRAIN-01 | P13 Train | Select one equipment category and expand muscle groups. | Only exercises matching the chosen equipment/category appear; group expansion does not create excessive page length. |  | Not Run | Manual | P1 |
| TRAIN-02 | P13/P15 | Open exercise info/details, close it, then add exercise. | Detail content is correct; modal dismisses reliably; adding an exercise changes selection exactly once. |  | Not Run | Manual | P1 |
| TRAIN-03 | P14 Gym | Start a workout and enter sets, reps and weight for several exercises. | Inputs remain attached to the correct exercise/set; totals and units calculate correctly; keyboard does not hide active fields. |  | Not Run | Manual | P1 |
| TRAIN-04 | P14 Gym | Submit empty, negative, non-numeric and extreme set/reps/weight values. | Invalid values are rejected with field guidance; app does not save malformed values or crash. |  | Not Run | Manual | P1 |
| TRAIN-05 | P14 Gym | Save a completed workout and open workout history/detail. | Saved workout appears once with correct exercises, set data, volume and duration; detail reflects saved values. |  | Not Run | Manual | P1 |
| SCAN-01 | P16 Scanner | Open meal-category dropdown and choose each category. | Menu opens as a compact overlay; chosen category is visible and retained for scanning/logging. |  | Not Run | Manual | P2 |
| SCAN-02 | P16 Scanner | Deny camera permission, then use gallery selection. | Camera denial is handled without a crash; gallery remains usable and can be retried. |  | Not Run | Manual | P1 |
| SCAN-03 | P16 Scanner | Select a valid food photo and wait for analysis. | Loading, success and error states are distinct; result shows item, portion, calories and macros with editable values. |  | Not Run | Manual | P1 |
| SCAN-04 | P16/P17 | Save a scan, reopen diary entry, edit values and save. | Meal is recorded under selected category once; edits persist and recalculate daily totals. |  | Not Run | Manual | P1 |
| NUT-01 | P17 Nutrition | Compare daily calories/macros consumed, targets and remaining values with diary entries. | Values reconcile to meals and profile targets; missing target is clearly labeled and does not show misleading completion. |  | Not Run | Manual | P1 |
| NUT-02 | P17 Nutrition | Add a manual meal with valid name/calories/macros; then try invalid inputs. | Valid entry saves once; invalid/empty/out-of-range inputs are blocked; totals refresh immediately. |  | Not Run | Manual | P1 |
| NUT-03 | P17 Nutrition | Open meal category filter and select All, Breakfast, Lunch, Snack and Dinner. | Dropdown closes after choice; list shows only matching entries; All restores all meals. |  | Not Run | Manual | P2 |
| NUT-04 | P17/P18 Diet plan | Generate plan, select each day, expand/collapse meal schedule. | Generated days and macros match response; only chosen day is shown; dropdown/expand controls do not make the page unwieldy. |  | Not Run | Manual | P1 |
| NUT-05 | P18 Diet plan | Generate while signed out, offline, loading, and with valid response. | Auth/network/loading/error states are clear; retry works; response content remains readable in both themes. |  | Not Run | Manual | P1 |
| COMMUNITY-01 | P20 Community | Open feed signed in and with no posts/network failure. | Feed handles loading, empty and error states; retry does not duplicate items. |  | Not Run | Manual | P1 |
| COMMUNITY-02 | P20 Community | Like/unlike behavior where supported; tap rapidly and reload. | Like count and state remain consistent; duplicate requests do not inflate counts. |  | Not Run | Manual | P1 |
| COMMUNITY-03 | P20 Community | Publish a valid post, comment, and refresh feed. | Post/comment appear once with correct author/content; empty comment is blocked; refresh preserves server state. |  | Not Run | Manual | P1 |
| COMMUNITY-04 | P20 Community | Share a saved activity using each privacy option. | Post includes correct route summary and selected audience; private activity is not exposed publicly. |  | Not Run | Manual | P1 |
| ACH-01 | P21 Achievements | Load totals, switch each category, open and close a trophy. | Counts and filtered items reconcile to service data; details close without losing filter or scroll. |  | Not Run | Manual | P2 |
| ACH-02 | P21 Achievements | Share an unlocked achievement and attempt a locked one. | Unlocked item shares once; locked item cannot be shared and has clear status. |  | Not Run | Manual | P2 |
| PROFILE-01 | P22 Profile | Load current profile/settings and edit profile, goal, units and preferences. | Current values populate; valid edits persist; validation and autosave status are accurate. |  | Not Run | Manual | P1 |
| PROFILE-02 | P22 Profile | Set System, Light and Dark preferences and relaunch. | Preference persists; System follows OS; all settings text and icons remain legible. |  | Not Run | Manual | P1 |
| PROFILE-03 | P22 Profile | Add, replace and cancel profile photo selection. | Photo preview and saved image match selection; cancel preserves prior photo; no duplicate photo cards appear. |  | Not Run | Manual | P2 |
| PROFILE-04 | P22 Profile | Connect supported health provider, refresh sync, then disconnect. | Permission is requested only when needed; sync state/data is truthful; disconnect is available in settings and stops sync. |  | Not Run | Manual | P1 |
| PROFILE-05 | P22 Profile | Sign out and use Android Back from signed-out welcome. | Sign-out clears authenticated state; protected routes do not reopen; back navigation does not reveal prior account data. |  | Not Run | Manual | P1 |
| REG-01 | App flow | Navigate through every bottom tab and stack route, including back from each modal/detail. | Route names and selected tab are correct; no blank screens, duplicate stacks or lost active session. |  | Not Run | Manual | P1 |
| REG-02 | App flow | Background/foreground app during GPS, upload, meal save and workout save. | Active session policy is respected; pending writes do not duplicate; returning UI reflects actual saved state. |  | Not Run | Manual + device | P1 |
| REG-03 | App flow | Repeat core flows on small/large viewport, Light/Dark, keyboard open and offline/reconnected. | Layout remains usable; focus and scroll stay correct; reconnect/retry restores data without duplication. |  | Not Run | Manual | P1 |
| VIS-01 | P16 Food scanner | Analyze a meal photo and compare result to the supplied NOURIQ reference. | Selected meal photo, category/date, clear calorie total, three macro values and ingredient rows appear in an easy scan order; numbers remain readable. |  | Not Run | Manual visual | P1 |
| VIS-02 | P16 Food scanner | Open long ingredient names and 4-digit calorie totals at 360 dp width. | Text wraps or truncates safely; calories and serving controls remain visible with no horizontal overflow. |  | Not Run | Manual visual | P1 |
| VIS-03 | P16 Food scanner | Increase/decrease serving several times, then save and reopen the meal. | Calorie and nutrient values track the chosen portion and the saved entry keeps the adjusted values and category. |  | Not Run | Manual | P1 |
| VIS-04 | All pages | Review the full 22-screen route inventory in Light mode at 360 × 740 dp. | Each screen uses the shared layout and readable spacing; old screen-specific blue/green styling does not remain as a disconnected visual island. |  | Not Run | Manual visual | P1 |
| VIS-05 | All pages | Repeat the full route inventory in Dark mode at 360 × 740 dp. | Ink, plum, coral and sage remain consistent; all labels, icons and disabled/loading states meet contrast and clipping expectations. |  | Not Run | Manual visual | P1 |
| VIS-06 | All pages | Repeat the full route inventory on a 412 × 915 dp viewport with large system font. | Content adapts to the larger font and viewport; actions remain reachable and no fixed element hides content. |  | Not Run | Manual visual | P1 |
| BRAND-01 | Logo | Inspect the shared logo on Welcome, Home, auth, activity, and share surfaces in both themes. | Updated plum/soft-white/ink/sage emblem and theme-aware AVFIT wordmark render sharply with readable contrast. |  | Not Run | Manual visual | P1 |
| BRAND-02 | Android launcher | Install the release APK and inspect launcher, app drawer, recents and adaptive icon masks. | AVFIT icon is consistent at each density and under circle/squircle masks; foreground is centered and not clipped. |  | Not Run | Device | P1 |
| BRAND-03 | Android launch | Cold launch and warm resume the app from launcher. | Splash uses the updated AVFIT brand mark and neutral surfaces; it does not flash an obsolete logo or palette. |  | Not Run | Device | P1 |
| BRAND-04 | Navigation | Inspect bottom-tab, back, close, action and status icons across every screen. | Icon family, visual weight, active-state color and touch size feel consistent; labels remain paired with navigation icons. |  | Not Run | Manual visual | P1 |
| BRAND-05 | Theme | Change System/Light/Dark while on Food, Move, Home, Profile and Community; relaunch. | New colors and card hierarchy update without stale styles; saved preference and OS-following behavior are correct. |  | Not Run | Device | P1 |
| BRAND-06 | Accessibility | Use TalkBack and font scaling on auth, meal logging, GPS and workout flows. | All critical controls announce a meaningful purpose and state; content order follows the visual hierarchy. |  | Not Run | Device | P1 |

## Release acceptance

- Every P01–P22 route has at least one executed case with evidence.
- All P1 cases pass; any failure is fixed and the affected case plus adjacent regression cases are rerun.
- TypeScript check, targeted deterministic tests, Android release build, and install/launch check pass.
- No backend/API source or contract changes are included in this UI branch.
- Manual/device cases remain explicitly **Not Run** until tested on an emulator or device; a successful compile alone is not a functional pass.

## Execution results

| Check | Expected | Actual | Status |
|---|---|---|---|
| TypeScript compile | No type errors | `npm run ts:check` completed successfully | Pass |
| GPS deterministic suite | 20 cases pass, 0 fail | 20 passed, 0 failed | Pass |
| UI source-contract suite | 121 route, theme and core-control checks pass | 121 passed, 0 failed. See the `Source Contracts` worksheet. | Pass |
| Git whitespace check | No whitespace errors | `git diff --check` completed without whitespace errors | Pass |
| Android release APK | `assembleRelease` succeeds and APK signature verifies | Build succeeded; APK signature verified with v2 scheme | Pass |
| Android emulator launch | App installs and opens on local emulator | ADB daemon could not start in this environment | Not Run |
| Full 22-screen interaction sweep | Execute each page flow across viewport sizes and themes | 55 UI interaction cases remain open pending emulator/device access | Not Run |
