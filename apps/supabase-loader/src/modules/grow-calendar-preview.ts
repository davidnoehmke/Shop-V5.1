import type { AsyncModuleDefinition, GrowCalendarCropRecord, SlotContext } from '../types.ts'
import { commitSlotContent, el } from './dom-helpers.ts'

export const growCalendarPreviewModule: AsyncModuleDefinition = {
  name: 'grow-calendar-preview',

  async mount(ctx: SlotContext): Promise<boolean> {
    const limit = Math.min(Math.max(Number(ctx.params.limit || 6) || 6, 1), 12)
    const category = (ctx.params.category || '').trim()

    const filters: Record<string, string> = { is_published: 'eq.true' }
    if (category) filters.category = `eq.${category}`

    const res = await ctx.client.select<GrowCalendarCropRecord[]>('grow_calendar_crops', {
      select: 'slug,names,category,cultivation_note_de,cultivation_note_en',
      filters,
      order: 'slug.asc',
      limit,
      signal: ctx.signal
    })

    const crops = Array.isArray(res.data) ? res.data : []
    if (crops.length === 0) return false

    const doc = ctx.element.ownerDocument
    const wrapper = el(doc, 'div', 'leaf-ssot-grid leaf-ssot-grow-crops')

    for (const crop of crops) {
      const card = el(doc, 'article', 'leaf-ssot-card')
      const name =
        (ctx.locale === 'en' ? crop.names?.en || crop.names?.de : crop.names?.de || crop.names?.en) || crop.slug
      const note = ctx.locale === 'en' ? crop.cultivation_note_en || crop.cultivation_note_de : crop.cultivation_note_de

      card.appendChild(el(doc, 'h3', 'leaf-ssot-card__title', name))
      if (crop.category) {
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__badge', crop.category))
      }
      if (note) {
        card.appendChild(el(doc, 'p', 'leaf-ssot-card__intro', note))
      }
      wrapper.appendChild(card)
    }

    commitSlotContent(ctx.element, wrapper)
    return true
  }
}
