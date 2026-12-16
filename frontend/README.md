# SecondLifeIQ frontend

React + TypeScript single-page app for SecondLifeIQ: a public landing page at `/` and the analysis workspace under `/app`. The existing FastAPI backend serves the production build and all data comes from its API.

## Stack

| Concern | Library |
|---|---|
| UI | React 19, TypeScript, React Router |
| Styling | Tailwind CSS v4 with design tokens in `src/styles/index.css` |
| 3D | three.js, React Three Fiber, Drei |
| Charts | Apache ECharts, tree-shaken in `src/components/charts/echarts.ts` |
| Motion | Motion (`motion/react`) |
| Icons | Lucide |
| Fonts | Sora (display), Geist (UI), Geist Mono (measurements), bundled with Fontsource |

three.js and ECharts load in their own chunks, only on screens that use them.

## Develop

```bash
# Terminal 1: the API, from the repository root
PYTHONPATH=src python -m uvicorn app.main:app --port 8000

# Terminal 2: the frontend with hot reload
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies API paths to :8000
```

Set `VITE_DEV_API_TARGET` to proxy to another backend. See `.env.example`.

## Build

```bash
cd frontend
npm run build      # type-checks, then writes frontend/dist
```

Once `frontend/dist` exists, FastAPI serves it at `/` and `/app/*`. The original HTML dashboard stays at `/legacy`. The Docker image builds the frontend in a separate Node stage.

`VITE_API_BASE_URL` sets the API origin at build time. Leave it empty when FastAPI serves the app, which is the default.

## Smoke check

1. Start FastAPI and open `/health` on port 8000 to confirm that the backend responds.
2. Open `/` and `/app` in Vite on port 5173 or in the production build served by FastAPI on port 8000. Refresh `/app` directly to check that the workspace route loads.
3. Open Datasets, Analytics, and Degradation Analysis. If a view reports missing data, check `/data/summary` on port 8000 and follow the [data checklist](../README.md#data-checklist-for-a-fresh-copy) for the affected dataset.

## Structure

```
src/
  lib/api/          typed client, endpoint functions, response types
  lib/hooks/        useApi (cached fetch + loading/error), data hooks
  lib/              settings, API status, formatting, insights, statistics
  components/ui/    design-system primitives (Panel, Stat, SourceTag, states…)
  components/charts ECharts wrapper and shared theme
  components/three/ procedural 3D cell, lighting, WebGL fallback
  components/layout app shell, sidebar, navigation
  pages/landing/    public landing page sections
  pages/app/        one file per workspace screen
```

## Data rules the UI follows

- Every figure carries a source label: **Local packs**, **NASA PCoE**, **Model output** or **Documented**. The two datasets are never combined.
- Measured values use solid cyan. Experimental predictions use dashed lime. No uncertainty band is drawn because the API does not return one.
- The 3D pack is conceptual. Only components with recorded fields are marked "measured". Cells and enclosure are illustrative because the local data is pack-level.
- A missing artifact returns HTTP 503 and is shown as a clear state with the command that generates it. The UI never substitutes mock data.
- Nothing in the UI claims safety or second-life suitability.
