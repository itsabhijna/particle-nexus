# Particle Nexus — build phases

Work on exactly the phase I name. Each phase ends with a working app in the browser and a short note in `PLAN.md` on what changed and what's next. Acceptance criteria are the definition of done.

---

## Phase 0 — Clean up and plan

**Goal:** turn the AI Studio export into a normal repo, and produce a plan I can review.

Do:
- Read every file. Summarize the current pipeline in `PLAN.md` (what talks to what, where gesture detection happens, where physics runs).
- Remove: Gemini key handling in `vite.config.ts` and README, `prompt_*.json`, `metadata.json`, CDN Tailwind, the import map in `index.html`, all `window.Hands / FaceMesh / Camera` globals and their `declare global`.
- Set up plain Vite + React + TS. Install Three.js and `@mediapipe/tasks-vision` from npm. Tailwind via PostCSS or drop it — your call, state it in the plan.
- Add Vitest and a `tests/` folder with one passing smoke test.
- Add `.gitignore`, `LICENSE` (MIT), and a placeholder README with the one-paragraph project description.
- Write the proposed target structure in `PLAN.md` matching `CLAUDE.md`. List every file you intend to create or delete in Phase 1.

Do NOT implement Phase 1. Stop after the plan.

**Done when:** `npm run dev` shows the existing particle demo working with no CDN scripts, `npm run test` passes, and `PLAN.md` exists for my review.

---

## Phase 1 — Tracking in a worker

**Goal:** replace legacy MediaPipe with Tasks Vision, off the main thread.

Do:
- `src/tracking/tracker.worker.ts`: receives `VideoFrame`s (or `ImageBitmap`s) from the main thread, runs `HandLandmarker` (max 2 hands, GPU delegate). Runs `FaceLandmarker` only when `{ face: true }` is set via a message. Posts raw landmarks + timestamp back.
- `src/tracking/useTracker.ts`: React hook that opens the camera, streams frames to the worker, and exposes the latest raw result.
- `src/features/handInfo.ts`: pure functions `landmarksToHandInfo(landmarks, handedness, prev, dt): HandInfo`. Port openness, roll, palm normal, centroid, velocity from the old `handTracking.ts`. **Fix handedness**: MediaPipe labels are mirrored for a front-facing webcam; the user's right hand must come out as `right`.
- `src/features/types.ts`: `HandInfo` exactly as the old shape (x, y, z, isOpen, roll, normal, velocity) plus `handedness: 'left' | 'right'` and `confidence`.
- Debug overlay (toggle with `D` key): draws landmarks and shows tracker FPS and render FPS separately.
- Tests: `tests/features/handInfo.test.ts` using two recorded landmark fixtures (open hand, closed fist). Assert openness ranges, palm normal is unit length, handedness correction.

**Done when:** hands track with the debug overlay on, render FPS does not drop when tracking starts, face landmarker is off unless the FACE shape is active, tests pass.

---

## Phase 2 — Temporal gesture layer

**Goal:** gestures as motions with hysteresis, testable without a camera.

Do:
- `src/gestures/window.ts`: rolling buffer of the last 15 `HandInfo` frames per hand.
- `src/gestures/detectors/`: one file per gesture, each a pure function `(window: GestureWindow) => { score: number }`:
  - `qiBall` — hands close, palm normals opposed, low velocity.
  - `push` — both palms moving toward the camera (negative z velocity) with sustained onset.
  - `clouds` — both hands sweeping sideways in the same direction.
  - `spiral` — one hand tracing a circle (fit the last N centroids to a circle; score by residual and arc coverage).
  - `attract` — one open hand held still.
- `src/gestures/stateMachine.ts`: picks the highest-scoring gesture above threshold, applies hysteresis (activate after 6 consecutive frames, release after 10), emits `GestureState`.
- `src/gestures/types.ts`: `GestureState = { power: Power; leftHand?: HandInfo; rightHand?: HandInfo; distance: number; intensity: number; timestamp: number }`. `Power` is the union of the five gestures plus `'neutral'`. Nothing else.
- Delete every power that is not in this list from the UI and types.
- Tests: one fixture per gesture in `tests/fixtures/gestures/*.json` (record them with a small dev script `scripts/recordGesture.ts` that dumps the window to JSON on keypress). Assert each detector fires on its own fixture and not on the others. Assert hysteresis: a 3-frame blip does not activate.

**Done when:** all five gestures trigger reliably on camera, the on-screen power label does not flicker when holding a pose at the boundary, tests pass.

---

## Phase 3 — GPU particle simulation

**Goal:** 500k particles at 60 fps, physics on the GPU, driven only by `GestureState`.

Do:
- `src/sim/ParticleSim.ts`: Three.js `WebGPURenderer`. Storage buffers for position, velocity, target, per-particle seed. TSL compute node runs the spring-to-target + force-field step. Delta time from a clock; clamp dt to avoid explosions after tab focus.
- Force fields in the shader, each gated by a uniform: qi-ball attraction, push wave (a plane moving in +z that kicks particles), clouds drift, spiral vortex around the hand, attractor pull.
- `src/sim/formations/`: one file per formation, each a function `(count) => Float32Array` of targets. Port Saturn, galaxy, helix, tunnel, heart, sunflower, swarm, and the face silhouette (keep the landmark-path budgeting logic; it's the best part of the old code).
- Uniforms come from a single `GestureState` upload per frame. The sim never reads hands directly.
- WebGL fallback: if `navigator.gpu` is missing, use `WebGLRenderer` with a CPU sim capped at 20k particles and a visible "reduced mode" badge.
- Expose particle count in the control panel (10k–1M).

**Done when:** 500k particles at 60 fps in Chrome on an M-series Mac with tracking on, every gesture visibly affects the field, WebGL fallback works in a browser with WebGPU disabled.

---

## Phase 4 — Audio

**Goal:** the gestures are audible.

Do:
- `src/audio/Synth.ts`: Web Audio graph — two oscillators, a filter, a delay, master gain. One timbre preset per power.
- Mapping from `GestureState` only: hand openness → filter cutoff, hand distance → pitch, velocity magnitude → gain envelope, power change → preset crossfade over 150 ms.
- Muted by default. Unmute button in the panel (user gesture required for `AudioContext.resume()`).

**Done when:** sound responds to hands with no audible clicks or zipper noise, and the app is silent until the user unmutes.

---

## Phase 5 — Experience profiles

**Goal:** one app, different experience per audience.

Do:
- `src/profiles/types.ts`:

```ts
export interface ExperienceProfile {
  id: 'perform' | 'learn' | 'therapy' | 'calm' | 'kids';
  label: string;
  gestures: { enabled: Power[]; sensitivity: number; activateFrames: number; releaseFrames: number };
  visuals: { formations: FormationId[]; palette: string[]; particleCount: number; trailLength: number; contrast: 'normal' | 'high'; motionScale: number };
  audio: { mode: 'off' | 'ambient' | 'instrument'; volume: number };
  feedback: { showLiveScores: boolean; sessionSummary: boolean; metrics: ('smoothness' | 'symmetry' | 'rangeOfMotion' | 'holdDuration')[] };
  ui: { chrome: 'full' | 'minimal' | 'none'; showGestureLegend: boolean; largeTargets: boolean };
}
```

- `src/profiles/*.json`: five profiles. Rough intent — `perform`: everything on, fast, full panel. `learn`: guided, legend on, live scores. `therapy`: two gestures, high contrast, session summary, minimal chrome. `calm`: slow motion scale, ambient audio, no chrome. `kids`: large targets, big shapes, high contrast, no metrics.
- Profile selection: start screen, or `?mode=<id>` URL param (skip the start screen when present). Persist the last choice in `localStorage`.
- Every visual, audio, feedback, and UI module reads from the active profile. Tracking, features, gestures, and sim physics do not — the gesture *thresholds* are the one exception, applied in the state machine.
- Calibration step (skippable): 10 seconds of "hands apart / together / forward" that scales sensitivity to the user's reach. Stored per profile.
- `src/feedback/metrics.ts`: compute smoothness (velocity jerk), symmetry (left vs right openness/velocity correlation), range of motion (bounding box of centroids), hold duration. Session summary screen when the profile asks for it.

**Done when:** switching profiles changes gestures, visuals, audio, feedback, and chrome without a reload; `?mode=therapy` opens straight into the therapy experience; calibration visibly changes sensitivity; a therapy session ends with a summary.

---

## Phase 6 — Ship

Do:
- README: three paragraphs (what it is, how the pipeline works, how profiles work), a GIF placeholder, run instructions, browser support table.
- `CONTRIBUTING.md`: how to add a gesture (detector + fixture + test), a formation, a profile.
- GitHub Pages deploy via Actions.
- Extract `src/features/` into `packages/hand-features/` with its own `package.json` so it can be published separately.
- Record a 15-second demo GIF script in `scripts/` (Playwright + fixture playback, no camera required).

**Done when:** a stranger can clone, run, and add a gesture by following the docs alone.
