import { deathScore } from '../analysis/deathScore'
import type { RepoAnalysis, Vision } from '../shared/types'

/** Pure: builds the exported vision as markdown. */
export function visionToMarkdown(analysis: RepoAnalysis, vision: Vision, now: Date = new Date()): string {
  const death = deathScore(analysis, now)
  const last = analysis.lastCommit ? `"${analysis.lastCommit.message.split('\n')[0]}"` : 'none'
  const lines = [
    `# ${vision.fate}: ${analysis.fullName}`,
    '',
    `Repo: [${analysis.fullName}](${analysis.url})`,
    '',
    `- Dead for: ${analysis.daysDead} days`,
    `- Death score: ${death.score} (${death.verdict})`,
    `- Stars: ${analysis.stars.toLocaleString('en-US')}`,
    `- Last commit: ${last}`,
    '',
    `## The fate: ${vision.fate}`,
    '',
    vision.opening,
    '',
    '## Steps',
    '',
    ...vision.steps.map((s, i) => `${i + 1}. **${s.title}.** ${s.detail}`),
    '',
    '## Risks',
    '',
    ...vision.risks.map((r) => `- ${r}`),
    '',
    '## Effort',
    '',
    vision.effort,
    '',
    '---',
    'Divined by Dreamwalk',
    '',
  ]
  return lines.join('\n')
}

export function markdownFilename(analysis: RepoAnalysis, vision: Vision): string {
  return `${analysis.name}-${vision.fate}`.toLowerCase().replace(/[^a-z0-9._-]+/g, '-') + '.md'
}

export function downloadMarkdown(analysis: RepoAnalysis, vision: Vision): void {
  const blob = new Blob([visionToMarkdown(analysis, vision)], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = markdownFilename(analysis, vision)
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
