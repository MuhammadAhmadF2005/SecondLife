import pandas as pd

from secondlifeiq.features.cycle_features import extract_cycle_features
from secondlifeiq.features.feature_engineering import add_battery_safe_lags


def test_extract_cycle_features_summarizes_discharge_only():
    frame = pd.DataFrame(
        {
            "battery_id": ["b1", "b1", "b1"],
            "subset": ["regular", "regular", "regular"],
            "cycle_id": ["b1:000001"] * 3,
            "start_time": pd.to_datetime(["2022-01-01"] * 3),
            "time": [0.0, 1.0, 2.0],
            "mode": [-1, 0, 1],
            "voltage_charger": [8.0, 8.1, 8.2],
            "temperature_battery": [20.0, 21.0, 22.0],
            "voltage_load": [7.8, None, None],
            "current_load": [10.0, None, None],
            "temperature_mosfet": [30.0, None, None],
            "temperature_resistor": [25.0, None, None],
            "mission_type": [1, None, None],
        }
    )
    cycle = extract_cycle_features(frame).iloc[0]
    assert cycle["discharge_row_count"] == 1
    assert cycle["charge_row_count"] == 1
    assert cycle["rest_row_count"] == 1
    assert cycle["load_current_a_mean"] == 10.0


def test_lag_and_rolling_features_do_not_cross_batteries():
    frame = pd.DataFrame(
        {
            "battery_id": ["b1", "b1", "b2", "b2"],
            "relative_time_start_s": [0.0, 1.0, 0.0, 1.0],
            "observed_row_count": [10.0, 20.0, 100.0, 200.0],
        }
    )
    result = add_battery_safe_lags(
        frame,
        columns=("observed_row_count",),
        lag=1,
        rolling_window=2,
    )
    assert pd.isna(result.loc[0, "observed_row_count_lag1"])
    assert result.loc[1, "observed_row_count_lag1"] == 10.0
    assert pd.isna(result.loc[2, "observed_row_count_lag1"])
    assert result.loc[3, "observed_row_count_lag1"] == 100.0
