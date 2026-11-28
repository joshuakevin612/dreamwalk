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

const RATE_LIMIT_WAIT_MS = 3000

/** Resolves after `ms`, or rejects with an AbortError if `signal` fires first. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const id = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(id)
      reject(new DOMException('Aborted', 'AbortError'))
    }, { once: true })
  })
}

/** The free LLM tier rate-limits bursts and the small model is occasionally malformed: try once more before giving up. */
async function withRateLimitRetry<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  try {
    return await run()
  } catch (e) {
    if (!(e instanceof ApiFailure && (e.code === 'rate_limited' || e.code === 'upstream'))) throw e
    await wait(e.code === 'rate_limited' ? RATE_LIMIT_WAIT_MS : 300, signal)
    return run()
  }
}

/** Successful LLM answers are kept for the browser session, so revisiting a repo costs no quota. */
async function cached<T>(key: string, run: () => Promise<T>): Promise<T> {
  const k = `dreamwalk:${key}`
  try {
    const hit = sessionStorage.getItem(k)
    if (hit) return JSON.parse(hit) as T
  } catch {
    // storage unavailable or corrupt: just fetch
  }
  const value = await run()
  try {
    sessionStorage.setItem(k, JSON.stringify(value))
  } catch {
    // quota or privacy mode: skip caching
  }
  return value
}

const repoKey = (a: RepoAnalysis) => `${a.fullName}@${a.pushedAt}`

export const fetchTeasers = (analysis: RepoAnalysis, signal?: AbortSignal) =>
  cached(`teasers:${repoKey(analysis)}`, () =>
    withRateLimitRetry(
      async () => (await request<TeasersResponse>('/api/teasers', post({ analysis }, signal))).teasers,
      signal,
    ),
  )

export const fetchVision = (analysis: RepoAnalysis, fate: Fate, signal?: AbortSignal) =>
  cached(`vision:${fate}:${repoKey(analysis)}`, () =>
    withRateLimitRetry(() => request<Vision>('/api/vision', post({ analysis, fate }, signal)), signal),
  )

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'
