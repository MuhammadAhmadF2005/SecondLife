from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.decomposition import PCA
from sklearn.impute import SimpleImputer
from sklearn.cluster import KMeans
from sklearn.metrics import davies_bouldin_score, silhouette_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


@dataclass(frozen=True)
class UnsupervisedResult:
    assignments: pd.DataFrame
    pca_coordinates: pd.DataFrame
    explained_variance_ratio: np.ndarray
    silhouette: float | None
    davies_bouldin: float | None
    cluster_profiles: pd.DataFrame


def run_unsupervised_analysis(
    frame: pd.DataFrame,
    feature_columns: list[str],
    *,
    n_clusters: int = 3,
    random_state: int = 42,
) -> UnsupervisedResult:
    """Cluster battery episodes and project them with standardized PCA."""
    # K-Means is sensitive to scale, so the median imputer and standardizer are
    # fitted before both PCA and clustering in the same prepared matrix.
    missing_features = set(feature_columns).difference(frame.columns)
    if missing_features:
        raise ValueError(f"Unknown feature columns: {sorted(missing_features)}")
    if len(frame) < n_clusters:
        raise ValueError("Not enough rows for the requested cluster count")

    preprocess = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    prepared = preprocess.fit_transform(frame.loc[:, feature_columns])
    pca = PCA(n_components=2, random_state=random_state)
    coordinates = pca.fit_transform(prepared)

    kmeans = KMeans(n_clusters=n_clusters, random_state=random_state, n_init=20)
    labels = kmeans.fit_predict(prepared)

    assignments = frame.loc[:, ["battery_id", "subset", "cycle_id"]].copy()
    assignments["cluster"] = labels

    pca_coordinates = assignments.copy()
    pca_coordinates["pca_1"] = coordinates[:, 0]
    pca_coordinates["pca_2"] = coordinates[:, 1]

    silhouette = (
        float(silhouette_score(prepared, labels))
        if len(np.unique(labels)) > 1 and len(prepared) > len(np.unique(labels))
        else None
    )
    davies_bouldin = (
        float(davies_bouldin_score(prepared, labels))
        if len(np.unique(labels)) > 1
        else None
    )

    profile_frame = frame.copy()
    profile_frame["cluster"] = labels
    cluster_profiles = profile_frame.groupby("cluster", sort=True)[feature_columns].median(numeric_only=True)
    cluster_profiles["episode_count"] = profile_frame.groupby("cluster", sort=True).size()
    cluster_profiles["battery_count"] = profile_frame.groupby("cluster", sort=True)["battery_id"].nunique()

    return UnsupervisedResult(
        assignments=assignments,
        pca_coordinates=pca_coordinates,
        explained_variance_ratio=pca.explained_variance_ratio_,
        silhouette=silhouette,
        davies_bouldin=davies_bouldin,
        cluster_profiles=cluster_profiles,
    )
