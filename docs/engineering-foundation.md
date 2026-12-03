# Engineering foundation (Phase 1, Batch A candidate)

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

## Reproduction and boundaries
Use Node 24 and Python 3.11 on Ubuntu 24.04 for browser checks. Follow ml/DEPENDENCIES.md for CPU ML. Install browser dependencies with python -m pip install -r tests/requirements-browser.lock.txt and python -m playwright install --with-deps chromium, then python tests/browser_smoke.py. Serve dist using python -m http.server 8080 --directory dist. Three.js 0.170.0 and MediaPipe 0.10.21 are version-pinned CDN imports; CDN bytes and fonts are not locked, and offline reproduction is not certified.
Timing-client.mjs owns source discovery and fallback; resource-loader.mjs owns JSON requests and sanitized diagnostics. Rendering remains in app.js and track.js; physics stays in pure modules. Browser tests check document overflow across six tabs and four widths. This is a candidate, not a passed acceptance report. Remaining work includes full rendering decomposition, real-device GPU/camera validation and production API verification.

## Local renderer dependency candidate
Run npm install --ignore-scripts --no-audit --no-fund and npm run prepare:browser before serving dist. Three.js is copied from the exact-version npm package, including its license. The desktop smoke test blocks external HTTPS requests to verify the core viewer does not need a CDN. npm integrity lock, production build integration, camera model and font availability remain open; do not deploy the changed import map without preparing vendor assets.

The checked-in entry point retains the pinned CDN import map for existing static deployments. The preparation script rewrites it only in the generated working tree. Browser CI uploads the prepared static site; deploy that artifact for local rendering. For Worker deployments prepare assets before running Wrangler; the D1 ID in wrangler.jsonc is a placeholder and must be configured by the deployment owner. The existing Dockerfile serves ML only. The npm lock is generated and printed by CI for review before committing it; no integrity value is assumed.
