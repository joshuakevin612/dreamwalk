import { describe, expect, it } from 'vitest'
import type { RepoAnalysis, Vision } from '../shared/types'
import { markdownFilename, visionToMarkdown } from './markdown'

const analysis: RepoAnalysis = {
  owner: 'ghost', name: 'Old-Repo', fullName: 'ghost/Old-Repo', url: 'https://github.com/ghost/Old-Repo',
  description: null, language: 'TypeScript', topics: [], license: null, stars: 1284, forks: 3, openIssues: 2,
  archived: false, createdAt: '2019-01-01T00:00:00Z', pushedAt: '2023-01-01T00:00:00Z',
  lastCommit: { message: 'fix typo', date: '2023-01-01T00:00:00Z', author: null },
  daysDead: 612, manifests: ['package.json'], readmeExcerpt: null,
}
const vision: Vision = {
  fate: 'Revive',
  opening: 'It sleeps. It can wake.',
  steps: [{ title: 'Pin the toolchain', detail: 'Use Node 14.' }, { title: 'Fix CI', detail: 'Three jobs fail.' }],
  risks: ['Old deps', 'No maintainer'],
  effort: '2 weekends',
}

describe('visionToMarkdown', () => {
  const NOW = new Date('2024-09-04T00:00:00Z')
  const md = visionToMarkdown(analysis, vision, NOW)
  it('includes repo, link and stats', () => {
    expect(md).toContain('ghost/Old-Repo')
    expect(md).toContain('https://github.com/ghost/Old-Repo')
    expect(md).toContain('612 days')
    expect(md).toContain('1,284')
    expect(md).toContain('"fix typo"')
  })
  it('includes the death score', () => {
    expect(md).toContain('- Death score: 44 (Fading)')
  })
  it('numbers steps and lists risks and effort', () => {
    expect(md).toContain('1. **Pin the toolchain.** Use Node 14.')
    expect(md).toContain('2. **Fix CI.** Three jobs fail.')
    expect(md).toContain('- Old deps')
    expect(md).toContain('2 weekends')
    expect(md).toContain('It sleeps.')
  })
  it('ends with the footer', () => {
    expect(md.trimEnd().endsWith('Divined by Dreamwalk')).toBe(true)
  })
  it('handles no last commit', () => {
    expect(visionToMarkdown({ ...analysis, lastCommit: null }, vision)).toContain('Last commit: none')
  })
})

describe('markdownFilename', () => {
  it('is repo-name-fate.md, lowercased and safe', () => {
    expect(markdownFilename(analysis, vision)).toBe('old-repo-revive.md')
  })
})
