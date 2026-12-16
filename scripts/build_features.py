from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd

from secondlifeiq.data.cleaning import clean_measurements
from secondlifeiq.data.segmentation import segment_cycles
from secondlifeiq.features.cycle_features import extract_cycle_features
from secondlifeiq.features.feature_engineering import add_battery_safe_lags


SUBSETS = (
    ("regular_alt_batteries", "regular"),
    ("recommissioned_batteries", "recommissioned"),
    ("second_life_batteries", "second_life"),
)


def build_features(raw_root: Path, output_path: Path) -> pd.DataFrame:
    # The orchestrating script stitches cleaning, segmentation, summaries, and
    # battery-safe history features in one reproducible data-engineering step.
    cycle_frames = []
    for directory_name, subset in SUBSETS:
        directory = raw_root / directory_name
        if not directory.exists():
            continue
        for csv_path in sorted(directory.glob("*.csv")):
            battery_id = csv_path.stem
            frame = pd.read_csv(csv_path, low_memory=False)
            cleaned = clean_measurements(
                frame,
                battery_id=battery_id,
                subset=subset,
            )
            segmented = segment_cycles(cleaned)
            cycle_frames.append(extract_cycle_features(segmented))

    if not cycle_frames:
        raise FileNotFoundError(f"No CSV files found below {raw_root}")

    cycles = pd.concat(cycle_frames, ignore_index=True)
    lag_columns = (
        "observed_row_count",
        "discharge_row_count",
        "load_current_a_mean",
        "battery_temperature_c_mean",
        "relative_time_end_s",
    )
    features = add_battery_safe_lags(
        cycles,
        columns=lag_columns,
        lag=1,
        rolling_window=3,
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    features.to_csv(output_path, index=False)
    return features


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--raw-root",
        type=Path,
        default=Path("data/raw/battery_alt_dataset"),
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("data/processed/cycle_features.csv"),
    )
    args = parser.parse_args()
    build_features(args.raw_root, args.output)


if __name__ == "__main__":
    main()
