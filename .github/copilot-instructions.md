# GitHub Copilot Instructions — SecondLifeIQ

## Project Context

You are assisting with SecondLifeIQ, a Python-based battery lifecycle assessment and second-life decision-support platform.

Read `docs/PROJECT_SPEC.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/DECISIONS.md` and `docs/COURSE_REQUIREMENTS.md` before making architectural decisions.

## Working Rules

1. Do not implement the entire application in one response.
2. Work only on the phase and files requested by the developer.
3. Inspect existing files before modifying them.
4. Preserve working implementations.
5. Do not replace existing functionality without explaining why.
6. Do not invent dataset columns, measurement units, battery identifiers or experimental results.
7. Inspect actual CSV headers and documentation before writing dataset-specific transformations.
8. If the dataset structure is uncertain, request or perform a dataset audit before implementing dependent logic.
9. Keep NASA and OSF data adapters separate.
10. Never merge datasets without verifying measurement compatibility.

## Python Standards

- Target Python 3.11.
- Use type hints.
- Follow PEP 8.
- Use Ruff for linting.
- Use pathlib for file paths.
- Use configuration files for tunable parameters.
- Avoid hardcoded absolute paths.
- Use logging instead of print statements in production code.
- Add docstrings to public functions and classes.
- Keep functions focused and modular.
- Avoid unnecessarily complicated abstractions.

## ML Standards

- Establish a simple baseline before implementing improved models.
- Use scikit-learn pipelines where appropriate.
- Fix random seeds for reproducibility.
- Record model parameters and evaluation metrics.
- Keep preprocessing and model artifacts together.
- Use battery-grouped evaluation for unseen-battery generalization.
- Use chronological evaluation for forecasting.
- Prevent future-information leakage.
- Never fit preprocessing transformations on test data.
- Report MAE, RMSE and R² for regression.
- Report precision, recall, F1 and PR-AUC for classification.
- Report appropriate clustering metrics.
- Do not invent benchmark results.
- Do not claim causality from association rules.
- Do not claim second-life safety or certification.

## Data Standards

- Raw datasets must remain unchanged.
- All intermediate data must be generated reproducibly.
- Document missing-value handling.
- Validate units before combining measurements.
- Keep battery and cell identifiers.
- Prevent feature generation from crossing battery boundaries.
- Preserve chronological ordering.
- Include dataset provenance in generated artifacts.

## API Standards

- Use FastAPI.
- Use Pydantic schemas.
- Separate routing from business logic.
- Implement meaningful HTTP errors.
- Validate CSV uploads.
- Load models through a dedicated service.
- Return model version and prediction metadata.
- Never expose local filesystem paths or secrets through endpoints.

## Testing Standards

- Use Pytest and HTTPX.
- Add tests for new functionality.
- Use synthetic fixtures for unit tests.
- Test edge cases and invalid input.
- Test data leakage safeguards.
- Do not require full dataset training in ordinary CI.
- Do not weaken tests merely to make an implementation pass.

## MLOps Standards

- Use Prefect for orchestration.
- Use MLflow for experiment tracking.
- Use Pandera for data validation.
- Use DeepChecks or a supported equivalent for model and data checks.
- Version model artifacts.
- Promote only models that satisfy explicit validation criteria.
- Keep API inference independent of training execution.

## Git and Documentation

- Use clear commit-sized implementation stages.
- Update README when functionality changes.
- Document commands for local execution.
- Update requirements.txt or pyproject.toml when adding dependencies.
- Never commit raw datasets, model artifacts, database files, credentials or .env files.
- Keep `.env.example` updated.

## Copilot Response Expectations

Before implementing a phase:

1. Explain the files that will be created or changed.
2. Identify dependencies.
3. State assumptions.
4. Implement the requested scope.
5. Run relevant tests.
6. Report test results and unresolved issues.
7. Identify the next logical step.

Do not report tests as passing unless they have actually been executed.

If a requirement cannot be implemented with the available dataset, explain the limitation rather than generating artificial results.