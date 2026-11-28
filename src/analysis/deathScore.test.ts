import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { deathScore } from './deathScore'
import type { RepoAnalysis } from '../shared/types'

// ---------------------------------------------------------------------------
// Arbitrary generators
// ---------------------------------------------------------------------------

const arbCommit = fc.record({
  message: fc.string(),
  date: fc.string(),
  author: fc.option(fc.string(), { nil: null }),
})

const arbAnalysis: fc.Arbitrary<RepoAnalysis> = fc.record({
  owner: fc.string(),
  name: fc.string(),
  fullName: fc.string(),
  url: fc.string(),
  description: fc.option(fc.string(), { nil: null }),
  language: fc.option(fc.string(), { nil: null }),
  topics: fc.array(fc.string()),
  license: fc.option(fc.string(), { nil: null }),
  stars: fc.integer({ min: 0, max: 10_000 }),
  forks: fc.integer({ min: 0, max: 10_000 }),
  openIssues: fc.integer({ min: 0, max: 10_000 }),
  archived: fc.boolean(),
  createdAt: fc.string(),
  pushedAt: fc.string(),
  lastCommit: fc.option(arbCommit, { nil: null }),
  daysDead: fc.integer({ min: 0, max: 5_000 }),
  manifests: fc.array(fc.string()),
  readmeExcerpt: fc.option(fc.string(), { nil: null }),
})

const arbDate = fc.date()

function base(overrides: Partial<RepoAnalysis> = {}): RepoAnalysis {
  return {
    owner: 'test',
    name: 'repo',
    fullName: 'test/repo',
    url: 'https://github.com/test/repo',
    description: null,
    language: null,
    topics: [],
    license: null,
    stars: 10,
    forks: 0,
    openIssues: 1,
    archived: false,
    createdAt: '2020-01-01T00:00:00Z',
    pushedAt: '2020-01-01T00:00:00Z',
    lastCommit: { message: 'init', date: '2020-01-01T00:00:00Z', author: null },
    daysDead: 0,
    manifests: [],
    readmeExcerpt: 'readme',
    ...overrides,
  }
}

const NOW = new Date('2024-01-01T00:00:00Z')

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

describe('deathScore — property-based', () => {
  it('Property 1: score is an integer in [0, 100]', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const { score } = deathScore(a, now)
        expect(score).toBeGreaterThanOrEqual(0)
        expect(score).toBeLessThanOrEqual(100)
        expect(Number.isInteger(score)).toBe(true)
      }),
    )
  })

  it('Property 2: verdict always matches score band', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const { score, verdict } = deathScore(a, now)
        if (score <= 24) expect(verdict).toBe('Stirring')
        else if (score <= 49) expect(verdict).toBe('Fading')
        else if (score <= 79) expect(verdict).toBe('Dead')
        else expect(verdict).toBe('Long dead')
      }),
    )
  })

  it('Property 3: factors sum equals unclamped total', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const { score, factors } = deathScore(a, now)
        const sum = factors.reduce((acc, f) => acc + f.points, 0)
        if (sum <= 100) {
          expect(score).toBe(sum)
        } else {
          expect(score).toBe(100)
        }
      }),
    )
  })

  it('Property 4: all factors have nonzero points', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const { factors } = deathScore(a, now)
        for (const f of factors) {
          expect(f.points).not.toBe(0)
        }
      }),
    )
  })

  it('Property 5: Days dead factor follows formula', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const { factors } = deathScore(a, now)
        const expected = Math.round((Math.min(a.daysDead, 1095) / 1095) * 60)
        const entry = factors.find((f) => f.name === 'Days dead')
        if (expected === 0) {
          expect(entry).toBeUndefined()
        } else {
          expect(entry).toBeDefined()
          expect(entry!.points).toBe(expected)
        }
      }),
    )
  })

  it('Property 6: monotonic in daysDead', () => {
    fc.assert(
      fc.property(
        arbAnalysis,
        fc.integer({ min: 0, max: 5_000 }),
        fc.integer({ min: 0, max: 5_000 }),
        arbDate,
        (a, d1, d2, now) => {
          const lo = Math.min(d1, d2)
          const hi = Math.max(d1, d2)
          const r1 = deathScore({ ...a, daysDead: lo }, now)
          const r2 = deathScore({ ...a, daysDead: hi }, now)
          expect(r2.score).toBeGreaterThanOrEqual(r1.score)
          if (lo >= 1095 && hi >= 1095) {
            expect(r1.score).toBe(r2.score)
          }
        },
      ),
    )
  })

  it('Property 7: archived flag never lowers score', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const without = deathScore({ ...a, archived: false }, now)
        const withArchived = deathScore({ ...a, archived: true }, now)
        expect(withArchived.score).toBeGreaterThanOrEqual(without.score)
      }),
    )
  })

  it('Property 8: determinism', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const r1 = deathScore(a, now)
        const r2 = deathScore(a, now)
        expect(r1.score).toBe(r2.score)
        expect(r1.verdict).toBe(r2.verdict)
        expect(r1.factors).toEqual(r2.factors)
      }),
    )
  })

  it('Property 9: no mutation of input', () => {
    fc.assert(
      fc.property(arbAnalysis, arbDate, (a, now) => {
        const clone = JSON.parse(JSON.stringify(a)) as RepoAnalysis
        deathScore(a, now)
        expect(a).toEqual(clone)
      }),
    )
  })
})

// ---------------------------------------------------------------------------
// Example-based tests
// ---------------------------------------------------------------------------

describe('deathScore — examples', () => {
  it('§7.1 Stirring: daysDead 30 -> score 2', () => {
    // Math.round(30/1095*60) = Math.round(1.644) = 2
    const { score, verdict } = deathScore(base({ daysDead: 30 }), NOW)
    expect(score).toBe(2)
    expect(verdict).toBe('Stirring')
  })

  it('§7.2 Fading: daysDead 500 -> score 27', () => {
    // Math.round(500/1095*60) = Math.round(27.397) = 27, in [25,49] -> Fading
    const { score, verdict } = deathScore(base({ daysDead: 500 }), NOW)
    expect(score).toBe(27)
    expect(verdict).toBe('Fading')
  })

  it('§7.3 Dead: daysDead 913 -> score 50', () => {
    // Math.round(913/1095*60) = Math.round(50.027) = 50
    const { score, verdict } = deathScore(base({ daysDead: 913 }), NOW)
    expect(score).toBe(50)
    expect(verdict).toBe('Dead')
  })

  it('§7.4 Long dead: all factors -> score 100, unclamped sum 110', () => {
    // Days dead: 60, Archived: 20, Issues outnumber stars: 10, No commits: 10, No README: 10 = 110
    const a = base({
      daysDead: 1095,
      archived: true,
      openIssues: 5,
      stars: 2,
      lastCommit: null,
      readmeExcerpt: null,
    })
    const { score, verdict, factors } = deathScore(a, NOW)
    expect(score).toBe(100)
    expect(verdict).toBe('Long dead')
    const unclampedSum = factors.reduce((s, f) => s + f.points, 0)
    expect(unclampedSum).toBe(110)
  })

  it('§7.5 Factors list accuracy: Archived + Issues outnumber stars only', () => {
    // daysDead 0 -> Days dead = 0 (omitted), archived true -> 20, openIssues 5 > stars 2 -> 10
    const a = base({ daysDead: 0, archived: true, openIssues: 5, stars: 2 })
    const { factors } = deathScore(a, NOW)
    expect(factors).toHaveLength(2)
    expect(factors[0]).toEqual({ name: 'Archived', points: 20 })
    expect(factors[1]).toEqual({ name: 'Issues outnumber stars', points: 10 })
  })

  it('Band boundaries', () => {
    const benign = {
      archived: false as const,
      openIssues: 0,
      stars: 10,
      lastCommit: base().lastCommit,
      readmeExcerpt: base().readmeExcerpt,
    }

    // score 24 -> Stirring  (round(438/1095*60) = round(24.0) = 24)
    expect(deathScore(base({ ...benign, daysDead: 438 }), NOW).score).toBe(24)
    expect(deathScore(base({ ...benign, daysDead: 438 }), NOW).verdict).toBe('Stirring')

    // score 25 -> Fading  (round(456/1095*60) = round(25.014) = 25)
    expect(deathScore(base({ ...benign, daysDead: 456 }), NOW).score).toBe(25)
    expect(deathScore(base({ ...benign, daysDead: 456 }), NOW).verdict).toBe('Fading')

    // score 50 -> Dead  (round(913/1095*60) = round(50.027) = 50)
    expect(deathScore(base({ ...benign, daysDead: 913 }), NOW).score).toBe(50)
    expect(deathScore(base({ ...benign, daysDead: 913 }), NOW).verdict).toBe('Dead')

    // score 70 -> Dead  (days=1095 -> 60, openIssues>stars -> 10; total=70)
    const r70 = deathScore(
      base({ daysDead: 1095, archived: false, openIssues: 5, stars: 2, lastCommit: base().lastCommit, readmeExcerpt: base().readmeExcerpt }),
      NOW,
    )
    expect(r70.score).toBe(70)
    expect(r70.verdict).toBe('Dead')

    // score 80 -> Long dead  (days=1095 -> 60, archived -> 20; total=80)
    const r80 = deathScore(
      base({ daysDead: 1095, archived: true, openIssues: 0, stars: 10, lastCommit: base().lastCommit, readmeExcerpt: base().readmeExcerpt }),
      NOW,
    )
    expect(r80.score).toBe(80)
    expect(r80.verdict).toBe('Long dead')

    // score 100 -> Long dead  (all five factors: 60+20+10+10+10=110, clamped to 100)
    const r100 = deathScore(
      base({ daysDead: 1095, archived: true, openIssues: 5, stars: 2, lastCommit: null, readmeExcerpt: null }),
      NOW,
    )
    expect(r100.score).toBe(100)
    expect(r100.verdict).toBe('Long dead')
  })
})
