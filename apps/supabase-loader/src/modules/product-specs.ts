import type { AsyncModuleDefinition, ProductContentRecord, SlotContext } from '../types.ts'
import { commitSlotContent, el, normalizeStringList } from './dom-helpers.ts'

export const productSpecsModule: AsyncModuleDefinition = {
  name: 'product-specs',

  async mount(ctx: SlotContext): Promise<boolean> {
    const handle = (ctx.params.handle || '').trim()
    if (!handle) return false

    const res = await ctx.client.select<ProductContentRecord[]>('storefront_product_content', {
      select:
        'handle,canonical_title,subtitle,intro,primary_function,mixing_ratio,benefits,use_cases,application_steps,faq,verified_at',
      filters: { handle: `eq.${handle}` },
      limit: 1,
      signal: ctx.signal
    })

    const record = Array.isArray(res.data) ? res.data[0] : null
    if (!record) return false

    const doc = ctx.element.ownerDocument
    const wrapper = el(doc, 'div', 'leaf-ssot-card leaf-ssot-product-specs')

    if (record.canonical_title) {
      wrapper.appendChild(el(doc, 'h3', 'leaf-ssot-card__title', record.canonical_title))
    }
    if (record.subtitle) {
      wrapper.appendChild(el(doc, 'p', 'leaf-ssot-card__subtitle', record.subtitle))
    }
    if (record.intro) {
      wrapper.appendChild(el(doc, 'p', 'leaf-ssot-card__intro', record.intro))
    }

    const metaList = el(doc, 'dl', 'leaf-ssot-meta')
    if (record.primary_function) {
      metaList.appendChild(el(doc, 'dt', 'leaf-ssot-meta__label', ctx.locale === 'en' ? 'Primary function' : 'Hauptfunktion'))
      metaList.appendChild(el(doc, 'dd', 'leaf-ssot-meta__value', record.primary_function))
    }
    if (record.mixing_ratio) {
      metaList.appendChild(el(doc, 'dt', 'leaf-ssot-meta__label', ctx.locale === 'en' ? 'Mixing ratio' : 'Mischverhältnis'))
      metaList.appendChild(el(doc, 'dd', 'leaf-ssot-meta__value', record.mixing_ratio))
    }
    if (metaList.childNodes.length > 0) {
      wrapper.appendChild(metaList)
    }

    const benefits = normalizeStringList(record.benefits)
    if (benefits.length > 0) {
      const heading = el(doc, 'h4', 'leaf-ssot-list__title', ctx.locale === 'en' ? 'Key benefits' : 'Vorteile')
      const ul = el(doc, 'ul', 'leaf-ssot-list')
      for (const item of benefits.slice(0, 6)) {
        ul.appendChild(el(doc, 'li', 'leaf-ssot-list__item', item))
      }
      wrapper.appendChild(heading)
      wrapper.appendChild(ul)
    }

    const steps = normalizeStringList(record.application_steps)
    if (steps.length > 0) {
      const heading = el(doc, 'h4', 'leaf-ssot-list__title', ctx.locale === 'en' ? 'Application' : 'Anwendung')
      const ol = el(doc, 'ol', 'leaf-ssot-list leaf-ssot-list--ordered')
      for (const step of steps.slice(0, 5)) {
        ol.appendChild(el(doc, 'li', 'leaf-ssot-list__item', step))
      }
      wrapper.appendChild(heading)
      wrapper.appendChild(ol)
    }

    commitSlotContent(ctx.element, wrapper)
    return true
  }
}
