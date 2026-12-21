# Particle Nexus

Particle Nexus is a browser app in which hand gestures, tracked through the webcam, drive a large 3D particle system and, later, sound. It began as a Google AI Studio prototype (legacy MediaPipe, CPU physics, 8k particles) and is being rebuilt as a clean, forkable open-source project: a strict pipeline from camera to tracker worker to feature layer to gesture layer, one small `GestureState` contract feeding a GPU particle simulation and a Web Audio synth, and per-audience "experience profiles" that reshape gestures, visuals, audio, feedback and UI without touching tracking or physics.

**Status: Phase 3 of 6.** The repo tracks hands through the webcam in a Web Worker, recognises five gestures (qi ball, push, clouds, spiral, attract) with hysteresis, and drives a GPU particle simulation with them: up to a million particles integrated in a WebGPU compute shader, eight formations including a live face silhouette, and a WebGL fallback capped at 20k with a REDUCED MODE badge where WebGPU is missing. No sound yet. The roadmap is in [`TASKS.md`](TASKS.md), the architecture rules in [`CLAUDE.md`](CLAUDE.md), and the current plan and phase log in [`PLAN.md`](PLAN.md).

## Run

Requires Node 22.12 or newer, a browser with WebGPU for the full particle count (WebGL2 gets the reduced mode), and a webcam for tracking. `npm install` also downloads the two MediaPipe models (about 12 MB) from Google's storage into `public/mediapipe/`, verifying their SHA-256; nothing is fetched from a CDN at runtime.

```sh
npm install
npm run dev        # http://localhost:5173
npm run test       # Vitest
npm run lint       # oxlint
npm run typecheck  # tsc -b
npm run build      # typecheck + production bundle in dist/
npm run preview    # serve dist/
```

In the app: the first screen offers "Start with camera" or "Just watch". The bar at the top opens the controls drawer, the strip along the bottom switches formations, the legend on the left lists the five gestures and lights the active one, and the preview at the bottom right shows your hands as the tracker sees them. The "Your shape" tile makes the field take the shape of a picture: type a word in the drawer, pick an image, or drop one anywhere on the stage. The interface fades while you are not using it. Keys: `H` hides the interface, `C` toggles the camera preview, `D` the tracking details, `Esc` closes the drawer. For development, `F` forces the face landmarker (the face formation switches it on by itself), `R` copies the current frame as a hand fixture, `G` copies the last half second as a gesture fixture, and `window.particleNexus.pulse('attract')` plays a gesture into the app without a camera.

## Layout

```
src/tracking/  camera, MediaPipe HandLandmarker in a Web Worker, raw landmarks out
src/features/  pure functions: landmarks in, HandInfo out
src/gestures/  rolling window, five detectors, hysteresis state machine, GestureState out
src/sim/       particle stages: WebGPU compute sim, CPU fallback, shared spring and force fields, formations
src/ui/        React shell: start screen, top bar, drawer, formation strip, gesture legend, camera preview, debug overlay
tests/         Vitest with recorded or synthetic landmark fixtures, no camera required
```

## License

MIT, see [`LICENSE`](LICENSE).
