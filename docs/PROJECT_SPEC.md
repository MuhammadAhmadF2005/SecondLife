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
- Experimental capacity and SOH estimates from a separate NASA PCoE cell dataset
- Capacity trend forecasting, experimental RUL, and a future-capacity-loss risk classifier
- FastAPI inference and health endpoints
- React and TypeScript dashboard for datasets, descriptive analysis, estimates, and historical comparisons
- Read-only API endpoints for generated local-pack and NASA PCoE artifacts, with the sources kept separate
- Prefect-oriented feature workflow
- Automated tests and containerization

## Dataset-specific limitations

The local 26-pack dataset still has no measured capacity, SOH, RUL, or future-degradation-risk labels and remains descriptive only. Supervised estimates use the separately ingested NASA PCoE dataset: four cells and 636 measured discharge-capacity checkpoints under one lab protocol. The NASA-model evaluation and its limitations are recorded in [reports/nasa_pcoe_audit.md](../reports/nasa_pcoe_audit.md).

## Safety boundary

The system does not estimate or certify battery reuse suitability, safety, or residential/commercial deployment. NASA's 1.4 Ah end-of-life cutoff is specific to that experiment; it is not a second-life decision threshold. Historical recommendations remain similarity results only.
