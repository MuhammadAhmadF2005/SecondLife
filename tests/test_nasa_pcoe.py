from types import SimpleNamespace

import numpy as np
import pandas as pd
import pytest

from secondlifeiq.data.nasa_pcoe import summarize_discharge_cycles
from secondlifeiq.models.supervised import (
    build_future_risk_examples,
    forecast_capacity_history,
)


def _cycle(kind: str, *, capacity: float = 1.8) -> SimpleNamespace:
    data = SimpleNamespace(
        Capacity=capacity,
        Time=np.array([0.0, 5.0, 10.0]),
        Voltage_measured=np.array([4.0, 3.5, 2.7]),
        Current_measured=np.array([-2.0, -2.0, -2.0]),
        Temperature_measured=np.array([22.0, 24.0, 25.0]),
    )
    return SimpleNamespace(
        type=kind,
        ambient_temperature=24.0,
        data=data,
    )


def test_summarize_discharge_cycles_keeps_measured_target_and_derives_soh():
    frame = summarize_discharge_cycles(
        "B0005",
        [_cycle("charge"), _cycle("discharge", capacity=1.6)],
    )

    assert len(frame) == 1
    row = frame.iloc[0]
    assert row["battery_id"] == "B0005"
    assert row["cycle_index"] == 1
    assert row["measured_capacity_ah"] == pytest.approx(1.6)
    assert row["soh_pct"] == pytest.approx(80.0)
    assert row["discharge_current_mean_a"] == pytest.approx(2.0)
    assert row["discharge_duration_s"] == pytest.approx(10.0)


def test_summarize_discharge_cycles_rejects_invalid_measured_capacity():
    with pytest.raises(ValueError, match="invalid measured capacity"):
        summarize_discharge_cycles(
            "B0005",
            [_cycle("discharge", capacity=float("nan"))],
        )


def test_summarize_discharge_cycles_requires_discharge_records():
    with pytest.raises(ValueError, match="No measured discharge cycles"):
        summarize_discharge_cycles("B0005", [_cycle("charge")])


def test_future_risk_features_exclude_future_capacity_values():
    history = [2.0, 1.99, 1.98, 1.97, 1.96, 1.95]
    feature_rows = []
    labels = []
    for future_capacity in (1.90, 1.95):
        frame = pd.DataFrame(
            {
                "battery_id": ["B0005"] * 7,
                "cycle_index": list(range(1, 8)),
                "measured_capacity_ah": history + [future_capacity],
            }
        )
        features, target, _ = build_future_risk_examples(
            frame,
            horizon=1,
            loss_threshold=0.02,
        )
        feature_rows.append(features.iloc[0])
        labels.append(target.iloc[0])

    pd.testing.assert_series_equal(feature_rows[0], feature_rows[1])
    assert labels == [1, 0]


def test_capacity_forecast_uses_selected_baseline_and_exposes_trend_sensitivity():
    history = [1.9, 1.86, 1.82, 1.78, 1.74, 1.7]
    forecast = forecast_capacity_history(
        history,
        horizon=1,
    )

    assert forecast["forecast_method"] == "persistence"
    assert forecast["forecast_capacity_ah"] == [history[-1]]
    assert forecast["trend_sensitivity_forecast_ah"][0] < history[-1]


def test_capacity_forecast_reports_eol_and_non_declining_trend_explicitly():
    declining = forecast_capacity_history([1.9, 1.85, 1.8, 1.75, 1.7, 1.65])
    non_declining = forecast_capacity_history([1.6, 1.62, 1.63, 1.64, 1.65, 1.66])

    assert declining["rul_checkpoints"] is not None
    assert declining["rul_checkpoints"] > 0
    assert len(declining["forecast_capacity_ah"]) == 5
    assert non_declining["rul_checkpoints"] is None
    assert non_declining["rul_status"] == "not_projectable_from_non_declining_trend"
