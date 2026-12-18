# Particle Nexus

Particle Nexus is a browser app in which hand gestures, tracked through the webcam, drive a large 3D particle system and, later, sound. It began as a Google AI Studio prototype (legacy MediaPipe, CPU physics, 8k particles) and is being rebuilt as a clean, forkable open-source project: a strict pipeline from camera to tracker worker to feature layer to gesture layer, one small `GestureState` contract feeding a GPU particle simulation and a Web Audio synth, and per-audience "experience profiles" that reshape gestures, visuals, audio, feedback and UI without touching tracking or physics.

**Status: Phase 2 of 6.** The repo runs a CPU particle demo (formations, camera, control panel), tracks hands through the webcam in a Web Worker, and recognises five gestures (qi ball, push, clouds, spiral, attract) with hysteresis, shown as a label in the panel. Gestures do not drive the particles yet. The roadmap is in [`TASKS.md`](TASKS.md), the architecture rules in [`CLAUDE.md`](CLAUDE.md), and the current plan and phase log in [`PLAN.md`](PLAN.md).

## Run

Requires Node 22.12 or newer, a browser with WebGL2, and a webcam for tracking. `npm install` also downloads the two MediaPipe models (about 12 MB) from Google's storage into `public/mediapipe/`, verifying their SHA-256; nothing is fetched from a CDN at runtime.

```sh
npm install
npm run dev        # http://localhost:5173
npm run test       # Vitest
npm run lint       # oxlint
npm run typecheck  # tsc -b
npm run build      # typecheck + production bundle in dist/
npm run preview    # serve dist/
```

In the app: "Start camera tracking" in the panel, then `D` for the debug overlay, `F` to toggle the face landmarker, `R` to copy the current frame as a hand fixture, `G` to copy the last half second as a gesture fixture.

## Layout

```
src/tracking/  camera, MediaPipe HandLandmarker in a Web Worker, raw landmarks out
src/features/  pure functions: landmarks in, HandInfo out
src/gestures/  rolling window, five detectors, hysteresis state machine, GestureState out
src/sim/       particle simulation: formations, CPU spring integrator, Three.js scene
src/ui/        React shell: control panel, canvas host, debug overlay
tests/         Vitest with recorded or synthetic landmark fixtures, no camera required
```

## License

MIT, see [`LICENSE`](LICENSE).
