# Particle Nexus

Particle Nexus is a browser app in which hand gestures, tracked through the webcam, drive a large 3D particle system and, later, sound. It began as a Google AI Studio prototype (legacy MediaPipe, CPU physics, 8k particles) and is being rebuilt as a clean, forkable open-source project: a strict pipeline from camera to tracker worker to feature layer to gesture layer, one small `GestureState` contract feeding a GPU particle simulation and a Web Audio synth, and per-audience "experience profiles" that reshape gestures, visuals, audio, feedback and UI without touching tracking or physics.

**Status: Phase 0 of 6.** The repo currently runs a CPU particle demo (formations, orbit camera, control panel) with no hand tracking yet. The roadmap is in [`TASKS.md`](TASKS.md), the architecture rules in [`CLAUDE.md`](CLAUDE.md), and the current plan and phase log in [`PLAN.md`](PLAN.md).

## Run

Requires Node 22.12 or newer and a browser with WebGL2.

```sh
npm install
npm run dev        # http://localhost:5173
npm run test       # Vitest
npm run lint       # oxlint
npm run typecheck  # tsc -b
npm run build      # typecheck + production bundle in dist/
npm run preview    # serve dist/
```

## Layout

```
src/sim/   particle simulation: formations, CPU spring integrator, Three.js scene
src/ui/    React shell: control panel and canvas host
tests/     Vitest, no camera required
```

## License

MIT, see [`LICENSE`](LICENSE).
