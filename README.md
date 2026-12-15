# SecondLifeIQ

SecondLifeIQ is a battery lifecycle intelligence and MLOps project for the CS351 Artificial Intelligence semester project. It provides battery-local cycle feature extraction, descriptive unsupervised analysis, historical profile retrieval, a FastAPI service, a Prefect-oriented feature flow, tests, CI, and Docker packaging...

The local dataset has no verified capacity, SOH, RUL, or future-degradation target. Capacity regression, forecasting, risk classification, and reuse-suitability claims are therefore intentionally unavailable. Clusters and recommendations are descriptive, not safety assessments.

## Dataset

The local data is under `data/raw/battery_alt_dataset/` and is MIT licensed. It contains 26 battery-pack CSV files across regular, recommissioned, and second-life subsets. Raw data is intentionally ignored by Git.

The dataset audit is in [reports/dataset_audit.md](reports/dataset_audit.md).

The Phase 1 feature dictionary is in [feat.md](feat.md), and implementation decisions are in [DECISIONS.md](DECISIONS.md).

For phase status, implementation steps, and contributor guidance, read [docs/PHASE_STATUS.md](docs/PHASE_STATUS.md), [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md), and [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md). Design constraints are in [DECISIONS.md](DECISIONS.md).

## Setup

Python 3.11 or later is the project target.

```powershell
python -m pip install -e ".[test]"
```

## Tests

```powershell
$env:PYTHONPATH="src"
python -m pytest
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

The feature table contains operating summaries and battery-safe lag/rolling features. It does not contain invented capacity, SOH, RUL, or second-life suitability values. The analysis script creates cluster, PCA, association-rule, and historical battery-profile CSVs.

## Run the API

```powershell
$env:PYTHONPATH="src"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/` for the battery-record comparison dashboard or `http://127.0.0.1:8000/docs` for the API schema.

## Docker

```powershell
docker compose up --build
```

The API container runs as a non-root user. Docker excludes raw/processed datasets and generated artifacts from its build context; Compose mounts `artifacts/unsupervised/` read-only for recommendation requests. Generate those artifacts first if they are not present. The Compose health check probes `/health`.
