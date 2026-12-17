import type { BackendHealthResponse } from '@/types'

const RAW_API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  'http://localhost:8000'

export const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, '')

const RAW_WS_BASE =
  (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.trim() ||
  `${API_BASE_URL.replace(/^http/, 'ws')}/ws/shipments`

export const WS_BASE_URL = RAW_WS_BASE

export class ApiError extends Error {
  status: number
  code?: string
  details?: unknown

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: unknown
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `${API_BASE_URL}${normalizedPath}`

  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers,
    })
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Network error communicating with backend'
    throw new ApiError(
      `Unable to reach backend at ${API_BASE_URL}: ${msg}`,
      0,
      'network_error'
    )
  }

  const contentType = response.headers.get('content-type') || ''
  const isJson = contentType.includes('application/json')
  const body = isJson ? await response.json().catch(() => null) : null

  if (!response.ok) {
    let message = `Request failed (${response.status})`
    let code: string | undefined
    let details: unknown

    if (body && typeof body === 'object') {
      const b = body as Record<string, unknown>
      if (typeof b.message === 'string') {
        message = b.message
      } else if (typeof b.detail === 'string') {
        message = b.detail
      } else if (Array.isArray(b.detail) && b.detail.length > 0) {
        message = b.detail
          .map((d) =>
            typeof d === 'object' && d && 'msg' in d
              ? String((d as { msg: unknown }).msg)
              : String(d)
          )
          .join('; ')
      }
      if (typeof b.error === 'string') {
        code = b.error
      }
      if ('details' in b) {
        details = b.details
      }
    }

    throw new ApiError(message, response.status, code, details)
  }

  return body as T
}

export const healthService = {
  check(): Promise<BackendHealthResponse> {
    return apiRequest<BackendHealthResponse>('/health')
  },
}
