import Groq from 'groq-sdk'
import { z } from 'zod'
import { FATES } from '../../src/shared/types.js'
import { fail, MESSAGES } from './http.js'
import { inventedNumbers, textOf } from './numbers.js'
import { SYSTEM_PROMPT } from './prompts.js'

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

const DEFAULT_MODELS: Record<ModelKind, string> = {
  teaser: 'openai/gpt-oss-120b',
  vision: 'openai/gpt-oss-120b',
}
const MAX_TOKENS: Record<ModelKind, number> = { teaser: 4000, vision: 6000 }

/** Returns the configured client + model, or a 503 Response. Only the key is required. */
export function configure(kind: ModelKind): { client: Groq; model: string } | Response {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) return fail('not_configured', MESSAGES.not_configured)
  const fromEnv = kind === 'teaser' ? process.env.GROQ_MODEL_TEASER : process.env.GROQ_MODEL_VISION
  return { client: new Groq({ apiKey, timeout: 25_000, maxRetries: 0 }), model: fromEnv || DEFAULT_MODELS[kind] }
}

export async function readJson(request: Request): Promise<unknown | undefined> {
  try {
    return await request.json()
  } catch {
    return undefined
  }
}

/** Runs a JSON-schema call (one retry on bad output); returns parsed data or an error Response. */
export async function generate<S extends z.ZodType>(
  client: Groq,
  model: string,
  schema: S,
  user: string,
  effort: 'low' | 'medium',
): Promise<{ data: z.infer<S> } | Response> {
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>
  delete jsonSchema.$schema
  const kind: ModelKind = effort === 'low' ? 'teaser' : 'vision'
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model,
        max_completion_tokens: MAX_TOKENS[kind],
        reasoning_effort: effort,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'result', strict: false, schema: jsonSchema } },
      })
      const content = response.choices[0]?.message?.content
      if (!content) continue
      const parsed = schema.safeParse(JSON.parse(content))
      if (parsed.success) {
        // Invented stats get one retry; on the last attempt the answer is kept rather than lost.
        const invented = inventedNumbers(textOf(parsed.data), user)
        if (invented.length === 0 || attempt === 1) return { data: parsed.data }
      }
    } catch (err) {
      if (err instanceof Groq.RateLimitError) return fail('rate_limited', MESSAGES.rate_limited)
      // Malformed JSON or a schema-validation 400: retry once. Any API/network error: give up.
      if (!(err instanceof SyntaxError || err instanceof Groq.BadRequestError)) return fail('upstream', MESSAGES.upstream)
    }
  }
  return fail('upstream', MESSAGES.upstream)
}
