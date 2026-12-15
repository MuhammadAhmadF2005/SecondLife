import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api/endpoints'
import { ApiError } from './api/client'
import type { HealthResponse } from './api/types'

type Status =
  | { state: 'checking'; health?: undefined; error?: undefined; checkedAt?: Date }
  | { state: 'online'; health: HealthResponse; error?: undefined; checkedAt: Date }
  | { state: 'offline'; health?: undefined; error: ApiError; checkedAt: Date }

const ApiStatusContext = createContext<Status & { refresh: () => void }>({ state: 'checking', refresh: () => {} })

/** Polls GET /health so every screen can show real connection and artifact status. */
export function ApiStatusProvider({ children, intervalMs = 30_000 }: { children: ReactNode; intervalMs?: number }) {
  const [status, setStatus] = useState<Status>({ state: 'checking' })
  const refresh = useCallback(() => {
    api
      .health()
      .then((health) => setStatus({ state: 'online', health, checkedAt: new Date() }))
      .catch((error: unknown) =>
        setStatus({ state: 'offline', error: error instanceof ApiError ? error : new ApiError(0, String(error)), checkedAt: new Date() }),
      )
  }, [])
  useEffect(() => {
    refresh()
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [refresh, intervalMs])
  return <ApiStatusContext.Provider value={{ ...status, refresh }}>{children}</ApiStatusContext.Provider>
}

export const useApiStatus = () => useContext(ApiStatusContext)
