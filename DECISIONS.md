# SecondLifeIQ Implementation Decisions

## Dataset decisions

1. The 26 local CSV files and NASA PCoE MATLAB cell files are separate sources with separate adapters.
2. NASA PCoE measured capacities are used only with features extracted from NASA PCoE discharge records.
3. NASA, OSF, and local pack data are never merged without a separate measurement-compatibility audit.
4. Raw source files remain unchanged.
5. Local-pack identifiers are the CSV filename stems; NASA cell identifiers are MATLAB filename stems.
6. `subset` identifies regular, recommissioned, or second-life provenance for local packs only.
7. AppleDouble `__MACOSX` files are ignored.

## Timestamp and cycle decisions

1. Support both observed timestamp formats:
   - `YYYY-MM-DD HH:MM:SS`
   - `M/D/YYYY H:MM`
2. Use normalized `start_time` as the candidate cycle key.
3. Partition cycle segmentation and sorting by `battery_id`.
4. Sort by continuous relative `time` within each battery.
5. Reject missing relative-time values and do not silently interpolate them.
6. Treat `time` as relative lifecycle seconds, not as an equal-length cycle clock.
7. Do not interpret every episode as a diagnostic capacity measurement.

## Missing-value decisions

1. Preserve missing load-board and mission fields rather than fill them with zero.
2. Remove exact duplicate rows.
3. Validate required raw columns and raise a clear error if they are absent.
4. Normalize `mode` to integer `-1`, `0`, or `1`.
5. Invalid or unrecognized mode values remain missing rather than being guessed.

## Feature decisions

1. Phase 1 produces cycle-level operating summaries only.
2. `mission_type` is retained as row counts by type; it is not converted into a label.
3. Discharge-only features use only rows where `mode == -1`.
4. Rolling and lag features are always battery-partitioned.
5. Rolling features use shifted values to avoid using the current episode.
6. No capacity or SOH target is fabricated.
7. No Coulomb-counted capacity is labeled as measured capacity.

## Validation decisions

1. Unit tests use small synthetic data.
2. Full-dataset processing is not required for ordinary test runs.
3. Feature tests must detect battery-boundary leakage.
4. Timestamp and mode normalization tests cover observed format variants.
5. Feature extraction tests must ensure missing load fields remain missing.

## Future modeling decisions

1. NASA rated capacity is 2 Ah; SOH is measured/predicted capacity divided by this reference.
2. NASA experimental end-of-life is 1.4 Ah; this is not a second-life safety threshold.
3. Future-risk labels use future measured capacity only: more than 5% loss at the fifth subsequent discharge.
4. Capacity and risk models use leave-one-battery-out validation; forecasting is evaluated chronologically.
5. Current risk labels are sparse and predictions remain experimental.
6. RUL is a recent-capacity-trend projection to the NASA experiment's EOL cutoff.
7. Clustering and PCA use standardized cycle/battery features.
8. Association rules are descriptive and not causal.
9. Recommendation is historical profile retrieval, not reuse certification.

## Phase 4 decisions

1. K-Means uses three clusters by default.
2. PCA is fitted after median imputation and standardization.
3. Cluster quality reports silhouette and Davies-Bouldin metrics only; they do not establish a true operating class.
4. Association rules use observed `discharge_row_count`, `load_current_a_mean`, and `battery_temperature_c_mean`.
5. Rules are descriptive; support, confidence, and lift do not imply causation.
6. Historical recommendation uses battery-profile medians and cosine similarity.
7. A second-life recommendation is never labeled as safe or suitable.

## Phase 5 decisions

1. `/health` reports historical-profile and supervised-model artifact availability.
2. `/battery/predict-capacity` uses a NASA PCoE model and returns capacity, SOH, and grouped validation metrics.
3. `/battery/forecast` returns the chronologically selected capacity baseline and a separate trend-based RUL projection.
4. `/battery/classify-risk` uses a future-capacity-loss label and exposes its grouped validation warning.
5. Supervised endpoints return HTTP 503 when generated model artifacts are absent; invalid measurement inputs return HTTP 422.
6. `/` serves the custom HTML dashboard and `/model/info` exposes model provenance and metrics.
7. No API output is a reuse-suitability or safety certification.

## Phase 6-8 decisions

1. Prefect is optional in local development and the flow has a dependency-free fallback wrapper.
2. Ordinary CI uses synthetic tests and does not train on the full raw dataset.
3. MLflow is included as an experiment-tracking dependency for later model runs.
4. Docker copies source and application code but not ignored raw data or generated artifacts.
5. Docker build verification requires a running Docker Desktop daemon.
