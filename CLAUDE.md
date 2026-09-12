# Particle Nexus — project context

Read this fully before doing anything. Then read `TASKS.md` and work on the single phase I name. Do not start a later phase on your own.

## What this is

A browser app where hand gestures (via webcam) drive a large 3D particle system and, later, sound. It began as a Google AI Studio prototype (MediaPipe legacy + Three.js, CPU physics, 8k particles). We are rebuilding it into a clean, forkable open-source project with a decoupled pipeline and per-audience "experience profiles".

## Target architecture

One strict pipeline. Each stage has one job and a typed output. Stages never reach into each other.

```
Camera → Tracker worker → Feature layer → Gesture layer → GestureState (uniform buffer)
                                                              ├→ GPU particle compute → Render (WebGPU, WebGL fallback)
                                                              └→ Web Audio synth
Experience profile (config) ─── read by visuals, audio, feedback, and UI. Never by tracking or physics.
```

- **Tracker worker**: `@mediapipe/tasks-vision` HandLandmarker (+ FaceLandmarker only when needed), in a Web Worker, GPU delegate. Outputs raw landmarks per frame.
- **Feature layer**: pure functions. Landmarks in → `HandInfo` out (centroid xyz, openness 0–1, roll, palm normal, velocity, handedness corrected for mirrored webcam). No side effects, unit-testable.
- **Gesture layer**: rolling window of the last ~15 frames of `HandInfo` per hand. Detects gestures as motions with onset and release. Hysteresis: activate after N consecutive frames, release after M. Emits `GestureState`.
- **GestureState**: one small plain object / uniform struct. The only thing downstream consumers read. `{ power, leftHand, rightHand, distance, intensity, timestamp }`.
- **GPU compute**: Three.js `WebGPURenderer` + TSL compute node. Positions/velocities/targets in storage buffers. Delta-time-correct physics. WebGL fallback.
- **Audio**: Web Audio, driven only by `GestureState`. Muted by default.
- **Experience profile**: JSON config selecting gesture vocabulary, visual language, audio, feedback/metrics, and UI chrome. See `TASKS.md` phase 5 for the type.

## Hard rules

1. **Plan before code on any phase.** Write or update `PLAN.md` with what you will change and why. Stop and wait for my review before implementing when the phase says so.
2. **One phase per session.** Finish it, make it run in the browser, then stop.
3. **No dead code.** If a power, mode, or type is not implemented and wired end-to-end, delete it. The old repo had `spiral`, `shield`, `warp`, `compression`, `explosion` declared but never detected — do not repeat that.
4. **Keep `HandInfo` and `GestureState` stable.** They are the contracts between stages. Changing them requires updating every consumer and the tests in the same commit.
5. **Tests without a camera.** Feature and gesture layers must be testable from recorded landmark JSON fixtures in `tests/fixtures/`. Add fixtures when you add a gesture.
6. **Performance budget.** 60 fps at 500k particles on an Apple M-series laptop in Chrome. Tracking never blocks the render loop.
7. **Frame-rate independence.** All physics uses delta time. No `pos += vel` without `* dt`.
8. **No AI Studio residue.** No Gemini key wiring, no `prompt_*.json`, no CDN Tailwind, no import maps, no `window.Hands` globals.
9. **Plain Vite + React + TypeScript + npm.** Tailwind via PostCSS if we keep it. `npm run dev`, `npm run build`, `npm run test`, `npm run lint` must all work.
10. **Commit per logical step** with clear messages. Do not squash phases into one commit.

## Style

- TypeScript strict. No `any` except at the MediaPipe boundary, wrapped immediately in typed adapters.
- Small files, one responsibility each. `src/tracking/`, `src/features/`, `src/gestures/`, `src/sim/`, `src/audio/`, `src/profiles/`, `src/ui/`.
- Comments explain *why*, not *what*.
- Prefer deleting over adding.

## When unsure

Ask me one specific question rather than guessing. If a phase's acceptance criteria are unreachable, say so and propose the smallest change to the criteria.
