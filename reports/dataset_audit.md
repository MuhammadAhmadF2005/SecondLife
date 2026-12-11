# SecondLifeIQ Dataset Audit

**Audit scope:** repository documentation, repository contents, the CS351 project brief, and all CSV files currently present in `data/raw/battery_alt_dataset/`.

**Audit date:** 2026-12-11

## Executive Summary

The repository contains one locally available accelerated battery-life dataset, supplied as 26 battery-pack CSV files. It does not contain a second, separately identifiable OSF dataset or NASA archive in a separate dataset area.

The CSVs contain high-frequency charge, rest, and discharge measurements for 26 battery packs. They do **not** contain an explicit diagnostic capacity column, remaining useful life label, state-of-health label, second-life reuse-suitability label, residential/commercial application label, or failure-severity label.

Therefore, clustering, dimensionality reduction, association analysis, and a limited historical-profile recommender are supportable. Measured-capacity regression, capacity forecasting, and future-degradation classification cannot be implemented truthfully until a verified capacity or degradation target is obtained or a documented capacity-estimation protocol is added.

## Repository and Documentation Inventory

### Available project files

- `CS351_Project_Statement_ML_Engineering (1).pdf` — course requirements.
- `docs/IMPLEMENTATION_PLAN.md` — intended project scope, phases, proposed architecture, and ML tasks.
- `.github/copilot-instructions.md` — repository-specific engineering instructions.
- `.gitignore` — present.
- `data/raw/battery_alt_dataset/LICENSE.txt` — MIT License.
- `data/raw/battery_alt_dataset/README.txt` — dataset overview and column documentation.
- Three subset-level README files.
- 26 CSV battery-pack files.

### Repository gaps

The following project documents proposed in `docs/IMPLEMENTATION_PLAN.md` were missing at audit time:

- `PROJECT_SPEC.md`
- `COURSE_REQUIREMENTS.md`
- `DECISIONS.md`
- `README.md` at repository root
- A `docs/` documentation area
- A `data/raw/`, `data/interim/`, or `data/processed/` separation
- A dependency manifest (`pyproject.toml` or `requirements.txt`)
- Source code or tests
- An ingestion or audit utility

Post-audit organization has since added `DECISIONS.md`, `README.md`, `docs/`, `data/raw/`, `pyproject.toml`, Phase 1 source code, and tests. The remaining specification documents should be completed as implementation proceeds.

The repository now includes a root `README.md`; `docs/IMPLEMENTATION_PLAN.md` remains the implementation brief.

### Dataset documentation gaps

- No NASA technical report or data dictionary beyond `data/raw/battery_alt_dataset/README.txt` is present.
- No separate OSF data archive, OSF README, paper, or data dictionary is present.
- The repository README cites publication placeholders with an empty DOI and URL.
- No cell or pack chemistry specification is included in the local documentation.
- No diagnostic capacity definition or capacity measurement is documented in the local CSV data.
- No explicit failure threshold or end-of-life label is included.
- No variable mapping is provided for the relationship between battery filename, pack number, cell population, and first/second life.

## Dataset Inventory

| Subset | Files | Rows | CSV size |
|---|---:|---:|---:|
| Regular batteries | 15 | 28,358,264 | 1,789,764,650 bytes |
| Recommissioned batteries | 8 | 18,051,060 | 1,155,689,147 bytes |
| Second-life batteries | 3 | 7,119,972 | 455,963,969 bytes |
| **Total** | **26** | **53,529,296** | **3,401,417,766 bytes** |

The repository also contains AppleDouble `__MACOSX` metadata. It contains no verified additional datasets and should be excluded from ingestion.

## Verified CSV Schema

Every inspected battery CSV has the same 10 column names:

| Column | Observed role from local documentation |
|---|---|
| `start_time` | Timestamp of the beginning of the cycle day |
| `time` | Continuous relative time in seconds from the beginning of the entire life cycle |
| `mode` | `-1` discharge, `0` rest, `1` charge |
| `voltage_charger` | Charger-side battery-pack voltage in volts |
| `temperature_battery` | Battery-cell electrode-surface temperature in degrees Celsius |
| `voltage_load` | Load-board battery-pack voltage in volts; present only during discharge |
| `current_load` | Discharge current in amperes; present only during discharge |
| `temperature_mosfet` | Load-board MOSFET temperature in degrees Celsius; present only during discharge |
| `temperature_resistor` | Load-board current-sense resistor temperature in degrees Celsius; present only during discharge |
| `mission_type` | `0` reference discharge at 2.5 A; `1` regular mission |

No column is named `capacity`, `SOC`, `SOH`, `RUL`, `cycle`, `EOL`, or `failure`.

## Measurements and Completeness

Across the 26 files:

- No exact duplicate rows were found.
- `start_time`, `time`, `mode`, `voltage_charger`, and `temperature_battery` have no missing values in the audited CSV rows.
- `voltage_load`, `current_load`, `temperature_mosfet`, `temperature_resistor`, and `mission_type` are missing in the non-discharge and rest/charge portions.
- The load/discharge fields are present on 7,362,015 rows, approximately 13.75% of all rows.
- The 46,167,281 remaining rows are outside discharge missions or do not have load-board measurements.

Subset missing-load percentages:

| Subset | Discharge/load rows | Missing load/mission fields |
|---|---:|---:|
| Regular | 3,439,335 | 87.87% |
| Recommissioned | 2,573,097 | 85.75% |
| Second life | 1,349,583 | 81.05% |

No missing values were found outside the five load-board columns.

## Mode and Mission Distribution

| Group | Charge rows | Rest rows | Discharge rows |
|---|---:|---:|---:|
| Regular | 13,510,750 | 11,408,179 | 3,439,335 |
| Recommissioned | 9,529,910 | 5,948,053 | 2,573,097 |
| Second life | 3,304,438 | 2,465,951 | 1,349,583 |
| **Total** | **26,345,098** | **19,822,183** | **7,362,015** |

`mode` is represented with inconsistent numeric text encodings in regular-battery files. The values `0`, `0.0`, `-1`, `-1.0`, `1`, and `1.0` must be normalized before ingestion.

The raw mission distribution is:

- Mission type `0`: 1,407,447 rows
- Mission type `1`: 5,954,568 rows
- Mission field blank: 46,167,281 rows

The exact counts per mission value are:

- `0.0`: recommissioned 522,227; regular 712,289; second life 172,931
- `1.0`: recommissioned 2,050,870; regular 2,727,046; second life 1,176,652

## Battery and Life-Stage Structure

### Regular batteries

15 CSVs correspond to constant or variable loading profiles.

The folder README distinguishes:

- Constant-current packs under nominal current levels.
- Variable-current packs with randomly selected segments of 40, 60, or 80 seconds.

This folder contains 15 packs. Per-file row counts range from 207,391 to 4,918,193. Unique `start_time` counts range from 5 to 74, except `battery21.csv`, whose slash-separated timestamp format was not parsed by the ISO timestamp parser used in the initial audit.

### Recommissioned batteries

Eight CSVs represent packs changed across two or three life stages. The README documents switches based on approximately 2.2 Ah or 2.0 Ah capacity levels.

The local CSV files do not include the actual capacity measurements or threshold values used for these switches.

Per-file row counts range from 1,139,972 to 3,285,619. The ISO timestamp parser found 16 to 44 unique start times per file.

### Second-life batteries

Three CSVs correspond to survivor-cell packs subjected to constant current in a second life:

- `battery13.csv`
- `battery36.csv`
- `battery54.csv`

The README provides the first-life packs for each second-life pack. These relationships are descriptive metadata, not capacity or reuse-outcome labels.

Per-file row counts range from 1,736,149 to 3,394,365. The ISO timestamp parser found 39 to 74 unique start times per file.

## Timestamp and Cycle Findings

Most files use a timestamp such as `2022-07-19 11:10:00`. At least `battery21.csv` uses `7/27/2022 21:12`.

This is a real schema normalization issue:

- Timestamp format is inconsistent across files.
- `time` is the relative seconds value described by the README as continuous for each pack.
- `start_time` appears to represent the beginning timestamp of a daily or approximately 24-hour logging cycle.
- `start_time` must be parsed with explicit format detection or normalization before grouping.

The initial audit found no exact duplicated rows. It did not identify repeated-row cycles as duplicates because the raw sequence is expected to contain repeated timestamps and repeated physical measurements.

## Missing Diagnostic Measurements

The data does not contain a measured diagnostic capacity trajectory. Consequently:

- State of Health cannot be calculated from the CSV alone with a locally documented reference capacity.
- Capacity retention cannot be extracted as an observed label.
- The future capacity-loss classification described in the project plan cannot be computed truthfully.
- Remaining useful life cannot be defined from an explicit failure capacity or end-of-life capacity.
- The README's 2.2 Ah and 2.0 Ah statements describe loading switches in recommissioned packs, but are not present as per-cycle capacity observations.

Before introducing capacity-derived features or targets, obtain or document a measurement convention with the required provenance. Coulomb counting of arbitrary mission current is not equivalent to a diagnostic capacity measurement and must be kept separate.

## Support Assessment for the Seven Required ML Tasks

| Task | Support status | Evidence and limitations |
|---|---|---|
| Regression | Not supported as specified | No measured capacity or SOH target |
| Classification | Not supported as specified | No future capacity-loss outcome or explicit degradation-risk label |
| Time-series forecasting | Not supportable for capacity | No capacity diagnostic series; only electrical/thermal/time-series telemetry |
| Clustering | Supported | 26 battery profiles and high-frequency cycle data support operating/aging-pattern discovery |
| Dimensionality reduction | Supported | Verified numerical cycle and battery features can support PCA |
| Association rule mining | Supported with constraints | Operating modes and discretized cycle features can be mined, but rules are observational |
| Recommendation | Limited support | Historical profile retrieval is feasible; suitability/safety recommendations are not |

## Methodological Risks

### Data leakage

- Random row-level train/test splits would mix recordings from the same battery pack, life stage, and logging cycle across splits.
- A capacity target derived from future discharge data would leak if future measurements or future summary statistics enter the input row.
- Relative time, elapsed life, or current capacity summaries must not contain later-cycle values in a forward-looking prediction.
- Preprocessing fit statistics must be calculated only on training batteries or within the training portion of chronological folds.

### Small sample size

The dataset has many observations but only 26 battery packs. Battery-level evaluation is the only defensible generalization estimate:

- 15 regular packs.
- 8 recommissioned packs.
- 3 second-life packs.

A second-life recommender or reuse analysis has only three second-life packs and no observed application outcomes. It is a historical similarity demonstration, not evidence that a candidate battery is safe or suitable for reuse.

### Protocol incompatibility

The three folders cannot be blindly merged into one supervised task:

- Regular packs maintain constant or variable loading ranges.
- Recommissioned packs change current levels across life stages.
- Second-life packs reuse surviving cells and are explicitly separate second-life histories.

The regular and second-life folders have the same raw column schema, but schema compatibility does not establish equivalent measurement protocols or comparable degradation baselines.

No separate OSF data were available for a NASA-versus-OSF compatibility audit.

### Missing cycle and diagnostic boundaries

The raw files have repeated observations but no explicit cycle ID or diagnostic measurement flag. `start_time` can provide a candidate episode boundary, but timestamp normalization and continuity checks are required. `time` is a continuous lifecycle-relative sequence, not evidence of equal-length cycles.

### Label fabrication risk

The project must not:

- Invent capacity values.
- Invent SOH values.
- Invent second-life suitability labels.
- Invent residential or commercial application labels.
- Present an arbitrary 5% degradation threshold as a safety standard.
- Treat the 2.5 A reference mission as an availability signal for capacity unless capacity is actually computed under a documented protocol.

## Proposed Data Architecture

Keep raw and modeled data strictly separate:

```text
data/
  raw/
    battery_alt_dataset/
      regular_alt_batteries/
      recommissioned_batteries/
      second_life_batteries/
  interim/
  processed/
reports/
  dataset_audit.md
```

Use separate source and subset adapters:

- `NasaAcceleratedLifeAdapter` or a neutral `AcceleratedLifeAdapter`
- `RegularBatteryAdapter`
- `RecommissionedBatteryAdapter`
- `SecondLifeBatteryAdapter`

If a distinct OSF source is later supplied, it should receive a separate adapter and should not be merged until schema and protocol verification is complete.

## Proposed Logical Tables

### `raw_measurements`

One row per raw observation:

- `source_dataset`
- `battery_id`
- `subset`
- `start_time_normalized`
- `relative_time_s`
- `mode`
- `voltage_charger_v`
- `temperature_battery_c`
- `voltage_load_v`
- `current_load_a`
- `temperature_mosfet_c`
- `temperature_resistor_c`
- `mission_type`

The names of the normalized fields are implementation proposals. They must not replace or imply different units than those documented by the source.

### `battery_profile`

One row per battery pack:

- `battery_id`
- `subset`
- `life_stage`
- `source_path`
- `observed_row_count`
- `relative_time_min_s`
- `relative_time_max_s`
- `normalized_start_time_count`

Second-life source packs should be stored as provenance metadata, not used as a treatment outcome or suitability label.

### `cycle_episode`

Candidate grouping key: normalized `start_time`, partitioned by `battery_id`.

One row per episode with only verified features:

- episode start/end timestamps
- number of rows
- charge/rest/discharge durations
- mean and standard deviation for charger voltage
- mean, minimum, maximum, and standard deviation for battery temperature
- discharge voltage summary
- discharge current summary
- discharge energy or charge proxies only if separately labeled and documented
- MOSFET and resistor temperature summaries during discharge
- mission type counts
- current loading profile category from source README metadata

Do not add `capacity`, `SOH`, or `RUL` to this table until a measured or documented target exists.

## Feature Extraction Strategy

1. Preserve raw files unchanged.
2. Normalize timestamps.
3. Normalize `mode` values to a single integer representation.
4. Partition every measurement and rolling operation by `battery_id`.
5. Group observations using normalized `start_time` as a candidate episode key.
6. Validate that episodes do not overlap and that `relative_time` is monotonically increasing within each battery.
7. Split high-frequency rows into charge, rest, and discharge segments.
8. Extract discharge episode summaries and operating statistics.
9. Extract per-battery life-position features using relative time, not by assuming that every timestamp represents an equal-duration cycle.
10. Use rolling and lag windows only within one battery and only from earlier observations.
11. Keep a Coulomb-count or integral proxy separate from measured capacity and document it as a proxy if added later.
12. Fit preprocessors only on training batteries or training folds.

## Validation and Splitting

Use battery-level validation to prevent observations from the same pack appearing in both training and test data.

- Use grouped holdout for the 26-pack dataset.
- Use `GroupKFold` where each subset and life stage has enough represented packs.
- Use chronological, battery-forward holdout when any capacity trajectory is later supplied.
- Report sample size per fold and prohibit folds that contain only one life-stage category if the category is not a valid comparison.
- Test second-life retrieval with a leave-one-battery-out style evaluation if at all useful, while reporting the three-pack limitation.

## Proposed Implementation Decisions for Review

1. Do not start supervised capacity modeling in Phase 1.
2. Implement data normalization and cycle-feature extraction before model training.
3. Support clustering, PCA, and association mining only after feature extraction is tested.
4. Implement recommendation as content-based historical episode retrieval. Do not call it reuse certification.
5. Do not claim residential or commercial suitability.
6. Do not merge the three subsets until the modeling question and compatibility are justified.
7. If a distinct OSF dataset is supplied later, create a separate ingestion adapter and compare units and protocols before sharing features.
8. Add measured capacity, SOH, or RUL from a documented source before implementing the corresponding ML tasks.
9. Create missing project and data documentation before application implementation:
   - `PROJECT_SPEC.md`
   - `COURSE_REQUIREMENTS.md`
   - `DECISIONS.md`
   - `README.md`
   - `data/README.md`
   - dependency manifest

## Dependencies Implicated by the Audit

No application dependencies are installed or defined. The audit found no dependency manifest. Phase 1 may require:

- Python 3.11
- `pandas` for CSV ingestion
- `numpy` for numerical summaries
- `pytest` for transformation tests
- `pydantic` or an equivalent schema mechanism, later

If later implementation reaches the corresponding tasks, the project plan additionally anticipates:

- `scikit-learn`
- `xgboost`
- `mlxtend`
- `FastAPI`
- `Prefect`
- `MLflow`
- `Pandera`
- `DeepChecks` or an equivalent
- `Docker`

No package versions or lockfile should be chosen until the implementation phase begins and compatibility is verified.
