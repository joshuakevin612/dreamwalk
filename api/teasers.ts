import { z } from 'zod'
import { FATES, type TeasersResponse } from '../src/shared/types'
import { fail, json, MESSAGES } from './_lib/http'
import { AnalysisSchema, configure, generate, readJson } from './_lib/llm'
import { teasersUserPrompt } from './_lib/prompts'

const Body = z.object({ analysis: AnalysisSchema })

const teaserText = z.string().describe('One or two sentences in the sorcerer voice.')
const TeaserSchema = z.object({
  Revive: teaserText,
  Modernize: teaserText,
  Rewrite: teaserText,
  Salvage: teaserText,
  Reincarnate: teaserText,
  Bury: teaserText,
})

export async function POST(request: Request): Promise<Response> {
  const body = Body.safeParse(await readJson(request))
  if (!body.success) return fail('bad_request', MESSAGES.bad_request)

  const cfg = configure('teaser')
  if (cfg instanceof Response) return cfg

  const result = await generate(cfg.client, cfg.model, TeaserSchema, teasersUserPrompt(body.data.analysis), 'low')
  if (result instanceof Response) return result

  const out: TeasersResponse = { teasers: FATES.map((f) => result.data[f]) }
  return json(out)
}
