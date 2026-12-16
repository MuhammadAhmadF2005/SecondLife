from __future__ import annotations

import pandas as pd


# Only these documented fields are retained. Keeping this allowlist prevents
# unknown CSV columns or accidental identifiers from silently entering features.
RAW_COLUMNS = (
    "start_time",
    "time",
    "mode",
    "voltage_charger",
    "temperature_battery",
    "voltage_load",
    "current_load",
    "temperature_mosfet",
    "temperature_resistor",
    "mission_type",
)


def normalize_timestamp(values: pd.Series) -> pd.Series:
    """Parse the timestamp formats observed in the accelerated-life CSV files."""
    # Invalid timestamps become missing instead of being guessed or shifted.
    iso = pd.to_datetime(values, format="%Y-%m-%d %H:%M:%S", errors="coerce")
    slash = pd.to_datetime(values, format="%m/%d/%Y %H:%M", errors="coerce")
    return iso.fillna(slash)


def normalize_mode(values: pd.Series) -> pd.Series:
    """Normalize mode text to -1, 0, or 1 and leave invalid values missing."""
    # Charge/rest/discharge is a validated categorical operating mode, not a number to interpolate.
    numeric = pd.to_numeric(values, errors="coerce").astype("Float64")
    valid = numeric.isin([-1.0, 0.0, 1.0])
    return numeric.where(valid).astype("Int64")


def clean_measurements(
    frame: pd.DataFrame,
    *,
    battery_id: str,
    subset: str,
) -> pd.DataFrame:
    """Validate, normalize, deduplicate, and sort one battery CSV."""
    missing = [column for column in RAW_COLUMNS if column not in frame.columns]
    if missing:
        raise ValueError(f"Missing required columns: {missing}")

    cleaned = frame.loc[:, RAW_COLUMNS].copy()
    cleaned["start_time"] = normalize_timestamp(cleaned["start_time"])
    cleaned["mode"] = normalize_mode(cleaned["mode"])
    cleaned["battery_id"] = battery_id
    cleaned["subset"] = subset
    cleaned["source_file"] = f"{battery_id}.csv"
    cleaned = cleaned.drop_duplicates()
    cleaned["time"] = pd.to_numeric(cleaned["time"], errors="coerce")
    cleaned = cleaned.sort_values(["battery_id", "time"], kind="stable").reset_index(drop=True)
    return cleaned
