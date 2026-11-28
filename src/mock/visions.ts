import type { Fate, RepoAnalysis, Vision as ApiVision } from '../shared/types'

export interface Vision {
  name: string
  teaser: string
  steps: string[]
}

// Order matches the wheel: wedge 0 sits at the top, then clockwise.
export const VISIONS: Vision[] = [
  {
    name: 'Revive',
    teaser: "The repo died 612 days ago. Its last words: 'fix typo'. The tests still pass, which is the unsettling part.",
    steps: ['Pin the toolchain it last built with', 'Fix the 3 failing CI jobs', 'Cut a patch release and announce it'],
  },
  {
    name: 'Modernize',
    teaser: '14 of 31 dependencies are older than your last laptop. Two were deprecated by their own authors.',
    steps: ['Upgrade the runtime one major version at a time', 'Replace the two deprecated packages', 'Add types to the public API'],
  },
  {
    name: 'Rewrite',
    teaser: 'The core is 3,400 lines in a single file. It works. Nobody remembers why.',
    steps: ['Write tests that pin current behavior', 'Split the core into four modules', 'Rebuild each module behind the same tests'],
  },
  {
    name: 'Salvage',
    teaser: 'Three parts are worth keeping: the parser, the retry queue, the config loader. The rest is ballast.',
    steps: ['Extract the parser as a standalone package', 'Publish the retry queue with its tests', 'Archive what is left'],
  },
  {
    name: 'Reincarnate',
    teaser: 'Same idea, new body. The 2019 design would fit in a tenth of the code today.',
    steps: ['Write the one-page spec of what it did', 'Pick a current stack', 'Port the data model, leave the rest behind'],
  },
  {
    name: 'Bury',
    teaser: '1,284 people starred it. Nobody answered the issues. Archive it with a note and let it rest.',
    steps: ['Write a final README pointing to alternatives', 'Close open issues with a kind note', 'Archive the repository'],
  },
]

export const MOCK_STATS = {
  daysDead: 612,
  stars: 1284,
  lastCommit: 'fix typo',
}


/** Fallback teasers, in wheel order. */
export const MOCK_TEASERS: string[] = VISIONS.map((v) => v.teaser)

/** Adapts a mock entry to the API's Vision shape, used when the backend cannot answer. */
export function mockVision(index: number): ApiVision {
  const v = VISIONS[index]
  return {
    fate: v.name as Fate,
    opening: v.teaser,
    steps: v.steps.map((title) => ({ title, detail: '' })),
    risks: [],
    effort: '',
  }
}

/** A stand-in analysis so the export still works offline. */
export function mockAnalysis(fullName: string): RepoAnalysis {
  const [owner = 'unknown', name = fullName] = fullName.split('/')
  return {
    owner, name, fullName, url: `https://github.com/${fullName}`,
    description: null, language: null, topics: [], license: null,
    stars: MOCK_STATS.stars, forks: 0, openIssues: 0, archived: false,
    createdAt: '', pushedAt: '',
    lastCommit: { message: MOCK_STATS.lastCommit, date: '', author: null },
    daysDead: MOCK_STATS.daysDead, manifests: [], readmeExcerpt: null,
  }
}
