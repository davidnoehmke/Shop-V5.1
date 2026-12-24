import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { MODEL_SCHEMA, instructions } from './contract.mjs';
import { createVisionHandler } from './handler.mjs';

function serviceKey() {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
    if (keys.default) return keys.default;
  } catch { /* Legacy deployments may only export SERVICE_ROLE_KEY. */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}

const url = Deno.env.get('SUPABASE_URL') || '';
const key = serviceKey();
const admin = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const model = Deno.env.get('PLANT_VISION_MODEL') || Deno.env.get('OPENAI_MODEL') || 'gpt-4.1-mini';
const TABLE = 'plant_vision_analyses';
const COLUMNS = 'id,locale,plant_common_name,plant_botanical_name,species_confidence,health_status,issues,summary,recommended_links,model_used,analysis_mode,created_at';

async function fingerprint(req: Request, session: string) {
  const source = (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '').split(',', 1)[0].trim().slice(0, 64);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`leaf-plant-vision:${source}:${session}`));
  return [...new Uint8Array(digest)].slice(0, 12).map((v) => v.toString(16).padStart(2, '0')).join('');
}

async function consume(bucket: string, limit: number, window: number) {
  const { data, error } = await admin!.rpc('consume_storefront_assistant_rate_limit', {
    p_fingerprint: bucket, p_limit: limit, p_window_seconds: window,
  });
  if (error) throw new Error('limiter_unavailable');
  return data === true;
}

async function callVision({ key, imageDataUrl, note, locale }: { key: string; imageDataUrl: string; note: string; locale: string }) {
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    signal: AbortSignal.timeout(45_000),
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      store: false,
      instructions: instructions(locale),
      max_output_tokens: 2400,
      input: [{
        role: 'user',
        content: [
          { type: 'input_text', text: JSON.stringify({ task: 'plant_vision_analysis', locale, userNote: note || null }) },
          { type: 'input_image', image_url: imageDataUrl, detail: 'high' },
        ],
      }],
      text: { format: { type: 'json_schema', name: 'plant_vision_analysis', strict: true, schema: MODEL_SCHEMA } },
    }),
  });
  if (!response.ok) throw new Error(`provider_http_${response.status}`);
  const payload = await response.json();
  if (payload?.status !== 'completed') throw new Error('provider_incomplete');
  const text = (payload.output || []).flatMap((item: any) => item.content || [])
    .filter((item: any) => item.type === 'output_text').map((item: any) => item.text).join('');
  return JSON.parse(text);
}

Deno.serve(createVisionHandler({
  model,
  async getModelKey() {
    const configured = Deno.env.get('OPENAI_API_KEY')?.trim();
    if (configured) return configured;
    if (!admin) return '';
    // Reuse the assistant's server-only secret lookup; never expose the value.
    const { data, error } = await admin.rpc('leaf_read_server_secret', { p_name: 'OPENAI_API_KEY' });
    if (error) return '';
    return typeof data === 'string' ? data.trim() : '';
  },
  async rateStatus(req: Request, input: { action: string; sessionToken: string }) {
    if (!admin) return 'unavailable';
    try {
      const fp = await fingerprint(req, input.sessionToken);
      const buckets: Array<[string, number, number]> = input.action === 'analyze'
        ? [[`plant-vision:analyze:${fp}`, 6, 600], [`plant-vision:analyze:session:${input.sessionToken.slice(0, 64)}`, 6, 600], ['plant-vision:analyze:global', 60, 3600]]
        : [[`plant-vision:read:${fp}`, 60, 600]];
      for (const [bucket, limit, window] of buckets) {
        if (!(await consume(bucket, limit, window))) return 'limited';
      }
      return 'allowed';
    } catch {
      return 'unavailable';
    }
  },
  async saveAnalysis(record: Record<string, unknown>) {
    if (!admin) return null;
    const { data, error } = await admin.from(TABLE).insert(record).select('id,created_at').single();
    if (error) throw new Error(error.code || 'insert_failed');
    return data;
  },
  async getAnalysis(id: string, sessionToken: string) {
    if (!admin) throw new Error('storage_unavailable');
    const { data, error } = await admin.from(TABLE).select(COLUMNS).eq('id', id).eq('session_token', sessionToken).maybeSingle();
    if (error) throw new Error(error.code || 'select_failed');
    return data;
  },
  async listRecent(sessionToken: string, ids: string[]) {
    if (!admin) throw new Error('storage_unavailable');
    let query = admin.from(TABLE).select(COLUMNS).eq('session_token', sessionToken).order('created_at', { ascending: false }).limit(20);
    if (ids.length) query = query.in('id', ids);
    const { data, error } = await query;
    if (error) throw new Error(error.code || 'select_failed');
    return data ?? [];
  },
  log(event: unknown) { console.warn(JSON.stringify(event)); },
}));
