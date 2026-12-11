from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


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
