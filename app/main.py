from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse

from app.schemas import RecommendationRequest, RecommendationResponse
from app.services import ArtifactService


app = FastAPI(
    title="SecondLifeIQ",
    version="0.1.0",
    description="Battery lifecycle intelligence with verified historical profile retrieval",
)
service = ArtifactService(Path("artifacts/unsupervised"))


@app.get("/health")
def health() -> dict[str, object]:
    return service.health()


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


def unavailable(feature: str) -> JSONResponse:
    return JSONResponse(
        status_code=501,
        content={
            "status": "not_available",
            "feature": feature,
            "reason": "The local dataset has no verified measured capacity or degradation target.",
        },
    )


@app.post("/battery/predict-capacity")
def predict_capacity() -> JSONResponse:
    return unavailable("capacity-regression")


@app.post("/battery/forecast")
def forecast_capacity() -> JSONResponse:
    return unavailable("capacity-time-series-forecasting")


@app.post("/battery/classify-risk")
def classify_risk() -> JSONResponse:
    return unavailable("future-degradation-classification")
