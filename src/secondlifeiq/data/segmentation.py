from __future__ import annotations

import pandas as pd


def segment_cycles(frame: pd.DataFrame) -> pd.DataFrame:
    """Assign a candidate cycle ID from normalized start_time within each battery."""
    # Cycle boundaries are local to one battery: a timestamp change never joins
    # the end of one pack to the beginning of a different pack.
    required = {"battery_id", "start_time", "time"}
    missing = required.difference(frame.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")

    segmented = frame.copy()
    invalid_time = segmented["time"].isna()
    if invalid_time.any():
        raise ValueError("Relative time contains missing values")

    segmented = segmented.sort_values(["battery_id", "time"], kind="stable")
    parts = []
    for battery_id, battery_frame in segmented.groupby("battery_id", sort=False):
        battery_frame = battery_frame.copy()
        if battery_frame["time"].is_monotonic_increasing is False:
            raise ValueError(f"Relative time is not monotonic for battery {battery_id}")
        timestamp_change = battery_frame["start_time"].ne(battery_frame["start_time"].shift())
        timestamp_change.iloc[0] = True
        battery_frame["cycle_id"] = battery_id + ":" + (
            timestamp_change.cumsum().map(lambda value: f"{value:06d}")
        )
        parts.append(battery_frame)
    return pd.concat(parts, ignore_index=True)
