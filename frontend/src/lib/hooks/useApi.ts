import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/lib/api/client'

export type ApiState<T> =
  | { status: 'loading'; data?: undefined; error?: undefined }
  | { status: 'success'; data: T; error?: undefined }
  | { status: 'error'; data?: undefined; error: ApiError }

// Small in-memory cache so navigating between screens does not refetch
// artifact data that cannot change while the server is running.
const cache = new Map<string, { at: number; value: unknown }>()
type InflightRequest<T> = {
  promise: Promise<T>
  controller: AbortController
  subscribers: number
}
const inflight = new Map<string, InflightRequest<unknown>>()
const TTL_MS = 60_000

function toApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError(0, (error as Error)?.message ?? 'Unknown error')
}

/** Fetch on mount (and when `key` changes). `key: null` skips the request. */
export function useApi<T>(key: string | null, fetcher: (signal: AbortSignal) => Promise<T>) {
  const cached = key ? (cache.get(key) as { at: number; value: T } | undefined) : undefined
  const [state, setState] = useState<ApiState<T>>(
    cached && Date.now() - cached.at < TTL_MS ? { status: 'success', data: cached.value } : { status: 'loading' },
  )
  const [refetchCount, setRefetchCount] = useState(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    if (!key) return
    const cachedEntry = cache.get(key)
    if (cachedEntry && Date.now() - cachedEntry.at < TTL_MS && refetchCount === 0) {
      setState({ status: 'success', data: cachedEntry.value as T })
      return
    }
    setState((prev) => (prev.status === 'success' ? prev : { status: 'loading' }))
    let request = inflight.get(key) as InflightRequest<T> | undefined
    if (!request || request.controller.signal.aborted) {
      const controller = new AbortController()
      request = {
        promise: fetcherRef.current(controller.signal),
        controller,
        subscribers: 0,
      }
      inflight.set(key, request)
      request.promise
        .finally(() => {
          if (inflight.get(key) === request) inflight.delete(key)
        })
        .catch(() => {})
    }
    const activeRequest = request
    activeRequest.subscribers += 1
    let active = true
    activeRequest.promise
      .then((value) => {
        cache.set(key, { at: Date.now(), value })
        if (active) setState({ status: 'success', data: value })
      })
      .catch((error: unknown) => {
        if (!active || (error as Error).name === 'AbortError' || activeRequest.controller.signal.aborted) return
        setState({ status: 'error', error: toApiError(error) })
      })
    return () => {
      active = false
      activeRequest.subscribers -= 1
      if (activeRequest.subscribers === 0) {
        if (inflight.get(key) === activeRequest) inflight.delete(key)
        activeRequest.controller.abort()
      }
    }
  }, [key, refetchCount])

  const refetch = useCallback(() => {
    if (key) cache.delete(key)
    setRefetchCount((count) => count + 1)
  }, [key])

  return { ...state, refetch }
}

/** Imperative mutation helper for POST endpoints. */
export function useMutation<A, T>(fn: (arg: A) => Promise<T>) {
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; data?: T; error?: ApiError }>({
    status: 'idle',
  })
  const run = useCallback(
    async (arg: A) => {
      setState({ status: 'loading' })
      try {
        const data = await fn(arg)
        setState({ status: 'success', data })
        return data
      } catch (error) {
        setState({ status: 'error', error: toApiError(error) })
        return undefined
      }
    },
    [fn],
  )
  const reset = useCallback(() => setState({ status: 'idle' }), [])
  return { ...state, run, reset }
}
