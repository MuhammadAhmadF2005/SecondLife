import csv
import io

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app import main
from app.services import FEATURE_COLUMNS, ArtifactService


client = TestClient(main.app)
route = "/battery/recommend/csv"


def test_sample_upload_matches_and_exports_each_pack(tmp_path, monkeypatch):
    profiles = pd.DataFrame([
        {"battery_id": f"pack-{i}", "subset": "regular", **{name: float(i) for name in FEATURE_COLUMNS}}
        for i in range(1, 5)
    ])
    profiles.to_csv(tmp_path / "battery_profiles.csv", index=False)
    service = ArtifactService(tmp_path)
    monkeypatch.setattr(main, "service", service)
    sample = client.get("/battery/recommend/sample.csv")
    assert sample.status_code == 200
    assert "attachment" in sample.headers["content-disposition"]
    text = sample.text.replace("sample-pack-1", '"=demo,one"')
    response = client.post(route, json="\ufeff" + text)
    assert response.status_code == 200
    result = response.json()
    rows = list(csv.DictReader(io.StringIO(result["csv"])))
    assert len(rows) == len(result["matches"]) == 6
    for i, pack in enumerate(csv.DictReader(io.StringIO(text))):
        pack_id = pack.pop("pack_id")
        expected = service.recommend({name: float(value) for name, value in pack.items()}, top_k=3)
        for rank, historical in enumerate(expected, 1):
            index = 3 * i + rank - 1
            match = result["matches"][index]
            assert match == dict(pack_id=pack_id, rank=rank, historical_battery_id=historical["battery_id"],
                                 similarity=pytest.approx(historical["similarity"]))
            assert rows[index]["pack_id"] == ("'=demo,one" if i == 0 else pack_id)
            assert rows[index]["historical_battery_id"] == match["historical_battery_id"]
            assert float(rows[index]["cosine_similarity"]) == match["similarity"]


@pytest.mark.parametrize(("text", "detail"), [
    ("load_current_a_mean\n1", "pack_id"),
    ("pack_id\na", "measurement column"),
    ("pack_id,typo\na,1", "typo"),
    ("pack_id,load_current_a_mean,load_current_a_mean", "only once"),
    ("pack_id,load_current_a_mean\na,NaN", "Row 2"),
    ("pack_id,load_current_a_mean\na,", "requires a number"),
    ("pack_id,load_current_a_mean\na,1\na,2", "unique"),
    ("pack_id,load_current_a_mean\na,1,2", "expected 2 fields"),
    ("pack_id,load_current_a_mean", "below the header"),
])
def test_invalid_upload_returns_actionable_error(text, detail):
    response = client.post(route, json=text)
    assert response.status_code == 422
    assert detail in response.json()["detail"]


def test_valid_upload_without_historical_profiles_returns_503(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "service", ArtifactService(tmp_path))
    assert client.post(route, json="pack_id,load_current_a_mean\na,1").status_code == 503
