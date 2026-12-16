from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import StandardScaler


def build_battery_profiles(frame: pd.DataFrame, feature_columns: list[str]) -> pd.DataFrame:
    """Aggregate cycle episodes into one descriptive profile per battery."""
    missing = set(feature_columns).difference(frame.columns)
    if missing:
        raise ValueError(f"Unknown feature columns: {sorted(missing)}")
    required = {"battery_id", "subset"}
    missing_required = required.difference(frame.columns)
    if missing_required:
        raise ValueError(f"Missing required columns: {sorted(missing_required)}")

    grouped_features = frame.groupby(["battery_id", "subset"], sort=False)[feature_columns]
    return grouped_features.median(numeric_only=True).reset_index()


def retrieve_similar_profiles(
    candidate_profile: dict[str, float],
    profiles: pd.DataFrame,
    feature_columns: list[str],
    *,
    top_k: int = 5,
) -> pd.DataFrame:
    """Retrieve the most similar historical battery profiles by cosine similarity."""
    # Cosine similarity measures profile direction, not a certified reuse outcome.
    if top_k < 1:
        raise ValueError("top_k must be at least 1")

    missing = set(feature_columns).difference(profiles.columns)
    if missing:
        raise ValueError(f"Unknown profile columns: {sorted(missing)}")

    candidate = pd.DataFrame(
        [{column: candidate_profile.get(column, np.nan) for column in feature_columns}]
    )
    combined = pd.concat([candidate, profiles.loc[:, feature_columns]], ignore_index=True)
    imputed = SimpleImputer(strategy="median").fit_transform(combined)
    scaled = StandardScaler().fit_transform(imputed)

    similarity_scores = cosine_similarity(scaled[[0]], scaled[1:])[0]
    ranked = profiles.copy()
    ranked["similarity"] = similarity_scores
    sorted_profiles = ranked.sort_values(["similarity", "battery_id"], ascending=[False, True])
    return sorted_profiles.head(top_k).reset_index(drop=True)
