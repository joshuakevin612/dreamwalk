/**
 * Guards against the LLM inventing stats. Any number of 100 or more in the output must appear in the
 * repo data it was given. Small numbers (step counts, "Node 20", version parts) and years are allowed.
 */
const NUMBER = /\d[\d,]*(?:\.\d+)?/g

function numbersIn(text: string): string[] {
  // Models sometimes group thousands with a thin or no-break space: "2 481".
  const joined = text.replace(/(\d)[   ](?=\d{3}\b)/g, '$1')
  return (joined.match(NUMBER) ?? []).map((n) => n.replace(/,/g, '').replace(/\.\d+$/, ''))
}

/** Returns the numbers in `output` that are not found in `source`. */
export function inventedNumbers(output: string, source: string): string[] {
  const known = new Set(numbersIn(source))
  const bad = numbersIn(output).filter((n) => {
    const v = Number(n)
    if (!Number.isFinite(v) || v < 100) return false
    if (v >= 1990 && v <= 2100) return false // years
    return !known.has(n)
  })
  return [...new Set(bad)]
}

/** All string values inside a parsed LLM result, joined, so it can be checked as one text. */
export function textOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map(textOf).join('\n')
  if (value && typeof value === 'object') return Object.values(value).map(textOf).join('\n')
  return ''
}
