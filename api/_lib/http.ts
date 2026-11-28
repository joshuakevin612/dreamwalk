import type { ApiError } from '../../src/shared/types.js'

const STATUS: Record<ApiError['code'], number> = {
  bad_repo: 400,
  bad_request: 400,
  not_found: 404,
  rate_limited: 429,
  not_configured: 503,
  upstream: 502,
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export function fail(code: ApiError['code'], error: string): Response {
  const body: ApiError = { error, code }
  return json(body, STATUS[code])
}

export const MESSAGES = {
  bad_request: 'The request was malformed. The dead do not parse it.',
  not_configured: 'The sorcerer is not yet bound to his oracle. Set the keys and summon him again.',
  rate_limited: 'Too many rites in too short a time. Wait, then try again.',
  upstream: 'The oracle fell silent. Try the rite again.',
}
