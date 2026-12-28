import {
  MAX_BODY_BYTES,
  awaitingKeyResponse,
  isAllowedOrigin,
  recommendLinks,
  rowToResult,
  sanitizeModelResult,
  validateRequest,
} from './contract.mjs';

function corsHeaders(origin) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-methods': 'POST, GET, OPTIONS',
    'access-control-allow-headers': 'content-type, apikey, authorization, x-client-info',
    'access-control-max-age': '600',
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    vary: 'Origin',
  };
  if (origin && isAllowedOrigin(origin)) headers['access-control-allow-origin'] = origin;
  return headers;
}

function json(origin, status, body, retryAfter) {
  const headers = corsHeaders(origin);
  if (status === 405) headers.allow = 'POST, GET, OPTIONS';
  if (retryAfter) headers['retry-after'] = String(retryAfter);
  return new Response(JSON.stringify(body), { status, headers });
}

async function readJson(req) {
  if (req.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') throw new Error('invalid_content_type');
  if (Number(req.headers.get('content-length') || 0) > MAX_BODY_BYTES) throw new Error('payload_too_large');
  if (!req.body) throw new Error('invalid_request');
  const reader = req.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) { await reader.cancel(); throw new Error('payload_too_large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch { throw new Error('invalid_request'); }
}

function readGet(url) {
  const params = new URL(url).searchParams;
  const ids = params.get('ids');
  return {
    action: params.get('action') || (params.get('id') ? 'get_analysis' : 'list_recent'),
    id: params.get('id') || undefined,
    ids: ids ? ids.split(',').filter(Boolean) : undefined,
    sessionToken: params.get('sessionToken') || params.get('session_token') || undefined,
    locale: params.get('locale') || undefined,
  };
}

export function createVisionHandler(deps) {
  return async function handle(req) {
    const origin = req.headers.get('origin') || '';
    if (origin && !isAllowedOrigin(origin)) return json(origin, 403, { error: 'origin_not_allowed' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (req.method !== 'POST' && req.method !== 'GET') return json(origin, 405, { error: 'method_not_allowed' });

    let input;
    try {
      const body = req.method === 'GET' ? readGet(req.url) : await readJson(req);
      if (req.method === 'GET' && (body.action === 'analyze')) throw new Error('invalid_action');
      input = validateRequest(body);
    } catch (error) {
      const code = error instanceof Error ? error.message : 'invalid_request';
      if (code === 'payload_too_large') return json(origin, 413, { error: code });
      if (code === 'invalid_content_type') return json(origin, 415, { error: code });
      return json(origin, 400, { error: /^(invalid_|payload_)/.test(code) ? code : 'invalid_request' });
    }

    try {
      const rate = await deps.rateStatus(req, input);
      if (rate === 'limited') return json(origin, 429, { error: 'rate_limited' }, 600);
      if (rate === 'unavailable' && input.action === 'analyze') {
        return json(origin, 503, { error: 'temporarily_unavailable' }, 60);
      }

      if (input.action === 'get_analysis') {
        const row = await deps.getAnalysis(input.id, input.sessionToken);
        if (!row) return json(origin, 404, { error: 'not_found' });
        return json(origin, 200, rowToResult(row));
      }
      if (input.action === 'list_recent') {
        const rows = await deps.listRecent(input.sessionToken, input.ids);
        return json(origin, 200, { analyses: rows.map(rowToResult) });
      }

      const key = await deps.getModelKey();
      if (!key) return json(origin, 200, awaitingKeyResponse(input.locale));

      let result;
      try {
        result = sanitizeModelResult(await deps.analyze({ key, imageDataUrl: input.imageDataUrl, note: input.note, locale: input.locale }));
      } catch (error) {
        deps.log?.({ event: 'model_failed', reason: error instanceof Error ? error.message.slice(0, 80) : 'error' });
        return json(origin, 200, {
          mode: 'analysis_unavailable',
          analysis_mode: 'fallback',
          saved: false,
          message: input.locale === 'en'
            ? 'The image analysis is temporarily unavailable. Please try again in a few minutes.'
            : 'Die Bildanalyse ist gerade vorübergehend nicht verfügbar. Bitte versuche es in ein paar Minuten erneut.',
        });
      }

      const recommended = recommendLinks(result, input.locale);
      const record = {
        session_token: input.sessionToken,
        locale: input.locale,
        plant_common_name: result.plant_common_name,
        plant_botanical_name: result.plant_botanical_name,
        species_confidence: result.species_confidence,
        health_status: result.health_status,
        issues: result.issues,
        summary: result.summary,
        recommended_links: recommended,
        model_used: deps.model,
        analysis_mode: 'openai_vision',
      };
      let saved = null;
      try { saved = await deps.saveAnalysis(record); } catch (error) {
        deps.log?.({ event: 'save_failed', reason: error instanceof Error ? error.message.slice(0, 80) : 'error' });
      }
      return json(origin, 200, {
        ...rowToResult({ ...record, id: saved?.id ?? null, created_at: saved?.created_at ?? new Date().toISOString() }),
        is_plant: result.is_plant,
        observations: result.observations,
        saved: Boolean(saved?.id),
      });
    } catch (error) {
      deps.log?.({ event: 'vision_failed', reason: error instanceof Error ? error.message.slice(0, 80) : 'error' });
      return json(origin, 503, { error: 'temporarily_unavailable' }, 60);
    }
  };
}
