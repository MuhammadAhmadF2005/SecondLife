/**
 * Request and response types mirroring app/schemas.py and the dict payloads
 * returned by app/main.py, app/prediction_service.py and app/data_service.py.
 */

export type DatasetId = 'local' | 'nasa'

// ---- GET /health -----------------------------------------------------------
export interface SupervisedHealth {
  capacity_model_loaded: boolean
  risk_model_loaded: boolean
  model_source: string | null
  battery_groups: number
  capacity_observations: number
  risk_positive_labels: number
  risk_observations: number
}
export interface HealthResponse {
  status: string
  profiles_loaded: number
  model_version: string
  supervised_models: SupervisedHealth
}

// ---- GET /model/info -------------------------------------------------------
export interface RegressionMetrics { mae_ah: number; rmse_ah: number; r2: number }
export interface FeatureRange { min: number; max: number }
export interface RiskValidation {
  precision: number
  recall: number
  f1: number
  pr_auc: number
  positive_labels: number
  observations: number
  battery_groups: number
  label: string
  validation_warning: string
}
export interface ForecastValidation {
  horizon_checkpoints: number
  holdout_observations: number
  trend_mae_ah: number
  trend_rmse_ah: number
  persistence_mae_ah: number
  persistence_rmse_ah: number
}
export interface TrainingManifest {
  source: string
  battery_ids: string[]
  capacity_observations: number
  rated_capacity_ah: number
  end_of_life_capacity_ah: number
  capacity_model: string
  capacity_features: CapacityFeature[]
  capacity_feature_ranges: Record<CapacityFeature, FeatureRange>
  capacity_target_range_ah: FeatureRange
  input_example: CapacityPredictionRequest
  capacity_grouped_validation: Record<string, RegressionMetrics>
  risk_horizon_checkpoints: number
  risk_loss_threshold_pct: number
  risk_features: string[]
  risk_feature_ranges: Record<string, FeatureRange>
  risk_grouped_validation: RiskValidation
  forecast_method: 'persistence' | 'linear_trend'
  forecast_chronological_validation: ForecastValidation
  validation_strategy: string
  limitations: string[]
}
export interface ModelInfoResponse extends SupervisedHealth {
  /** Empty object when supervised artifacts have not been generated. */
  training_manifest: Partial<TrainingManifest>
}

// ---- GET /model/example ----------------------------------------------------
export interface ModelExampleResponse {
  source: string
  record: string
  input_example: CapacityPredictionRequest
  note: string
}

// ---- POST /battery/predict-capacity ---------------------------------------
export interface CapacityPredictionRequest {
  cycle_index: number
  ambient_temperature_c: number
  discharge_duration_s: number
  discharge_voltage_mean_v: number
  discharge_voltage_min_v: number
  discharge_voltage_max_v: number
  discharge_voltage_end_v: number
  discharge_current_mean_a: number
  discharge_temperature_mean_c: number
  discharge_temperature_max_c: number
  discharge_temperature_end_c: number
}
export type CapacityFeature = keyof CapacityPredictionRequest
export interface CapacityPredictionResponse {
  model_version: string
  model: string | null
  predicted_capacity_ah: number
  soh_pct: number
  nasa_experimental_eol_threshold: { capacity_ah: number; threshold_reached: boolean; meaning: string }
  grouped_validation: Record<string, RegressionMetrics> | null
  disclaimer: string
}

// ---- POST /battery/forecast and /battery/classify-risk ---------------------
export interface CapacityHistoryRequest {
  capacity_history_ah: number[]
  first_cycle_index?: number
}
export interface CapacityForecastRequest extends CapacityHistoryRequest { horizon?: number }
export interface ForecastResponse {
  model_version: string
  method: string
  forecast_capacity_ah: number[]
  trend_sensitivity_forecast_ah: number[]
  forecast_method: 'persistence' | 'linear_trend'
  trend_ah_per_checkpoint: number
  end_of_life_capacity_ah: number
  rul_checkpoints: number | null
  rul_status: 'threshold_reached' | 'projected' | 'not_projectable_from_non_declining_trend'
  chronological_validation: ForecastValidation | null
  disclaimer: string
}
export interface RiskResponse {
  model_version: string
  label: 'elevated' | 'not_elevated'
  probability_elevated: number
  horizon_checkpoints: number
  capacity_loss_threshold_pct: number
  grouped_validation: Partial<RiskValidation>
  validation_warning: string | null
  disclaimer: string
}

// ---- POST /battery/recommend and /battery/assess ---------------------------
export interface RecommendationRequest { profile: Partial<Record<ProfileFeature, number>>; top_k?: number }
export type ProfileFeature =
  | 'episode_duration_s'
  | 'observed_row_count'
  | 'charge_row_count'
  | 'rest_row_count'
  | 'discharge_row_count'
  | 'charger_voltage_v_mean'
  | 'battery_temperature_c_mean'
  | 'battery_temperature_c_std'
  | 'load_voltage_v_mean'
  | 'load_current_a_mean'
  | 'mosfet_temperature_c_mean'
  | 'resistor_temperature_c_mean'
export type LocalSubset = 'regular' | 'recommissioned' | 'second_life'
export type PackProfile = { battery_id: string; subset: LocalSubset } & Record<ProfileFeature, number | null>
export interface RecommendationResponse {
  model_version: string
  method: string
  disclaimer: string
  results: (PackProfile & { similarity: number })[]
}
export interface AssessResponse {
  model_version: string
  candidate_profile_fields: string[]
  historical_profiles_available: number
  disclaimer: string
}

// ---- GET /data/* -----------------------------------------------------------
export interface MeasurementField { field: string; unit: string; scope: string; description: string }
export interface DataSummaryResponse {
  local: {
    id: 'local'
    name: string
    license: string
    documented: {
      battery_packs: number
      raw_rows: number
      processed_episodes: number
      subsets: { name: LocalSubset; packs: number; raw_rows: number }[]
      source_document: string
    }
    measurement_level: 'pack'
    measurements: MeasurementField[]
    profile_features: ProfileFeature[]
    supports: string[]
    does_not_contain: string[]
    artifacts: Record<string, boolean>
  }
  nasa: {
    id: 'nasa'
    name: string
    battery_ids: string[]
    capacity_observations: number | null
    rated_capacity_ah: number | null
    end_of_life_capacity_ah: number | null
    measurement_level: 'cell'
    measurements: MeasurementField[]
    capacity_features: CapacityFeature[]
    supports: string[]
    artifacts: Record<string, boolean>
  }
  separation_note: string
}
export interface NasaCellSummary {
  battery_id: string
  checkpoints: number
  first_capacity_ah: number
  last_capacity_ah: number
  min_capacity_ah: number
  max_capacity_ah: number
  last_soh_pct: number
  ambient_temperature_c: number
  first_eol_checkpoint: number | null
}
export type NasaCheckpoint = CapacityPredictionRequest & {
  battery_id: string
  measured_capacity_ah: number
  soh_pct: number
}
export interface NasaCellHistory {
  battery_id: string
  source: string
  rated_capacity_ah: number | null
  end_of_life_capacity_ah: number | null
  records: NasaCheckpoint[]
}
export interface LocalProfilesResponse {
  feature_columns: ProfileFeature[]
  aggregation: string
  profiles: (PackProfile & { cluster_episode_counts: Record<string, number> })[]
}
export interface ClusterProfile extends Record<ProfileFeature, number | null> {
  cluster: number
  episode_count: number
  battery_count: number
}
export interface LocalClustersResponse {
  method: string
  metrics: { silhouette?: number | null; davies_bouldin?: number | null }
  pca_explained_variance_ratio: number[]
  clusters: ClusterProfile[]
}
export interface PcaPoint { battery_id: string; subset: LocalSubset; cycle_id: string; cluster: number; pca_1: number; pca_2: number }
export interface AssociationRule { antecedent: string; consequent: string; support: number; confidence: number; lift: number }
