export type ConversationLocale = 'de' | 'en';

// Only public shop routes have microphone access to this assistant. Never pass
// search terms, query strings, hashes or account/order paths to the model.
const PUBLIC_ROUTE = /^\/(?:en\/)?(?:collections|products|blogs|pages|policies)(?:\/[a-z\d][a-z\d-]*)*$/i;
const PUBLIC_WORLD_OR_BRAND = /^\/(?:welten|marken|en\/(?:worlds|brands))\/[a-z\d][a-z\d-]*$/i;
const PUBLIC_TOOLS = new Set([
  '/raumplaner-3d', '/pflanzenlicht-vergleich', '/pflanzenlampe-stromkosten-rechner',
  '/en/room-planner-3d', '/en/raumplaner-3d', '/en/substrate',
  '/en/pflanzenlicht-vergleich', '/en/grow-light-electricity-cost-calculator',
]);

export function conversationPath(pathname: string): string | null {
  if (pathname.length > 240) return null;
  const path = pathname === '/' ? pathname : pathname.replace(/\/$/, '');
  if (/^\/(?:en(?:\/(?:search|cart))?|search|cart)?$/.test(path) ||
      PUBLIC_ROUTE.test(path) || PUBLIC_WORLD_OR_BRAND.test(path) || PUBLIC_TOOLS.has(path)) return path;
  return null;
}

export function conversationLocale(path: string): ConversationLocale {
  return path === '/en' || path.startsWith('/en/') ? 'en' : 'de';
}

export function routeContextEvent(pathname: string) {
  const path = conversationPath(pathname);
  if (!path) return null;
  return {
    type: 'conversation.item.create',
    item: {
      type: 'message',
      role: 'system',
      content: [{type: 'input_text', text:
        'The storefront changed pages. Current public pathname: ' + JSON.stringify(path) +
        '. Use it to resolve references such as "this page". Keep the conversation and the visitor’s chosen language. For current shop facts still verify with lookup_leaf_knowledge. Do not speak or navigate solely because of this update.'}],
    },
  };
}

export function createVoiceRun() {
  let active: AbortController | null = null;
  return {
    start() {
      if (active) return null;
      active = new AbortController();
      return active.signal;
    },
    isCurrent(signal: AbortSignal) {
      return !!active && active.signal === signal && !signal.aborted;
    },
    stop() {
      const current = active;
      active = null;
      current?.abort();
    },
  };
}

const destinations = {
  lights: {de: '/collections/pflanzenbeleuchtung', en: '/en/collections/pflanzenbeleuchtung'},
  explorer: {de: '/pages/nature-explorer', en: '/en/pages/nature-explorer'},
  room: {de: '/raumplaner-3d', en: '/en/room-planner-3d'},
};

export function typedNavigationDestination(message: string, locale: ConversationLocale) {
  const clean = message.trim().toLowerCase().normalize('NFC').replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ');
  const command = /^(?:bitte )?(?:bring(?:e)? mich(?: bitte)? (?:zur|zum|zu)|geh(?:e)? (?:zur|zum|zu)|öffne|zeig(?:e)? mir|please (?:take me to|go to|open|show me)|take me to|go to|navigate to|open|show me)(?: bitte)? (.+?)(?: bitte| please)?[.!]?$/.exec(clean);
  if (!command) return null;
  const target = command[1].replace(/^(?:die |den |das |der |dem |the )/, '');
  if (/^(?:pflanzenlicht[- ]übersicht|pflanzenbeleuchtung|grow[- ]light overview|grow lights overview|plant lighting overview)$/.test(target)) return destinations.lights[locale];
  if (target === 'nature explorer') return destinations.explorer[locale];
  if (/^(?:3d[- ]raumplaner|raumplaner|3d[- ]room planner|room planner)$/.test(target)) return destinations.room[locale];
  return null;
}
