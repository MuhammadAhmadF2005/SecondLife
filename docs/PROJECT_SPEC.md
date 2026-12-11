# SecondLifeIQ Project Specification

## Domain

Earth & Environmental Intelligence.

## Problem

SecondLifeIQ studies lithium-ion battery lifecycle telemetry and provides descriptive aging-pattern and historical-profile intelligence.

## Supported current scope

- Cycle-level electrical and thermal feature extraction
- Clustering and PCA
- Association-rule discovery
- Historical battery-profile retrieval
- FastAPI inference and health endpoints
- Prefect-oriented feature workflow
- Automated tests and containerization

## Blocked supervised scope

Measured capacity, SOH, RUL, future-degradation-risk labels, and capacity forecast targets are not present in the local dataset. These tasks remain blocked until a documented verified target is supplied.

## Safety boundary

The system does not certify battery reuse, suitability, safety, or residential/commercial deployment. Recommendations are historical similarity results only.
