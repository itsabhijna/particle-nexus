# Particle Nexus — plan

_Last updated: Phase 0, 2026-09-12. The phase log is at the bottom._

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

### Files to create

| File | Job |
|---|---|
| `scripts/syncMediaPipeAssets.mjs` | Copies `node_modules/@mediapipe/tasks-vision/wasm/*` to `public/mediapipe/wasm/` (gitignored) and fetches the pinned `hand_landmarker.task` and `face_landmarker.task` into `public/mediapipe/models/` once. Runs from `predev` and `prebuild`. This keeps the runtime free of third-party URLs: `FilesetResolver.forVisionTasks('/mediapipe/wasm')` needs the loader `.js` and its `.wasm` side by side under their original names, which Vite's hashed `?url` imports cannot provide. |
| `src/tracking/protocol.ts` | Typed messages both ways: `init { gpu }`, `frame { frame: VideoFrame \| ImageBitmap, timestamp }`, `face { enabled }`, and `result { hands: RawHand[], face?: RawFace, timestamp, inferenceMs }` with `RawHand = { landmarks: Landmark[21], worldLandmarks, label, score }`. This is the `any` boundary, wrapped in a typed adapter as the style rules require. |
| `src/tracking/tracker.worker.ts` | Module worker. Creates `HandLandmarker` (VIDEO mode, `numHands: 2`, GPU delegate, CPU fallback if GPU init throws). Creates `FaceLandmarker` lazily on `face: true` and closes it on `false`. Calls `detectForVideo(frame, timestamp)`, closes the frame, posts the result. |
| `src/tracking/camera.ts` | `getUserMedia` (front camera, 640×480 preferred). Returns the stream and a frame source: `MediaStreamTrackProcessor` where available (Chrome, Edge) for zero-copy `VideoFrame`s, otherwise `createImageBitmap(video)` on rAF. |
| `src/tracking/useTracker.ts` | React hook. Starts camera and worker, sends frames with at most one in flight (frames are dropped while the worker is busy, so tracking can never queue up or block render), exposes `{ result, trackerFps, status }` and `setFaceEnabled`. Stops everything on unmount. |
| `src/features/types.ts` | `Vector3`, `Landmark`, `Handedness = 'left' \| 'right'`, and `HandInfo = { x, y, z, isOpen, roll, normal: Vector3, velocity: Vector3, handedness, confidence }`: exactly the old shape plus the two new fields. |
| `src/features/handInfo.ts` | `landmarksToHandInfo(landmarks, handedness, prev, dt): HandInfo`. Centroid of the 21 points. Openness from fingertip-to-palm-centre distance normalised by wrist-to-middle-MCP length. Roll from the index-MCP → pinky-MCP vector. Palm normal = normalised cross of wrist→index-MCP and wrist→pinky-MCP, sign fixed per hand so it points out of the palm. Velocity from `prev` centroid over `dt`, EMA-smoothed. Handedness correction: MediaPipe labels the unmirrored image, so a front camera reports the user's right hand as `Left`; swap the label and mirror `x` so `x` grows toward the user's right. To be replaced by a port of `handTracking.ts` when the file is available. |
| `src/features/vec.ts` | Small vector helpers: sub, cross, length, normalize. |
| `src/ui/DebugOverlay.tsx` | 2D canvas above the WebGL canvas. Toggle with `D`. Draws the 21 landmarks and connections per hand with the handedness label, plus tracker FPS and render FPS as two separate counters. `R` dumps the latest raw result to the console as JSON; that is how fixtures get recorded. |
| `src/ui/useKey.ts` | Keydown hook for the overlay toggles. |
| `src/ui/fps.ts` | Exponential moving average of frame intervals, used by both counters. |
| `tests/fixtures/hands/open-hand.json`, `tests/fixtures/hands/closed-fist.json` | One recorded frame each: 21 landmarks, the MediaPipe handedness label and score. |
| `tests/features/handInfo.test.ts` | Open hand `isOpen > 0.7`, fist `isOpen < 0.3`, `|normal| ≈ 1` for both, a frame labelled `Left` by MediaPipe comes out `right`, velocity is zero when `prev` equals the current frame and equals displacement / dt otherwise. |

### Files to modify

- `src/ui/App.tsx`: mount `useTracker`, render `DebugOverlay`, keep the particle demo running untouched. It is the load the "render FPS does not drop" criterion is measured against.
- `src/sim/ParticleScene.ts`: expose render FPS for the overlay through a read-only getter.
- `vite.config.ts`: `worker: { format: 'es' }`.
- `package.json`: `predev` and `prebuild` hooks for the asset sync. No new runtime dependencies expected.
- `.gitignore`: `public/mediapipe/`.

### Files to delete

None. Phase 0 left no dead code, and hands do not touch particles until `GestureState` exists (Phases 2 and 3).

### Risks to check first

- The GPU delegate inside a worker needs WebGL2 on an `OffscreenCanvas`. Fine in Chrome and Edge; falls back to CPU elsewhere.
- Safari has no `MediaStreamTrackProcessor`; the `ImageBitmap` path is the fallback and costs one copy per frame.
- Model files are fetched once at install time into a gitignored folder by default. If you would rather commit them (about 12 MB total), say so.

## 6. Phase log

### Phase 0 — 2026-09-12

- Changed: plain Vite + React + TypeScript repo with oxlint and Vitest; Three.js and MediaPipe Tasks Vision installed from npm; CPU particle stand-in demo with seven formations; smoke tests; placeholder README; this plan. No CDN scripts, import maps, Gemini wiring or MediaPipe globals remain.
- Not done: porting the original demo and summarising the old code from source, because the export files were not available (see "Where things stand").
- Next: your review of this plan, then Phase 1 as listed in section 5.
