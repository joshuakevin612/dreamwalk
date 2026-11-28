import { buildAnalysis, parseRepo } from './_lib/analysis.js'
import { fail, json } from './_lib/http.js'


function headers(accept = 'application/vnd.github+json'): Record<string, string> {
  const h: Record<string, string> = {
    Accept: accept,
    'User-Agent': 'dreamwalk',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  return h
}

function isRateLimited(res: Response): boolean {
  return (
    res.status === 429 ||
    (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')))
  )
}

export async function GET(request: Request): Promise<Response> {
  const input = new URL(request.url).searchParams.get('repo') ?? ''
  const parsed = parseRepo(input)
  if (!parsed) {
    return fail('bad_repo', 'That is not a grave the sorcerer recognizes. Give him owner/name or a GitHub URL.')
  }
  const { owner, name } = parsed
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`

  try {
    const [repoRes, commitRes, readmeRes, contentsRes] = await Promise.all([
      fetch(base, { headers: headers() }),
      fetch(`${base}/commits?per_page=1`, { headers: headers() }),
      fetch(`${base}/readme`, { headers: headers('application/vnd.github.raw') }),
      fetch(`${base}/contents/`, { headers: headers() }),
    ])

    for (const r of [repoRes, commitRes, readmeRes, contentsRes]) {
      if (isRateLimited(r)) {
        return fail('rate_limited', 'GitHub has stopped answering for now. Wait a while, then try again.')
      }
    }
    if (repoRes.status === 404) {
      return fail('not_found', 'No such grave. The repo is private, misspelled, or never existed.')
    }
    if (!repoRes.ok) return fail('upstream', 'GitHub would not release the body. Try again.')

    const repoJson = await repoRes.json()

    let commitJson: unknown = null
    if (commitRes.ok) {
      const arr = await commitRes.json()
      commitJson = Array.isArray(arr) ? (arr[0] ?? null) : null
    } else if (commitRes.status !== 409 && commitRes.status !== 404) {
      return fail('upstream', 'GitHub would not release the body. Try again.')
    }

    const readme = readmeRes.ok ? await readmeRes.text() : null
    const contents = contentsRes.ok ? await contentsRes.json() : null

    return json(buildAnalysis(repoJson, commitJson, readme, contents, new Date()))
  } catch {
    return fail('upstream', 'GitHub would not release the body. Try again.')
  }
}
