import pandas as pd

from prefect.flows.battery_lifecycle import validate_feature_table


def test_feature_flow_rejects_forbidden_capacity_column(tmp_path):
    output = tmp_path / "features.csv"
    pd.DataFrame({"battery_id": ["b1"], "capacity": [1.0]}).to_csv(
        output,
        index=False,
    )
    try:
        validate_feature_table(output)
    except ValueError as error:
        assert "Forbidden target columns" in str(error)
    else:
        raise AssertionError("Feature flow accepted a forbidden capacity column")
