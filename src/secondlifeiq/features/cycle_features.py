from __future__ import annotations

import pandas as pd


def _add_stats(
    values: pd.DataFrame,
    source_column: str,
    feature_prefix: str,
) -> dict[str, float]:
    numeric = pd.to_numeric(values[source_column], errors="coerce").dropna()
    if numeric.empty:
        return {
            f"{feature_prefix}_mean": float("nan"),
            f"{feature_prefix}_std": float("nan"),
            f"{feature_prefix}_min": float("nan"),
            f"{feature_prefix}_max": float("nan"),
        }
    return {
        f"{feature_prefix}_mean": float(numeric.mean()),
        f"{feature_prefix}_std": float(numeric.std(ddof=0)),
        f"{feature_prefix}_min": float(numeric.min()),
        f"{feature_prefix}_max": float(numeric.max()),
    }


def extract_cycle_features(segmented: pd.DataFrame) -> pd.DataFrame:
    """Summarize each battery-local start_time episode without creating capacity labels."""
    # This is operating telemetry aggregation. It deliberately creates no capacity,
    # SOH, RUL, reuse-suitability, or safety columns.
    required = {
        "battery_id",
        "subset",
        "cycle_id",
        "start_time",
        "time",
        "mode",
        "voltage_charger",
        "temperature_battery",
    }
    missing = required.difference(segmented.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")

    summaries = []
    for (battery_id, cycle_id), cycle in segmented.groupby(
        ["battery_id", "cycle_id"],
        sort=False,
    ):
        subset = cycle["subset"].dropna().iloc[0]
        discharge = cycle["mode"].eq(-1)
        mission_zero = cycle["mission_type"].eq(0)
        mission_one = cycle["mission_type"].eq(1)

        summary = {
            "battery_id": battery_id,
            "subset": subset,
            "cycle_id": cycle_id,
            "cycle_start": cycle["start_time"].min(),
            "cycle_end": cycle["start_time"].max(),
            "relative_time_start_s": float(cycle["time"].min()),
            "relative_time_end_s": float(cycle["time"].max()),
            "episode_duration_s": float(cycle["time"].max() - cycle["time"].min()),
            "observed_row_count": int(len(cycle)),
            "charge_row_count": int(cycle["mode"].eq(1).sum()),
            "rest_row_count": int(cycle["mode"].eq(0).sum()),
            "discharge_row_count": int(discharge.sum()),
            "mission_zero_row_count": int(mission_zero.sum()),
            "mission_one_row_count": int(mission_one.sum()),
        }
        summary.update(_add_stats(cycle, "voltage_charger", "charger_voltage_v"))
        summary.update(_add_stats(cycle, "temperature_battery", "battery_temperature_c"))

        discharge_rows = cycle.loc[discharge]
        for source, prefix in (
            ("voltage_load", "load_voltage_v"),
            ("current_load", "load_current_a"),
            ("temperature_mosfet", "mosfet_temperature_c"),
            ("temperature_resistor", "resistor_temperature_c"),
        ):
            summary.update(_add_stats(discharge_rows, source, prefix))
        summaries.append(summary)

    return pd.DataFrame(summaries).sort_values(
        ["battery_id", "relative_time_start_s"],
        kind="stable",
    ).reset_index(drop=True)
