import pandas as pd

from secondlifeiq.data.cleaning import clean_measurements, normalize_mode, normalize_timestamp


REQUIRED = {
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
}


def test_normalize_timestamp_accepts_both_observed_formats():
    values = pd.Series(["2022-07-19 11:10:00", "7/27/2022 21:12"])
    normalized = normalize_timestamp(values)
    assert normalized.isna().sum() == 0
    assert str(normalized.iloc[0]) == "2022-07-19 11:10:00"
    assert str(normalized.iloc[1]) == "2022-07-27 21:12:00"


def test_normalize_mode_rejects_unknown_values():
    normalized = normalize_mode(pd.Series([-1, 0, "1", 2]))
    assert normalized.iloc[:3].tolist() == [-1, 0, 1]
    assert pd.isna(normalized.iloc[3])


def test_clean_measurements_removes_duplicates_and_preserves_missing_load():
    frame = pd.DataFrame(
        [
            {
                "start_time": "2022-07-19 11:10:00",
                "time": 1.0,
                "mode": 0,
                "voltage_charger": 8.3,
                "temperature_battery": 22.0,
                "voltage_load": None,
                "current_load": None,
                "temperature_mosfet": None,
                "temperature_resistor": None,
                "mission_type": None,
            },
        ]
    )
    cleaned = clean_measurements(frame, battery_id="battery00", subset="regular")
    assert set(cleaned.columns).issuperset(REQUIRED)
    assert len(cleaned) == 1
    assert pd.isna(cleaned.loc[0, "voltage_load"])
