import { request } from './client'
import type * as T from './types'

type Opts = { signal?: AbortSignal }

export const api = {
  health: (o?: Opts) => request<T.HealthResponse>('/health', o),
  modelInfo: (o?: Opts) => request<T.ModelInfoResponse>('/model/info', o),
  modelExample: (o?: Opts) => request<T.ModelExampleResponse>('/model/example', o),

  predictCapacity: (body: T.CapacityPredictionRequest, o?: Opts) =>
    request<T.CapacityPredictionResponse>('/battery/predict-capacity', { method: 'POST', json: body, ...o }),
  forecast: (body: T.CapacityForecastRequest, o?: Opts) =>
    request<T.ForecastResponse>('/battery/forecast', { method: 'POST', json: body, ...o }),
  classifyRisk: (body: T.CapacityHistoryRequest, o?: Opts) =>
    request<T.RiskResponse>('/battery/classify-risk', { method: 'POST', json: body, ...o }),
  recommend: (body: T.RecommendationRequest, o?: Opts) =>
    request<T.RecommendationResponse>('/battery/recommend', { method: 'POST', json: body, ...o }),
  assess: (body: T.RecommendationRequest, o?: Opts) =>
    request<T.AssessResponse>('/battery/assess', { method: 'POST', json: body, ...o }),

  dataSummary: (o?: Opts) => request<T.DataSummaryResponse>('/data/summary', o),
  nasaCells: (o?: Opts) => request<{ cells: T.NasaCellSummary[] }>('/data/nasa/cells', o),
  nasaCell: (id: string, o?: Opts) => request<T.NasaCellHistory>(`/data/nasa/cells/${encodeURIComponent(id)}`, o),
  localProfiles: (o?: Opts) => request<T.LocalProfilesResponse>('/data/local/profiles', o),
  localClusters: (o?: Opts) => request<T.LocalClustersResponse>('/data/local/clusters', o),
  localPca: (batteryId?: string, o?: Opts) =>
    request<{ points: T.PcaPoint[] }>(`/data/local/pca${batteryId ? `?battery_id=${encodeURIComponent(batteryId)}` : ''}`, o),
  localRules: (o?: Opts) => request<{ note: string; rules: T.AssociationRule[] }>('/data/local/rules', o),
}
