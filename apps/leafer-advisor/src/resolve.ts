import type { AdvisorConfig, AdvisorCopy, AdvisorQuestion, AdvisorResult } from './types'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const isOption = (value: unknown): value is [string, string] =>
  Array.isArray(value) && value.length >= 2 && typeof value[0] === 'string' && typeof value[1] === 'string'

export function parseAdvisorConfig(raw: string): AdvisorConfig | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !Array.isArray(parsed.questions) || !isRecord(parsed.results)) return null

    const questions: AdvisorQuestion[] = []
    for (const question of parsed.questions) {
      if (!isRecord(question) || typeof question.id !== 'string' || typeof question.label !== 'string') return null
      if (!Array.isArray(question.options) || !question.options.every(isOption) || question.options.length === 0) return null
      questions.push({
        id: question.id,
        label: question.label,
        options: question.options.map(([value, label]) => [value, label]),
      })
    }
    if (!questions.length) return null

    const results: Record<string, AdvisorResult> = {}
    for (const [key, result] of Object.entries(parsed.results)) {
      if (!isRecord(result) || typeof result.text !== 'string' || !Array.isArray(result.links)) return null
      const links = result.links.filter(isOption).map(([href, label]) => [href, label] as [string, string])
      results[key] = { text: result.text, links }
    }
    if (!Object.keys(results).length) return null

    return { questions, results }
  } catch {
    return null
  }
}

export function resolveAdvisorResult(config: AdvisorConfig, answers: Record<string, string>): AdvisorResult | null {
  if (!config.questions.every((question) => answers[question.id])) return null
  const values = config.questions.map((question) => answers[question.id])
  const joined = values.join('|')
  if (config.results[joined]) return config.results[joined]
  for (const value of [...values].reverse()) {
    if (config.results[value]) return config.results[value]
  }
  return config.results.start ?? null
}

export function advisorCopy(locale: string): AdvisorCopy {
  if (locale.toLowerCase().startsWith('en')) {
    return {
      hint: 'Choose what fits your plant right now. You will then see a calm recommendation.',
      resultLead: 'This is a calm reading of your answers:',
      linksLead: 'If it helps, these notes from the shop go with it:',
    }
  }
  return {
    hint: 'Wähle einfach, was gerade zu deiner Pflanze passt. Danach siehst du eine ruhige Einschätzung.',
    resultLead: 'Dazu passt diese Einschätzung:',
    linksLead: 'Wenn du magst, helfen dir diese Hinweise weiter:',
  }
}
