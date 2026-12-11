from __future__ import annotations

from pathlib import Path

import pandas as pd

from secondlifeiq.models.recommendation import retrieve_similar_profiles


FEATURE_COLUMNS = [
    "episode_duration_s",
    "observed_row_count",
    "charge_row_count",
    "rest_row_count",
    "discharge_row_count",
    "charger_voltage_v_mean",
    "battery_temperature_c_mean",
    "battery_temperature_c_std",
    "load_voltage_v_mean",
    "load_current_a_mean",
    "mosfet_temperature_c_mean",
    "resistor_temperature_c_mean",
]


class ArtifactService:
    def __version__(self) -> str:
        return "phase4-cosine-v1"

    def __init__(self, artifact_dir: Path) -> None:
        self.artifact_dir = artifact_dir
        self.profiles = (
            pd.read_csv(artifact_dir / "battery_profiles.csv")
            if (artifact_dir / "battery_profiles.csv").exists()
            else pd.DataFrame()
        )

    def health(self) -> dict[str, object]:
        return {
            "status": "ok",
            "profiles_loaded": len(self.profiles),
            "model_version": self.__version__(),
        }

    def recommend(self, candidate: dict[str, float], top_k: int) -> list[dict[str, object]]:
        if self.profiles.empty:
            raise FileNotFoundError("Historical battery profile artifact is unavailable")
        ranked = retrieve_similar_profiles(
            candidate,
            self.profiles,
            FEATURE_COLUMNS,
            top_k=top_k,
        )
        return ranked.to_dict(orient="records")
