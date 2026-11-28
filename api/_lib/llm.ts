import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'
import { FATES } from '../../src/shared/types'
import { fail, MESSAGES } from './http'
import { SYSTEM_PROMPT } from './prompts'

const num = z.number()
export const AnalysisSchema = z.object({
  owner: z.string().max(200),
  name: z.string().max(200),
  fullName: z.string().max(400),
  url: z.string().max(500),
  description: z.string().max(2000).nullable(),
  language: z.string().max(100).nullable(),
  topics: z.array(z.string().max(100)).max(50),
  license: z.string().max(100).nullable(),
  stars: num,
  forks: num,
  openIssues: num,
  archived: z.boolean(),
  createdAt: z.string().max(50),
  pushedAt: z.string().max(50),
  lastCommit: z
    .object({ message: z.string().max(500), date: z.string().max(50), author: z.string().max(200).nullable() })
    .nullable(),
  daysDead: num,
  manifests: z.array(z.string().max(100)).max(30),
  readmeExcerpt: z.string().max(5000).nullable(),
})

export const FateSchema = z.enum(FATES)

export type ModelKind = 'teaser' | 'vision'

/** Returns the configured client + model, or a 503 Response. */
export function configure(kind: ModelKind): { client: Anthropic; model: string } | Response {
  const apiKey = process.env.ANTHROPIC_API_KEY
  const model = kind === 'teaser' ? process.env.ANTHROPIC_MODEL_TEASER : process.env.ANTHROPIC_MODEL_VISION
  if (!apiKey || !model) return fail('not_configured', MESSAGES.not_configured)
  return { client: new Anthropic({ apiKey }), model }
}

export async function readJson(request: Request): Promise<unknown | undefined> {
  try {
    return await request.json()
  } catch {
    return undefined
  }
}

/** Runs a structured-output call; returns parsed data or an error Response. */
export async function generate<S extends z.ZodType>(
  client: Anthropic,
  model: string,
  schema: S,
  user: string,
  effort: 'low' | 'medium',
): Promise<{ data: z.infer<S> } | Response> {
  try {
    const response = await client.messages.parse({
      model,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: user }],
      output_config: { format: zodOutputFormat(schema), effort },
    })
    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      return fail('upstream', MESSAGES.upstream)
    }
    return { data: response.parsed_output as z.infer<S> }
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return fail('rate_limited', MESSAGES.rate_limited)
    if (err instanceof Anthropic.APIError) return fail('upstream', MESSAGES.upstream)
    return fail('upstream', MESSAGES.upstream)
  }
}
