# SecondLifeIQ

SecondLifeIQ is a battery lifecycle intelligence and MLOps project for the CS351 Artificial Intelligence semester project. It provides battery-local cycle feature extraction, descriptive unsupervised analysis, NASA PCoE-based experimental capacity and degradation estimates, historical profile retrieval, a React dashboard and FastAPI API, a Prefect-oriented feature flow, tests, CI, and Docker packaging.

The original 26-pack dataset remains descriptive and does not contain measured capacity or reuse outcomes. A separate NASA PCoE cell dataset supports experimental capacity, SOH, RUL, and future-capacity-loss estimates. These lab-derived models are not validated for other cell types or operating protocols and do not determine reuse suitability or safety.

## Dataset

The local data is under `data/raw/battery_alt_dataset/` and is MIT licensed. It contains 26 battery-pack CSV files across regular, recommissioned, and second-life subsets. Raw data is intentionally ignored by Git.

The dataset audit is in [reports/dataset_audit.md](reports/dataset_audit.md).

The NASA PCoE data audit and grouped validation results are in [reports/nasa_pcoe_audit.md](reports/nasa_pcoe_audit.md). The NASA dataset is ingested separately; its cell records are never merged with the local pack-level CSVs.

The Phase 1 feature dictionary is in [feat.md](feat.md), and implementation decisions are in [DECISIONS.md](DECISIONS.md).

For phase status, implementation steps, and contributor guidance, read [docs/PHASE_STATUS.md](docs/PHASE_STATUS.md), [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md), and [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md). Design constraints are in [DECISIONS.md](DECISIONS.md).

The project report source is [LaTeX](reports/secondlifeiq_project_report.tex), and the [compiled report PDF](reports/secondlifeiq_project_report.pdf) is included in the repository. The local-only `viva.md` contains a plain-language walkthrough and likely viva questions; it is ignored by Git.

## Project team

| Member name | Registration number |
|---|---:|
| Anousha Rahim | 2024106 |
| Huzaifa Sualeh | 2024235 |
| Muhammad Ahmad | 2024335 |
| Sohail Shehzad | 2024597 |

The project is divided into four presentation and implementation parts. Names
are intentionally not assigned to these parts:

- [Part A](docs/PART_A.md)
- [Part B](docs/PART_B.md)
- [Part C](docs/PART_C.md)
- [Part D](docs/PART_D.md)

Repository: https://github.com/MuhammadAhmadF2005/SecondLife

## Setup

Python 3.11 or later is the project target.

```powershell
python -m pip install -e ".[test]"
```

Fetch the four source files and train the versioned local model artifacts:

```powershell
python scripts/download_nasa_pcoe.py
$env:PYTHONPATH="src"
python scripts/train_nasa_models.py
```

The training command creates the model files, validation manifest, and measured NASA checkpoint table (`artifacts/supervised/nasa_cycles.csv`) used by the dashboard's Degradation Analysis page. The raw MATLAB files and generated artifacts are ignored by Git. Re-run these commands after cloning before using the capacity, risk, or NASA history endpoints.

## Tests

```powershell
$env:PYTHONPATH="src"
python -m pytest
```

Build and type-check the frontend:

```powershell
Set-Location frontend
npm ci
npm run build
```

## Build features and analysis artifacts

```powershell
$env:PYTHONPATH="src"
python scripts/build_features.py `
  --raw-root data/raw/battery_alt_dataset `
  --output data/processed/cycle_features.csv

python scripts/run_unsupervised.py `
  --input data/processed/cycle_features.csv `
  --output-dir artifacts/unsupervised
```

The feature table contains operating summaries and battery-safe lag/rolling features. It does not contain capacity, SOH, RUL, or second-life suitability labels. The analysis script creates cluster, PCA, association-rule, and historical battery-profile CSVs.

## Run the API

```powershell
$env:PYTHONPATH="src"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/` for the web app (see [Web frontend](#web-frontend)), `http://127.0.0.1:8000/legacy` for the original single-file dashboard, `http://127.0.0.1:8000/docs` for the API schema, or `http://127.0.0.1:8000/model/info` for model provenance and validation metrics. Until the frontend is built, `/` serves the original dashboard. The “Fill NASA example” actions load a recorded input row for demonstration.

Capacity prediction accepts completed-discharge summary measurements from the NASA protocol and rejects inputs or outputs outside the observed training ranges. SOH is predicted capacity divided by the dataset's 2 Ah rated capacity. RUL is an experimental trend projection to NASA's 1.4 Ah laboratory EOL cutoff. The future-risk label is a greater-than-5% measured-capacity decrease over the next five discharge checkpoints; its positive labels are sparse, so its probabilities are experimental. The chronological validation selected a persistence forecast over linear extrapolation.

No available source has verified reuse-suitability or battery-safety labels. Those outputs are deliberately not inferred from capacity or similarity.

## What the application does

- **Local pack analysis:** summarizes electrical and thermal operating episodes, explores patterns with clustering, PCA, and association rules, and retrieves similar historical profiles.
- **NASA cell experiments:** estimates discharge capacity and SOH, forecasts short-term capacity, projects an experiment-specific RUL, and classifies a narrowly defined future-capacity-loss label.
- **Dashboard and API:** displays those results with source labels, validation context, and clear missing-artifact or API error states.

The local pack data has no measured capacity labels, while NASA PCoE is a separate, four-cell laboratory dataset. The application never joins those records or presents any output as a safety or reuse decision. See [viva.md](viva.md) for a plain-language walkthrough, demo guide, and viva questions.

## Read-only data endpoints

The web frontend reads generated artifacts through these GET routes. They never merge the two datasets and return HTTP 503 when an artifact has not been generated.

| Route | Source | Artifact |
|---|---|---|
| `/data/summary` | Both, listed separately | Documented audit figures plus artifact availability |
| `/data/nasa/cells` | NASA PCoE | `artifacts/supervised/nasa_cycles.csv` |
| `/data/nasa/cells/{battery_id}` | NASA PCoE | `artifacts/supervised/nasa_cycles.csv` |
| `/data/local/profiles` | Local packs | `battery_profiles.csv`, `cluster_assignments.csv` |
| `/data/local/clusters` | Local packs | `cluster_profiles.csv`, `cluster_metrics.csv`, `pca_variance.csv` |
| `/data/local/pca` | Local packs | `pca_coordinates.csv` (optional `?battery_id=`) |
| `/data/local/rules` | Local packs | `association_rules.csv` |

`scripts/train_nasa_models.py` now also writes `nasa_cycles.csv`, the measured per-checkpoint table it trains on. Set `SECONDLIFEIQ_ARTIFACT_DIR` to read artifacts from a directory other than `artifacts/`.

## Web frontend

`frontend/` contains a React + TypeScript app: a landing page at `/` and the analysis workspace under `/app` (overview, 3D battery explorer, analytics, degradation analysis, insights, comparison, datasets, model performance, pipeline status, settings). It reads everything from the API above and labels each figure with its source. Local-pack and NASA results are never combined.

For development, keep the API and Vite running in separate terminals. The landing page is `/`; the analysis workspace is `/app`.

```bash
cd frontend
npm install
npm run dev     # http://localhost:5173 with API calls proxied to :8000
npm run build   # writes frontend/dist, which FastAPI then serves at / and /app/*
```

Node 20.19+ or 22.12+ is required. See [`frontend/README.md`](frontend/README.md) for structure and data rules.

## Docker

```powershell
docker compose up --build
```

The image builds the frontend in a Node stage and serves it with the API on port 8000. The API container runs as a non-root user. Docker excludes raw/processed datasets and generated artifacts from its build context; Compose mounts `artifacts/unsupervised/` and `artifacts/supervised/` read-only. Generate both artifact directories before using recommendations and supervised predictions. The Compose health check probes `/health`.
