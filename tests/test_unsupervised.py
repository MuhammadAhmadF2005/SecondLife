import pandas as pd

from secondlifeiq.models.association import discretize_features, mine_association_rules
from secondlifeiq.models.recommendation import build_battery_profiles, retrieve_similar_profiles
from secondlifeiq.models.unsupervised import run_unsupervised_analysis


def test_unsupervised_analysis_has_pca_and_clusters():
    frame = pd.DataFrame(
        {
            "battery_id": ["b1"] * 4 + ["b2"] * 4,
            "subset": ["regular"] * 8,
            "cycle_id": [f"c{i}" for i in range(8)],
            "feature_a": [1.0, 1.1, 0.9, 1.2, 8.0, 8.1, 7.9, 8.2],
            "feature_b": [10.0, 11.0, 9.0, 12.0, 20.0, 21.0, 19.0, 22.0],
        }
    )
    result = run_unsupervised_analysis(
        frame,
        ["feature_a", "feature_b"],
        n_clusters=2,
    )
    assert len(result.assignments) == 8
    assert result.pca_coordinates.shape == (8, 6)
    assert result.explained_variance_ratio.shape == (2,)
    assert set(result.assignments["cluster"]).issubset({0, 1})


def test_association_rule_mining_returns_lift_and_confidence():
    frame = pd.DataFrame(
        {
            "temperature": [10.0, 11.0, 30.0, 31.0],
            "current": [1.0, 1.1, 5.0, 5.1],
        }
    )
    transactions = discretize_features(frame, ["temperature", "current"], bins=2)
    rules = mine_association_rules(
        transactions,
        min_support=0.1,
        min_confidence=0.5,
    )
    assert not rules.empty
    assert {"support", "confidence", "lift"} .issubset(rules.columns)


def test_recommendation_is_battery_profile_retrieval():
    frame = pd.DataFrame(
        {
            "battery_id": ["b1", "b1", "b2", "b2"],
            "subset": ["regular", "regular", "second_life", "second_life"],
            "feature_a": [1.0, 2.0, 9.0, 10.0],
            "feature_b": [3.0, 4.0, 12.0, 13.0],
        }
    )
    features = ["feature_a", "feature_b"]
    profiles = build_battery_profiles(frame, features)
    ranked = retrieve_similar_profiles(
        {"feature_a": 1.5, "feature_b": 3.5},
        profiles,
        features,
        top_k=1,
    )
    assert ranked.iloc[0]["battery_id"] == "b1"


def test_recommendation_breaks_similarity_ties_by_battery_id():
    profiles = pd.DataFrame({"battery_id": ["b2", "b1", "b3"], "temperature": [20.0, 20.0, 40.0]})
    ranked = retrieve_similar_profiles({"temperature": 20.0}, profiles, ["temperature"], top_k=2)

    assert ranked["battery_id"].tolist() == ["b1", "b2"]
    assert ranked.iloc[0]["similarity"] == ranked.iloc[1]["similarity"]
