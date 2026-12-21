# Particle Nexus — plan

_Last updated: 2026-12-21, section 10 proposed. The phase log is at the bottom._

## Where things stand

Phase 0 was meant to start from the AI Studio export. The repository held only `LICENSE` and `.gitignore`, and five files of the export reached me as attachments: `CLAUDE.md`, `TASKS.md`, the old `README.md`, `types.ts` and `vite.config.ts`. Everything else in the export (`index.html`, `index.tsx`/`App.tsx`, `handTracking.ts`, the particle and formation code, `metadata.json`, `prompt_*.json`, `package.json`) was not available.

What that changes:

- The pipeline summary in section 1 is reconstructed from those five files plus what `CLAUDE.md` and `TASKS.md` say about the old code. Items marked **inferred** are not verified against source.
- `npm run dev` shows a particle demo with no CDN scripts, but it is a **stand-in** written for this phase, not the original demo. It keeps the old `ParticleSettings` contract (count, speed, colour, shape) and the formation list Phase 3 keeps. Its CPU integrator is meant to become the Phase 3 WebGL fallback, so it is not throwaway.
- The face-silhouette formation (the landmark-path budgeting) and the exact openness/roll/normal maths from `handTracking.ts` cannot be ported until those files arrive. Phase 1 can re-derive the hand features from the `HandInfo` contract, but a port is better.

**One question for you:** how do you want to hand over the rest of the export? Suggested: commit it untouched under `reference/ai-studio-export/` on a separate branch (not `main`), or paste the files. The ones that matter most, in order: `handTracking.ts` (or wherever `HandInfo` is computed), the particle component with the face-silhouette budgeting, `App.tsx`, `index.html`, `index.tsx`.

## 1. The legacy pipeline (AI Studio export)

```
index.html ─ import map + CDN scripts: Tailwind, @mediapipe/hands, face_mesh, camera_utils
    │          (seen: types.ts declares window.Hands / FaceMesh / Camera)
    ▼  main thread, all of it
Camera util ─► Hands.onResults(Results { multiHandLandmarks, multiHandedness })      (seen: Results type)
    │
    ▼
handTracking.ts ─► HandData { leftHand?, rightHand?: HandInfo, face?, distance, hasHands }
    │               HandInfo = { x, y, z, isOpen, roll, normal, velocity }             (seen: types; maths inferred)
    ▼
per-frame power classification ─► PowerType, 10 values                               (inferred from CLAUDE.md rule 3:
    │                              spiral / shield / warp / compression / explosion    declared, never detected)
    ▼
Three.js particle component, CPU physics, 8k particles,
ParticleShape formations, 10 shapes incl. Face Silhouette                             (seen: enums; physics inferred)
    │
    ▼
Control panel: ParticleSettings { particleCount, baseSpeed, baseColor, shape, interactionMode }   (seen)

vite.config.ts: injects GEMINI_API_KEY into process.env.* at build time, '@' alias to the repo root
                (seen; nothing in the five files consumes the key)
```

Observations that drive the rebuild:

- Tracking, feature extraction, gesture classification and physics all ran on the main thread, so a slow MediaPipe frame stalled the render loop. Hence the tracker worker (Phase 1).
- Gestures were per-frame snapshots, so labels flickered at boundaries. Hence the temporal window with hysteresis (Phase 2).
- Physics at 8k particles was CPU-bound. Hence GPU compute (Phase 3).
- Half the declared powers were dead. Hence hard rule 3.

## 2. Decisions made in Phase 0

| Topic | Decision | Why |
|---|---|---|
| Tailwind | **Dropped.** Plain CSS with custom properties in `src/ui/styles.css`. | The UI is a small panel plus overlays. Phase 5 needs palette, contrast and chrome to change per profile at runtime, which is a handful of CSS variables, not a utility framework. One less build integration for forkers. |
| Toolchain | Vite 8.3, React 19.3, TypeScript ~6.0, `@vitejs/plugin-react` 6.1, taken from today's official `react-ts` template. | Vite 8 is current. TypeScript 6.0 is the last JS-based compiler line and what the template ships; TypeScript 7 (native) landed this week, bump once the plugins declare support. |
| Linter | **oxlint** 1.82 with the template config plus `react/exhaustive-deps` as an error. | The official template default: zero config, fast, has the React hooks rules (verified that a missing dependency fails the lint). `typescript-eslint` pins TypeScript below 6.1 and would have forced an older compiler. Type-aware rules can come later via `oxlint-tsgolint`. |
| Tests | **Vitest 5**, configured in `vite.config.ts`, tests in `tests/`, Node environment. | Feature, gesture and formation code is pure, so no DOM is needed. Add `jsdom` only when a component test needs it. |
| TS strictness | `strict`, `noUnused*`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. | `erasableSyntaxOnly` forbids `enum`, so `ParticleShape` became the string-literal union `FormationId`, which is the name Phase 5's profile type already uses. |
| 3D | `three` 0.186 with `@types/three` 0.186. Phase 0 uses `WebGLRenderer`. | The `three/webgpu` and `three/tsl` entry points and their types are present in this version, ready for Phase 3. |
| Tracking | `@mediapipe/tasks-vision` 1.0.1 installed, not yet used. | The 1.0 line has been stable since 2026-07-31. The wasm runtime ships inside the package (`wasm/`, about 12 MB per variant) and will be served from the repo, never a CDN. See the Phase 1 asset step. |
| Physics | Closed-form damped-spring step, dt clamped to 50 ms, `speed` is a time multiplier. | An exact per-step solution means 30 fps and 144 fps land every particle in the same place; a test asserts it. The same four coefficients become uniforms for the Phase 3 compute shader. |
| React | `StrictMode` on. `ParticleScene` creates its own `<canvas>`. | StrictMode double-mounts in development and a WebGL context cannot be recreated on a reused canvas. |
| Dev server | Default port 5173, no host binding, no `@` alias. | The old `server` and `alias` config was AI Studio boilerplate. |

## 3. What Phase 0 changed

Removed or not carried over (rule 8):

- Gemini key wiring in `vite.config.ts` and the README (`define`, `loadEnv`, the `.env.local` instructions).
- The `index.html` import map, CDN Tailwind, CDN MediaPipe scripts, and the `declare global { Window.Hands / FaceMesh / Camera }` block from `types.ts`.
- `prompt_*.json` and `metadata.json` were not present in this repo, so there was nothing to delete. Please keep them out of the reference files.
- `HandInfo`, `HandData`, `FaceData`, `PowerType`, `InteractionMode`, `Results`, `Landmark`: not carried over. Nothing consumes them yet; Phase 1 and Phase 2 reintroduce `HandInfo` and `GestureState` as the stage contracts (rules 3 and 4).

Added:

```
CLAUDE.md, TASKS.md         project context, verbatim from your files
README.md                   placeholder: one-paragraph description and run instructions
PLAN.md                     this file
package.json, package-lock.json
tsconfig.json, tsconfig.app.json, tsconfig.node.json
vite.config.ts              react plugin and the vitest include pattern, nothing else
index.html                  one module script, inline SVG favicon, no import map
.oxlintrc.json
.gitignore                  the existing file plus *.local and editor folders
src/main.tsx
src/sim/types.ts            FormationId, ParticleSettings, defaults, count range
src/sim/random.ts           seeded PRNG and gaussian sampler
src/sim/formations.ts       saturn, galaxy, helix, tunnel, heart, sunflower, swarm as (count) => Float32Array
src/sim/CpuParticles.ts     spring-to-target integrator over flat buffers
src/sim/ParticleScene.ts    WebGLRenderer, camera, OrbitControls, rAF loop, resize, dispose
src/ui/App.tsx              settings state
src/ui/ParticleCanvas.tsx   mounts ParticleScene and forwards settings
src/ui/ControlPanel.tsx     formation, count, speed, colour
src/ui/styles.css
tests/smoke.test.ts         formations: length, finiteness, bounds, determinism
                            integrator: convergence, 30 vs 60 steps per second agree, dt clamp
```

Verified: `npm run dev`, `test` (11 tests), `lint`, `typecheck` and `build` pass. Headless Chromium against the dev server: WebGL2 context, no console errors or warnings, the only network host is `localhost:5173`, formation switches and particle-count changes work.

## 4. Target structure

```
src/
  tracking/    camera + Web Worker running HandLandmarker (FaceLandmarker on demand)  → raw landmarks + timestamp
  features/    pure functions: landmarks → HandInfo                                   → HandInfo
  gestures/    rolling window per hand, detectors, hysteresis state machine           → GestureState
  sim/         formations, GPU compute (TSL), WebGL/CPU fallback, renderer            ← GestureState only
  audio/       Web Audio synth                                                        ← GestureState only
  profiles/    ExperienceProfile type and five JSON profiles                          → read by sim, audio, feedback, ui;
                                                                                       gesture thresholds only in the state machine
  feedback/    session metrics and summary                                            ← GestureState, profile
  ui/          React shell: start screen, panel, overlays, debug                      ← profile
tests/
  fixtures/hands/       recorded landmark frames (Phase 1)
  fixtures/gestures/    recorded HandInfo windows (Phase 2)
  features/, gestures/, sim/
scripts/                dev-only tooling: asset sync, fixture recording, demo GIF
packages/hand-features/ Phase 6 extraction of src/features
```

The contracts are `HandInfo` (Phase 1) and `GestureState` (Phase 2). Nothing downstream of the gesture layer reads landmarks or `HandInfo` except through `GestureState.leftHand` and `GestureState.rightHand`.

## 5. Phase 1 — tracking in a worker

Approved on 2026-09-22 with the amendments below. Where they differ from the original file table, the amendments win.

### Decisions

1. **GPU delegate, CPU fallback accepted.** The worker checks for WebGL2 first, tries the GPU delegate, and falls back to CPU on any error. It reports the delegate it is actually running and, on fallback, the reason; the overlay always shows both.
2. **Frame transfer.** `VideoFrame` and `ImageBitmap` both go in the `postMessage` transfer list. The worker closes every frame in a `finally`, including frames that arrive before the landmarker is ready and frames whose detection throws. The main thread closes frames it drops for back-pressure without ever sending them.
3. **Models are not committed.** `scripts/syncMediaPipeAssets.mjs` runs on `postinstall`, `predev` and `prebuild`. It copies the wasm runtime out of `node_modules` and fetches each model from an exact versioned URL, verifying SHA-256 before writing; a mismatch fails the script with the URL and both hashes. Existing files are re-verified, never trusted.
4. **Feature sources.** Palm normal and openness come from world landmarks. `x`, `y` come from the normalised image landmarks. `z` is informational. Velocity uses world landmarks as a metric ruler; see the note below.
5. **Mirroring.** The handedness swap assumes a raw, unmirrored front-camera frame, which is what `getUserMedia` delivers. The overlay draws landmarks through the same `mirrorX` that produces `HandInfo.x`. The video preview is CSS-mirrored; the landmark canvas is not. So if the data were mirrored wrongly, the dots would visibly miss the hand.
6. **Palm-normal sign** is covered by four fixtures: left and right hand, palm toward and away from the camera.
7. **Timestamps** are main-thread `performance.now()` taken at capture. The worker keeps the last timestamp it accepted and bumps equal or smaller values by one millisecond before `detectForVideo`. That state lives in the worker so a worker restart resets it together with the landmarker.

**Reference code.** `reference/ai-studio-export` did not exist on the remote at the start of Phase 1 nor immediately before `src/features/handInfo.ts` was written. The maths is re-derived from the `HandInfo` contract and the file carries `// TODO: reconcile with handTracking.ts`.

### Velocity: where this departs from amendment 4, and why

MediaPipe's world landmarks are centred on the hand ("origin at the hand's geometric center"), so their centroid is always about zero and carries no translation at all. A velocity taken from them would measure finger motion, not hand motion. Instead the world landmarks act as a ruler: the palm length wrist to middle-MCP is known in metres (world) and on screen (normalised, corrected for the frame aspect). Their ratio converts on-screen motion into metres per second and yields an estimated distance from the camera, exposed as `HandInfo.z` (metres, from a nominal 50° vertical field of view, informational). The outcome is what amendment 4 wanted: velocity in physical units that does not change when the user steps back. Switching to screen-unit velocity is a one-line change if you prefer it.

### Conventions, fixed in `src/features/types.ts`

- `x`, `y`: mirrored, normalised screen position of the palm centre (wrist and the four MCPs), y down. `z`: estimated metres from the camera.
- `normal`, `velocity`: viewer space, x to the user's right, y up, z toward the camera. Palm facing the camera gives `normal.z > 0`; a hand approaching the camera gives `velocity.z > 0`. Phase 2's push detector should read `velocity.z > 0`, not the negative z the task list mentions from the old code.
- `roll`: radians, 0 with fingers pointing up, positive clockwise on the mirrored screen. Handedness-independent.
- `isOpen`: mean over index, middle, ring and pinky of the clamped ratio tip-to-wrist over MCP-to-wrist (1.1 → 0, 1.8 → 1), from world landmarks. Thumb excluded as too noisy.
- `handedness`: MediaPipe's label swapped (`Left` → `right`). `confidence`: the handedness score.
- No smoothing in the feature layer. MediaPipe already filters landmarks in video mode and Phase 2 works over a window, so velocity is the plain difference quotient and tests can check it exactly.

### Files

| File | Job |
|---|---|
| `scripts/syncMediaPipeAssets.mjs` | Copies `node_modules/@mediapipe/tasks-vision/wasm/*` to `public/mediapipe/wasm/` and fetches the two `.task` models into `public/mediapipe/models/`, pinned by exact URL and SHA-256. Both folders are gitignored. |
| `src/tracking/types.ts` | Tracker output: `Landmark`, `RawHand` (label, score, 21 normalised and 21 world landmarks), `RawFace`, `TrackerResult` (timestamp, frame size, hands, face, inference time), `Delegate`, and `HandFixture`, the on-disk form the `R` key writes and tests read. |
| `src/tracking/protocol.ts` | Typed messages both ways: `init`, `frame`, `face`, `close` in; `ready` (delegate, fallback reason), `result`, `face` status and `error` out. |
| `src/tracking/tracker.worker.ts` | Module worker. Loads the ES-module wasm build, creates `HandLandmarker` (video mode, two hands), creates and closes `FaceLandmarker` on demand, guards timestamps, closes every frame. |
| `src/tracking/camera.ts` | `getUserMedia` and the frame source: `MediaStreamTrackProcessor` where it exists, otherwise `createImageBitmap(video)` on rAF. Drops frames at the source while the worker is busy. |
| `src/tracking/useTracker.ts` | React hook: start, stop, one frame in flight, latest result, status (state, delegate, fallback reason, frame source, face on/off, tracker FPS, error). |
| `src/features/types.ts` | `Vector3`, `Handedness`, `HandInfo` with the conventions above in doc comments. |
| `src/features/vec.ts` | sub, cross, length, normalize, dist. |
| `src/features/handInfo.ts` | `landmarksToHandInfo(hand, aspect, prev, dt)`, `correctHandedness`, `mirrorX`. |
| `src/ui/useHands.ts` | Steps the feature layer once per tracker result and remembers the previous frame per hand for velocity. |
| `src/ui/useKey.ts` | Single-key shortcuts, ignored while a form control has focus. |
| `src/ui/recordFixture.ts` | `R`: serialises the latest result as a `HandFixture` to the console and clipboard. |
| `src/ui/DebugOverlay.tsx` | `D`: mirrored camera preview with landmarks and corrected handedness labels, delegate and fallback reason, frame source, tracker FPS, render FPS, face status, per-hand openness, roll, distance and palm direction. `F` toggles the face landmarker and draws its points. |
| `src/ui/status.ts` | One place that turns `TrackerStatus` into the text the panel and the overlay show. |
| `tests/fixtures/hands/*.json` | Six synthetic fixtures, see below. |
| `tests/features/handInfo.test.ts` | Openness, unit normal, handedness swap, palm-normal sign in all four cases, mirrored x, velocity (zero at rest, exact for a one-palm-length move, toward the camera when the hand grows, frame-rate independent), roll. |
| `tsconfig.worker.json` | The worker compiles against the WebWorker lib; the app project excludes `*.worker.ts`. |

Modified: `src/ui/App.tsx` (tracker, hands, keys, overlay), `src/ui/ControlPanel.tsx` (start/stop tracking and status), `src/ui/ParticleCanvas.tsx` and `src/sim/ParticleScene.ts` (render FPS exposed through a ref), `vite.config.ts` (`worker.format = 'es'`), `package.json` (asset hooks), `tsconfig.app.json`, `tsconfig.json`, `.gitignore`, `src/ui/styles.css`.

Deleted: nothing. Hands do not touch particles until `GestureState` exists.

Tracking is off until the user presses "Start camera tracking" in the panel, so render FPS can be read before and after tracking starts. Phase 5's start screen replaces that button.

### Fixtures

Six synthetic frames generated from a hand model whose anatomy decides the normal sign: right hand, palm toward the camera, fingers up, thumb toward the user's left; the left hand is its mirror; "palm away" is a half turn about the vertical axis. Each file is one `TrackerResult` in exactly the shape the `R` key writes, plus `"synthetic": true` and a note. Tests are keyed by file name, so recording over a file with a real hand changes nothing in the code. `open-hand` and `right-palm-toward` hold the same pose on purpose, so each can be re-recorded independently.

### Verification without a camera

Headless Chromium with a fake camera exercises the whole chain: wasm load from `public/`, delegate report, frame transfer and closing, face landmarker create and close, tracker FPS, no third-party hosts. Detection on a real hand and the three anatomical conventions (handedness swap, mirror alignment, normal sign) can only be confirmed by you; the checklist is in the phase log.

### Found while implementing

- **One task per module worker, unless the loader URL changes.** MediaPipe loads its wasm loader script for every task it creates, reads the `ModuleFactory` global the script sets, then clears that global. In a module worker the script arrives through `import()`, which never re-runs a cached module, so the second task (the face landmarker, or a hand landmarker after a restart) failed with "ModuleFactory not set". The worker now appends `?instance=N` to the loader path per creation; the wasm binary itself is unaffected and stays cached.
- **MediaPipe phones home.** Every task starts a logger that batches usage events and posts them to `odml.pa.googleapis.com` with an embedded API key, on a 60-second timer and on close. There is no option to turn it off. The worker overrides `fetch` for that one host and rejects the request; MediaPipe handles the rejection like a network error and disables its logger. Headless runs confirm `localhost` is the only host contacted. If you would rather allow it, delete the `TELEMETRY_HOST` block at the top of `tracker.worker.ts`.
- **Face landmarker failures do not loop.** A creation error now reports once, leaves the face off, and the next `F` tries again.
- **Harmless console noise.** MediaPipe prints its own glog lines (`W0923 … gl_context.cc`) and TensorFlow Lite prints `INFO: Created TensorFlow Lite XNNPACK delegate for CPU` through `console.error`. Neither is ours; `[tracker]` prefixes mark our warnings.

## 6. Phase 2 — temporal gesture layer

Started 2026-12-18 on your go-ahead. Everything downstream of this layer reads `GestureState` and nothing else.

### Contract

`src/gestures/types.ts`:

- `Power = 'qiBall' | 'push' | 'clouds' | 'spiral' | 'attract' | 'neutral'`.
- `GestureState = { power, leftHand?, rightHand?, distance, intensity, timestamp }` and nothing else. `distance` is the normalised screen distance between the two palm centres (0 with fewer than two hands), `intensity` the active gesture's score (0 when neutral), `timestamp` the tracker time of the frame that produced it.
- `HandFrame = { timestamp, left?, right? }` is one frame as the gesture layer sees it; `GestureFixture` is a list of them on disk.

### Window

`GestureWindow` holds the last 15 frames, half a second at 30 fps, as an immutable value: `push` returns a new window. Immutability lets the React side derive the next state during render without double-counting under StrictMode, and it keeps every detector a pure function of its input.

### Detectors, one file each, `(window) => { score }` with the score in 0..1

Units are the Phase 1 conventions: positions in mirrored screen units, velocities in metres per second, normals in viewer space with z toward the camera. So push reads `velocity.z > 0` for "toward the camera", not the negative z the task list quotes from the old code.

| Gesture | Evidence per frame | Over the window |
|---|---|---|
| qiBall | both hands; palm distance 0.10 or less scores 1, 0.35 or more scores 0; palms opposed, `−dot(nL, nR)`; both slower than 0.3 m/s | mean over frames with both hands, scaled by how many of the 15 had both |
| push | both palms toward the camera (`normal.z` 0.5 scores 1); both approaching (`velocity.z` 0.5 m/s scores 1) | mean, times a sustain term that needs 40% of frames approaching and is full at 80% |
| clouds | both hands moving sideways the same way, 0.5 m/s scores 1, scaled by the share of each hand's motion that is sideways | mean, times the same sustain term |
| spiral | one hand: a circle fitted to its last 15 palm positions by algebraic least squares; arc coverage (full at 70% of a turn), fit residual (zero cost at 5% of the radius, full at 25%), radius between 0.05 and 0.35 screen units, and the hand actually moving (0.3 m/s) | best hand |
| attract | one hand open (`isOpen` 0.8 scores 1) and still (slower than 0.3 m/s); damped to nothing when the other hand is within 0.15, untouched beyond 0.30, so two still hands read as qiBall | best hand |

### State machine

Pure: `step(previous, scores, options) → next`. The highest score at or above `activate` (0.5) is the candidate; the same candidate for `activateFrames` (6) consecutive frames becomes the power. The active power holds while its own score stays above `release` (0.3); below that for `releaseFrames` (10) consecutive frames it drops to neutral. Another gesture can take over directly, but only by being the top candidate for its own six frames, so two gestures near a boundary cannot alternate. The two thresholds are hysteresis in score, the two counts hysteresis in time; all four are options, which is where Phase 5's per-profile sensitivity plugs in.

### Files

| File | Job |
|---|---|
| `src/gestures/types.ts` | `Power`, `GestureState`, `HandFrame`, `GestureFixture`, `Detector`, `Scores`. |
| `src/gestures/window.ts` | `GestureWindow`: immutable last-15 buffer with `hand(side)` and `pairs()` views. |
| `src/gestures/detectors/common.ts` | ramps, means, speed, stillness, palm distance. |
| `src/gestures/detectors/{qiBall,push,clouds,spiral,attract}.ts` | one pure detector each, as in the table. |
| `src/gestures/detectors/index.ts` | `DETECTORS` and `detectAll(window)`. |
| `src/gestures/stateMachine.ts` | options, `MachineState`, `stepStateMachine`, `toGestureState`. |
| `src/ui/useGestures.ts` | steps window and machine once per tracker result, derived-state style like `useHands`. |
| `src/ui/recordGesture.ts` | `G`: copies the current window as a fixture. |
| `tests/fixtures/gestures/*.json` | five synthetic windows, 24 to 30 frames each. |
| `tests/gestures/{window,detectors,stateMachine}.test.ts` | see below. |

Modified: `App.tsx` (hook and key), `ControlPanel.tsx` (power label and intensity bar, phase tag), `DebugOverlay.tsx` (scores and counters), `styles.css`, `README.md`.

Deleted: nothing. No other powers exist in this codebase; the old ten-value `PowerType` was never carried over.

### Fixtures and recording

One file per gesture under `tests/fixtures/gestures/`, synthetic and marked so, in the exact shape the `G` key writes. The recorder lives in the page rather than in `scripts/` because it needs the live window; that is the only departure from the task list's `scripts/recordGesture.ts`. Tests: each detector scores at least 0.6 on its own fixture and at most 0.3 on every other; the state machine run over each fixture ends in that gesture; a 3-frame blip does not activate; activation lands on the sixth frame and release on the tenth; jitter across the activation threshold does not drop an active gesture.

### What only a camera can show

Whether the thresholds fit real hands. The overlay shows all five scores live and the candidate and release counters, and `G` captures the window the moment a pose is held, so tuning is a matter of recording and adjusting one constant at a time.

## 7. Phase 3 — GPU particle simulation

Started 2026-12-18 on your go-ahead, relayed from your other session.

### Shape of the change

Two stages behind one interface, chosen once when the app starts:

- **GPU stage** when `navigator.gpu` yields an adapter: `WebGPURenderer` with TSL. Positions, velocities, targets, per-particle seeds and face slots live in storage buffers. One compute dispatch per frame integrates every particle on the GPU; rendering is a single instanced `Sprite` draw with a soft radial falloff in the fragment, additive, no depth write. Particle count 10k to 1M, default 500k.
- **Fallback stage** otherwise: `WebGLRenderer` with the Phase 0 CPU integrator, capped at 20k, a visible REDUCED MODE badge in the panel. Same formations, same force fields written once more in JavaScript against the same constants.

### Physics

Per particle, per frame: a velocity kick from the gated force fields and the breathing drift, then the Phase 0 closed-form damped-spring step toward the target, with the four spring coefficients computed once per frame from dt and uploaded. Frame rate still cannot change where a particle lands. dt comes from the render clock and is clamped at 50 ms. Everything is in stage units: the visible frustum at z = 0 spans about ±4 vertically, and `x` and `y` of a hand map onto it from the mirrored screen position.

### Force fields, each gated by a uniform in 0..1

| Gesture | Field |
|---|---|
| attract | pull toward the hand, strongest within a stage unit of it, fading out by four |
| qiBall | pull toward the midpoint between the hands plus a slow swirl about it; stronger as the hands close |
| push | a plane that starts behind the field when push activates and sweeps toward the camera at 12 units/s; particles near it are kicked toward the camera and outward, then spring back |
| clouds | a uniform drift acceleration in the hands' mean direction of motion |
| spiral | a vortex about the hand's axis: tangential acceleration with a mild inward pull, fading by five units |

Gates ease in and out over about 120 ms so activation does not pop. The sim knows nothing about hands: `gestureUniforms.ts` turns a `GestureState` plus the viewport into the uniform set in one pure, tested step, and that is the single upload per frame.

### Formations

`src/sim/formations/` with one file per formation: the seven existing ones moved as they were (the galaxy later grew a central bulge, see the Phase 3 addendum), plus `face.ts`. The face silhouette is the one dynamic formation. The original budgeting code was never made available, so it is re-derived: MediaPipe's contour connection lists (lips, both eyes, both brows, the oval, both irises) are chained into ordered paths; each path gets a particle budget proportional to its segment count times a weight (oval and lips 1, eyes 0.8, brows 0.6, irises 0.3); within a path, particles are spread evenly by arc length and each gets a slot (segment start index, end index, fraction). On the GPU the 478 live landmarks go up as one uniform array each face frame and the shader interpolates each particle's slot; on the CPU the same slots are interpolated in JavaScript. Landmarks reach the sim through `setFaceLandmarks`, the one input beside `GestureState`: the contract says nothing else rides in `GestureState`, and 478 points do not belong there. The connection lists are a generated table (`faceContours.ts`, from `@mediapipe/tasks-vision` 1.0.1) so the main thread never imports the MediaPipe bundle and the budgeting is testable without it; the face landmarker runs only while the face formation is selected.

### UI

Count slider with the stage's range and default; a face tile; the REDUCED MODE badge; the gesture layer already produces a `GestureState` per tracker frame, which now reaches the stage. A development-only hook on `window` plays a recorded gesture window or a single `GestureState` into the stage; it is stripped from production builds and is the entry point the Phase 6 demo script will use.

### Files

| File | Job |
|---|---|
| `src/sim/stage.ts` | `ParticleStage` interface (mode, count range, render FPS, settings, gesture state, face landmarks, start, dispose) and `createStage`, which picks the backend. |
| `src/sim/ParticleSim.ts` | the GPU stage: renderer, buffers, compute node, instanced sprites. |
| `src/sim/CpuParticleSim.ts` | the fallback stage, grown from `ParticleScene.ts`, with the force fields in JavaScript. |
| `src/sim/spring.ts` | the closed-form spring coefficients, shared by both stages. |
| `src/sim/forces.ts` | field constants shared by both stages and the CPU `accelerationAt`. |
| `src/sim/gestureUniforms.ts` | `SimInputs` and `stepSimInputs(previous, state, viewport, dt)`: gates, hand positions on the stage, drift, push front. |
| `src/sim/formations/*.ts`, `index.ts`, `face.ts` | one formation per file; registry and spin table; face paths, budgets, slots and target interpolation. |
| `src/sim/look.ts` | sprite diameter and opacity as a function of particle count and resolution, and the depth-cue constants (fog band, depth of field), shared by both stages. |
| `src/ui/devHooks.ts` | the development-only playback hook. |
| `tests/sim/*.test.ts` | formations, face budgeting, gesture uniforms, CPU forces. |

Modified: `src/ui/App.tsx`, `ParticleCanvas.tsx`, `ControlPanel.tsx`, `FormationGlyph.tsx`, `formations.ts`, `styles.css`, `README.md`. The tracker is untouched.

Removed: `src/sim/formations.ts` (split) and `src/sim/ParticleScene.ts` (renamed).

### Verification here

Planned: headless Chromium's SwiftShader WebGPU adapter would run the compute and render path end to end at small counts. Found: that build destroys the WebGPU device the moment any canvas is configured for presentation, so the app's GPU stage renders black here through no fault of its own (a bare raw-WebGPU page reproduces it; compute-only WebGPU works). The GPU stage was therefore checked from a diagnostic page that hands Three a non-presenting context and drives the stage frame by frame, reading positions and the rendered texture back; details in the log. The fallback was exercised by launching with WebGPU off. Frame rates at 500k need your Mac; SwiftShader numbers mean nothing.

### Not in this phase

Audio, profiles, a start screen. Orbit controls stay.

## 8. Standing out (input for Phase 6)

What gets a project like this noticed, in the order it matters:

1. **A GIF above the fold.** Ten seconds, a real hand, particles reacting within a frame. The Phase 6 Playwright script renders a reproducible one from fixture playback; the real-hand version is a screen recording you make once. Nothing else on the page matters if this is missing.
2. **A one-click live demo.** GitHub Pages with Vite's `base` set, models fetched at build time by the existing script, no sign-up, and the camera prompt explained on the start screen. Put the link in the repository description as well as the README.
3. **One sentence people can repeat.** "One engine, five audiences": the same gesture pipeline tuned for a performer, a learner, a therapy session, a calm room and kids, by a JSON profile. The therapy profile is the story that makes it more than a demo; frame its metrics as session-to-session trends for one person, never as diagnosis.
4. **A README that answers three questions in three paragraphs.** What it is, how the pipeline works (the one diagram from `CLAUDE.md`), how profiles work. Then the browser table and the run steps. Already planned.
5. **Contribution paths that fit in an afternoon.** `CONTRIBUTING.md` shows that a gesture is a detector, a fixture and a test. Label six to eight `good first issue`s before the launch post, not after: a new formation, a new gesture, a new profile, a preset palette, a recorded fixture set.
6. **The `hand-features` package on npm.** Landmarks in, `HandInfo` out, zero dependencies, the fixtures as its test suite. It is the part other people can use without adopting the whole app, and the npm page links back.
7. **A write-up of what MediaPipe Tasks does in the browser that the docs do not say.** One task per module worker, the telemetry endpoint, the handedness swap for raw frames, hand-centred world landmarks, pinned models with SHA-256. Four short sections, each with its one-line fix. This is the post that travels: it answers questions people are already searching for. It can be drafted now.
8. **Repository hygiene that signals care.** Topics (webgpu, mediapipe, three-js, hand-tracking, creative-coding), a social preview image, MIT and CI badges, a CHANGELOG grown from this phase log, a short CODE_OF_CONDUCT.
9. **A launch sequence rather than a launch.** Tag v0.1.0 when Phase 3 renders 500k particles. Post the GIF and the demo link to r/webdev, r/creativecoding, the Three.js forum and Show HN on a weekday morning US time, and answer every comment on the first day. Post the MediaPipe write-up a week later as a second wave.
10. **Measure what stars follow.** Demo sessions that reach a first recognised gesture, fixtures contributed by others, forks that add a profile.
11. **Ideas beyond the roadmap**, in the order I would take them, noted 2026-12-19 when you asked: a bloom pass, real glow instead of additive clipping, the single biggest polish lift for a particle piece; text and image formations, type a word or drop a photo and the field takes its shape, which is cheap and the most shareable thing here; a share link that carries the whole look (formation, colour, count, speed, camera) and a copy button; a record button that saves a clip from the canvas, which also makes the README GIF; microphone reactivity as a sound mode alongside the Phase 4 synth; comet trails through an accumulation pass; a two-person mode, since the tracker can follow four hands; real-data formations, the Earth with its coastlines and city lights, or tonight's sky from where you stand; a touch fallback on phones, finger for hand; and richer gestures, pinch to grab a cluster, hands that part the field.
12. **A prompt that writes a profile.** Your idea from 2026-12-19: let people type the visual they want. It fits as a Phase 5 item, because the model would only fill the `ExperienceProfile` JSON (formation, palette, count, speed, gestures, chrome), which keeps the sim, tracking and gestures untouched and makes every result a shareable, forkable preset. A call is a few hundred tokens, well under a cent; the open question is keys, since a public demo cannot ship one, so it needs a bring-your-own-key field or a small capped proxy. The moat is not the prompt but what surrounds it: the tested gesture pipeline, the schema that makes outputs reliable, and the library of presets and formations that accumulates.

Timing: items 4 to 8 are Phase 6 as planned. Items 1 to 3 need Phase 3 (the GIF needs the GPU field) and Phase 5 (profiles). Item 7 needs nothing.

## 9. Interface pass (built 2026-12-19)

Built as proposed on your go; what was verified and what was not is in the log. The proposal, kept as written:

You asked, after the Phase 3 preview, for an interface better than the AI Studio original. Phase 5 already plans the levers (`ui.chrome` full / minimal / none, a gesture legend, large targets, a start screen for profile selection), so this pass builds the shell those levers will drive, with `full` as today's default. In the order I would build them:

1. **Stage first.** The field fills the window. Chrome shrinks to a slim top bar (wordmark, formation name, tracking dot) that fades after a few seconds without pointer movement and returns on hover or any key; `H` toggles it. The controls move into a drawer that slides in from the left on demand, re-skinned, not redesigned: same formation tiles, sliders and swatches.
2. **Camera preview with the hand skeleton.** A small mirrored picture-in-picture at the bottom right with the 21 landmarks drawn and the current gesture label over it, pulsing on activation. A gesture app has to show people that they are seen; today only the debug overlay does. Drawn on a 2D canvas from the landmark stream the tracker already emits. `C` toggles it.
3. **Gesture legend.** One row of five cards, glyph plus name plus a one-line how: open hand held still, Attract; two palms facing, Qi ball; push forward, Push; sweep both hands, Clouds; draw a circle, Spiral. The active card lights with the intensity bar. This is Phase 5's `showGestureLegend`, built now.
4. **Start screen.** Wordmark, one sentence, two buttons: "Start with camera" and "Just watch". It says that tracking runs on the device and nothing leaves the browser, so the camera prompt is expected. Phase 5's profile picker and Phase 6's demo link land on this screen.
5. **Formations and colours as a strip** along the bottom of the drawer or the stage, large enough for touch (Phase 5's `largeTargets`), with the formation name as a caption.
6. **Polish.** Keep Instrument Serif and Plex Mono; 200 ms transitions; visible focus states; honour `prefers-reduced-motion`; one glass surface for every panel; no layout break down to 900 px wide.
7. **Developer residue off the product surface.** The phase tag, the FPS counter and the key hints move into the debug overlay behind `D`.

Not in this pass: audio, profiles, metrics (Phases 4 and 5), mobile layouts (camera plus WebGPU on phones is a different project).

Verification here: every item except the camera preview's live content is visible with the fake camera and fixture playback, so screenshots at 1366 × 768 and 1440 × 900 at two pixel ratios go in the log. If you have screenshots of the AI Studio original, send them before I start: anything you liked there is cheaper to keep than to rediscover.

## 10. Blender-authored shapes (proposed 2026-12-21)

**Outcome, the same day:** an anatomical heart was built this way and reviewed. You decided Particle Nexus keeps the classic heart, which everyone reads at a glance, so none of the anatomical work is in this repository; it is kept separately. The proposal below stays as a record, and nothing in it is built here.

Goal: better-looking formations. A Blender script builds a mesh, samples its surface and writes a point file; the app loads the points as particle targets. Physics, gestures and tracking are untouched.

### What limits the look now

- Particles are unlit. A more detailed mesh on its own only gives a more detailed outline. Depth has to be baked into each point: a fixed light, ambient occlusion, extra points along creases. That baking is what Blender is for.
- The default iridescent palette replaces every formation's tones, so Saturn's cream rings and the DNA's two-colour base pairs only show with a solid swatch. Brightness and density are what survive it, so a point file carries a `shade` per point that multiplies brightness under both palettes.

### Which shapes gain

| Shape | Expected gain | What Blender adds |
|---|---|---|
| Heart | large | a true 3D surface in place of a flat outline pillowed in depth, lit and occluded |
| DNA | medium | B-DNA geometry (about 10.5 base pairs a turn; today's strands sit exactly opposite, real ones leave a wide and a narrow groove), atoms and flat base plates that occlude each other |
| Saturn | small | it already computes its sun, both shadows, ring divisions and moons exactly; only finer cloud bands to gain, so not proposed now |

### Pipeline

```
scripts/blender/<shape>.py   builds the mesh in code, no .blend file
scripts/blender/export.py    samples, bakes, writes
  → public/shapes/<shape>.bin        committed
    → src/sim/formations/points.ts   decodes to a Shape
      → StageBase.shapeFor           both stages
```

Run by hand, only when a shape changes:

```
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python-exit-code 1 --python scripts\blender\heart.py
```

Meshes written in code are reproducible and reviewable as diffs. The point files are committed, so running or building the app never needs Blender.

### Point file

A short header (magic, version, count), then 200,000 points of 8 bytes: x, y, z as int16 over ±6 stage units, tone as uint8 (top bit: pinned, does not spin), shade as uint8.

Points are written in a low-discrepancy order, so any first n of them still cover the whole surface evenly. The app takes the first n; above 200,000 it reuses them with a jitter of about one point spacing. One file serves every count from 1k to 1M.

### App changes

- `points.ts`: pure `decodePoints(buffer)` and `shapeFromPoints(count, set)`; tests read the committed file from disk.
- `Shape` gains `shades`; both stages multiply it into particle brightness. Procedural formations return 1.
- A file is fetched the first time its shape is picked, then cached. Until it arrives the particles hold their current shape, then morph. A failed fetch logs a warning and they stay put.
- The commit that switches the heart to the file also deletes `heart.ts` (rule 3).

### Measured on your laptop

A throwaway script, not in the repo, in headless Blender 5.3.1 with an implicit 3D heart of 82k triangles: mesh 2.4 s, 200k samples 0.1 s, occlusion at 16 rays a point 9.2 s, file 1.6 MB (1.28 MB gzipped). Chrome on this laptop shows no REDUCED MODE badge, so the GPU stage is the one you see.

### Order of work, one commit each

1. Exporter and heart script, with `heart.bin`.
2. Decoder and its tests.
3. `shades` in both stages.
4. Heart switched to the file and `heart.ts` removed; before and after screenshots in iridescent and in a solid swatch.
5. Stop for your look. DNA follows only if the heart is clearly better.

### Your calls

- Heart: stylised (proposed, scriptable) or anatomical (needs a sculpted or CC0 model).
- Keep iridescent over the new shapes (proposed) or let them show their own tones.

Not verified: how baked shading reads as particles. Step 4 is where that is judged.

## 11. Phase log

### Phase 0 — 2026-09-12

- Changed: plain Vite + React + TypeScript repo with oxlint and Vitest; Three.js and MediaPipe Tasks Vision installed from npm; CPU particle stand-in demo with seven formations; smoke tests; placeholder README; this plan. No CDN scripts, import maps, Gemini wiring or MediaPipe globals remain.
- Not done: porting the original demo and summarising the old code from source, because the export files were not available (see "Where things stand").
- Next: your review of this plan, then Phase 1 as listed in section 5.

### Phase 1 — 2026-09-23

Changed:

- `src/tracking/`: HandLandmarker 1.0.1 in a module worker, video mode, two hands, GPU delegate with CPU fallback and the running delegate reported to the UI. FaceLandmarker created only on request and closed on request, with the same fallback. Frames travel in the transfer list and are closed in `finally`. Timestamps are bumped to stay strictly increasing inside the worker. One frame in flight; the source drops the rest. `MediaStreamTrackProcessor` on Chrome and Edge, `createImageBitmap` elsewhere.
- `src/features/`: `HandInfo` with the conventions in section 5. Openness, roll, palm normal, distance and velocity as described; handedness swapped for the raw camera image; `mirrorX` shared with the overlay. Re-derived, marked `// TODO: reconcile with handTracking.ts`.
- `tests/fixtures/hands/`: six synthetic frames in the R-key format. `tests/features/handInfo.test.ts`: 22 cases; 33 tests in total pass.
- `src/ui/`: debug overlay on `D` (mirrored preview, landmarks, corrected labels, delegate and fallback reason, frame source, tracker and render FPS, face state, per-hand openness, roll, distance, palm direction, speed), `F` toggles the face landmarker, `R` copies a fixture. "Start camera tracking" in the panel. Render FPS comes from the scene.
- `scripts/syncMediaPipeAssets.mjs`: wasm copied from `node_modules`, models fetched once and pinned by URL and SHA-256, verified on every run, loud failure on mismatch. Runs on `postinstall`, `predev`, `prebuild`.
- Findings above: loader URL per task, telemetry refused.

Verified here, headless Chromium 141 with a fake camera and SwiftShader software GL (4 cores):

| Check | Result |
|---|---|
| test, lint, typecheck, build | pass |
| Worker start, delegate | GPU (software GL), reported in overlay |
| Frame source | `track-processor`, 640×480 |
| Inference | about 330 ms per frame under SwiftShader |
| Face landmarker | created on `F`, "on · no face" with the synthetic camera, closed on `F` |
| `R` | fixture JSON with `"synthetic": false` written |
| Stop, start again | second worker comes up, results flow |
| Hosts contacted | `localhost` only |
| Render FPS before → during tracking | 40 → 19 |

The render-FPS drop is expected in this environment and is not the measurement you asked for: SwiftShader executes both the particle rendering and the worker's "GPU" delegate on the same four CPU cores. On a laptop with a real GPU the worker's work leaves the main thread alone; please read both counters yourself (step 8 below).

Not done:

- Porting `handTracking.ts`: the reference branch was not available. The re-derived maths is marked and section 5 lists every convention so a port can be compared line by line.
- Anything that needs a real hand: detection quality, the handedness swap, mirror alignment and the palm-normal sign are all tested only against synthetic geometry.

Manual checklist for you:

1. `npm install` (fetches the two models), `npm run dev`, open the app, press "Start camera tracking", allow the camera, press `D`.
2. Right hand alone in view: the label next to the wrist reads `right` and the "right" row in the overlay fills in.
3. Left hand alone: `left`.
4. Move a hand around the frame: the dots sit on your hand in the preview with no mirror offset. If they move opposite to the hand, the swap assumption is wrong for your camera; tell me.
5. Palm toward the camera: the row says `palm toward (+0.9…)`. Turn the hand over: `palm away (−0.9…)`. Repeat with the other hand.
6. Open hand: `open` near 1. Fist: near 0.
7. Tilt the hand clockwise as you see it: `roll` grows positive.
8. Read `render` FPS before and after "Start camera tracking". It should not change. The `delegate` row should say GPU; if it says CPU, the fallback reason is next to it.
9. `F`: `face` becomes `on · face found` with dots on your face; `F` again: `off`. The DevTools console shows no `[tracker]` lines.
10. Hold a pose from the fixture list, press `R`, paste the clipboard into the matching `tests/fixtures/hands/*.json`, fill in `note`, run `npm test`.

Next: your review, then Phase 2 (gesture window, detectors, hysteresis, `GestureState`).

### Interlude — 2026-09-23: visual pass

Not a phase; requested between Phase 1 and Phase 2. The chrome gained a visual system: an Instrument Serif wordmark and IBM Plex Mono readouts, both self-hosted from npm so the runtime still touches no third party; a glyph tile per formation instead of the native select; colour swatches with a custom-colour well; styled sliders; a status LED for tracking; the overlay laid out as an instrument readout with key chips; a quiet vignette over the stage. Particles render as soft radial sprites with per-particle brightness instead of hard squares. Pipeline code is untouched: the changes live in `src/ui/` and in the material setup of `src/sim/ParticleScene.ts`. Found and fixed on the way: letter shortcuts were swallowed while a tile or swatch had focus. A follow-up fixed the camera in place and gave each formation its own spin axis and rate: the auto-orbiting camera had been showing the tilted discs edge-on for part of every turn, which read as noise rather than shape. Drift is gentler, and a formation switch folds the current turn into the particles so nothing snaps.

### Phase 2 — 2026-12-18

Changed:

- `src/gestures/`: `Power` and `GestureState` exactly as specified; `GestureWindow`, immutable, 15 frames; five detectors, one file each, scored as in section 6; a pure hysteresis state machine with activate 0.5, release 0.3, six frames to activate and ten to release, all four as options for Phase 5.
- Five synthetic gesture windows in the `G`-key format and 25 new tests, 65 in total: the confusion matrix (each detector at least 0.6 on its own fixture, at most 0.3 on every other), the state machine settling on each fixture frame by frame, a 3-frame blip ignored, activation on the sixth frame, release on the tenth, jitter around the activation threshold held, an interrupted streak restarted, a direct handover to a six-frame challenger, counter reporting, and `GestureState` packing.
- UI: a GESTURE row with the power label and an intensity bar; overlay rows for the power, all five live scores and the candidate and release counters; `G` copies the current window as a fixture. Nothing drives the particles yet.

Verified here, headless Chromium with the fake camera: the label stays neutral with no hands, every score reads 0, the window fills to 15, `G` writes a fixture with `"synthetic": false`, no console problems. Lint, typecheck, tests and build pass.

Not done:

- Thresholds are tuned on synthetic windows only. Expect to move a constant or two after your first recordings; each is one number in one detector file, and the overlay shows all five scores live so you can see which one to move.
- Nothing fires without hands, which is the one thing a fake camera can prove.

Manual checklist for you:

1. Start tracking, press `D`. The `machine` row's window count reaches 15 and the `scores` row changes every frame.
2. One open hand held still: `attract` climbs past 0.5 and the GESTURE row reads Attract about a fifth of a second later, then holds while you stay still.
3. Bring the other hand in facing the first, about a hand's width apart: `attract` falls, `qiBall` rises, the label switches to Qi ball after six frames.
4. Both palms toward the camera, push forward twenty or thirty centimetres: Push during the motion, released about a third of a second after you stop.
5. Both hands sweep left or right together: Clouds.
6. One hand draws a circle the size of a plate: Spiral. A straight sweep must not trigger it.
7. Hold any pose and relax it slowly: the label must not flicker at the boundary; the `machine` row shows release counting up to 10 before it drops.
8. Mid-pose, press `G` and save the clipboard as `tests/fixtures/gestures/<gesture>.json`, then `npm test` reports which detectors, if any, confuse it.

Next: Phase 3, the GPU particle simulation driven by `GestureState`.

### Phase 3 — 2026-12-18

Changed:

- `src/sim/stage.ts` and `StageBase.ts`: one `ParticleStage` interface and `createStage`, which takes the GPU stage when `navigator.gpu.requestAdapter()` answers and the fallback otherwise. The base owns what both share: canvas, camera and orbit controls, the stage viewport, settings, the per-frame `GestureState` to `SimInputs` step, the formation spin as a rotation of the targets, the dt clamp and the render-FPS average.
- `src/sim/ParticleSim.ts`, the GPU stage: positions, velocities, targets, seeds (brightness, drift phase) and face slots in storage buffers; one TSL compute dispatch per frame with the five gated fields, the breathing drift and the closed-form spring, written term for term against `forces.ts` and `spring.ts`; one instanced `Sprite` draw, soft radial sprite, additive, no depth write. 10k to 1M in steps of 10k, default 500k. Uniforms come from one `SimInputs` per frame; the 478 face landmarks go up as one uniform array while the face formation is live.
- `src/sim/CpuParticleSim.ts`, the fallback: WebGL points with the same soft sprite, 1k to 20k, default 10k, the same fields through `accelerationAt`, the same spring step, face slots interpolated in JavaScript, REDUCED MODE badge in the panel.
- `src/sim/spring.ts`, `forces.ts`, `gestureUniforms.ts`: the constants and the two pure steps both stages share. `gestureUniforms.ts` is the only place that knows what a hand is; the sims read `SimInputs`.
- `src/sim/formations/`: one file per formation, the seven old ones unchanged, plus `face.ts` (contour chaining, largest-remainder budgets, slots, landmark-to-stage mapping, a schematic placeholder face while no landmarks arrive) over the generated `faceContours.ts`.
- UI: the count slider follows the stage's range and default, a face tile, the face landmarker switches on with the face formation (`F` still forces it), `GestureState` and face landmarks flow into the stage, and `window.particleNexus` (development only) exposes `stage`, `setGestureState` and `pulse(power, seconds, hands)` for the demo script and headless checks.
- Tests: 20 new, 85 in total. Formations: count, finiteness and bounds for all eight. Face: chaining of connection lists into paths, budgets summing to the count with weights respected, slots within range and evenly spread, interpolation and the stage mapping. Gesture uniforms: gate easing in and out, hand to stage mapping, midpoint, drift from hand velocity, push front travelling and ending. Forces: each field's direction and gating against `accelerationAt`.

Verified here, headless Chromium 141 with SwiftShader:

- Fallback, launched with WebGPU off: badge shown, default 10k, 60 fps, particles visible, each of the five gesture pulses from the hook moves the field with no console problems, the face formation shows its placeholder.
- GPU stage: the headless build destroys the WebGPU device as soon as a canvas is configured for presentation, so the app's GPU path renders black here (a raw-WebGPU page reproduces it, canvas or offscreen, under every flag set tried; compute-only WebGPU survives). A diagnostic page outside the repo hands Three a context that draws into a texture and never presents, then drives the stage one frame at a time, waiting for the queue each frame. At 20k particles: the galaxy's mean position matches the CPU formation mean spun by the stage rotation within 0.02 units; attract moves the field toward the hand and release brings it back; push sweeps it toward the camera; the placeholder face matches its CPU mean; a live face with every landmark at one point collapses onto the mapped stage point; rebuilds to 40k and 10k render, converge to their formations and raise no WebGPU error; dispose is clean. All 20k positions finite throughout.
- Found and fixed by that check: `Sprite` shares one static geometry between all sprites, and disposing it on a count change broke every later draw ("buffer used in submit while destroyed"). Each field now owns a unit quad that also carries its five storage buffers, so a rebuild frees the old buffers through the renderer; before, every count change at 500k leaked about 40 MB of GPU memory.
- Lint, typecheck, 85 tests and the production build pass. Bundle: the GPU stage, the fallback and the stage base load as separate chunks, only one of the first two per session.

Not done:

- 60 fps at 500k is not measured. The frame is one dispatch over the count and one instanced draw; the risk is fill rate with additive sprites at 500k, and the first lever if it falls short is `MIN_PIXELS` in `look.ts`, the second the default count.
- Field constants were set by reasoning and the CPU tests, not by hand in front of a camera.
- In development React StrictMode mounts the canvas twice, so a first GPU stage is created and disposed before the one you see; a one-off cost at load, absent from production builds.

Manual checklist for you, Chrome on the Mac:

1. Load the app. No REDUCED MODE badge, count 500k, render FPS about 60 while you orbit. Each formation forms and spins.
2. Start tracking. One open hand still: particles gather toward where your hand is on screen and follow it; release and they return.
3. Two palms facing each other: the field pulls toward the point between your hands and swirls; closing the hands tightens it.
4. Push forward: a wave sweeps toward you through the field, particles jump toward the camera and spring back.
5. Sweep both hands sideways: the whole field drifts the way you moved.
6. Draw a circle: a vortex around your hand.
7. Face formation with the camera running: your silhouette, lips, eyes, brows and irises; the schematic face while you are out of frame.
8. Drag the count slider end to end a few times: no stutter growth, Chrome's GPU memory stable, the formation reforms each time.
9. Firefox, or Chrome started with `--disable-features=WebGPU`: the badge, 10k default, slider 1k to 20k, gestures still work.

Next: Phase 4, Web Audio driven by `GestureState`, when you say so.

Addendum, 2026-12-19: you opened the preview and the 500k field was a saturated haze with no definition. Cause: every particle was drawn at the size tuned for 10k, so 500k additive sprites clipped to white. `src/sim/look.ts` now sets sprite area to scale with 1/count from the Phase 1 reference (10k particles at 0.43 % of the viewport height), floors the diameter at 2.5 device pixels so sprites never shimmer, and lowers opacity to pay for that floor, never below 0.5 so a lone particle stays visible. Both stages read it; the fallback inverts `PointsMaterial`'s size formula so its points land on the same pixels as the sprites. Checked by reading the GPU frame back at 2880 × 1800 with every particle on its target: 612k saturated pixels before, none after, at 10k, 100k, 500k and 1M; six new tests, 91 in total.

Second note the same day: defined, but flat. With every sprite at the pixel floor the perspective size change was invisible and nothing dimmed with distance, so 500k points read as a texture. Two depth cues now, both constants in `look.ts`: linear fog toward the background from one unit in front of the stage plane to seven behind it, set on the scene so both stages get it for free, and a depth of field in the GPU sprite shader, sharp at the stage plane and up to 2.8 times wider at 3.5 units from it, with the ink conserved so defocus reads as softness rather than haze. The fallback's `PointsMaterial` cannot vary size per point, so it has the fog only. The galaxy, the default formation and a thin disc, also gained a central bulge (one particle in eight) and a thicker inner disc so it has depth to show. Read back again at 500k: galaxy, helix and tunnel all recede, zero saturated pixels.

Third note: you looked on a Windows laptop and it was hazy again. The 0.5 opacity floor I had added for glow undid the ink rule wherever the pixel floor dominates: on a 768-pixel panel a 2.5-pixel sprite is a far larger share of the view than on a Retina display, and the floor put about five times the intended ink on screen, which saturated. Reproduced here at 1366 × 768 (311 saturated pixels, arms washed into one glow). The rule is now resolution-independent by construction: diameter shrinks as count^-0.35 from the reference, so total ink grows only as count^0.3, and opacity pays exactly for whatever a 2-pixel floor adds, with no floor of its own. Tests assert equal ink per count on a laptop panel and a Retina display. Captured both: the same galaxy, properly exposed, on each. Also: the app now starts with about one particle per four device pixels, between 100k and 500k, so a laptop opens at around 260k where single particles still read as points; the slider is unchanged.

### Interlude — 2026-12-19: interface pass

Built from section 9, on your go.

Changed:

- `src/ui/App.tsx` orchestrates the shell: a start screen until you choose "Start with camera" or "Just watch"; chrome (top bar, legend, formation strip, camera preview) that fades after four seconds without pointer or key activity and returns on the next; `H` hides it outright, with a toast saying how to bring it back; `C` toggles the camera preview; `D` the tracking details; `Esc` closes the drawer.
- `TopBar.tsx`: the controls button, the wordmark, the reduced-mode badge, the formation name as the caption, the camera state and a start or stop button.
- `Drawer.tsx` replaces `ControlPanel.tsx`: particles, speed, colour, camera with the preview switch, interface with the hide button and the key list, the reduced-mode note.
- `FormationStrip.tsx`: eight 54-pixel tiles along the bottom, the name on hover, the active one lit.
- `GestureLegend.tsx`: five cards with glyph, name and the one line that teaches the gesture; the active card lights with its intensity; dormant, with a hint, until the camera runs.
- `CameraPreview.tsx`: the mirrored video with the hand skeleton drawn on it and a chip naming the current gesture, which pulses when one begins. The video element lives here now and stays mounted while hidden, so the tracker's frame fallback keeps working.
- `DebugOverlay.tsx` is numbers only, under the top bar, with the phase tag and the developer keys (F, R, G); the picture moved to the preview.
- `devHooks.ts`: `window.particleNexus` now drives the interface as well as the stage (`setGestureState`, `clear`, `pulse`), so the Phase 6 demo script will light the legend and the chip, not just move particles.
- New `useIdle.ts`, `Toast.tsx`, `StartScreen.tsx`; `styles.css` rewritten around one glass surface, 200 ms transitions, visible focus rings, `prefers-reduced-motion`.

Verified here, headless Chromium with the fake camera on the WebGL fallback, at 1440 × 900 on a 2× display, 1366 × 768 at 1× and 900 × 640: the start screen over the live field; the stage with chrome; the strip caption on hover; the drawer; the camera running with the preview; a pulsed Attract lighting the legend card and the chip while the field gathers; the debug overlay; the idle fade; hidden chrome with the toast. Under 900 pixels the legend becomes a row of glyphs and the preview hides. No console errors beyond MediaPipe's usual warnings. Lint, typecheck, 93 tests and the build pass.

Not done:

- The preview showed the fake camera's test pattern here; the skeleton over a real hand is yours to check.
- Nothing reads Phase 5's profile `ui` section yet. Chrome is `full` and the legend always on; the shell is built so `minimal` and `none` become a class on the root.
- Layouts under 900 pixels are tolerable, not designed.

Checklist for you:

1. Load: the start screen over the live field. "Just watch" brings the chrome. Hold still for four seconds and it fades; move and it returns. `H` hides it with the toast; `H` again.
2. "Start camera": the preview appears at the bottom right with your skeleton mirrored; the chip reads "show your hands" until it sees them, then "hands found", then the gesture.
3. One open hand held still: the Attract card lights and its bar fills while the chip pulses "Attract".
4. The drawer: particles, speed, colour; the preview switch; "Hide the interface".
5. The strip: hover shows the name; a click changes the formation and the caption in the top bar.

### Addendum — 2026-12-19: the sunflower

You reported that the sunflower did not look like one. It was Vogel's phyllotaxis alone: at a quarter million particles every seed is far below a pixel, so the head rendered as a uniform disc, and there were no petals. `formations/sunflower.ts` now fixes the structure and lets the particles fill it: a head of 1,200 distinct seed clusters on the golden-angle spiral, so the spiral families show in the gaps between clusters at any count, and two offset rings of 21 petals, each a filled lobe spread evenly over its area with a crisp edge. Below about 1,500 particles per petal most of a petal's particles trace its outline instead, so the shape holds in the 10k fallback as well as at a million. Rendered here at 1366 × 768: 10k and 260k both read as a flower.

### Addendum — 2026-12-19: the smudge, and the lines

Still smudged after the sunflower, you said, and your screenshot showed petals merged into a fringe. My look checks had been still frames with every particle on its target; the live field never sits still. The breathing drift was tuned for 8k large points: 0.35 units/s² against this spring gives a steady excursion of about 0.06 units per axis, eight pixels on a laptop, which dissolves any structure finer than that. Reproduced here by running 2.5 simulated seconds before reading back: the seed head blurred into a disc and the petals into a fringe, exactly your photo. Now a particle breathes by a third of its own diameter (`DRIFT_BREATH` in `look.ts`), converted to an acceleration through the driven spring's gain (`driftAccel` in `spring.ts`) and handed to both stages with the sprite size; at 2-pixel sprites that is under a pixel of motion, at 10k with 8-pixel sprites a visible breath. The same live check after the change: seed spirals sharp, petals separate.

For the lines you asked for: each petal is now a thin dense outline with its fill inset a little inside it, at least 40 % of a petal's particles on the outline, petals a touch narrower, and the back ring shorter with fewer particles so it peeks between the front petals instead of filling the gaps. Live render at 100k, 1366 × 768: 21 clean lobes around a crisp seed head.

### Addendum — 2026-12-19: Saturn

Same treatment, on your ask. The old Saturn was a volume-filled ball and one featureless band, which reads as a fuzzy disc in a donut. `formations/saturn.ts` is now structure the particles fill: the planet is a surface, not a volume, so its skin foreshortens into a bright limb on its own, with latitude bands that follow the curve, poles that thin out, a slight flattening, and one dense storm so the spin shows; the rings carry Saturn's real divisions, a translucent C ring, the bright B ring, the Cassini division, the A ring split by the Encke gap, the thread of the F ring, sampled by area with fine ringlets, and a moon sits in the Cassini division with a shepherd outside the F ring. Live render at 100k and 10k, 1366 × 768: a globe with rings and gaps at both counts.

### Addendum — 2026-12-19: two colours per formation

You asked for the rings in different colours. Every particle drew the one base colour, so a formation now returns a tone per particle alongside its positions (`Shape` in `formations/build.ts`): 0 is the base colour, 1 its accent, and `palette.ts` derives the accent from the base by turning its hue 55 degrees, close enough to belong to the same palette and far enough to read as a second colour, so your one colour choice still drives the whole picture and the swatches stay as they are. The GPU stage carries the tone in the seeds buffer and mixes in the shader; the fallback bakes it into its vertex colours. Saturn: planet in the base, each ring graded (the C and F rings and the moons furthest toward the accent, the B ring nearest the base), the storm in between. Sunflower: head in the base, petals in the accent, the back ring a little further. Galaxy: the bulge and the inner arms warm toward the accent and fade to the base along the arms. Eleven new tests, 104 in total.

Stronger contrast, you said next. The accent is now the base colour's complement, half a turn around the hue wheel, so the default blue gets a gold accent. Mixes of complementary colours grey out in RGB, so every tone now sits near an end of the range: Saturn's B ring stays in the base with the planet, the C, A and F rings, the storm and the moons go to the accent; the sunflower's petals are fully in the accent. The galaxy keeps its gradient, whose grey middle reads as a hot white core.

### Addendum — 2026-12-19: a more real Saturn

"Can it look more like the real Saturn?" An additive particle field cannot hide what is behind the globe, so the far rings always show through it; within that, the cues that matter are now in. Each formation declares how its second colour follows from the first (`FORMATION_ACCENT`, `AccentMode` in `palette.ts`): Saturn uses a tint, the same hue made paler and softer, the way the rings are a cream of the planet's butterscotch, while the galaxy and the sunflower keep the complement. The globe has eleven cloud bands that alternate between the base colour and the tint, the paler ones sparser, a dark belt in the southern hemisphere where the rings shadow it, the poles thinning, and more of the particle budget than the rings so it dominates as the real planet does. The rings stay cream with the C ring a little warmer, their brightness in the real order (B, then A, then the faint C), the Cassini division and Encke gap dark, the F ring a thread, the moons smaller. Rendered live at 100k with the orange swatch, which is the real palette, and with the default blue, which gives a blue Saturn with cream rings.

Further still, you said. Now there is a sun. A shape says per particle whether it turns with the formation (`spins` in `Shape`, `pinned()` in `build.ts`; the GPU stage carries it in the seeds buffer, the CPU integrator skips the rotation for it). Saturn's globe and rings are pinned, which costs nothing to the eye because a banded globe and a smooth ring look the same turned, and it lets one fixed light in stage space stay put: the globe is dense under the sun and thins to a night side, the planet's shadow empties the rings behind it so they no longer shine through the globe, and the rings' shadow darkens a belt of the globe, both found by casting toward the light. The moons still orbit, so the spin still shows; the storm is gone. Live renders at 100k in gold and in blue: a lit planet with a terminator, rings that vanish behind it. Ten new tests, 123 in total.

### Addendum — 2026-12-19: the remaining formations, and the pixels

The same structure-first pass for the four that had not had it, plus the galaxy again, on your ask; each verified by a live render at 1366 × 768 after 2.5 simulated seconds.

- **Galaxy**: a grand-design spiral, two logarithmic arms with a sharp inner edge (the dust lane) and a soft outer one, 360 bright star-forming knots strung along the arms so they stay crisp at any count, a warm bulge, a faint exponential disc between the arms and a sparse halo; the bulge and the inner arms warm toward the accent. It replaces the three fuzzy arms, which were the "pixelated and hazy" spiral.
- **Helix**: two backbones as beaded tubes, 30 beads a strand, and 30 base pairs as bars split at the middle, each half its own colour with a per-rung coin toss for which side is which, so the rungs read as pairs.
- **Tunnel**: 22 crisp hoops at even depths in the base colour and 14 streaks twisting along the tube in the accent, a lattice whose perspective reads as depth, flaring open toward the camera, with a thin haze in the bore.
- **Heart**: a bright rim in the accent along the very curve the body fills (walked out from a centre inside the heart to the implicit function's zero), and a pillowed body whose front and back faces bulge out from the rim.
- **Swarm**: seven schools strung along one winding flight path, each elongated along its heading, two kinds by colour, with stragglers between them.

Pixels and haze: the sprite floor goes from 2 to 3 device pixels, since a 2-pixel sprite on a 1× screen renders as one to four blocky pixels depending on where it lands, and the ink rule pays for the larger sprite with lower opacity as before; the depth of field eases from 2.8× to 2.2× at full defocus and reaches it over 4.5 units instead of 3.5, so the galaxy's rim softens rather than blurs. Tests still 123.

Still hazy on your screen after all of that, the DNA included, while my renders were crisp, so the difference had to be in how each particle is drawn, not where it sits: every sprite was a soft cone all the way to its centre, so the picture read like a soft-focus photograph on a 1× screen. Each sprite now has a solid core out to 60 % of its radius and a thin anti-aliased edge (`SPRITE_CORE` in `look.ts`), in the GPU sprite and in the fallback's point texture alike, and the peak opacity drops from 0.9 to 0.5 to pay for the extra ink a solid dot carries. Rendered live at 1366 × 768: dots, not smudges.

### Addendum — 2026-12-19: text and image shapes

Your pick from the ideas list. A ninth formation, "Your shape", takes the shape of a picture: `formations/raster.ts` holds a pure sampler that turns brightness per pixel into a `Shape`, 70 % of the particles filling in proportion to brightness with bright pixels standing a little forward, 30 % tracing the edges by gradient in the accent, the picture cropped to its lit area and fitted to a 6.6 × 4.4 box, deterministic for a given picture and count; without a picture it shows an empty frame. The stage gains `setRaster`, the one input beside gestures and face landmarks, and both stages take their targets from one `shapeFor` that swaps in the picture for the custom formation. The pictures are made in `ui/raster.ts`, the only place that touches a 2D canvas: typed text set in Instrument Serif as large as fits one line, or an image scaled to 420 pixels with its subject lifted off whatever background it has (the border's median brightness counts as background, so a dark figure on a light page and a bright one on a dark page both come through; transparent images use their alpha). In the drawer, a text field (debounced) and an image button under "Your shape"; an image dropped anywhere on the stage does the same; picking the tile before any picture shows the word Nexus. Verified by live GPU renders at 1366 × 768 of the word and of a dropped Saturn render, and by headless screenshots of the drawer and of "Hello" forming on the fallback. Ten new tests, 133 in total.

### Addendum — 2026-12-20: still hazy, and the two facts behind it

Still hazy on your laptop after the solid-core sprites. One cause I can quantify: my renders use 100k particles, and a 1366 × 768 laptop opened at about 260k, where the exposure rule gives each dot an opacity near 0.06, so no single particle is visible and the field can only read as a smooth cloud. That is haze by construction at that count. The default is now about one particle per ten device pixels (100k on that laptop, 500k on a Retina display, never under 60k), and the settings gain a `glow` multiplier on every particle's brightness, default 1.6, with a Glow slider in the drawer from 0.4 to 4, so the exposure can be set on hardware I cannot see. The DNA's strands, beads and rungs are drawn thinner. What I still cannot rule out from here: that the preview is being scaled inside the Claude panel, or that the reloaded build is not the latest; the tag at the bottom left and the count in the drawer answer both.

### Addendum — 2026-12-20: a crisp look, and the honest cause of the blur

"Very blurry", again. Two parts of the look were blur by design. The depth of field widened and dimmed every particle off the focal plane, which is defocus by definition, and a tilted galaxy or a helix is mostly off that plane. The additive glow made each dot faint, a few percent opacity at 100k on a laptop, and let light pile up between them into a haze. Exposure tweaks could not fix either, so the settings gain a `look`: `crisp`, the new default, draws every particle as an opaque disc with a hard edge (normal blending, depth write, an alpha test at 0.5), no depth of field, and the glow slider becomes a brightness on the dot's colour; `glow` is the previous look. A Crisp / Glow switch sits in the drawer, applied in place without a rebuild in both stages. Rendered at 1366 × 768: crisp dots throughout; what crisp gives up is the glowing core and the light where particles crowd, which is why glow stays one tap away.

### Addendum — 2026-12-21: the stipple look from your reference

You sent a post of "6.3" drawn in 274,510 dots and said the particles there look neat and usable. What makes it so, and what changed to match: the dots are fine, solid and dense, so the crisp look now floors them at 2 device pixels instead of 3 (`CRISP_MIN_PIXELS`), opaque dots never piling up; colour flows across the whole shape as one field rather than per part, so the settings gain a `palette`, `iridescent` by default, mixing the base colour, a neighbour 50 degrees round the wheel and the complement by two slow sine waves over position and time (`iridescentWeights` in `palette.ts`, mirrored in the shader), the complement only where the second wave crests; a new first swatch selects it and any solid swatch returns to the formation's own two tones; typed text is set in a 900-weight sans so strokes are thick enough to hold dots; and the picture shapes put 10 % on the edge instead of 30 %, plus a 3 % dust just past the edges, the scatter around a stipple print. Rendered "6.3" and the galaxy at 1366 × 768: fine iridescent stipple with crisp edges. Three new tests, 136 in total.

Needs more work, you said, and side by side the gap was light: the reference has crisp dots and a soft luminous halo around the shape, in pastel colours, where ours was crisp and matte. The GPU stage now renders through a `RenderPipeline` with Three's bloom: the scene is drawn crisp, its bright parts are blurred into a halo and added on top (`BLOOM` in `look.ts`: strength 0.32 for crisp and 0.18 for glow, which already piles up its own light, radius 0.18, threshold 0.3, crisp dots lifted 10 % so the halo has something to catch). The iridescent neighbour is a touch lighter and the complement pastel, closer to cream than to orange. A first try at strength 0.85 washed the dots out and greyed the background; the shipped values keep the dots sharp. Rendered "6.3", the galaxy and the orange Saturn at 1366 × 768. The WebGL fallback has no bloom yet.

### Addendum — 2026-12-21: the heart from the side

You sent a screenshot of the heart as loops around a hollow middle. That was the view dragged sideways: the body was two flat sheets with a bright outline halfway between them, which only reads from the front. It is now one closed, rounded surface, even per unit of area, with the same outline from the front, a much fainter rim (8 % of particles, was 22 %) and a half-thickness of 0.85 (was 0.55). Checked in the app from the front and at 40 and 78 degrees. The text and picture shapes are flat by nature and still thin to a sliver from the side.
