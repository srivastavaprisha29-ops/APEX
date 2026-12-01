# Engineering foundation (Phase 1, increment 1)

## Existing boundaries
- Rendering and UI: dist/app.js, inspection.js, engineering.js, index.html and style.css.
- Physics and simulation: dist/lap-model.mjs, lap-dynamics.mjs, track-mechanics.mjs and track-physics.mjs.
- Timing and telemetry: timing/worker.mjs, timing/import.py, dist/timing-comparison.mjs and sector-timing.js.
- Race engineering: dist/race-engineering.mjs.
- Gesture ML: ml/ and dist/gestures.js.

Keep the static dist entry point intact. Extract pure computational functions before moving UI modules.

## Lap dynamics contract
Inputs are finite numbers: speed (m/s), acceleration and lateral (m/s², signed), drag and downforce (N, nonnegative magnitudes), power (W, nonnegative drag power). Speed is nonnegative. Zero-speed yaw rate is defined as zero for display; radius is Infinity when lateral acceleration is negligible. This is an educational quasi-static model, not a calibrated vehicle. Axle loads are not constrained to nonnegative values; extreme inputs may be outside the model's validity.

## Verification
Run node --test test_*.mjs timing/test_timing.mjs and python -m pytest ml -q.
CI uses Python 3.11 and Node 24. Dependency ranges remain until a tested lock is generated. Browser integration, complete schema validation, structured logging and full module consolidation remain open. No real dataset or trained model is claimed.
