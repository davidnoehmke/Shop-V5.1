import type {
  AsyncModuleDefinition,
  EcosystemHotspotRecord,
  EcosystemRegionRecord,
  SlotContext
} from '../types.ts'
import { commitSlotContent, el } from './dom-helpers.ts'

export const ecosystemKnowledgeModule: AsyncModuleDefinition = {
  name: 'ecosystem-knowledge',

  async mount(ctx: SlotContext): Promise<boolean> {
    const regionSlug = (ctx.params.region || '').trim()
    const limit = Math.min(Math.max(Number(ctx.params.limit || 4) || 4, 1), 10)

    const [regionsRes, hotspotsRes] = await Promise.all([
      ctx.client.select<EcosystemRegionRecord[]>('ecosystem_public_regions', {
        select: 'slug,title_de,title_en,biome,summary_de,ecological_role_de',
        filters: regionSlug ? { slug: `eq.${regionSlug}` } : undefined,
        limit,
        signal: ctx.signal
      }),
      ctx.client.select<EcosystemHotspotRecord[]>('ecosystem_public_hotspots', {
        select: 'slug,region_slug,title_de,category,teaser_de',
        filters: regionSlug ? { region_slug: `eq.${regionSlug}` } : undefined,
        order: 'priority.asc',
        limit,
        signal: ctx.signal
      })
    ])

    const regions = Array.isArray(regionsRes.data) ? regionsRes.data : []
    const hotspots = Array.isArray(hotspotsRes.data) ? hotspotsRes.data : []
    if (regions.length === 0 && hotspots.length === 0) return false

    const doc = ctx.element.ownerDocument
    const wrapper = el(doc, 'div', 'leaf-ssot-grid leaf-ssot-ecosystem')

    for (const region of regions) {
      const card = el(doc, 'article', 'leaf-ssot-card')
      const title = ctx.locale === 'en' ? region.title_en || region.title_de : region.title_de
      card.appendChild(el(doc, 'h3', 'leaf-ssot-card__title', title))
      if (region.biome) {
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__badge', region.biome))
      }
      if (region.summary_de) {
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__intro', region.summary_de))
      }
      wrapper.appendChild(card)
    }

    for (const hotspot of hotspots) {
      const card = el(doc, 'article', 'leaf-ssot-card leaf-ssot-card--hotspot')
      card.appendChild(el(doc, 'h4', 'leaf-ssot-card__title', hotspot.title_de))
      if (hotspot.category) {
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__badge', hotspot.category))
      }
      if (hotspot.teaser_de) {
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__intro', hotspot.teaser_de))
      }
      wrapper.appendChild(card)
    }

    commitSlotContent(ctx.element, wrapper)
    return true
  }
}
