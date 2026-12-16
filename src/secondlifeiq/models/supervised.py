from __future__ import annotations

import json
from math import ceil
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
)
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from secondlifeiq.data.nasa_pcoe import END_OF_LIFE_CAPACITY_AH, RATED_CAPACITY_AH

CAPACITY_FEATURE_COLUMNS = [
    "cycle_index",
    "ambient_temperature_c",
    "discharge_duration_s",
    "discharge_voltage_mean_v",
    "discharge_voltage_min_v",
    "discharge_voltage_max_v",
    "discharge_voltage_end_v",
    "discharge_current_mean_a",
    "discharge_temperature_mean_c",
    "discharge_temperature_max_c",
    "discharge_temperature_end_c",
]
RISK_FEATURE_COLUMNS = [
    "cycle_index",
    "capacity_current_ah",
    "soh_current_pct",
    "slope_5_ah_per_checkpoint",
    "recent_loss_5_pct",
]
RISK_HORIZON = 5
RISK_LOSS_THRESHOLD = 0.05
MIN_HISTORY = 6


def capacity_history_features(
    capacity_history_ah: list[float],
    *,
    cycle_index: int,
) -> dict[str, float]:
    """Create risk features from current and earlier capacity checkpoints only."""
    history = np.asarray(capacity_history_ah, dtype=float)
    if history.size < MIN_HISTORY:
        raise ValueError(f"At least {MIN_HISTORY} measured capacities are required")
    if not np.isfinite(history).all() or np.any(history <= 0):
        raise ValueError("Capacity history must contain finite positive measurements")
    if cycle_index < 1:
        raise ValueError("cycle_index must be positive")

    recent = history[-MIN_HISTORY:]
    slope = float(np.polyfit(np.arange(recent.size), recent, 1)[0])
    recent_loss = float((recent[0] - recent[-1]) / recent[0] * 100.0)
    current = float(history[-1])
    return {
        "cycle_index": float(cycle_index),
        "capacity_current_ah": current,
        "soh_current_pct": current / RATED_CAPACITY_AH * 100.0,
        "slope_5_ah_per_checkpoint": slope,
        "recent_loss_5_pct": recent_loss,
    }


def build_future_risk_examples(
    cycles: pd.DataFrame,
    *,
    horizon: int = RISK_HORIZON,
    loss_threshold: float = RISK_LOSS_THRESHOLD,
) -> tuple[pd.DataFrame, pd.Series, pd.Series]:
    """Label future capacity loss without including future values in features."""
    # The label looks ahead five checkpoints, but every feature uses only the
    # current and earlier history. This prevents the target from leaking backward.
    if horizon < 1:
        raise ValueError("horizon must be positive")
    if not 0 < loss_threshold < 1:
        raise ValueError("loss_threshold must be between zero and one")

    feature_rows: list[dict[str, float]] = []
    labels: list[int] = []
    batteries: list[str] = []
    for battery_id, group in cycles.groupby("battery_id", sort=True):
        ordered = group.sort_values("cycle_index")
        capacities = ordered["measured_capacity_ah"].to_numpy(dtype=float)
        cycle_indices = ordered["cycle_index"].to_numpy(dtype=int)
        for index in range(MIN_HISTORY - 1, len(capacities) - horizon):
            current = float(capacities[index])
            future = float(capacities[index + horizon])
            history = capacities[: index + 1].tolist()
            feature_rows.append(
                capacity_history_features(
                    history,
                    cycle_index=int(cycle_indices[index]),
                )
            )
            labels.append(int((current - future) / current > loss_threshold))
            batteries.append(str(battery_id))

    if not feature_rows:
        raise ValueError("Not enough measured checkpoints to create risk labels")
    return (
        pd.DataFrame.from_records(feature_rows, columns=RISK_FEATURE_COLUMNS),
        pd.Series(labels, name="elevated_risk", dtype=int),
        pd.Series(batteries, name="battery_id", dtype=str),
    )


def forecast_capacity_history(
    capacity_history_ah: list[float],
    *,
    horizon: int = 5,
    eol_capacity_ah: float = END_OF_LIFE_CAPACITY_AH,
    method: str = "persistence",
) -> dict[str, Any]:
    """Forecast capacity and estimate checkpoints to the NASA experimental EOL."""
    history = np.asarray(capacity_history_ah, dtype=float)
    if history.size < 2:
        raise ValueError("At least two measured capacities are required")
    if not np.isfinite(history).all() or np.any(history <= 0):
        raise ValueError("Capacity history must contain finite positive measurements")
    if horizon < 1:
        raise ValueError("horizon must be positive")
    if eol_capacity_ah <= 0:
        raise ValueError("eol_capacity_ah must be positive")
    if method not in {"persistence", "linear_trend"}:
        raise ValueError(f"Unknown forecast method: {method}")

    recent = history[-10:]
    x_values = np.arange(recent.size, dtype=float)
    slope, intercept = np.polyfit(x_values, recent, 1)
    trend_forecast = [
        max(0.0, float(intercept + slope * (recent.size - 1 + step)))
        for step in range(1, horizon + 1)
    ]
    forecast = (
        trend_forecast
        if method == "linear_trend"
        else [float(history[-1])] * horizon
    )
    current_capacity = float(history[-1])
    if current_capacity <= eol_capacity_ah:
        rul_checkpoints: int | None = 0
    elif slope < 0:
        rul_checkpoints = max(0, ceil((current_capacity - eol_capacity_ah) / -float(slope)))
    else:
        rul_checkpoints = None

    return {
        "forecast_capacity_ah": forecast,
        "trend_sensitivity_forecast_ah": trend_forecast,
        "forecast_method": method,
        "trend_ah_per_checkpoint": float(slope),
        "end_of_life_capacity_ah": float(eol_capacity_ah),
        "rul_checkpoints": rul_checkpoints,
        "rul_status": "threshold_reached"
        if rul_checkpoints == 0
        else "projected"
        if rul_checkpoints is not None
        else "not_projectable_from_non_declining_trend",
    }


def evaluate_trend_forecast(
    cycles: pd.DataFrame,
    *,
    horizon: int = 5,
) -> dict[str, float | int]:
    """Evaluate the trend baseline chronologically within each held-out tail."""
    # The chronological tail supplies only earlier data at each origin. Persistence
    # and trend forecasts are compared on the same future capacity targets.
    actual_values: list[float] = []
    projected_values: list[float] = []
    persistence_values: list[float] = []
    for _, group in cycles.groupby("battery_id", sort=True):
        capacities = group.sort_values("cycle_index")["measured_capacity_ah"].to_numpy(
            dtype=float
        )
        cutoff = int(len(capacities) * 0.8)
        for index in range(max(cutoff, 1), len(capacities) - horizon):
            history = capacities[: index + 1]
            if history.size < 2:
                continue
            forecast = forecast_capacity_history(
                history.tolist(),
                horizon=horizon,
                method="linear_trend",
            )
            actual_values.append(float(capacities[index + horizon]))
            projected_values.append(float(forecast["forecast_capacity_ah"][-1]))
            persistence_values.append(float(history[-1]))

    if not actual_values:
        raise ValueError("Not enough chronological holdout data to evaluate forecasting")
    actual = np.asarray(actual_values)
    trend = np.asarray(projected_values)
    persistence = np.asarray(persistence_values)
    return {
        "horizon_checkpoints": horizon,
        "holdout_observations": len(actual_values),
        "trend_mae_ah": float(mean_absolute_error(actual, trend)),
        "trend_rmse_ah": float(np.sqrt(mean_squared_error(actual, trend))),
        "persistence_mae_ah": float(mean_absolute_error(actual, persistence)),
        "persistence_rmse_ah": float(np.sqrt(mean_squared_error(actual, persistence))),
    }


def _regression_metrics(actual: np.ndarray, predicted: np.ndarray) -> dict[str, float]:
    return {
        "mae_ah": float(mean_absolute_error(actual, predicted)),
        "rmse_ah": float(np.sqrt(mean_squared_error(actual, predicted))),
        "r2": float(r2_score(actual, predicted)),
    }


def train_nasa_models(data_dir: Path, output_dir: Path) -> dict[str, Any]:
    """Train and validate capacity and future-risk models on NASA cells only."""
    # Baseline, linear, and forest candidates use identical NASA features and folds.
    # This makes model comparison fair while GroupKFold prevents whole-cell leakage.
    from secondlifeiq.data.nasa_pcoe import load_nasa_dataset

    cycles = load_nasa_dataset(data_dir)
    battery_ids = sorted(cycles["battery_id"].unique().tolist())
    if len(battery_ids) < 3:
        raise ValueError("At least three NASA batteries are required for grouped validation")

    features = cycles[CAPACITY_FEATURE_COLUMNS]
    target = cycles["measured_capacity_ah"].to_numpy(dtype=float)
    groups = cycles["battery_id"].to_numpy()
    cv = GroupKFold(n_splits=len(battery_ids))
    # Imputation is inside each sklearn pipeline, so test-fold missing values are
    # never used to fit the training median.
    candidates = {
        "mean_baseline": make_pipeline(
            SimpleImputer(strategy="median"),
            DummyRegressor(strategy="mean"),
        ),
        "linear_regression": make_pipeline(
            SimpleImputer(strategy="median"),
            LinearRegression(),
        ),
        "random_forest": make_pipeline(
            SimpleImputer(strategy="median"),
            RandomForestRegressor(
                n_estimators=300,
                min_samples_leaf=4,
                random_state=42,
                n_jobs=-1,
            ),
        ),
    }
    capacity_validation: dict[str, dict[str, float]] = {}
    for name, model in candidates.items():
        predicted = cross_val_predict(model, features, target, groups=groups, cv=cv)
        capacity_validation[name] = _regression_metrics(target, predicted)
    selected_name = min(
        capacity_validation,
        key=lambda name: capacity_validation[name]["mae_ah"],
    )
    # Selection is lowest grouped MAE, but the chosen result is still only a
    # four-cell NASA laboratory experiment; it is not an external benchmark.
    capacity_model = candidates[selected_name].fit(features, target)

    risk_features, risk_target, risk_groups = build_future_risk_examples(cycles)
    if risk_target.nunique() != 2:
        raise ValueError("NASA data does not contain both future-risk classes")
    risk_cv = GroupKFold(n_splits=risk_groups.nunique())
    risk_model = make_pipeline(
        SimpleImputer(strategy="median"),
        StandardScaler(),
        LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42),
    )
    risk_predictions = cross_val_predict(
        risk_model,
        risk_features,
        risk_target,
        groups=risk_groups,
        cv=risk_cv,
        method="predict",
    )
    risk_probabilities = cross_val_predict(
        risk_model,
        risk_features,
        risk_target,
        groups=risk_groups,
        cv=risk_cv,
        method="predict_proba",
    )[:, 1]
    risk_validation = {
        "precision": float(precision_score(risk_target, risk_predictions, zero_division=0)),
        "recall": float(recall_score(risk_target, risk_predictions, zero_division=0)),
        "f1": float(f1_score(risk_target, risk_predictions, zero_division=0)),
        "pr_auc": float(average_precision_score(risk_target, risk_probabilities)),
        "positive_labels": int(risk_target.sum()),
        "observations": len(risk_target),
        "battery_groups": int(risk_groups.nunique()),
        "label": (
            "Measured capacity decreases by more than 5% from the current "
            "checkpoint to the checkpoint five discharges later"
        ),
        "validation_warning": (
            "Very few positive labels; probability estimates are experimental"
            if int(risk_target.sum()) < 20
            else "Only four battery groups; estimates are experimental"
        ),
    }
    risk_model.fit(risk_features, risk_target)

    forecast_validation = evaluate_trend_forecast(cycles)
    forecast_method = (
        "linear_trend"
        if forecast_validation["trend_mae_ah"]
        <= forecast_validation["persistence_mae_ah"]
        else "persistence"
    )
    sample_rows = cycles.loc[
        (cycles["battery_id"] == "B0005") & (cycles["cycle_index"] == 40),
        CAPACITY_FEATURE_COLUMNS,
    ]
    if sample_rows.empty:
        raise ValueError("NASA B0005 discharge checkpoint 40 is required for the UI example")
    sample_input = {
        column: (
            int(sample_rows.iloc[0][column])
            if column == "cycle_index"
            else float(sample_rows.iloc[0][column])
        )
        for column in CAPACITY_FEATURE_COLUMNS
    }
    manifest: dict[str, Any] = {
        "source": "NASA Ames PCoE Li-ion Battery Aging Dataset",
        "battery_ids": battery_ids,
        "capacity_observations": len(cycles),
        "rated_capacity_ah": RATED_CAPACITY_AH,
        "end_of_life_capacity_ah": END_OF_LIFE_CAPACITY_AH,
        "capacity_model": selected_name,
        "capacity_features": CAPACITY_FEATURE_COLUMNS,
        "capacity_feature_ranges": {
            column: {
                "min": float(cycles[column].min()),
                "max": float(cycles[column].max()),
            }
            for column in CAPACITY_FEATURE_COLUMNS
        },
        "capacity_target_range_ah": {
            "min": float(cycles["measured_capacity_ah"].min()),
            "max": float(cycles["measured_capacity_ah"].max()),
        },
        "input_example": sample_input,
        "capacity_model_parameters": {
            "imputer_strategy": "median",
            "fit_intercept": True,
        },
        "capacity_grouped_validation": capacity_validation,
        "risk_horizon_checkpoints": RISK_HORIZON,
        "risk_loss_threshold_pct": RISK_LOSS_THRESHOLD * 100.0,
        "risk_features": RISK_FEATURE_COLUMNS,
        "risk_feature_ranges": {
            column: {
                "min": float(risk_features[column].min()),
                "max": float(risk_features[column].max()),
            }
            for column in RISK_FEATURE_COLUMNS
        },
        "risk_model_parameters": {
            "class_weight": "balanced",
            "max_iter": 1000,
            "random_state": 42,
        },
        "risk_grouped_validation": risk_validation,
        "forecast_method": forecast_method,
        "forecast_chronological_validation": forecast_validation,
        "validation_strategy": "Leave-one-battery-out for regression and classification",
        "limitations": [
            "Only four cells under one laboratory protocol; performance may not generalize to other cells or operating conditions.",
            "SOH is measured capacity divided by the dataset's 2 Ah rated capacity.",
            "RUL uses a linear trend over recent measured diagnostic capacities and NASA's 1.4 Ah experimental EOL threshold.",
            "The risk label is scarce and is not a safety threshold.",
            "No reuse-suitability or safety labels are present.",
        ],
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    joblib.dump(capacity_model, output_dir / "capacity_model.joblib")
    joblib.dump(risk_model, output_dir / "risk_model.joblib")
    with (output_dir / "training_manifest.json").open("w", encoding="utf-8") as file:
        json.dump(manifest, file, indent=2)
    return manifest
