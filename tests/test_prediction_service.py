import json

import joblib
import pytest

from app.prediction_service import PredictionService
from secondlifeiq.models.supervised import CAPACITY_FEATURE_COLUMNS


class ConstantModel:
    def __init__(self, value: float) -> None:
        self.value = value

    def predict(self, features):
        return [self.value]


class ConstantRiskModel:
    classes_ = (0, 1)

    def predict(self, features):
        return [0]

    def predict_proba(self, features):
        return [[0.8, 0.2]]


def _measurements() -> dict[str, float | int]:
    return {
        "cycle_index": 40,
        "ambient_temperature_c": 24.0,
        "discharge_duration_s": 1800.0,
        "discharge_voltage_mean_v": 3.5,
        "discharge_voltage_min_v": 2.7,
        "discharge_voltage_max_v": 4.1,
        "discharge_voltage_end_v": 2.7,
        "discharge_current_mean_a": 2.0,
        "discharge_temperature_mean_c": 24.0,
        "discharge_temperature_max_c": 27.0,
        "discharge_temperature_end_c": 25.0,
    }


def test_capacity_service_rejects_prediction_outside_measured_training_range(tmp_path):
    feature_ranges = {
        column: {"min": -10000.0, "max": 10000.0}
        for column in CAPACITY_FEATURE_COLUMNS
    }
    manifest = {
        "capacity_feature_ranges": feature_ranges,
        "capacity_target_range_ah": {"min": 1.15, "max": 2.04},
    }
    joblib.dump(ConstantModel(0.8), tmp_path / "capacity_model.joblib")
    (tmp_path / "training_manifest.json").write_text(
        json.dumps(manifest),
        encoding="utf-8",
    )
    service = PredictionService(tmp_path)

    with pytest.raises(ValueError, match="outside the measured NASA training-capacity"):
        service.predict_capacity(_measurements())


def test_risk_service_rejects_history_outside_training_ranges(tmp_path):
    joblib.dump(ConstantRiskModel(), tmp_path / "risk_model.joblib")
    manifest = {
        "risk_feature_ranges": {
            "cycle_index": {"min": 10.0, "max": 100.0},
            "capacity_current_ah": {"min": 1.0, "max": 2.0},
            "soh_current_pct": {"min": 50.0, "max": 100.0},
            "slope_5_ah_per_checkpoint": {"min": -1.0, "max": 1.0},
            "recent_loss_5_pct": {"min": -100.0, "max": 100.0},
        }
    }
    (tmp_path / "training_manifest.json").write_text(
        json.dumps(manifest),
        encoding="utf-8",
    )
    service = PredictionService(tmp_path)

    with pytest.raises(ValueError, match="outside NASA risk-model ranges"):
        service.classify_risk(
            [1.9, 1.89, 1.88, 1.87, 1.86, 1.85],
            first_cycle_index=1,
        )
