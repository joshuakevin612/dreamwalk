import type { RepoAnalysis } from '../../src/shared/types.js'

export interface ParsedRepo {
  owner: string
  name: string
}

const SEGMENT = /^[A-Za-z0-9_.-]+$/

/** Accepts "owner/name", "github.com/owner/name", full URLs, trailing .git or slash. */
export function parseRepo(input: string): ParsedRepo | null {
  let s = (input ?? '').trim()
  if (!s) return null
  s = s.replace(/^https?:\/\//i, '').replace(/^www\./i, '')
  s = s.replace(/^github\.com\//i, '')
  s = s.split(/[?#]/)[0]
  s = s.replace(/\/+$/, '')
  const parts = s.split('/')
  if (parts.length < 2) return null
  const owner = parts[0]
  let name = parts[1]
  // Extra path segments are allowed only for GitHub-style page URLs (tree/blob etc.)
  if (parts.length > 2 && !/^(tree|blob|issues|pulls?|commits?|releases|wiki|actions)$/i.test(parts[2])) {
    return null
  }
  name = name.replace(/\.git$/i, '')
  if (!owner || !name || name === '.' || name === '..' || owner === '.' || owner === '..') return null
  if (!SEGMENT.test(owner) || !SEGMENT.test(name)) return null
  return { owner, name }
}

const MANIFESTS = new Set([
  'package.json',
  'requirements.txt',
  'pyproject.toml',
  'setup.py',
  'Pipfile',
  'go.mod',
  'Cargo.toml',
  'Gemfile',
  'pom.xml',
  'build.gradle',
  'composer.json',
  'mix.exs',
  'pubspec.yaml',
])

export function isManifest(name: string): boolean {
  return MANIFESTS.has(name) || name.endsWith('.csproj')
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function buildAnalysis(
  repoJson: any,
  commitJson: any,
  readme: string | null,
  contents: any,
  now: Date,
): RepoAnalysis {
  const owner: string = repoJson?.owner?.login ?? ''
  const name: string = repoJson?.name ?? ''

  const commit = commitJson?.commit
  const lastCommit: RepoAnalysis['lastCommit'] =
    commit && (commit.committer?.date || commit.author?.date)
      ? {
          message: String(commit.message ?? '').split('\n')[0].slice(0, 200),
          date: commit.committer?.date ?? commit.author?.date,
          author: commit.author?.name ?? commitJson?.author?.login ?? null,
        }
      : null

  const pushedAt: string = repoJson?.pushed_at ?? repoJson?.updated_at ?? repoJson?.created_at ?? now.toISOString()
  const ref = Date.parse(lastCommit?.date ?? pushedAt)
  const daysDead = Number.isFinite(ref) ? Math.max(0, Math.floor((now.getTime() - ref) / 86400000)) : 0

  const manifests = Array.isArray(contents)
    ? contents
        .filter((e: any) => e && e.type !== 'dir' && typeof e.name === 'string' && isManifest(e.name))
        .map((e: any) => e.name as string)
    : []

  return {
    owner,
    name,
    fullName: repoJson?.full_name ?? `${owner}/${name}`,
    url: repoJson?.html_url ?? `https://github.com/${owner}/${name}`,
    description: repoJson?.description ?? null,
    language: repoJson?.language ?? null,
    topics: Array.isArray(repoJson?.topics) ? repoJson.topics : [],
    license: repoJson?.license?.spdx_id ?? repoJson?.license?.name ?? null,
    stars: repoJson?.stargazers_count ?? 0,
    forks: repoJson?.forks_count ?? 0,
    openIssues: repoJson?.open_issues_count ?? 0,
    archived: !!repoJson?.archived,
    createdAt: repoJson?.created_at ?? pushedAt,
    pushedAt,
    lastCommit,
    daysDead,
    manifests,
    readmeExcerpt: readme ? readme.slice(0, 4000) : null,
  }
}
