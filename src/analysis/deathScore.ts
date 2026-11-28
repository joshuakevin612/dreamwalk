import type { RepoAnalysis } from '../shared/types'

type Factor = { name: string; points: number }
type Verdict = 'Stirring' | 'Fading' | 'Dead' | 'Long dead'

interface Evaluator {
  name: string
  evaluate: (a: RepoAnalysis) => number
}

const EVALUATORS: Evaluator[] = [
  {
    name: 'Days dead',
    evaluate: (a) => Math.round((Math.min(a.daysDead, 1095) / 1095) * 60),
  },
  {
    name: 'Archived',
    evaluate: (a) => (a.archived ? 20 : 0),
  },
  {
    name: 'Issues outnumber stars',
    evaluate: (a) => (a.openIssues > a.stars && a.stars > 0 ? 10 : 0),
  },
  {
    name: 'No commits',
    evaluate: (a) => (a.lastCommit === null ? 10 : 0),
  },
  {
    name: 'No README',
    evaluate: (a) => (a.readmeExcerpt === null ? 10 : 0),
  },
]

function toVerdict(score: number): Verdict {
  if (score <= 24) return 'Stirring'
  if (score <= 49) return 'Fading'
  if (score <= 79) return 'Dead'
  return 'Long dead'
}

export function deathScore(
  a: RepoAnalysis,
  _now: Date,
): {
  score: number
  verdict: Verdict
  factors: Factor[]
} {
  const rawFactors = EVALUATORS.map(({ name, evaluate }) => ({
    name,
    points: evaluate(a),
  }))
  const unclampedTotal = rawFactors.reduce((sum, f) => sum + f.points, 0)
  const score = Math.max(0, Math.min(100, unclampedTotal))
  const factors = rawFactors.filter((f) => f.points !== 0)
  return { score, verdict: toVerdict(score), factors }
}
