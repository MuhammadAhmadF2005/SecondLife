# SecondLifeIQ

SecondLifeIQ is a battery lifecycle intelligence and MLOps project for the CS351 Artificial Intelligence semester project.

The repository is in phased development. Phase 0 audited the local accelerated-life battery data. Phase 1 provides raw-data cleaning and cycle-level feature extraction.

## Dataset

The local data is under `data/raw/battery_alt_dataset/` and is MIT licensed. It contains 26 battery-pack CSV files across regular, recommissioned, and second-life subsets. Raw data is intentionally ignored by Git.

The dataset audit is in [reports/dataset_audit.md](reports/dataset_audit.md).

The Phase 1 feature dictionary is in [feat.md](feat.md), and implementation decisions are in [DECISIONS.md](DECISIONS.md).

For a teammate handoff and phase status, read [docs/PHASE_STATUS.md](docs/PHASE_STATUS.md), [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md), and [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## Phase 1 setup

Python 3.11 or later is the project target.

```powershell
python -m pip install -e .
python -m pip install pytest
```

## Run Phase 1 tests

```powershell
$env:PYTHONPATH="src"
python -m pytest
```

## Build cycle features

```powershell
$env:PYTHONPATH="src"
python scripts/build_features.py `
  --raw-root data/raw/battery_alt_dataset `
  --output data/processed/cycle_features.csv
```

The processed table contains cycle operating summaries and battery-safe lag/rolling features. It does not contain invented capacity, SOH, RUL, or second-life suitability values.

## Run the API

```powershell
$env:PYTHONPATH="src"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/docs` for the API schema.

## Docker

```powershell
docker compose up --build
```

The image is buildable when the Docker Desktop daemon is running. Generated data and model artifacts are intentionally excluded from Git and must be produced or mounted before recommending from a clean clone.
