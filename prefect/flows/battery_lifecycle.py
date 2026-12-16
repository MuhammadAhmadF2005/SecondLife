from __future__ import annotations

from pathlib import Path

try:
    from prefect import flow, task
except ImportError:
    # The fallback keeps the feature flow runnable when Prefect is not installed.
    def task(*args, **kwargs):
        if args and callable(args[0]):
            return args[0]

        def decorator(func):
            return func

        return decorator

    def flow(*args, **kwargs):
        if args and callable(args[0]):
            return args[0]

        def decorator(func):
            return func

        return decorator

from scripts.build_features import build_features


@task(retries=2, retry_delay_seconds=5)
def ingest_and_clean(raw_root: Path, output_path: Path):
    return build_features(raw_root, output_path)


@task(retries=1, retry_delay_seconds=5)
def validate_feature_table(output_path: Path) -> dict[str, int]:
    import pandas as pd

    frame = pd.read_csv(output_path)
    if frame.empty:
        raise ValueError("Feature table is empty")
    forbidden = {"capacity", "soh", "rul", "reuse_suitability"}
    overlap = forbidden.intersection(frame.columns)
    if overlap:
        raise ValueError(f"Forbidden target columns found: {sorted(overlap)}")
    return {
        "rows": len(frame),
        "batteries": frame["battery_id"].nunique(),
        "columns": len(frame.columns),
    }


@flow(name="secondlifeiq-feature-pipeline")
def battery_lifecycle_flow(
    raw_root: str = "data/raw/battery_alt_dataset",
    output_path: str = "data/processed/cycle_features.csv",
) -> dict[str, int]:
    feature_table = ingest_and_clean(Path(raw_root), Path(output_path))
    if hasattr(feature_table, "to_csv"):
        return validate_feature_table(Path(output_path))
    raise RuntimeError("Feature extraction returned no table")
