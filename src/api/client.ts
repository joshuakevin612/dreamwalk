import type { ApiError, Fate, RepoAnalysis, TeasersResponse, Vision } from '../shared/types'

/** A failed /api call. `code` is the server's code, or 'upstream' when the network or body failed. */
export class ApiFailure extends Error {
  readonly code: ApiError['code']
  constructor(code: ApiError['code'], message: string) {
    super(message)
    this.name = 'ApiFailure'
    this.code = code
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiFailure('upstream', 'The spirits are silent.')
  }
  if (!res.ok) {
    let body: Partial<ApiError> = {}
    try {
      body = (await res.json()) as Partial<ApiError>
    } catch {
      // body was not JSON; fall through to the fallback message
    }
    throw new ApiFailure(body.code ?? 'upstream', body.error || 'The spirits are silent.')
  }
  try {
    return (await res.json()) as T
  } catch {
    throw new ApiFailure('upstream', 'The spirits spoke in tongues.')
  }
}

const post = (body: unknown, signal?: AbortSignal): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
  signal,
})

export const analyzeRepo = (repo: string, signal?: AbortSignal) =>
  request<RepoAnalysis>(`/api/analyze?repo=${encodeURIComponent(repo)}`, { signal })

export const fetchTeasers = async (analysis: RepoAnalysis, signal?: AbortSignal) =>
  (await request<TeasersResponse>('/api/teasers', post({ analysis }, signal))).teasers

export const fetchVision = (analysis: RepoAnalysis, fate: Fate, signal?: AbortSignal) =>
  request<Vision>('/api/vision', post({ analysis, fate }, signal))

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'
