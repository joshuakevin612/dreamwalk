// Shared contract between the /api serverless functions and the front-end.
// Both sides import from here. Change it only with the user's OK.

/** Wheel order: wedge 0 at the top, then clockwise. */
export const FATES = ['Revive', 'Modernize', 'Rewrite', 'Salvage', 'Reincarnate', 'Bury'] as const
export type Fate = (typeof FATES)[number]

/** Deterministic facts about the repo. No LLM involved. GET /api/analyze?repo=owner/name */
export interface RepoAnalysis {
  owner: string
  name: string
  fullName: string // "owner/name"
  url: string // https://github.com/owner/name
  description: string | null
  language: string | null
  topics: string[]
  license: string | null
  stars: number
  forks: number
  openIssues: number
  archived: boolean
  createdAt: string // ISO
  pushedAt: string // ISO
  lastCommit: { message: string; date: string; author: string | null } | null
  daysDead: number // whole days since the last commit (or pushedAt if no commit)
  /** Dependency manifest names found at the repo root, e.g. ["package.json"]. */
  manifests: string[]
  /** First ~4000 chars of the README, or null. Fed to the LLM, not shown raw. */
  readmeExcerpt: string | null
}

/** POST /api/teasers  body: { analysis: RepoAnalysis } */
export interface TeasersResponse {
  /** Exactly 6, in FATES order. One or two sentences each. */
  teasers: string[]
}

/** POST /api/vision  body: { analysis: RepoAnalysis, fate: Fate } */
export interface Vision {
  fate: Fate
  /** Three sentences or fewer, in the sorcerer's voice. */
  opening: string
  /** 3 to 6 concrete steps. */
  steps: { title: string; detail: string }[]
  /** 1 to 3 risks. */
  risks: string[]
  /** e.g. "2 weekends", "1 afternoon". */
  effort: string
}

/** Any non-2xx response from /api returns this. */
export interface ApiError {
  error: string // short message in the sorcerer's voice, safe to show
  code: 'bad_repo' | 'not_found' | 'rate_limited' | 'not_configured' | 'upstream' | 'bad_request'
}
