# Part A: Data and Project Foundation

## Member placeholder

A

## Responsibility

- Explain the project problem, domain, and intended scope.
- Present the local 26-pack telemetry dataset and its schema.
- Describe the NASA PCoE dataset as a separate source.
- Explain dataset auditing, provenance, raw-data preservation, and source separation.
- Describe cycle segmentation, timestamp normalization, missing-value handling,
  discharge-only summaries, and battery-safe lag/rolling features.
- Demonstrate the data and feature workflow with [reports/dataset_audit.md](../reports/dataset_audit.md),
  [reports/nasa_pcoe_audit.md](../reports/nasa_pcoe_audit.md), and [feat.md](../feat.md).

## Key limitations

- The local pack data contains telemetry but no measured capacity, SOH, RUL,
  reuse, or safety labels.
- Local and NASA records must not be merged.
- The implementation does not claim that pack measurements are laboratory
  measured capacity.
