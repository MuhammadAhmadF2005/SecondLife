import json

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app import main
from app.data_service import DataService
from app.services import FEATURE_COLUMNS


@pytest.fixture()
def artifact_dirs(tmp_path):
    unsupervised = tmp_path / "unsupervised"
    supervised = tmp_path / "supervised"
    unsupervised.mkdir()
    supervised.mkdir()

    profiles = pd.DataFrame(
        [
            {"battery_id": "battery01", "subset": "regular", **{c: 1.0 for c in FEATURE_COLUMNS}},
            {"battery_id": "battery13", "subset": "second_life", **{c: 2.0 for c in FEATURE_COLUMNS}},
        ]
    )
    profiles.to_csv(unsupervised / "battery_profiles.csv", index=False)
    pd.DataFrame(
        {
            "battery_id": ["battery01", "battery01", "battery13"],
            "subset": ["regular", "regular", "second_life"],
            "cycle_id": ["a", "b", "c"],
            "cluster": [0, 1, 1],
            "pca_1": [0.1, -0.2, 0.3],
            "pca_2": [0.0, 0.5, -0.5],
        }
    ).to_csv(unsupervised / "pca_coordinates.csv", index=False)
    pd.DataFrame(
        {
            "battery_id": ["battery01", "battery01", "battery13"],
            "subset": ["regular", "regular", "second_life"],
            "cycle_id": ["a", "b", "c"],
            "cluster": [0, 1, 1],
        }
    ).to_csv(unsupervised / "cluster_assignments.csv", index=False)
    pd.DataFrame(
        {"cluster": [0, 1], "episode_count": [1, 2], "battery_count": [1, 2], **{c: [1.0, 2.0] for c in FEATURE_COLUMNS}}
    ).to_csv(unsupervised / "cluster_profiles.csv", index=False)
    pd.DataFrame({"metric": ["silhouette", "davies_bouldin"], "value": [0.28, 1.28]}).to_csv(
        unsupervised / "cluster_metrics.csv", index=False
    )
    pd.DataFrame({"component": [1, 2], "explained_variance_ratio": [0.39, 0.28]}).to_csv(
        unsupervised / "pca_variance.csv", index=False
    )
    pd.DataFrame(
        {
            "antecedent": ["a=high", "b=low"],
            "consequent": ["b=low", "a=high"],
            "support": [0.11, 0.11],
            "confidence": [0.7, 0.6],
            "lift": [2.0, 2.5],
        }
    ).to_csv(unsupervised / "association_rules.csv", index=False)

    pd.DataFrame(
        {
            "battery_id": ["B0005"] * 3 + ["B0006"] * 2,
            "cycle_index": [1, 2, 3, 1, 2],
            "ambient_temperature_c": [24.0] * 5,
            "measured_capacity_ah": [1.85, 1.6, 1.39, 2.0, 1.9],
            "soh_pct": [92.5, 80.0, 69.5, 100.0, 95.0],
        }
    ).to_csv(supervised / "nasa_cycles.csv", index=False)
    (supervised / "training_manifest.json").write_text(
        json.dumps(
            {
                "source": "NASA Ames PCoE Li-ion Battery Aging Dataset",
                "battery_ids": ["B0005", "B0006"],
                "capacity_observations": 5,
                "rated_capacity_ah": 2.0,
                "end_of_life_capacity_ah": 1.4,
            }
        ),
        encoding="utf-8",
    )
    return unsupervised, supervised


@pytest.fixture()
def client(monkeypatch, artifact_dirs):
    unsupervised, supervised = artifact_dirs
    monkeypatch.setattr(main, "data_service", DataService(unsupervised, supervised))
    return TestClient(main.app)


def test_summary_keeps_sources_separate(client):
    body = client.get("/data/summary").json()
    assert body["local"]["documented"]["raw_rows"] == 53_529_296
    assert body["local"]["documented"]["battery_packs"] == 26
    assert "Measured capacity" in body["local"]["does_not_contain"]
    assert body["nasa"]["capacity_observations"] == 5
    assert body["local"]["artifacts"]["battery_profiles.csv"] is True
    assert body["nasa"]["artifacts"]["nasa_cycles.csv"] is True


def test_nasa_cells_summarise_measured_history(client):
    cells = client.get("/data/nasa/cells").json()["cells"]
    assert [cell["battery_id"] for cell in cells] == ["B0005", "B0006"]
    assert cells[0]["first_eol_checkpoint"] == 3
    assert cells[1]["first_eol_checkpoint"] is None


def test_nasa_cell_history_and_unknown_cell(client):
    body = client.get("/data/nasa/cells/B0005").json()
    assert [row["cycle_index"] for row in body["records"]] == [1, 2, 3]
    assert client.get("/data/nasa/cells/B9999").status_code == 404


def test_local_profiles_include_cluster_membership(client):
    body = client.get("/data/local/profiles").json()
    profile = next(p for p in body["profiles"] if p["battery_id"] == "battery01")
    assert profile["cluster_episode_counts"] == {"0": 1, "1": 1}


def test_local_clusters_pca_and_rules(client):
    clusters = client.get("/data/local/clusters").json()
    assert clusters["metrics"]["silhouette"] == pytest.approx(0.28)
    assert clusters["pca_explained_variance_ratio"] == pytest.approx([0.39, 0.28])
    points = client.get("/data/local/pca", params={"battery_id": "battery13"}).json()["points"]
    assert len(points) == 1
    rules = client.get("/data/local/rules").json()["rules"]
    assert rules[0]["lift"] == pytest.approx(2.5)


def test_missing_artifacts_return_503(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "data_service", DataService(tmp_path / "none", tmp_path / "none"))
    client = TestClient(main.app)
    assert client.get("/data/local/profiles").status_code == 503
    assert client.get("/data/nasa/cells").status_code == 503
    summary = client.get("/data/summary").json()
    assert summary["local"]["artifacts"]["battery_profiles.csv"] is False


@pytest.mark.parametrize(
    ("route", "artifact"),
    [
        ("/data/local/clusters", "cluster_profiles.csv"),
        ("/data/local/pca", "pca_coordinates.csv"),
        ("/data/local/rules", "association_rules.csv"),
        ("/data/nasa/cells/B0005", "nasa_cycles.csv"),
    ],
)
def test_missing_analysis_table_identifies_unavailable_artifact(monkeypatch, tmp_path, route, artifact):
    monkeypatch.setattr(main, "data_service", DataService(tmp_path / "local", tmp_path / "nasa"))
    response = TestClient(main.app).get(route)

    assert response.status_code == 503
    assert artifact in response.json()["detail"]
