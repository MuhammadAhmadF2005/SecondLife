import { api } from '@/lib/api/endpoints'
import { useApi } from './useApi'

// Shared, cached data hooks. Keys are stable so screens reuse responses.
export const useDataSummary = () => useApi('data:summary', (s) => api.dataSummary({ signal: s }))
export const useNasaCells = () => useApi('nasa:cells', (s) => api.nasaCells({ signal: s }))
export const useNasaCell = (id: string | null) => useApi(id ? `nasa:cell:${id}` : null, (s) => api.nasaCell(id!, { signal: s }))
export const useModelInfo = () => useApi('model:info', (s) => api.modelInfo({ signal: s }))
export const useLocalProfiles = () => useApi('local:profiles', (s) => api.localProfiles({ signal: s }))
export const useLocalClusters = () => useApi('local:clusters', (s) => api.localClusters({ signal: s }))
export const useLocalPca = () => useApi('local:pca', (s) => api.localPca(undefined, { signal: s }))
export const useLocalRules = () => useApi('local:rules', (s) => api.localRules({ signal: s }))
