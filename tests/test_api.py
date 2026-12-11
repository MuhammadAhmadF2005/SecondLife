from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_capacity_endpoint_is_explicitly_unavailable():
    response = client.post("/battery/predict-capacity")
    assert response.status_code == 501
    assert response.json()["status"] == "not_available"


def test_assess_endpoint_has_disclaimer():
    response = client.post(
        "/battery/assess",
        json={"profile": {"battery_temperature_c_mean": 25.0}, "top_k": 3},
    )
    assert response.status_code == 200
    assert "reuse" in response.json()["disclaimer"].lower()


def test_recommendation_endpoint_rejects_empty_profile():
    response = client.post(
        "/battery/recommend",
        json={"profile": {}, "top_k": 5},
    )
    assert response.status_code == 422
