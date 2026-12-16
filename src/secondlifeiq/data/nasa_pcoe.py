from __future__ import annotations

from collections.abc import Iterable
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy.io import loadmat

# These constants describe the NASA experiment only. They are not reuse or
# residential battery safety thresholds.
RATED_CAPACITY_AH = 2.0
END_OF_LIFE_CAPACITY_AH = 1.4


def _measurement_values(value: Any, *, field: str, cycle_index: int) -> np.ndarray:
    values = np.asarray(value, dtype=float).reshape(-1)
    if values.size == 0 or not np.isfinite(values).all():
        raise ValueError(f"Cycle {cycle_index} has invalid {field} measurements")
    return values


def _cycle_type(cycle: Any) -> str:
    value = getattr(cycle, "type", "")
    if isinstance(value, np.ndarray):
        value = value.item()
    if isinstance(value, bytes):
        value = value.decode("utf-8")
    return str(value).strip().lower()


def summarize_discharge_cycles(
    battery_id: str,
    cycles: Iterable[Any],
) -> pd.DataFrame:
    """Extract measured discharge capacity and telemetry from one NASA cell."""
    records: list[dict[str, float | int | str]] = []
    for cycle in cycles:
        if _cycle_type(cycle) != "discharge":
            continue

        cycle_index = len(records) + 1
        data = cycle.data
        capacity = float(np.asarray(data.Capacity, dtype=float).reshape(-1)[0])
        if not np.isfinite(capacity) or capacity <= 0:
            raise ValueError(f"Cycle {cycle_index} has invalid measured capacity")

        time_s = _measurement_values(
            data.Time,
            field="Time",
            cycle_index=cycle_index,
        )
        if time_s.size < 2 or np.any(np.diff(time_s) < 0):
            raise ValueError(f"Cycle {cycle_index} has invalid time ordering")

        voltage_v = _measurement_values(
            data.Voltage_measured,
            field="Voltage_measured",
            cycle_index=cycle_index,
        )
        current_a = _measurement_values(
            data.Current_measured,
            field="Current_measured",
            cycle_index=cycle_index,
        )
        temperature_c = _measurement_values(
            data.Temperature_measured,
            field="Temperature_measured",
            cycle_index=cycle_index,
        )
        if not (voltage_v.size == current_a.size == temperature_c.size == time_s.size):
            raise ValueError(f"Cycle {cycle_index} measurements have inconsistent lengths")

        ambient = float(np.asarray(cycle.ambient_temperature, dtype=float).reshape(-1)[0])
        if not np.isfinite(ambient):
            raise ValueError(f"Cycle {cycle_index} has invalid ambient temperature")

        records.append(
            {
                "battery_id": battery_id,
                "cycle_index": cycle_index,
                "ambient_temperature_c": ambient,
                "discharge_duration_s": float(time_s[-1] - time_s[0]),
                "discharge_voltage_mean_v": float(np.mean(voltage_v)),
                "discharge_voltage_min_v": float(np.min(voltage_v)),
                "discharge_voltage_max_v": float(np.max(voltage_v)),
                "discharge_voltage_end_v": float(voltage_v[-1]),
                "discharge_current_mean_a": float(np.mean(np.abs(current_a))),
                "discharge_temperature_mean_c": float(np.mean(temperature_c)),
                "discharge_temperature_max_c": float(np.max(temperature_c)),
                "discharge_temperature_end_c": float(temperature_c[-1]),
                "measured_capacity_ah": capacity,
                "soh_pct": capacity / RATED_CAPACITY_AH * 100.0,
            }
        )

    if not records:
        raise ValueError(f"No measured discharge cycles found for {battery_id}")
    return pd.DataFrame.from_records(records)


def read_nasa_battery(path: Path) -> pd.DataFrame:
    """Read one NASA PCoE MATLAB battery file without modifying the source."""
    data = loadmat(path, squeeze_me=True, struct_as_record=False)
    battery_id = path.stem
    if battery_id not in data or not hasattr(data[battery_id], "cycle"):
        raise ValueError(f"{path} does not contain the expected {battery_id} cycle data")
    cycles = np.atleast_1d(data[battery_id].cycle)
    return summarize_discharge_cycles(battery_id, cycles)


def load_nasa_dataset(data_dir: Path) -> pd.DataFrame:
    """Load the four separate NASA PCoE cell histories from a directory."""
    paths = sorted(data_dir.glob("B*.mat"))
    if not paths:
        raise FileNotFoundError(f"No NASA PCoE MATLAB files found in {data_dir}")
    frames = [read_nasa_battery(path) for path in paths]
    return pd.concat(frames, ignore_index=True)
