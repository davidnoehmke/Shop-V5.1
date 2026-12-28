export function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

export function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const items: string[] = []
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim()) {
      items.push(entry.trim())
    } else if (entry && typeof entry === 'object') {
      const obj = entry as Record<string, unknown>
      const label = obj.title ?? obj.label ?? obj.name ?? obj.text ?? obj.step
      if (typeof label === 'string' && label.trim()) {
        items.push(label.trim())
      }
    }
  }
  return items
}

/**
 * CLS-safe mount: swaps the dynamic target container inside a Liquid shell
 * (or appends a fresh mount container) and hides any skeleton/fallback placeholders
 * only after real Supabase content is ready.
 */
export function commitSlotContent(slot: HTMLElement, content: HTMLElement): void {
  const skeleton = slot.querySelector<HTMLElement>('[data-leaf-skeleton]')
  if (skeleton) skeleton.hidden = true

  const fallback = slot.querySelector<HTMLElement>('[data-leaf-fallback]')
  if (fallback) fallback.hidden = true

  const target = slot.querySelector<HTMLElement>('[data-leaf-mount]')
  if (target) {
    target.replaceChildren(content)
    target.hidden = false
  } else {
    slot.replaceChildren(content)
  }
}
