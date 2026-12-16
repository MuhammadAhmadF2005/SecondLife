from __future__ import annotations

import csv
import os
from pathlib import Path

from fastapi import Body, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

from app.data_service import DataService
from app.prediction_service import PredictionService
from app.profile_csv import SAMPLE_CSV, match_csv
from app.schemas import (
    CapacityForecastRequest,
    CapacityHistoryRequest,
    CapacityPredictionRequest,
    RecommendationRequest,
    RecommendationResponse,
)
from app.services import ArtifactService

app = FastAPI(
    title="SecondLifeIQ",
    version="0.1.0",
    description=(
        "Battery capacity estimates and trend forecasts from NASA PCoE cell histories, "
        "alongside descriptive historical profile retrieval"
    ),
)
ARTIFACT_ROOT = Path(os.environ.get("SECONDLIFEIQ_ARTIFACT_DIR", "artifacts"))
service = ArtifactService(ARTIFACT_ROOT / "unsupervised")
prediction_service = PredictionService(ARTIFACT_ROOT / "supervised")
data_service = DataService(ARTIFACT_ROOT / "unsupervised", ARTIFACT_ROOT / "supervised")

LEGACY_DASHBOARD = Path(__file__).parent / "static" / "index.html"
# The React frontend is built into frontend/dist (see frontend/README.md). When
# it has not been built, "/" keeps serving the original HTML dashboard.
FRONTEND_DIST = Path(
    os.environ.get(
        "SECONDLIFEIQ_FRONTEND_DIST",
        Path(__file__).resolve().parent.parent / "frontend" / "dist",
    )
)
FRONTEND_INDEX = FRONTEND_DIST / "index.html"
if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="frontend-assets")


def _frontend_index() -> FileResponse:
    if not FRONTEND_INDEX.exists():
        raise HTTPException(
            status_code=404,
            detail="The web frontend has not been built. Run `npm run build` in frontend/.",
        )
    return FileResponse(FRONTEND_INDEX)


@app.get("/", include_in_schema=False)
def dashboard() -> FileResponse:
    return FileResponse(FRONTEND_INDEX if FRONTEND_INDEX.exists() else LEGACY_DASHBOARD)


@app.get("/legacy", include_in_schema=False)
def legacy_dashboard() -> FileResponse:
    return FileResponse(LEGACY_DASHBOARD)


@app.get("/favicon.svg", include_in_schema=False)
def favicon() -> FileResponse:
    path = FRONTEND_DIST / "favicon.svg"
    if not path.exists():
        raise HTTPException(status_code=404)
    return FileResponse(path, media_type="image/svg+xml")


@app.get("/app", include_in_schema=False)
@app.get("/app/{path:path}", include_in_schema=False)
def frontend_app(path: str = "") -> FileResponse:
    # Client-side routes all resolve to the SPA entry point.
    return _frontend_index()


@app.get("/health")
def health() -> dict[str, object]:
    return {
        **service.health(),
        "supervised_models": prediction_service.health(),
    }


@app.post("/battery/assess")
def battery_assess(payload: RecommendationRequest) -> dict[str, object]:
    return {
        "model_version": service.__version__(),
        "candidate_profile_fields": sorted(payload.profile),
        "historical_profiles_available": len(service.profiles),
        "disclaimer": "This assessment is descriptive and does not certify battery reuse.",
    }


@app.post("/battery/recommend", response_model=RecommendationResponse)
def recommend(payload: RecommendationRequest) -> RecommendationResponse:
    if not payload.profile:
        raise HTTPException(status_code=422, detail="At least one profile field is required")
    try:
        results = service.recommend(payload.profile, payload.top_k)
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return RecommendationResponse(
        model_version=service.__version__(),
        method="cosine similarity over standardized, median-imputed battery profiles",
        disclaimer="Historical profile similarity only; not a reuse-suitability or safety certification.",
        results=results,
    )


@app.get("/battery/recommend/sample.csv")
def sample_profile_csv() -> Response:
    return Response(SAMPLE_CSV, media_type="text/csv", headers={
        "Content-Disposition": 'attachment; filename="sample-pack-profiles.csv"'
    })


@app.post("/battery/recommend/csv")
def recommend_csv(text: str = Body(max_length=262144)) -> dict:
    try:
        return match_csv(text, service)
    except (ValueError, csv.Error) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@app.post("/battery/predict-capacity")
def predict_capacity(payload: CapacityPredictionRequest) -> dict[str, object]:
    try:
        return prediction_service.predict_capacity(payload.model_dump())
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/battery/forecast")
def forecast_capacity(payload: CapacityForecastRequest) -> dict[str, object]:
    try:
        return prediction_service.forecast_capacity(
            payload.capacity_history_ah,
            horizon=payload.horizon,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/battery/classify-risk")
def classify_risk(payload: CapacityHistoryRequest) -> dict[str, object]:
    try:
        return prediction_service.classify_risk(
            payload.capacity_history_ah,
            first_cycle_index=payload.first_cycle_index,
        )
    except (FileNotFoundError, ValueError) as error:
        status_code = 503 if isinstance(error, FileNotFoundError) else 422
        raise HTTPException(status_code=status_code, detail=str(error)) from error


@app.get("/model/info")
def model_info() -> dict[str, object]:
    return prediction_service.prediction_info()


@app.get("/model/example")
def model_example() -> dict[str, object]:
    try:
        return prediction_service.prediction_example()
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


# --- Read-only data endpoints for the web frontend -------------------------
# These serve existing generated artifacts. They never merge the local-pack and
# NASA PCoE sources, and they return HTTP 503 when an artifact is missing.


def _artifact_or_503(loader):
    try:
        return loader()
    except FileNotFoundError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@app.get("/data/summary")
def data_summary() -> dict[str, object]:
    return data_service.summary()


@app.get("/data/nasa/cells")
def nasa_cells() -> dict[str, object]:
    return {"cells": _artifact_or_503(data_service.nasa_cells)}


@app.get("/data/nasa/cells/{battery_id}")
def nasa_cell(battery_id: str) -> dict[str, object]:
    try:
        return _artifact_or_503(lambda: data_service.nasa_cell(battery_id))
    except KeyError as error:
        raise HTTPException(status_code=404, detail=f"Unknown NASA cell {battery_id}") from error


@app.get("/data/local/profiles")
def local_profiles() -> dict[str, object]:
    return _artifact_or_503(data_service.local_profiles)


@app.get("/data/local/clusters")
def local_clusters() -> dict[str, object]:
    return _artifact_or_503(data_service.local_clusters)


@app.get("/data/local/pca")
def local_pca(battery_id: str | None = Query(default=None)) -> dict[str, object]:
    return _artifact_or_503(lambda: data_service.local_pca(battery_id))


@app.get("/data/local/rules")
def local_rules() -> dict[str, object]:
    return _artifact_or_503(data_service.local_rules)
