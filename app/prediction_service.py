from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from secondlifeiq.data.nasa_pcoe import END_OF_LIFE_CAPACITY_AH, RATED_CAPACITY_AH
from secondlifeiq.models.supervised import (
    CAPACITY_FEATURE_COLUMNS,
    capacity_history_features,
    forecast_capacity_history,
)


class PredictionService:
    def __init__(self, artifact_dir: Path) -> None:
        # Inference loads complete artifacts from disk; it never starts retraining.
        self.artifact_dir = artifact_dir
        capacity_path = artifact_dir / "capacity_model.joblib"
        risk_path = artifact_dir / "risk_model.joblib"
        manifest_path = artifact_dir / "training_manifest.json"
        self.capacity_model = joblib.load(capacity_path) if capacity_path.exists() else None
        self.risk_model = joblib.load(risk_path) if risk_path.exists() else None
        self.manifest = (
            json.loads(manifest_path.read_text(encoding="utf-8"))
            if manifest_path.exists()
            else {}
        )

    def health(self) -> dict[str, Any]:
        risk_validation = self.manifest.get("risk_grouped_validation", {})
        return {
            "capacity_model_loaded": self.capacity_model is not None,
            "risk_model_loaded": self.risk_model is not None,
            "model_source": self.manifest.get("source"),
            "battery_groups": len(self.manifest.get("battery_ids", [])),
            "capacity_observations": self.manifest.get("capacity_observations", 0),
            "risk_positive_labels": risk_validation.get("positive_labels", 0),
            "risk_observations": risk_validation.get("observations", 0),
        }

    def _require_capacity_model(self) -> Any:
        if self.capacity_model is None:
            raise FileNotFoundError(
                f"Capacity model artifacts are unavailable in {self.artifact_dir}"
            )
        return self.capacity_model

    def _require_risk_model(self) -> Any:
        if self.risk_model is None:
            raise FileNotFoundError(
                f"Risk model artifacts are unavailable in {self.artifact_dir}"
            )
        return self.risk_model

    def predict_capacity(self, measurements: dict[str, float | int]) -> dict[str, Any]:
        # Range guards prevent plausible-looking inputs from silently extrapolating
        # outside the four-cell NASA protocol.
        model = self._require_capacity_model()
        feature_ranges = self.manifest.get("capacity_feature_ranges", {})
        outside_range = [
            column
            for column, bounds in feature_ranges.items()
            if not bounds["min"] <= measurements[column] <= bounds["max"]
        ]
        if outside_range:
            raise ValueError(
                "Measurements fall outside the NASA training ranges for: "
                + ", ".join(sorted(outside_range))
            )

        features = pd.DataFrame(
            [{column: measurements[column] for column in CAPACITY_FEATURE_COLUMNS}],
            columns=CAPACITY_FEATURE_COLUMNS,
        )
        capacity = float(model.predict(features)[0])
        target_range = self.manifest.get("capacity_target_range_ah", {})
        if target_range and not target_range["min"] <= capacity <= target_range["max"]:
            raise ValueError(
                "The estimate falls outside the measured NASA training-capacity range; "
                "check that the input follows the NASA PCoE protocol."
            )
        return {
            "model_version": "nasa-pcoe-capacity-v1",
            "model": self.manifest.get("capacity_model"),
            "predicted_capacity_ah": capacity,
            "soh_pct": capacity / RATED_CAPACITY_AH * 100.0,
            "nasa_experimental_eol_threshold": {
                "capacity_ah": END_OF_LIFE_CAPACITY_AH,
                "threshold_reached": capacity <= END_OF_LIFE_CAPACITY_AH,
                "meaning": "NASA experiment threshold only; not a reuse or safety criterion.",
            },
            "grouped_validation": self.manifest.get("capacity_grouped_validation"),
            "disclaimer": (
                "Experimental estimate trained on four NASA PCoE cells under one lab "
                "protocol. It is not a measured value or a safety certification."
            ),
        }

    def prediction_example(self) -> dict[str, Any]:
        if not self.manifest.get("input_example"):
            raise FileNotFoundError(
                f"Capacity model artifacts are unavailable in {self.artifact_dir}"
            )
        return {
            "source": self.manifest["source"],
            "record": "B0005 discharge checkpoint 40",
            "input_example": self.manifest["input_example"],
            "note": "Recorded NASA data example for demonstrating the input form.",
        }

    def forecast_capacity(
        self,
        capacity_history_ah: list[float],
        *,
        horizon: int,
    ) -> dict[str, Any]:
        method = self.manifest.get("forecast_method", "persistence")
        forecast = forecast_capacity_history(
            capacity_history_ah,
            horizon=horizon,
            method=method,
        )
        return {
            "model_version": "capacity-forecast-v1",
            "method": (
                "Persistence baseline selected by chronological validation"
                if method == "persistence"
                else "Least-squares trend over up to the latest 10 measured checkpoints"
            ),
            **forecast,
            "chronological_validation": self.manifest.get(
                "forecast_chronological_validation"
            ),
            "disclaimer": (
                "Trend extrapolation from user-provided measured capacities; not a "
                "guarantee of future performance or a safety assessment."
            ),
        }

    def classify_risk(
        self,
        capacity_history_ah: list[float],
        *,
        first_cycle_index: int,
    ) -> dict[str, Any]:
        model = self._require_risk_model()
        features = capacity_history_features(
            capacity_history_ah,
            cycle_index=first_cycle_index + len(capacity_history_ah) - 1,
        )
        feature_ranges = self.manifest.get("risk_feature_ranges", {})
        outside_range = [
            column
            for column, bounds in feature_ranges.items()
            if not bounds["min"] <= features[column] <= bounds["max"]
        ]
        if outside_range:
            raise ValueError(
                "Capacity history is outside NASA risk-model ranges for: "
                + ", ".join(sorted(outside_range))
            )
        row = pd.DataFrame([features])
        classes = list(model.classes_)
        probability = model.predict_proba(row)[0]
        elevated_index = classes.index(1)
        predicted = int(model.predict(row)[0])
        validation = self.manifest.get("risk_grouped_validation", {})
        return {
            "model_version": "nasa-pcoe-future-risk-v1",
            "label": "elevated" if predicted else "not_elevated",
            "probability_elevated": float(probability[elevated_index]),
            "horizon_checkpoints": self.manifest.get("risk_horizon_checkpoints", 5),
            "capacity_loss_threshold_pct": self.manifest.get(
                "risk_loss_threshold_pct", 5.0
            ),
            "grouped_validation": validation,
            "validation_warning": validation.get("validation_warning"),
            "disclaimer": (
                "Experimental probability for a NASA-derived capacity-loss label. "
                "It does not estimate battery safety or reuse suitability."
            ),
        }

    def prediction_info(self) -> dict[str, Any]:
        return {
            **self.health(),
            "training_manifest": self.manifest,
        }
