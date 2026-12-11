from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd

from secondlifeiq.models.association import discretize_features, mine_association_rules
from secondlifeiq.models.recommendation import build_battery_profiles, retrieve_similar_profiles
from secondlifeiq.models.unsupervised import run_unsupervised_analysis


DEFAULT_FEATURES = [
    "episode_duration_s",
    "observed_row_count",
    "charge_row_count",
    "rest_row_count",
    "discharge_row_count",
    "charger_voltage_v_mean",
    "battery_temperature_c_mean",
    "battery_temperature_c_std",
    "load_voltage_v_mean",
    "load_current_a_mean",
    "mosfet_temperature_c_mean",
    "resistor_temperature_c_mean",
]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("data/processed/cycle_features.csv"),
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("artifacts/unsupervised"),
    )
    parser.add_argument("--clusters", type=int, default=3)
    args = parser.parse_args()

    frame = pd.read_csv(args.input)
    result = run_unsupervised_analysis(
        frame,
        DEFAULT_FEATURES,
        n_clusters=args.clusters,
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    result.assignments.to_csv(args.output_dir / "cluster_assignments.csv", index=False)
    result.pca_coordinates.to_csv(args.output_dir / "pca_coordinates.csv", index=False)
    result.cluster_profiles.to_csv(args.output_dir / "cluster_profiles.csv")

    transactions = discretize_features(
        frame,
        ["discharge_row_count", "load_current_a_mean", "battery_temperature_c_mean"],
    )
    rules = mine_association_rules(transactions)
    rules.to_csv(args.output_dir / "association_rules.csv", index=False)

    profiles = build_battery_profiles(frame, DEFAULT_FEATURES)
    profiles.to_csv(args.output_dir / "battery_profiles.csv", index=False)

    if profiles.empty:
        raise ValueError("No historical battery profiles were available")
    candidate = profiles.iloc[0].loc[DEFAULT_FEATURES].to_dict()
    retrieve_similar_profiles(candidate, profiles, DEFAULT_FEATURES, top_k=5).to_csv(
        args.output_dir / "sample_recommendations.csv",
        index=False,
    )

    pd.DataFrame(
        {
            "metric": ["silhouette", "davies_bouldin"],
            "value": [result.silhouette, result.davies_bouldin],
        }
    ).to_csv(args.output_dir / "cluster_metrics.csv", index=False)
    pd.DataFrame(
        {
            "component": [1, 2],
            "explained_variance_ratio": result.explained_variance_ratio,
        }
    ).to_csv(args.output_dir / "pca_variance.csv", index=False)


if __name__ == "__main__":
    main()
