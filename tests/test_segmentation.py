import pandas as pd
import pytest

from secondlifeiq.data.segmentation import segment_cycles


def test_segment_cycles_groups_start_time_within_battery():
    frame = pd.DataFrame(
        {
            "battery_id": ["b1", "b1", "b1", "b2", "b2"],
            "start_time": [
                pd.Timestamp("2022-01-01"),
                pd.Timestamp("2022-01-01"),
                pd.Timestamp("2022-01-02"),
                pd.Timestamp("2022-01-01"),
                pd.Timestamp("2022-01-02"),
            ],
            "time": [0.0, 1.0, 2.0, 0.0, 1.0],
        }
    )
    segmented = segment_cycles(frame)
    assert segmented["cycle_id"].nunique() == 4
    assert segmented.loc[segmented["battery_id"].eq("b1"), "cycle_id"].nunique() == 2


def test_segment_cycles_rejects_missing_relative_time():
    frame = pd.DataFrame(
        {
            "battery_id": ["b1"],
            "start_time": [pd.Timestamp("2022-01-01")],
            "time": [None],
        }
    )
    with pytest.raises(ValueError, match="missing values"):
        segment_cycles(frame)
