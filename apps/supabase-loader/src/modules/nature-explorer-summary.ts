import type {
  AsyncModuleDefinition,
  LocalizedText,
  NatureLearningIndexPayload,
  NatureLearningScenarioSummary,
  SlotContext
} from '../types.ts'
import { commitSlotContent, el } from './dom-helpers.ts'

function extractScenarios(payload: NatureLearningIndexPayload | null): NatureLearningScenarioSummary[] {
  if (!payload || typeof payload !== 'object') return []
  if (Array.isArray(payload.scenarios)) return payload.scenarios
  const nested = payload.data as { scenarios?: NatureLearningScenarioSummary[] } | undefined
  if (nested && Array.isArray(nested.scenarios)) return nested.scenarios
  return []
}

function resolveLocalized(value: LocalizedText | undefined, locale: 'de' | 'en'): string {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    const primary = locale === 'en' ? value.en : value.de
    const secondary = locale === 'en' ? value.de : value.en
    return (typeof primary === 'string' && primary) || (typeof secondary === 'string' && secondary) || ''
  }
  return ''
}

export const natureExplorerSummaryModule: AsyncModuleDefinition = {
  name: 'nature-explorer-summary',

  async mount(ctx: SlotContext): Promise<boolean> {
    const limit = Math.min(Math.max(Number(ctx.params.limit || 4) || 4, 1), 12)
    const scenarioFilter = (ctx.params.scenario || '').trim()

    const rpcRes = await ctx.client.rpc<NatureLearningIndexPayload>('nature_learning_index', {
      method: 'POST',
      args: {},
      signal: ctx.signal
    })

    const scenarios = extractScenarios(rpcRes.data)
    const filtered = scenarioFilter
      ? scenarios.filter((s) => s.id === scenarioFilter || s.slug === scenarioFilter)
      : scenarios.slice(0, limit)

    if (filtered.length === 0) return false

    const doc = ctx.element.ownerDocument
    const wrapper = el(doc, 'div', 'leaf-ssot-grid leaf-ssot-nature-scenarios')

    for (const scenario of filtered) {
      const card = el(doc, 'article', 'leaf-ssot-card')
      const title =
        resolveLocalized(scenario.title, ctx.locale) ||
        (ctx.locale === 'en' ? scenario.title_en || scenario.title_de : scenario.title_de || scenario.title_en) ||
        scenario.id
      const summary =
        resolveLocalized(scenario.summary, ctx.locale) ||
        (ctx.locale === 'en' ? scenario.summary_en || scenario.summary_de : scenario.summary_de || scenario.summary_en) ||
        ''

      card.appendChild(el(doc, 'h3', 'leaf-ssot-card__title', title))
      if (scenario.era || scenario.soil_type) {
        const badgeText = [scenario.era, scenario.soil_type].filter(Boolean).join(' · ')
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__badge', badgeText))
      }
      if (summary) {
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__intro', summary))
      }
      wrapper.appendChild(card)
    }

    commitSlotContent(ctx.element, wrapper)
    return true
  }
}
