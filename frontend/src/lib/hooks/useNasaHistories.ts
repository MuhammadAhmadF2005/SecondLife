import { api } from '@/lib/api/endpoints'
import { useApi } from './useApi'

/** All NASA cell histories (four small requests, cached together). */
export function useNasaHistories() {
  return useApi('nasa:all-histories', async (signal) => {
    const { cells } = await api.nasaCells({ signal })
    return Promise.all(cells.map((c) => api.nasaCell(c.battery_id, { signal })))
  })
}

export const CELL_COLORS: Record<string, string> = {
  B0005: '#00D5E8',
  B0006: '#E6E9EB',
  B0007: '#9C8CFF',
  B0018: '#F5AD48',
}
export const cellColor = (id: string, i = 0) => CELL_COLORS[id] ?? ['#00D5E8', '#E6E9EB', '#9C8CFF', '#F5AD48'][i % 4]
