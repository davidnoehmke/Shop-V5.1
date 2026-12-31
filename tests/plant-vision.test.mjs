import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validateRequest, validateJpegDataUrl, sanitizeModelResult, normalizeCategory, recommendLinks,
  isAllowedOrigin, awaitingKeyResponse, MODEL_SCHEMA,
} from '../supabase/functions/plant-vision-analyzer/contract.mjs';
import { createVisionHandler } from '../supabase/functions/plant-vision-analyzer/handler.mjs';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const SESSION = 'a'.repeat(48);

function jpegDataUrl(bytes = 400) {
  const buf = Buffer.alloc(bytes, 0x11);
  buf[0] = 0xff; buf[1] = 0xd8; buf[2] = 0xff; buf[bytes - 2] = 0xff; buf[bytes - 1] = 0xd9;
  return 'data:image/jpeg;base64,' + buf.toString('base64');
}

test('payload validation accepts a JPEG analysis request and normalizes fields', () => {
  const out = validateRequest({ action: 'analyze', imageDataUrl: jpegDataUrl(), note: '  steht am Fenster ', locale: 'en', sessionToken: SESSION });
  assert.equal(out.action, 'analyze');
  assert.equal(out.note, 'steht am Fenster');
  assert.equal(out.locale, 'en');
});

test('payload validation rejects bad images, tokens, locales and notes', () => {
  assert.throws(() => validateJpegDataUrl('data:image/png;base64,AAAA'), /invalid_image/);
  assert.throws(() => validateJpegDataUrl('data:image/jpeg;base64,' + Buffer.alloc(300, 1).toString('base64')), /invalid_image/);
  assert.throws(() => validateJpegDataUrl(jpegDataUrl(950000)), /invalid_image/);
  assert.throws(() => validateRequest({ imageDataUrl: jpegDataUrl(), sessionToken: 'short' }), /invalid_session_token/);
  assert.throws(() => validateRequest({ imageDataUrl: jpegDataUrl(), sessionToken: SESSION, locale: 'fr' }), /invalid_locale/);
  assert.throws(() => validateRequest({ imageDataUrl: jpegDataUrl(), sessionToken: SESSION, note: 'x'.repeat(401) }), /invalid_note/);
  assert.throws(() => validateRequest({ action: 'drop', sessionToken: SESSION }), /invalid_action/);
  assert.throws(() => validateRequest({ action: 'get_analysis', id: 'nope', sessionToken: SESSION }), /invalid_id/);
});

test('issue categorization maps synonyms into the four visible categories', () => {
  assert.equal(normalizeCategory('pest'), 'pest');
  assert.equal(normalizeCategory('Schädlingsbefall'), 'pest');
  assert.equal(normalizeCategory('Nährstoffmangel'), 'nutrient_deficiency');
  assert.equal(normalizeCategory('fungal disease'), 'disease');
  assert.equal(normalizeCategory('light'), 'environment');
  const clean = sanitizeModelResult({
    is_plant: true, plant_common_name: 'Monstera', plant_botanical_name: 'Monstera deliciosa', species_confidence: 1.4,
    health_status: 'healthy', observations: ['Gelbe Blätter'], summary: 'Sichtbar gelbe Blätter.',
    issues: [{ category: 'Nährstoffmangel', title: 'Möglicher Nährstoffmangel', severity: 'high', visible_evidence: ['gleichmäßig gelb'], immediate_actions: ['Düngung prüfen'] }],
  });
  assert.equal(clean.species_confidence, 1);
  assert.equal(clean.issues[0].category, 'nutrient_deficiency');
  assert.equal(clean.health_status, 'attention');
  assert.deepEqual(MODEL_SCHEMA.properties.issues.items.properties.category.enum, ['pest', 'nutrient_deficiency', 'disease', 'environment']);
});

test('recommended links only use verified LEAFerservice paths and are localized', () => {
  const links = recommendLinks({ issues: [{ category: 'environment', title: 'Lichtmangel', immediate_actions: ['Heller stellen'], visible_evidence: [] }] }, 'en');
  assert.ok(links.some((l) => l.path === '/pages/pflanzenlicht-konfigurator'));
  assert.ok(links.every((l) => /^\/(collections|pages)\/[a-z0-9-]+$/.test(l.path)));
  assert.equal(links.find((l) => l.path === '/pages/pflanzenlicht-konfigurator').label, 'Plant light configurator');
  const pest = recommendLinks({ issues: [{ category: 'pest', title: 'Spinnmilben', immediate_actions: [], visible_evidence: [] }] }, 'de');
  assert.ok(pest.some((l) => l.path === '/collections/pflanzenpflege-werkzeuge'));
});

test('CORS allowlist covers the storefront, Shopify domain and localhost only', () => {
  for (const o of ['https://leaferservice.com', 'https://www.leaferservice.com', 'https://edquz9-1p.myshopify.com', 'http://localhost:9292', 'http://127.0.0.1:3000']) assert.ok(isAllowedOrigin(o), o);
  for (const o of ['https://evil.example', 'http://leaferservice.com', 'https://leaferservice.com.evil.example']) assert.equal(isAllowedOrigin(o), false, o);
});

function handlerWith(overrides = {}) {
  const saved = [];
  const handler = createVisionHandler({
    model: 'gpt-4.1-mini',
    rateStatus: async () => 'allowed',
    getModelKey: async () => '',
    analyze: async () => { throw new Error('should not be called'); },
    saveAnalysis: async (r) => { saved.push(r); return { id: '11111111-1111-4111-8111-111111111111', created_at: 'now' }; },
    getAnalysis: async (id, token) => (token === SESSION ? { id, locale: 'de', issues: [], summary: 's', recommended_links: [], analysis_mode: 'openai_vision' } : null),
    listRecent: async () => [],
    ...overrides,
  });
  return { handler, saved };
}
const post = (body, origin = 'https://leaferservice.com') => new Request('https://x/functions/v1/plant-vision-analyzer', {
  method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(body),
});

test('missing OpenAI key returns honest awaiting_openai_key with HTTP 200', async () => {
  const { handler, saved } = handlerWith();
  const res = await handler(post({ action: 'analyze', imageDataUrl: jpegDataUrl(), sessionToken: SESSION }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.mode, 'awaiting_openai_key');
  assert.equal(saved.length, 0);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://leaferservice.com');
  assert.match(awaitingKeyResponse('en').message, /OpenAI/);
});

test('successful analysis is saved with session token and returned structured', async () => {
  const { handler, saved } = handlerWith({
    getModelKey: async () => 'k',
    analyze: async () => ({ is_plant: true, plant_common_name: 'Efeutute', plant_botanical_name: 'Epipremnum aureum', species_confidence: 0.82,
      health_status: 'attention', observations: ['Gespinst'], summary: 'Feines Gespinst sichtbar.',
      issues: [{ category: 'pest', title: 'Hinweis auf Spinnmilben', severity: 'medium', visible_evidence: ['Gespinst'], immediate_actions: ['Isolieren'] }] }),
  });
  const res = await handler(post({ action: 'analyze', imageDataUrl: jpegDataUrl(), sessionToken: SESSION, note: 'dunkel' }));
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.id, '11111111-1111-4111-8111-111111111111');
  assert.equal(body.issues[0].category, 'pest');
  assert.equal(saved[0].session_token, SESSION);
  assert.equal(saved[0].analysis_mode, 'openai_vision');
});

test('foreign origins are rejected and reads stay scoped to the session token', async () => {
  const { handler } = handlerWith();
  assert.equal((await handler(post({ action: 'list_recent', sessionToken: SESSION }, 'https://evil.example'))).status, 403);
  const miss = await handler(post({ action: 'get_analysis', id: '11111111-1111-4111-8111-111111111111', sessionToken: 'b'.repeat(48) }));
  assert.equal(miss.status, 404);
  const hit = await handler(post({ action: 'get_analysis', id: '11111111-1111-4111-8111-111111111111', sessionToken: SESSION }));
  assert.equal(hit.status, 200);
  const limited = handlerWith({ rateStatus: async () => 'limited' }).handler;
  assert.equal((await limited(post({ action: 'analyze', imageDataUrl: jpegDataUrl(), sessionToken: SESSION }))).status, 429);
});

test('widget is rendered beside the assistant and ships camera capture, compression and i18n', () => {
  const theme = read('layout/theme.liquid');
  assert.match(theme, /\{% render 'leaf-shop-assistant' %\}\s*\{% render 'leaf-plant-vision-widget' %\}/);
  const snippet = read('snippets/leaf-plant-vision-widget.liquid');
  assert.match(snippet, /accept="image\/\*" capture="environment"/);
  assert.match(snippet, /request\.locale\.iso_code == 'en'/);
  assert.match(snippet, /functions\/v1\/plant-vision-analyzer/);
  const js = read('assets/leaf-plant-vision.js');
  assert.match(js, /MAX_EDGE = 1280/);
  assert.match(js, /toDataURL\('image\/jpeg', quality\)/);
  assert.match(read('assets/leaf-plant-vision.css'), /leaf-plant-vision__trigger/);
  const sql = read('supabase/migrations/20261224110000_plant_vision_analyses.sql');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /\(session_token, created_at desc\)/);
});
