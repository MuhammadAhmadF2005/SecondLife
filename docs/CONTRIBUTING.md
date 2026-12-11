# Contributing to SecondLifeIQ

## Read before changing code

1. Read [../README.md](../README.md).
2. Read [../DECISIONS.md](../DECISIONS.md).
3. Read [../reports/dataset_audit.md](../reports/dataset_audit.md).
4. Read [../feat.md](../feat.md).
5. Read [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
6. Read [.github/copilot-instructions.md](../.github/copilot-instructions.md) if using a coding agent.

## Work in phases

Complete and verify one phase before starting the next. Do not generate implementation decisions or benchmark results that are not supported by the data.

The current phase sequence is:

- Phase 0: repository and dataset audit
- Phase 1: data engineering and cycle features
- Phase 2: regression and classification
- Phase 3: time-series forecasting
- Phase 4: clustering, PCA, association rules, and recommendation
- Phase 5: FastAPI
- Phase 6: Prefect and MLflow
- Phase 7: testing, monitoring, and CI/CD
- Phase 8: Docker and final integration

## Before a pull request or commit

- Run `$env:PYTHONPATH="src"; python -m pytest`
- Run the relevant build command.
- Update [PHASE_STATUS.md](PHASE_STATUS.md).
- Update [../feat.md](../feat.md) for feature changes.
- Update [../DECISIONS.md](../DECISIONS.md) for implementation choices.
- Do not commit raw datasets, generated data, model artifacts, credentials, or the local `.venv`.

## Data boundaries

- Partition transformations and splits by `battery_id`.
- Keep rolling and lag values inside one battery.
- Preserve raw files unchanged.
- Do not merge NASA/OSF or lifecycle subsets until provenance and measurement compatibility are documented.
- Do not fabricate capacity, SOH, RUL, reuse suitability, or application labels.
