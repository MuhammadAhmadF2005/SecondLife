import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/lib/api/client'

export type ApiState<T> =
  | { status: 'loading'; data?: undefined; error?: undefined }
  | { status: 'success'; data: T; error?: undefined }
  | { status: 'error'; data?: undefined; error: ApiError }

// Small in-memory cache so navigating between screens does not refetch
// artifact data that cannot change while the server is running.
const cache = new Map<string, { at: number; value: unknown }>()
const inflight = new Map<string, Promise<unknown>>()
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
  const [nonce, setNonce] = useState(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  useEffect(() => {
    if (!key) return
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < TTL_MS && nonce === 0) {
      setState({ status: 'success', data: hit.value as T })
      return
    }
    const controller = new AbortController()
    setState((prev) => (prev.status === 'success' ? prev : { status: 'loading' }))
    let promise = inflight.get(key) as Promise<T> | undefined
    if (!promise) {
      promise = fetcherRef.current(controller.signal)
      inflight.set(key, promise)
      promise.finally(() => inflight.delete(key)).catch(() => {})
    }
    promise
      .then((value) => {
        cache.set(key, { at: Date.now(), value })
        if (!controller.signal.aborted) setState({ status: 'success', data: value })
      })
      .catch((error: unknown) => {
        if ((error as Error).name === 'AbortError' || controller.signal.aborted) return
        setState({ status: 'error', error: toApiError(error) })
      })
    return () => controller.abort()
  }, [key, nonce])

  const refetch = useCallback(() => {
    if (key) cache.delete(key)
    setNonce((n) => n + 1)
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
