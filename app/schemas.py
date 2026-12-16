from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


# Pydantic validates request shape before a model or business service is called.
# Field constraints prevent negative duration, empty histories, and unsafe horizon sizes.
class CapacityPredictionRequest(BaseModel):
    cycle_index: int = Field(ge=1)
    ambient_temperature_c: float
    discharge_duration_s: float = Field(gt=0)
    discharge_voltage_mean_v: float
    discharge_voltage_min_v: float
    discharge_voltage_max_v: float
    discharge_voltage_end_v: float
    discharge_current_mean_a: float = Field(gt=0)
    discharge_temperature_mean_c: float
    discharge_temperature_max_c: float
    discharge_temperature_end_c: float

    model_config = {"allow_inf_nan": False}


class CapacityHistoryRequest(BaseModel):
    capacity_history_ah: list[float] = Field(min_length=6, max_length=1000)
    first_cycle_index: int = Field(default=1, ge=1)

    model_config = {"allow_inf_nan": False}


class CapacityForecastRequest(CapacityHistoryRequest):
    horizon: int = Field(default=5, ge=1, le=100)


class RecommendationRequest(BaseModel):
    profile: dict[str, float] = Field(
        description="Observed cycle operating-profile fields"
    )
    top_k: int = Field(default=5, ge=1, le=20)


class RecommendationResponse(BaseModel):
    model_version: str
    method: str
    disclaimer: str
    results: list[dict[str, Any]]
