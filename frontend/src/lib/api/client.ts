/** Centralised HTTP client. All network access in the app goes through here. */

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''
export const API_BASE_URL = RAW_BASE.replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly detail: string
  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
  /** 503 from this backend means a generated artifact is missing. */
  get isArtifactMissing() { return this.status === 503 }
  get isNetwork() { return this.status === 0 }
}

function describeDetail(detail: unknown): string {
  if (typeof detail === 'string') return detail
  // FastAPI validation errors: [{loc, msg, type}]
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const entry = item as { loc?: (string | number)[]; msg?: string }
        const field = entry.loc?.filter((part) => part !== 'body').join('.')
        return field ? `${field}: ${entry.msg}` : entry.msg
      })
      .join('; ')
  }
  return 'Unexpected response from the API'
}

export async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: { Accept: 'application/json', ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    })
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error
    throw new ApiError(0, `Cannot reach the API at ${API_BASE_URL || window.location.origin}`)
  }
  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`
    try {
      const body = (await response.json()) as { detail?: unknown }
      if (body.detail !== undefined) detail = describeDetail(body.detail)
    } catch {
      /* body was not JSON */
    }
    throw new ApiError(response.status, detail)
  }
  return (await response.json()) as T
}
