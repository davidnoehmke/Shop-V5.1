import { createApp } from 'vue'
import { LeaferAdvisor } from './LeaferAdvisor'
import { parseAdvisorConfig } from './resolve'

const mounted = new WeakSet<HTMLElement>()

export function mountAdvisor(section: HTMLElement, index: number): boolean {
  if (mounted.has(section)) return true
  const configNode = section.querySelector<HTMLScriptElement>('script[data-advisor-config]')
  const raw = configNode?.textContent?.trim()
  if (!raw) return false

  const config = parseAdvisorConfig(raw)
  if (!config) return false

  const mountPoint = document.createElement('div')
  mountPoint.className = 'leafer-advisor__mount'
  section.appendChild(mountPoint)

  try {
    createApp(LeaferAdvisor, {
      config,
      groupPrefix: section.id || `leafer-advisor-${index + 1}`,
      locale: document.documentElement.lang || 'de',
    }).mount(mountPoint)
  } catch {
    mountPoint.remove()
    return false
  }

  const fallback = section.querySelector<HTMLElement>('[data-advisor-fallback]')
  if (fallback) fallback.hidden = true
  section.classList.add('leafer-advisor--enhanced')
  mounted.add(section)
  return true
}

export function mountAdvisors(root: ParentNode = document): number {
  const sections = [...root.querySelectorAll<HTMLElement>('section.leafer-advisor')]
  return sections.reduce((count, section, index) => count + (mountAdvisor(section, index) ? 1 : 0), 0)
}

if (typeof document !== 'undefined') {
  const start = () => {
    mountAdvisors()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true })
  else start()
}
