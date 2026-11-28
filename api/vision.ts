import { z } from 'zod'
import type { Vision } from '../src/shared/types.js'
import { fail, json, MESSAGES } from './_lib/http.js'
import { AnalysisSchema, FateSchema, configure, generate, readJson } from './_lib/llm.js'
import { visionUserPrompt } from './_lib/prompts.js'

const Body = z.object({ analysis: AnalysisSchema, fate: FateSchema })

const VisionSchema = z.object({
  opening: z.string().describe('Three sentences or fewer.'),
  steps: z.array(z.object({ title: z.string(), detail: z.string() })).describe('3 to 6 concrete steps.'),
  risks: z.array(z.string()).describe('1 to 3 risks.'),
  effort: z.string().describe('Short estimate, e.g. "2 weekends".'),
})

export async function POST(request: Request): Promise<Response> {
  const body = Body.safeParse(await readJson(request))
  if (!body.success) return fail('bad_request', MESSAGES.bad_request)

  const cfg = configure('vision')
  if (cfg instanceof Response) return cfg

  const { analysis, fate } = body.data
  const result = await generate(cfg.client, cfg.model, VisionSchema, visionUserPrompt(analysis, fate), 'medium')
  if (result instanceof Response) return result

  const d = result.data
  const out: Vision = {
    fate,
    opening: d.opening,
    steps: d.steps.slice(0, 6),
    risks: d.risks.slice(0, 3),
    effort: d.effort,
  }
  if (out.steps.length < 3 || out.risks.length < 1) return fail('upstream', MESSAGES.upstream)
  return json(out)
}
