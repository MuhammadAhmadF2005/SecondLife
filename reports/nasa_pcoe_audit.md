# NASA PCoE Battery Dataset Audit

**Audit date:** 2026-12-15  
**Scope:** Four NASA PCoE MATLAB files, the official NASA dataset record, and the pinned public-file mirror used to retrieve the raw files.

## Provenance and source separation

The official [NASA Li-ion Battery Aging Datasets record](https://data.nasa.gov/dataset/li-ion-battery-aging-datasets) describes a PCoE run-to-failure dataset and states that cells ran until a 30% capacity fade from 2 Ah to 1.4 Ah. Its current catalog page has no downloadable resource attached. The four MATLAB files used here were retrieved from the pinned [public copy of BatteryAgingARC-FY08Q4](https://github.com/dhruvdwivedi1000/1.-BatteryAgingARC-FY08Q4/tree/c9307e1986513e9bf0e26fd593aaf77ec255918e/Raw%20Data). Its README documents four cells, discharge-cycle `Capacity` values in Ah, and the cycle telemetry fields used below.

The mirror has no separate repository license and no NASA-issued file checksums were available for comparison. The download utility pins its source revision and verifies SHA-256 values for the exact downloaded files; this establishes reproducibility against that mirror revision, not an independent comparison with an original NASA archive. The raw `.mat` files remain under the Git-ignored `data/raw/nasa_pcoe/` directory and are not redistributed by this repository.

The NASA adapter and models are separate from `data/raw/battery_alt_dataset/`. The 26 local pack CSVs are not joined to, or used to label, these four NASA cell histories.

## Observed data

The NASA records contain a MATLAB `cycle` structure. Discharge entries provide measured `Capacity` (Ah), measured current, voltage, temperature, time, and ambient temperature. The adapter creates one feature row per discharge and preserves the source battery ID.

| Cell | Discharge checkpoints | Measured capacity range (Ah) | Final capacity (Ah) |
|---|---:|---:|---:|
| B0005 | 168 | 1.2875–1.8565 | 1.3251 |
| B0006 | 168 | 1.1538–2.0353 | 1.1857 |
| B0007 | 168 | 1.4005–1.8911 | 1.4325 |
| B0018 | 132 | 1.3411–1.8550 | 1.3411 |
| **Total** | **636** | | |

The four cells do not share an identical discharge cutoff voltage; the NASA documentation describes variable voltage thresholds. Predictions are therefore scoped to these NASA lab records and should not be transferred to the unrelated local packs or other battery protocols.

SOH is calculated as `measured_capacity_ah / 2.0 Ah * 100`. The 1.4 Ah end-of-life value is NASA's experimental 70%-of-rated-capacity cutoff, not a reuse-suitability or safety threshold. B0007 did not cross that cutoff in its recorded history, so it is right-censored for EOL-based RUL evaluation.

## Model definitions and validation

### Capacity and SOH

The target is NASA's measured discharge `Capacity`; it is not reconstructed by integrating current. Features summarize the completed discharge and include checkpoint number, ambient temperature, duration, voltage, current, and temperature. A grouped leave-one-battery-out evaluation selected linear regression:

| Model | MAE (Ah) | RMSE (Ah) | R² |
|---|---:|---:|---:|
| Training-fold mean baseline | 0.1736 | 0.2017 | -0.0315 |
| Linear regression | **0.0086** | **0.0103** | **0.9973** |
| Random forest | 0.0381 | 0.0493 | 0.9384 |

These are four held-out-cell folds from one laboratory dataset. They are not a claim of accuracy on a fielded battery, another cell model, or a different test protocol.

The inference API also rejects measurement inputs outside the training feature ranges and estimates outside the measured training target range, rather than extrapolating a capacity result beyond observed support.

### Capacity forecasting and RUL

Capacity forecasting was evaluated on each cell's final chronological 20%, using only measurements available before each forecast origin. For a five-checkpoint horizon, persistence performed better than least-squares trend extrapolation:

| Baseline | MAE (Ah) | RMSE (Ah) | Holdout forecasts |
|---|---:|---:|---:|
| Persistence | **0.0232** | **0.0260** | 109 |
| Linear trend | 0.0275 | 0.0346 | 109 |

The API therefore selects persistence for future-capacity values and reports linear trend as a sensitivity trajectory. RUL is a separate, unvalidated projection from the recent measured-capacity slope to 1.4 Ah; it must not be interpreted as a dependable service-life guarantee.

### Future-capacity-loss risk

The training label is positive when capacity decreases by more than 5% between a checkpoint and the fifth subsequent discharge. Features use only current and earlier capacity history. Leave-one-battery-out validation produced 11 positive labels among 596 examples:

- Precision: 0.121
- Recall: 0.636
- F1: 0.203
- PR-AUC: 0.253

The positive class is scarce and precision is low. The endpoint exposes the validation warning and its probability is experimental, not calibrated for decisions.

## Unsupported outcomes

Neither source contains verified reuse-application outcomes, safety incidents, cell-balance assessments, internal resistance acceptance criteria, or manufacturer-specific reuse criteria. The system does not predict reuse suitability or safety. Similarity scores and the NASA EOL cutoff are not substitutes for those measurements or an engineering inspection.

## Reproduction

```powershell
python scripts/download_nasa_pcoe.py
$env:PYTHONPATH="src"
python scripts/train_nasa_models.py
```

The generated models and raw dataset stay in Git-ignored directories. `artifacts/supervised/training_manifest.json` records the feature set, validation method, and evaluation metrics used by the running API.
