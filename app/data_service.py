"""Read-only access to generated analysis artifacts for the web frontend.

The service never trains or alters models. It reads the CSV and JSON files that
``scripts/run_unsupervised.py`` and ``scripts/train_nasa_models.py`` already
write, and keeps the local-pack and NASA PCoE sources strictly separate.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import pandas as pd

from app.services import FEATURE_COLUMNS

# Figures documented in reports/dataset_audit.md and docs/PHASE_STATUS.md.
# They describe the raw local CSV files, which are not shipped with the API.
LOCAL_DATASET_DOCUMENTED = {
    "battery_packs": 26,
    "raw_rows": 53_529_296,
    "processed_episodes": 854,
    "subsets": [
        {"name": "regular", "packs": 15, "raw_rows": 28_358_264},
        {"name": "recommissioned", "packs": 8, "raw_rows": 18_051_060},
        {"name": "second_life", "packs": 3, "raw_rows": 7_119_972},
    ],
    "source_document": "reports/dataset_audit.md",
}

LOCAL_MEASUREMENTS = [
    {"field": "voltage_charger", "unit": "V", "scope": "pack", "description": "Charger-side pack voltage"},
    {"field": "temperature_battery", "unit": "°C", "scope": "pack", "description": "Cell electrode-surface temperature at one sensor"},
    {"field": "voltage_load", "unit": "V", "scope": "pack", "description": "Load-board pack voltage, discharge only"},
    {"field": "current_load", "unit": "A", "scope": "pack", "description": "Discharge current, discharge only"},
    {"field": "temperature_mosfet", "unit": "°C", "scope": "load board", "description": "Load-board MOSFET temperature, discharge only"},
    {"field": "temperature_resistor", "unit": "°C", "scope": "load board", "description": "Current-sense resistor temperature, discharge only"},
]

NASA_MEASUREMENTS = [
    {"field": "Voltage_measured", "unit": "V", "scope": "cell", "description": "Cell terminal voltage"},
    {"field": "Current_measured", "unit": "A", "scope": "cell", "description": "Cell output current"},
    {"field": "Temperature_measured", "unit": "°C", "scope": "cell", "description": "Cell temperature"},
    {"field": "Capacity", "unit": "Ah", "scope": "cell", "description": "Measured discharge capacity to 2.7 V cutoff"},
]


def _clean(value: Any) -> Any:
    """Convert pandas/numpy scalars to JSON-safe Python values."""
    if value is None:
        return None
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    if hasattr(value, "item"):
        return _clean(value.item())
    return value


def _records(frame: pd.DataFrame) -> list[dict[str, Any]]:
    return [
        {str(key): _clean(value) for key, value in row.items()}
        for row in frame.to_dict(orient="records")
    ]


class DataService:
    def __init__(self, unsupervised_dir: Path, supervised_dir: Path) -> None:
        self.unsupervised_dir = unsupervised_dir
        self.supervised_dir = supervised_dir

    def _read_csv(self, directory: Path, name: str) -> pd.DataFrame:
        path = directory / name
        if not path.exists():
            raise FileNotFoundError(
                f"Artifact {name} is unavailable in {directory}; generate it with the documented scripts"
            )
        return pd.read_csv(path)

    def _manifest(self) -> dict[str, Any]:
        path = self.supervised_dir / "training_manifest.json"
        if not path.exists():
            return {}
        return json.loads(path.read_text(encoding="utf-8"))

    def _available(self, directory: Path, names: list[str]) -> dict[str, bool]:
        return {name: (directory / name).exists() for name in names}

    # ----- catalogue ---------------------------------------------------------

    def summary(self) -> dict[str, Any]:
        manifest = self._manifest()
        local_artifacts = self._available(
            self.unsupervised_dir,
            [
                "battery_profiles.csv",
                "cluster_assignments.csv",
                "cluster_profiles.csv",
                "cluster_metrics.csv",
                "pca_coordinates.csv",
                "pca_variance.csv",
                "association_rules.csv",
            ],
        )
        nasa_artifacts = self._available(
            self.supervised_dir,
            ["capacity_model.joblib", "risk_model.joblib", "training_manifest.json", "nasa_cycles.csv"],
        )
        return {
            "local": {
                "id": "local",
                "name": "Local accelerated-life battery packs",
                "license": "MIT",
                "documented": LOCAL_DATASET_DOCUMENTED,
                "measurement_level": "pack",
                "measurements": LOCAL_MEASUREMENTS,
                "profile_features": FEATURE_COLUMNS,
                "supports": [
                    "Descriptive operating analysis",
                    "K-Means clustering",
                    "PCA",
                    "Association rules",
                    "Historical profile retrieval",
                ],
                "does_not_contain": [
                    "Measured capacity",
                    "State of health",
                    "Remaining useful life",
                    "Validated second-life suitability labels",
                ],
                "artifacts": local_artifacts,
            },
            "nasa": {
                "id": "nasa",
                "name": manifest.get("source", "NASA Ames PCoE Li-ion Battery Aging Dataset"),
                "battery_ids": manifest.get("battery_ids", []),
                "capacity_observations": manifest.get("capacity_observations"),
                "rated_capacity_ah": manifest.get("rated_capacity_ah"),
                "end_of_life_capacity_ah": manifest.get("end_of_life_capacity_ah"),
                "measurement_level": "cell",
                "measurements": NASA_MEASUREMENTS,
                "capacity_features": manifest.get("capacity_features", []),
                "supports": [
                    "Capacity regression",
                    "State-of-health estimation",
                    "Experimental future-capacity-loss classification",
                    "Capacity trend forecasting",
                ],
                "artifacts": nasa_artifacts,
            },
            "separation_note": (
                "The two sources are never merged. Local packs carry pack-level telemetry "
                "without capacity labels; NASA cells carry measured capacity under one lab protocol."
            ),
        }

    # ----- NASA PCoE ---------------------------------------------------------

    def _nasa_cycles(self) -> pd.DataFrame:
        return self._read_csv(self.supervised_dir, "nasa_cycles.csv")

    def nasa_cells(self) -> list[dict[str, Any]]:
        cycles = self._nasa_cycles()
        manifest = self._manifest()
        eol = manifest.get("end_of_life_capacity_ah", 1.4)
        cells = []
        for battery_id, group in cycles.groupby("battery_id", sort=True):
            ordered = group.sort_values("cycle_index")
            capacity = ordered["measured_capacity_ah"]
            below = ordered.loc[capacity <= eol, "cycle_index"]
            cells.append(
                {
                    "battery_id": str(battery_id),
                    "checkpoints": int(len(ordered)),
                    "first_capacity_ah": float(capacity.iloc[0]),
                    "last_capacity_ah": float(capacity.iloc[-1]),
                    "min_capacity_ah": float(capacity.min()),
                    "max_capacity_ah": float(capacity.max()),
                    "last_soh_pct": float(ordered["soh_pct"].iloc[-1]),
                    "ambient_temperature_c": float(ordered["ambient_temperature_c"].median()),
                    "first_eol_checkpoint": int(below.iloc[0]) if not below.empty else None,
                }
            )
        return cells

    def nasa_cell(self, battery_id: str) -> dict[str, Any]:
        cycles = self._nasa_cycles()
        group = cycles.loc[cycles["battery_id"] == battery_id]
        if group.empty:
            raise KeyError(battery_id)
        manifest = self._manifest()
        return {
            "battery_id": battery_id,
            "source": manifest.get("source", "NASA Ames PCoE Li-ion Battery Aging Dataset"),
            "rated_capacity_ah": manifest.get("rated_capacity_ah"),
            "end_of_life_capacity_ah": manifest.get("end_of_life_capacity_ah"),
            "records": _records(group.sort_values("cycle_index")),
        }

    # ----- local packs -------------------------------------------------------

    def local_profiles(self) -> dict[str, Any]:
        profiles = self._read_csv(self.unsupervised_dir, "battery_profiles.csv")
        clusters: dict[str, dict[str, int]] = {}
        assignments_path = self.unsupervised_dir / "cluster_assignments.csv"
        if assignments_path.exists():
            assignments = pd.read_csv(assignments_path)
            counts = assignments.groupby(["battery_id", "cluster"]).size()
            for (battery_id, cluster), count in counts.items():
                clusters.setdefault(str(battery_id), {})[str(int(cluster))] = int(count)
        records = _records(profiles)
        for record in records:
            record["cluster_episode_counts"] = clusters.get(str(record["battery_id"]), {})
        return {
            "feature_columns": FEATURE_COLUMNS,
            "aggregation": "median of processed operating episodes per pack",
            "profiles": records,
        }

    def local_clusters(self) -> dict[str, Any]:
        profiles = self._read_csv(self.unsupervised_dir, "cluster_profiles.csv")
        metrics_path = self.unsupervised_dir / "cluster_metrics.csv"
        variance_path = self.unsupervised_dir / "pca_variance.csv"
        metrics = (
            {str(row["metric"]): _clean(row["value"]) for row in pd.read_csv(metrics_path).to_dict("records")}
            if metrics_path.exists()
            else {}
        )
        variance = (
            [_clean(value) for value in pd.read_csv(variance_path)["explained_variance_ratio"]]
            if variance_path.exists()
            else []
        )
        return {
            "method": "K-Means on median-imputed, standardized episode features",
            "metrics": metrics,
            "pca_explained_variance_ratio": variance,
            "clusters": _records(profiles),
        }

    def local_pca(self, battery_id: str | None = None) -> dict[str, Any]:
        coordinates = self._read_csv(self.unsupervised_dir, "pca_coordinates.csv")
        if battery_id is not None:
            coordinates = coordinates.loc[coordinates["battery_id"] == battery_id]
        return {"points": _records(coordinates)}

    def local_rules(self) -> dict[str, Any]:
        rules = self._read_csv(self.unsupervised_dir, "association_rules.csv")
        return {
            "note": "Descriptive co-occurrence only; support, confidence and lift do not imply causation.",
            "rules": _records(rules.sort_values("lift", ascending=False)),
        }
