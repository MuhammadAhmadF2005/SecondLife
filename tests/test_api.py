from fastapi.testclient import TestClient

from app import main

client = TestClient(main.app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_dashboard_is_served():
    # "/" serves the built React frontend when frontend/dist exists and the
    # original HTML dashboard otherwise; both are HTML.
    response = client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]


def test_legacy_dashboard_is_still_served():
    response = client.get("/legacy")
    assert response.status_code == 200
    assert "Historical comparison" in response.text


def test_frontend_routes_resolve_to_spa_or_explain_missing_build():
    response = client.get("/app/degradation")
    if main.FRONTEND_INDEX.exists():
        assert response.status_code == 200
        assert '<div id="root">' in response.text
    else:
        assert response.status_code == 404
        assert "npm run build" in response.json()["detail"]


def test_capacity_endpoint_returns_estimate(monkeypatch):
    expected = {
        "predicted_capacity_ah": 1.71,
        "soh_pct": 85.5,
        "disclaimer": "Experimental estimate.",
    }
    monkeypatch.setattr(
        main.prediction_service,
        "predict_capacity",
        lambda measurements: expected,
    )
    response = client.post(
        "/battery/predict-capacity",
        json={
            "cycle_index": 40,
            "ambient_temperature_c": 24.0,
            "discharge_duration_s": 1800.0,
            "discharge_voltage_mean_v": 3.5,
            "discharge_voltage_min_v": 2.7,
            "discharge_voltage_max_v": 4.1,
            "discharge_voltage_end_v": 2.7,
            "discharge_current_mean_a": 2.0,
            "discharge_temperature_mean_c": 24.0,
            "discharge_temperature_max_c": 27.0,
            "discharge_temperature_end_c": 25.0,
        },
    )

    assert response.status_code == 200
    assert response.json() == expected


def test_capacity_endpoint_rejects_non_finite_measurements():
    response = client.post(
        "/battery/predict-capacity",
        json={
            "cycle_index": 40,
            "ambient_temperature_c": "NaN",
            "discharge_duration_s": 1800.0,
            "discharge_voltage_mean_v": 3.5,
            "discharge_voltage_min_v": 2.7,
            "discharge_voltage_max_v": 4.1,
            "discharge_voltage_end_v": 2.7,
            "discharge_current_mean_a": 2.0,
            "discharge_temperature_mean_c": 24.0,
            "discharge_temperature_max_c": 27.0,
            "discharge_temperature_end_c": 25.0,
        },
    )

    assert response.status_code == 422


def test_forecast_endpoint_returns_trend_and_rul():
    response = client.post(
        "/battery/forecast",
        json={
            "capacity_history_ah": [1.9, 1.86, 1.82, 1.78, 1.74, 1.7],
            "horizon": 3,
        },
    )

    assert response.status_code == 200
    assert len(response.json()["forecast_capacity_ah"]) == 3
    assert response.json()["rul_checkpoints"] is not None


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
