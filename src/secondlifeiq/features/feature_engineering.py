from __future__ import annotations

import pandas as pd


def add_battery_safe_lags(
    frame: pd.DataFrame,
    *,
    columns: tuple[str, ...],
    lag: int = 1,
    rolling_window: int = 3,
) -> pd.DataFrame:
    """Add lag and shifted rolling features independently within each battery."""
    # shift(1) and groupby prevent current-episode and cross-battery leakage.
    if lag < 1:
        raise ValueError("lag must be at least 1")
    if rolling_window < 2:
        raise ValueError("rolling_window must be at least 2")

    engineered = frame.sort_values(
        ["battery_id", "relative_time_start_s"],
        kind="stable",
    ).copy()
    grouped = engineered.groupby("battery_id", sort=False)

    for column in columns:
        if column not in engineered.columns:
            raise ValueError(f"Unknown feature column: {column}")
        numeric = pd.to_numeric(engineered[column], errors="coerce")
        engineered[column] = numeric
        engineered[f"{column}_lag{lag}"] = grouped[column].shift(lag)
        earlier = grouped[column].shift(1)
        engineered[f"{column}_rolling_mean_{rolling_window}"] = earlier.groupby(
            engineered["battery_id"],
            sort=False,
        ).rolling(rolling_window, min_periods=1).mean().reset_index(level=0, drop=True)
        engineered[f"{column}_rolling_std_{rolling_window}"] = earlier.groupby(
            engineered["battery_id"],
            sort=False,
        ).rolling(rolling_window, min_periods=1).std(ddof=0).reset_index(level=0, drop=True)
    return engineered
