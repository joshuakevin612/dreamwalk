import { describe, expect, it } from 'vitest'
import { buildAnalysis, parseRepo } from './analysis.js'

describe('parseRepo', () => {
  it.each([
    ['expressjs/express', 'expressjs', 'express'],
    ['github.com/expressjs/express', 'expressjs', 'express'],
    ['https://github.com/expressjs/express', 'expressjs', 'express'],
    ['https://www.github.com/expressjs/express.git', 'expressjs', 'express'],
    ['https://github.com/expressjs/express/', 'expressjs', 'express'],
    ['  http://github.com/a-b/c.d_e/tree/main ', 'a-b', 'c.d_e'],
  ])('parses %s', (input, owner, name) => {
    expect(parseRepo(input)).toEqual({ owner, name })
  })

  it.each(['', 'express', 'a/b/c/d', 'a b/c', 'https://github.com/', '../x', 'a/..'])('rejects %j', (input) => {
    expect(parseRepo(input)).toBeNull()
  })
})

describe('buildAnalysis', () => {
  const now = new Date('2026-06-10T00:00:00Z')
  const repo = {
    owner: { login: 'o' },
    name: 'n',
    full_name: 'o/n',
    html_url: 'https://github.com/o/n',
    description: 'd',
    language: 'Go',
    topics: ['x'],
    license: { spdx_id: 'MIT' },
    stargazers_count: 5,
    forks_count: 1,
    open_issues_count: 2,
    archived: true,
    created_at: '2020-01-01T00:00:00Z',
    pushed_at: '2025-01-01T00:00:00Z',
  }
  const commit = {
    commit: { message: 'fix typo\n\nbody', committer: { date: '2025-06-10T00:00:00Z' }, author: { name: 'Ann' } },
  }
  const contents = [
    { name: 'package.json', type: 'file' },
    { name: 'App.csproj', type: 'file' },
    { name: 'README.md', type: 'file' },
    { name: 'go.mod', type: 'dir' },
  ]

  it('computes daysDead from the last commit', () => {
    const a = buildAnalysis(repo, commit, 'hello', contents, now)
    expect(a.daysDead).toBe(365)
    expect(a.lastCommit).toEqual({ message: 'fix typo', date: '2025-06-10T00:00:00Z', author: 'Ann' })
    expect(a.manifests).toEqual(['package.json', 'App.csproj'])
    expect(a.license).toBe('MIT')
    expect(a.readmeExcerpt).toBe('hello')
  })

  it('falls back to pushedAt without commits and truncates readme', () => {
    const a = buildAnalysis(repo, null, 'x'.repeat(5000), null, now)
    expect(a.lastCommit).toBeNull()
    expect(a.daysDead).toBe(Math.floor((now.getTime() - Date.parse(repo.pushed_at)) / 86400000))
    expect(a.manifests).toEqual([])
    expect(a.readmeExcerpt).toHaveLength(4000)
  })

  it('never returns negative days and handles null readme', () => {
    const a = buildAnalysis(repo, commit, null, [], new Date('2000-01-01'))
    expect(a.daysDead).toBe(0)
    expect(a.readmeExcerpt).toBeNull()
  })
})
