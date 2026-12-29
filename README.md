# DRI shaft twin, operator desk

Static HTML, CSS and JavaScript with a locally bundled Three.js scene. It needs the backend service for live results and shows a labelled saved example when the service is down.

## Run it

Node 20 or newer builds the site. No packages are installed.

```bash
node --test
node build.mjs
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8080 with the backend on port 8000. For another address set the origin first:

```bash
API_BASE_URL=https://your-api.example.com node build.mjs                 # macOS, Linux
$env:API_BASE_URL="https://your-api.example.com"; node build.mjs         # Windows PowerShell
```

Use the bare origin without `/docs` or `/api/v1`. The build refuses anything else. `config.js` is public, so never put a key in it.

## Views

Overview, flowsheet, shaft profiles, reactions, gas loop, mass balance, heat balance, lining and shell, trends, supervisory control, reference MPC, data and estimation, site calibration, log replay, set-point search, shift report, what-if studies, cost and carbon, shaft design, model evidence.

Add `?nogl` to the address to see the version used when WebGL is missing. Every chart has a table view. Click the 3D shaft before zooming with the wheel.

## Files

`app.js` state and inputs, `views.js` pages, `plantwork.js` calibration, replay, set-points and report, `charts.js` charts, `flowsheet.js` drawing, `scene.js` 3D shaft, `api.js` requests, `example.json` saved example, `demo_periods.csv` and `demo_log.csv` synthetic plant files, `vendor/` Three.js r188 (MIT) and Barlow fonts (OFL) with licences.

Refresh the example after a model change: from the backend, `python tools/make_example.py ../midrex-frontend/public/example.json`.
