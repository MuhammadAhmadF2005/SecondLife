# Feature Dictionary

This dictionary describes Phase 1 cycle-level features. No feature below represents measured capacity, State of Health, Remaining Useful Life, reuse suitability, or a safety outcome.

## Cycle identity

| Feature | Unit | Calculation |
|---|---|---|
| `battery_id` | identifier | CSV filename stem |
| `subset` | category | `regular`, `recommissioned`, or `second_life` |
| `cycle_id` | identifier | Battery-local sequence assigned by normalized `start_time` changes |
| `cycle_start` | timestamp | Minimum normalized `start_time` in the episode |
| `cycle_end` | timestamp | Maximum normalized `start_time` in the episode |
| `relative_time_start_s` | seconds | Minimum dataset-relative `time` in the episode |
| `relative_time_end_s` | seconds | Maximum dataset-relative `time` in the episode |
| `episode_duration_s` | seconds | `relative_time_end_s - relative_time_start_s` |

## Counts

| Feature | Unit | Calculation |
|---|---|---|
| `observed_row_count` | rows | Number of raw observations in the episode |
| `charge_row_count` | rows | Rows where normalized `mode == 1` |
| `rest_row_count` | rows | Rows where normalized `mode == 0` |
| `discharge_row_count` | rows | Rows where normalized `mode == -1` |
| `mission_zero_row_count` | rows | Rows where `mission_type == 0` |
| `mission_one_row_count` | rows | Rows where `mission_type == 1` |

## Aggregate electrical and thermal measurements

Each aggregate uses mean, population standard deviation, minimum, and maximum.

| Feature family | Source unit | Episode filter |
|---|---|---|
| `charger_voltage_v_*` | volts | All rows |
| `battery_temperature_c_*` | degrees Celsius | All rows |
| `load_voltage_v_*` | volts | Discharge rows only |
| `load_current_a_*` | amperes | Discharge rows only |
| `mosfet_temperature_c_*` | degrees Celsius | Discharge rows only |
| `resistor_temperature_c_*` | degrees Celsius | Discharge rows only |

Mean, standard deviation, minimum, and maximum suffixes are `_mean`, `_std`, `_min`, and `_max`.

Missing load-board and mission values remain missing in cycle summaries. They are not filled with zero.

## Lag and rolling features

For a source feature `X`, Phase 1 adds:

- `X_lag1`: the prior episode value within the same battery
- `X_rolling_mean_3`: the shifted mean of up to three earlier episode values within the same battery
- `X_rolling_std_3`: the shifted population standard deviation of up to three earlier episode values within the same battery

Rolling and lag operations use `shift(1)` before aggregation. They never combine batteries.

The current lagged/rolling source fields are:

- `observed_row_count`
- `discharge_row_count`
- `load_current_a_mean`
- `battery_temperature_c_mean`
- `relative_time_end_s`

## Excluded targets

The pipeline does not generate or claim:

- Measured capacity
- Capacity retention
- State of Health
- Capacity fade rate
- Remaining Useful Life
- Degradation-risk class
- Second-life suitability
- Residential or commercial application

## Phase 4 derived outputs

The unsupervised pipeline also produces:

| Output | Definition |
|---|---|
| `cluster` | K-Means assignment for a cycle episode |
| `pca_1`, `pca_2` | Two standardized PCA coordinates |
| `silhouette` | Separation metric for the cluster assignment |
| `davies_bouldin` | Compactness/separation metric for the cluster assignment |
| `similarity` | Cosine similarity to a historical battery profile |

Association-rule outputs use discretized observed features. They are descriptive only and must not be presented as causal relationships.
