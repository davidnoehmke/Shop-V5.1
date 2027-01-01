const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');

function runtime(key = '', vaultKey = '', datasets = {}, {limit = () => ({data: true}), ragEnv = {}, ragResponse} = {}) {
  const requests = [];
  const limits = [];
  const from = name => {
    let rows = [...(datasets[name] || [])];
    return {
      select() { return this; },
      not(column, op, value) { rows = rows.filter(row => row[column] !== value && row[column] !== undefined); return this; },
      in(column, values) { rows = rows.filter(row => values.includes(row[column])); return this; },
      eq(column, value) { rows = rows.filter(row => row[column] === value); return this; },
      order() { return this; },
      limit(value) { rows = rows.slice(0, value); return this; },
      maybeSingle() { return Promise.resolve({ data: rows[0] || null, error: null }); },
      range(start, end) { return Promise.resolve({ data: rows.slice(start, end + 1), error: null }); }
    };
  };
  let handler;
  const scope = vm.createContext({
    Request, Response, FormData, URL, TextEncoder, TextDecoder, crypto: globalThis.crypto, AbortSignal, console,
    jpeg: {},
    // The production codec's actual decode/re-encode is exercised by the shared Photo v2 tests.
    normalizePhoto: value => {
      if (value !== plantImage) throw new Error('invalid_image');
      return sanitizedImage;
    },
    createClient: (_url, key) => ({ from: name => {
      if (key === 'test-publishable' && name === 'storefront_product_content') {
        const eligible = new Set(datasets.publication_ids || (datasets.shopify_resource_snapshots || []).filter(r => r.status === 'ACTIVE' && r.published).map(r => r.shopify_id));
        const query = from(name); return query.in('product_gid', [...eligible]);
      }
      return from(name);
    }, rpc: async (name, args) => {
      if (name === 'leaf_read_server_secret') return {data: vaultKey};
      limits.push(args);
      return limit(args);
    } }),
    Deno: { env: { get: name => ({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test-service', SUPABASE_ANON_KEY: 'test-publishable', OPENAI_API_KEY: key, ...ragEnv })[name] }, serve: value => { handler = value; } },
    fetch: async (url, options) => {
      if (url.endsWith('/v1/retrieve')) {
        requests.push({url, ...JSON.parse(options.body), redirect:options.redirect});
        return ragResponse ? ragResponse(options) : Response.json({schema:1, generated_at:new Date().toISOString(), hits:[]});
      }
      if (url.endsWith('/realtime/calls')) {
        requests.push({ url, config: JSON.parse(options.body.get('session')), sdp: options.body.get('sdp') });
        return new Response('v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n');
      }
      requests.push({ url, ...JSON.parse(options.body) });
      return Response.json({ output_text: 'Bims hält die Mischung luftig. Welche Pflanze möchtest du umtopfen?' });
    }
  });
  const source = fs.readFileSync('supabase/functions/storefront-assistant/index.ts', 'utf8').replace(/^import [^\r\n]*;\r?\n/gm, '');
  vm.runInContext(stripTypeScriptTypes(source), scope);
  const send = (body, headers = {}) => handler(new Request('https://example.test', {
    method: 'POST', headers: {origin: 'https://leaferservice.com', 'content-type': 'application/json', ...headers},
    body: JSON.stringify(body),
  }));
  return { requests, limits, send, raw: handler, publicContext: scope.publicVoiceContext };
}
const offer = 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';

const plantImage = 'data:image/jpeg;base64,ZmFrZS1wbGFudC1pbWFnZS1wYXlsb2Fk';
const sanitizedImage = 'data:image/jpeg;base64,c2FuaXRpemVkLXBpeGVscw==';

test('plant images are forwarded to the Responses API as bounded vision input', async () => {
  const app = runtime('private-key');
  const response = await app.send({ images: [plantImage], message: 'Was ist auf dem Blatt sichtbar?' });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.capabilities.image_analysis, true);
  assert.equal(result.analysis_mode, 'image');
  assert.equal(app.requests.length, 1);
  assert.equal(app.requests[0].store, false);
  assert.equal(app.requests[0].input[0].content[0].type, 'input_text');
  assert.equal(app.requests[0].input[0].content[1].type, 'input_image');
  assert.equal(app.requests[0].input[0].content[1].image_url, sanitizedImage);
  assert.equal(app.requests[0].input[0].content[1].detail, 'high');
  assert.match(app.requests[0].instructions, /separate visible observations from interpretation/i);
  assert.match(app.requests[0].instructions, /Never present a pest, pathogen, nutrient deficiency or watering diagnosis as certain/i);
});

test('image analysis rejects unsupported files and more than three images before any model call', async () => {
  const invalid = runtime('private-key');
  const invalidResponse = await invalid.send({ images: ['data:image/gif;base64,ZmFrZS1pbWFnZS1wYXlsb2Fk'], message: 'Analyse' });
  assert.equal(invalidResponse.status, 415);
  assert.equal(invalid.requests.length, 0);
  const many = runtime('private-key');
  const manyResponse = await many.send({ images: [plantImage, plantImage, plantImage, plantImage], message: 'Analyse' });
  assert.equal(manyResponse.status, 400);
  assert.equal((await manyResponse.json()).error, 'too_many_images');
  assert.equal(many.requests.length, 0);
});

test('image analysis never falls back to a text-only pretend diagnosis without model credentials', async () => {
  const app = runtime();
  const response = await app.send({ images: [plantImage], message: 'Was siehst du?' });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'image_analysis_unavailable');
  assert.equal(app.requests.length, 0);
});

test('voice setup reports unavailable when no model credential is configured', async () => {
  const app = runtime();
  const response = await app.send({ action: 'voice_connect', sdp: offer, locale: 'de' });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'voice_unavailable');
  assert.equal(app.requests.length, 0);
});

test('server creates slow natural voice with automatic interruption and prior context without exposing credentials', async () => {
  const app = runtime('', 'private-vault-key');
  const response = await app.send({ action: 'voice_connect', sdp: offer, locale: 'de', history: [{ role: 'user', content: 'Meine Alocasia braucht ein neues Substrat.' }] });
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.equal(JSON.parse(text).capabilities.image_analysis, true);
  assert.equal(JSON.parse(text).capabilities.realtime_image, false);
  assert.doesNotMatch(text, /private-vault-key/);
  const { config } = app.requests[0];
  assert.equal(config.audio.output.voice, 'marin');
  assert.equal(config.audio.output.speed, .8);
  assert.equal(config.audio.input.turn_detection.interrupt_response, true);
  assert.equal(config.audio.input.turn_detection.type, 'semantic_vad');
  assert.match(config.instructions, /Alocasia/);
  assert.match(config.instructions, /concrete shop facts call lookup_leaf_knowledge/i);
  assert.match(config.instructions, /established horticultural principles/i);
  assert.ok(config.tools.some(tool => tool.name === 'navigate_storefront'));
  assert.ok(config.tools.some(tool => tool.name === 'read_leaf_article'));
  assert.match(config.instructions, /read an article aloud/);
});

test('voice preserves legacy automatic replies and deployed opt-in client turn control', async () => {
  for (const [options, clientTurnControl] of [
    [{}, false], [{client_turn_control: false}, false], [{client_turn_control: true}, true],
  ]) {
    const app = runtime('key');
    const response = await app.send({action: 'voice_connect', sdp: offer, ...options});
    assert.equal(response.status, 200);
    assert.equal((await response.json()).capabilities.client_turn_control, clientTurnControl);
    const detection = app.requests[0].config.audio.input.turn_detection;
    assert.equal(detection.create_response, !clientTurnControl);
    assert.equal(detection.interrupt_response, true);
  }
});

test('voice accepts only bounded audio offers and does not create video calls', async () => {
  const app = runtime('key');
  const response = await app.send({ action: 'voice_connect', sdp: offer + 'm=video 9 UDP/TLS/RTP/SAVPF 96\r\n' });
  assert.equal(response.status, 400);
  assert.equal(app.requests.length, 0);
});

test('text replies retain follow-up context and advertise optional image analysis', async () => {
  const app = runtime('key');
  const response = await app.send({ message: 'Wie viel davon?', history: [{ role: 'user', content: 'Was macht Bims?' }], locale: 'de' });
  const result = await response.json();
  assert.equal(result.capabilities.image_analysis, true);
  assert.equal(app.requests[0].store, false);
  assert.equal(app.requests[0].input[0].content, 'Was macht Bims?');
  assert.match(app.requests[0].instructions, /general horticultural advice/i);
});

function knowledgeFixture() {
  return {
    storefront_product_content: [{ product_gid: 'p1', handle: 'venso-indoor', canonical_title: 'Venso Indoor Plants', intro: 'UNVERIFIED-CANONICAL', verified_at: null }, { product_gid: 'draft', handle: 'venso-draft', canonical_title: 'Venso Draft', verified_at: '2026-10-07', intro: 'DRAFT-CONTENT' }],
    shopify_resource_snapshots: [{ resource_type: 'product', shopify_id: 'p1', status: 'ACTIVE', published: '2026-10-07' }, { resource_type: 'product', shopify_id: 'draft', status: 'DRAFT', published: null }],
    shopify_metafield_registry: [
      { owner_type: 'PRODUCT', namespace: 'lighting', key: 'recommended_distance', name: 'Abstand', data_type: 'multi_line_text_field', dynamic_role: 'care', active: true, storefront_visible: true },
      { owner_type: 'PRODUCT', namespace: 'lighting', key: 'safety_notes', name: 'Sicherheit', data_type: 'multi_line_text_field', dynamic_role: 'safety', active: true, storefront_visible: true },
      { owner_type: 'PRODUCT', namespace: 'procurement', key: 'margin', name: 'Marge', data_type: 'number_decimal', dynamic_role: 'commerce', active: true, storefront_visible: false }
    ],
    shopify_metafield_state: [
      { product_gid: 'p1', namespace: 'lighting', key: 'recommended_distance', parsed_value: '7 W: 30–40 cm; 15 W: 30–80 cm', validation_status: 'valid', synced_at: '2026-10-07', dirty_for_shopify: false },
      { product_gid: 'p1', namespace: 'lighting', key: 'safety_notes', parsed_value: '15-W-Variante nicht mit VEGA-Schirm kombinieren.', validation_status: 'valid', synced_at: '2026-10-07', dirty_for_shopify: false },
      { product_gid: 'p1', namespace: 'procurement', key: 'margin', parsed_value: 'PRIVATE-MARGIN', validation_status: 'valid', synced_at: '2026-10-07', dirty_for_shopify: false },
      { product_gid: 'p1', namespace: 'lighting', key: 'recommended_distance', parsed_value: 'STALE-OLD-DISTANCE', validation_status: 'stale', synced_at: '2026-10-07', dirty_for_shopify: false },
      { product_gid: 'p1', namespace: 'lighting', key: 'recommended_distance', parsed_value: 'UNSYNCED-DISTANCE', validation_status: 'valid', synced_at: '2026-10-07', dirty_for_shopify: true }
    ],
    knowledge_qa: [{ question: 'Venso secret', answer: 'PENDING-RESEARCH', approval_status: 'pending_review' }],
    information_blocks: [
      { statement: 'Venso', description: 'RESEARCHED-NOT-APPROVED', status: 'researched' },
      { statement: 'Venso', description: 'VALIDATED-PUBLIC-GUIDANCE', status: 'validated' }
    ]
  };
}

test('knowledge lookup uses synchronized public fields and excludes drafts, private, stale and unapproved data', async () => {
  const app = runtime('', '', knowledgeFixture());
  const response = await app.send({ action: 'knowledge_lookup', message: 'Welchen Abstand hat Venso Indoor Plants?' });
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.match(body, /30–40 cm/);
  assert.match(body, /VEGA/);
  assert.match(body, /VALIDATED-PUBLIC-GUIDANCE/);
  assert.doesNotMatch(body, /PRIVATE-MARGIN|UNVERIFIED-CANONICAL|DRAFT-CONTENT|STALE-OLD|UNSYNCED|PENDING-RESEARCH|RESEARCHED-NOT/);
});

test('validated collection guides are available while unvalidated research stays private', async () => {
  const app = runtime('', '', { collection_content: [
    { handle: 'pflanzenbeleuchtung', title: 'Pflanzenlicht', buying_guide: 'VALIDATED-COLLECTION-GUIDE', content_status: 'validated', validated_at: '2026-10-07' },
    { handle: 'pflanzenlicht-entwurf', title: 'Pflanzenlicht Entwurf', buying_guide: 'UNVALIDATED-COLLECTION-RESEARCH', content_status: 'researched', validated_at: null }
  ] });
  const body = await (await app.send({ message: 'Was muss ich bei Pflanzenlicht beachten?' })).json();
  assert.match(body.answer, /VALIDATED-COLLECTION-GUIDE/);
  assert.doesNotMatch(body.answer, /UNVALIDATED-COLLECTION-RESEARCH/);
});

test('fallback answers an actual technical question and retains the variant safety limitation', async () => {
  const app = runtime('', '', knowledgeFixture());
  const response = await app.send({ message: 'Welchen Abstand braucht Venso Indoor Plants?', locale: 'de' });
  const body = await response.json();
  assert.match(body.answer, /7 W: 30–40 cm; 15 W: 30–80 cm/);
  assert.match(body.answer, /nicht mit VEGA/);
  assert.equal(body.mode, 'approved_context');
});

test('published explanations compare both materials instead of returning a random product pitch', async () => {
  const datasets = { content_atoms: [
    { slug: 'bims', name: 'Bims', aliases: ['Pumice'], long_explanation: 'Bims ist dauerhaft strukturstabil und hält Luftporen offen.', active: true, shopify_metaobject_gid: 'public1' },
    { slug: 'perlite', name: 'Perlite', aliases: ['Perlit'], long_explanation: 'Perlite ist besonders leicht und kann nach oben wandern.', active: true, shopify_metaobject_gid: 'public2' }
  ] };
  const app = runtime('', '', datasets);
  const body = await (await app.send({ message: 'Was ist der Unterschied zwischen Bims und Perlite?' })).json();
  assert.match(body.answer, /strukturstabil/);
  assert.match(body.answer, /besonders leicht/);
});

test('retrieval includes explanations beyond a full database page', async () => {
  const content_atoms = Array.from({ length: 1001 }, (_, i) => ({ slug: `a${i}`, name: i === 1000 ? 'Bims' : 'Unrelated', long_explanation: i === 1000 ? 'LATEST-PAGE-FACT' : 'Other', active: true, shopify_metaobject_gid: `public${i}` }));
  const app = runtime('', '', { content_atoms });
  const body = await (await app.send({ message: 'Was macht Bims?' })).json();
  assert.match(body.answer, /LATEST-PAGE-FACT/);
});

test('relevant article passages after the old 1800-character prefix remain available', async () => {
  const app = runtime('', '', { content_articles: [{ id: 'a1', title: 'Lichtplanung', handle: 'licht', status: 'published', source_citations: ['https://example.test/lighting'], body_html: `<p>${'Einleitung ohne die konkrete Antwort. '.repeat(90)}</p><p>Alocasia braucht eine Standortprüfung und passende Beleuchtung; mehr Gießen ersetzt kein Licht.</p>` }] });
  const body = await (await app.send({ message: 'Was bedeutet Beleuchtung für Alocasia?' })).json();
  assert.match(body.answer, /mehr Gießen ersetzt kein Licht/);
});

test('article summaries use a larger approved article context than ordinary question answering', async () => {
  const longBody = '<p>' + 'Früher Abschnitt. '.repeat(220) + '</p><p>WICHTIGER-SPAETER-ABSCHNITT</p>';
  const app = runtime('key', '', { content_articles: [{ id: 'a1', title: 'Großer Ratgeber', handle: 'grosser-ratgeber', status: 'published', source_citations: ['https://example.test/source'], body_html: longBody }] });
  const response = await app.send({ message: 'Fass mir den Großen Ratgeber zusammen', locale: 'de' });
  assert.equal(response.status, 200);
  assert.match(app.requests[0].instructions, /WICHTIGER-SPAETER-ABSCHNITT/);
});

test('article read returns published sourced text in resumable chunks and rejects unsourced articles', async () => {
  const sourced = '<p>' + 'A'.repeat(3500) + '</p><p>ENDE-DES-ARTIKELS</p>';
  const app = runtime('', '', { content_articles: [
    { id: 'a1', title: 'Lesetest', handle: 'lesetest', status: 'published', source_citations: ['https://example.test/source'], body_html: sourced },
    { id: 'a2', title: 'Unsourced', handle: 'unsourced', status: 'published', source_citations: [], body_html: '<p>PRIVATE-NOT-READABLE</p>' }
  ] });
  const first = await (await app.send({ action: 'article_read', message: 'read article', handle: 'lesetest', offset: 0, locale: 'de' })).json();
  assert.equal(first.article.done, false);
  assert.equal(first.article.next_offset > 0, true);
  assert.match(first.article.href, /lesetest$/);
  const second = await (await app.send({ action: 'article_read', message: 'read article', handle: 'lesetest', offset: first.article.next_offset, locale: 'de' })).json();
  assert.match(second.article.text, /ENDE-DES-ARTIKELS/);
  const blocked = await app.send({ action: 'article_read', message: 'read article', handle: 'unsourced', offset: 0, locale: 'de' });
  assert.equal(blocked.status, 404);
});

test('follow-up retains the product context but does not invent a fixed quantity', async () => {
  const app = runtime('', '', knowledgeFixture());
  const body = await (await app.send({ message: 'Wie viel davon?', history: [{ role: 'user', content: 'Venso Indoor Plants' }, { role: 'user', content: 'Und im Winter?' }] })).json();
  assert.match(body.answer, /keine freigegebene feste Menge/);
  assert.match(body.answer, /Venso Indoor Plants/);
});

function assistant(extra = {}) {
  let Assistant;
  const source = fs.readFileSync('snippets/leaf-shop-assistant.liquid', 'utf8').split('{% javascript %}')[1].split('{% endjavascript %}')[0];
  const timers = new Map(); let timerId = 0;
  const window = { clearTimeout(id) { timers.delete(id); }, setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, speechSynthesis: { cancel() {}, getVoices: () => [], speak(value) { window.lastSpeech = value; } } };
  vm.runInNewContext(source, { HTMLElement: class {}, customElements: { get() {}, define(name, value) { Assistant = value; } }, window, navigator: {}, location: { pathname: "/" }, DOMException, AbortController, AbortSignal, SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } }, ...extra });
  const instance = new Assistant();
  instance.dataset = { locale: 'de', welcome: 'Hallo, ich bin LEAF.', voiceListeningLabel: 'Ich höre zu.' };
  instance.classList = { toggle() {} };
  instance.recognition = { abort() {} };
  instance.voiceStatus = {};
  instance.history = [];
  instance.appendMessage = () => {};
  instance.saveHistory = () => {};
  return { instance, window, timers };
}

test('browser speech is slower and does not listen until the greeting ends', async () => {
  const { instance, window, timers } = assistant();
  let resumes = 0;
  instance.resumeVoice = () => { resumes++; };
  await instance.startVoice();
  assert.equal(window.lastSpeech.rate, .78);
  assert.equal(instance.voiceFallback, true);
  assert.equal(resumes, 0);
  window.lastSpeech.onend();
  assert.equal(resumes, 0);
  timers.get(instance.voiceRestartTimer)();
  assert.equal(resumes, 1);
});

test('stopping voice prevents late speech events from restarting listening', async () => {
  const { instance, window } = assistant();
  let resumes = 0;
  instance.resumeVoice = () => { resumes++; };
  await instance.startVoice();
  const pending = window.lastSpeech;
  instance.stopVoice();
  pending.onend();
  assert.equal(instance.voiceMode, false);
  assert.equal(resumes, 0);
});

test('barge-in keeps the live connection and history, and discards the interrupted unplayed transcript', () => {
  const { instance } = assistant();
  const peer = instance.realtimePeer = {};
  instance.voiceMode = true; instance.voiceEpoch = 1; instance.realtimeTurn = 0;
  instance.realtimeCancelled = new Set();
  instance.realtimeResponse = 'response-old';
  instance.history.push({ role: 'user', content: 'Was macht Bims?' });
  instance.handleRealtimeEvent({ type: 'input_audio_buffer.speech_started' }, 1);
  instance.handleRealtimeEvent({ type: 'response.output_audio_transcript.done', response_id: 'response-old', transcript: 'Ungehörter Rest der alten Antwort.' }, 1);
  instance.handleRealtimeEvent({ type: 'output_audio_buffer.stopped', response_id: 'response-old' }, 1);
  instance.handleRealtimeEvent({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'Und für meine Alocasia?' }, 1);
  assert.equal(instance.realtimePeer, peer);
  assert.equal(instance.voiceMode, true);
  assert.equal(instance.voiceActive, true);
  assert.equal(instance.history.length, 2);
  assert.equal(instance.history[1].content, 'Und für meine Alocasia?');
});

test('stop closes the peer and releases the microphone; stale events do not change history', () => {
  const { instance } = assistant();
  let stopped = 0, closed = 0;
  instance.voiceMode = true; instance.voiceEpoch = 1;
  instance.realtimePeer = { close() { closed++; } };
  instance.realtimeStream = { getTracks: () => [{ stop() { stopped++; } }] };
  instance.stopVoice();
  instance.handleRealtimeEvent({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'stale' }, 1);
  assert.equal(stopped, 1);
  assert.equal(closed, 1);
  assert.equal(instance.history.length, 0);
});

test('late knowledge lookup after an interruption does not trigger an outdated spoken response', async () => {
  let finish;
  const { instance } = assistant({ fetch: () => new Promise(resolve => { finish = resolve; }) });
  const sent = [];
  instance.voiceMode = true; instance.voiceEpoch = 1; instance.realtimeTurn = 0;
  instance.realtimeCalls = new Set();
  instance.sendRealtime = event => sent.push(event);
  const pending = instance.realtimeLookup([{ call_id: 'call-1', arguments: '{"query":"Bims"}' }], 1);
  instance.realtimeTurn++;
  finish(Response.json({ context: { knowledge: [] } }));
  await pending;
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, 'conversation.item.create');
});

test('microphone obtained after the user stopped is immediately released', async () => {
  let finish, stopped = 0;
  const { instance } = assistant({ navigator: { mediaDevices: { getUserMedia: () => new Promise(resolve => { finish = resolve; }) } } });
  instance.isConnected = true;
  const pending = instance.startRealtimeVoice();
  instance.stopVoice();
  finish({ getTracks: () => [{ stop() { stopped++; } }] });
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(stopped, 1);
});

test('late buffer events from an interrupted answer cannot reset a newer answer', () => {
  const { instance } = assistant();
  instance.voiceMode = true; instance.voiceEpoch = 1;
  instance.realtimeCancelled = new Set(['old']);
  instance.realtimeResponse = 'new'; instance.voiceSpeaking = true;
  instance.realtimePending = { id: 'new', text: 'Neue Antwort.' };
  instance.handleRealtimeEvent({ type: 'output_audio_buffer.cleared', response_id: 'old' }, 1);
  instance.handleRealtimeEvent({ type: 'output_audio_buffer.stopped', response_id: 'old' }, 1);
  assert.equal(instance.voiceSpeaking, true);
  assert.equal(instance.realtimePending.text, 'Neue Antwort.');
});

test('WebRTC setup uses only the store backend and starts listening without replaying a greeting in an existing conversation', async () => {
  let handlers = {}, request;
  const channel = { readyState: 'open', addEventListener(name, fn) { handlers[name] = fn; }, send() { throw new Error('No repeated greeting expected'); } };
  const stream = { getAudioTracks: () => [{}], getTracks: () => [] };
  const { instance, window } = assistant({
    navigator: { mediaDevices: { getUserMedia: async () => stream } },
    document: { createElement: () => ({ setAttribute() {} }) },
    fetch: async (url, options) => { request = { url, body: JSON.parse(options.body) }; return Response.json({ sdp: offer }); }
  });
  window.RTCPeerConnection = class { addTrack() {} createDataChannel() { return channel; } async createOffer() { return { sdp: offer }; } async setLocalDescription() {} async setRemoteDescription(value) { this.remote = value; } };
  instance.append = () => {};
  instance.isConnected = true; instance.endpoint = 'https://store-backend.test';
  instance.history = [{ role: 'user', content: 'Was macht Bims?' }];
  await instance.startRealtimeVoice();
  handlers.open();
  assert.equal(request.url, instance.endpoint);
  assert.equal(request.body.action, 'voice_connect');
  assert.equal(request.body.history[0].content, 'Was macht Bims?');
  assert.equal(instance.voiceStarting, false);
  assert.equal(instance.voiceActive, true);
  assert.equal(instance.realtimePeer.remote.type, 'answer');
});

 test('voice knowledge exposes approved answers without internal SEO or verification metadata', () => {
  const app = runtime();
  const context = app.publicContext({
    products: [{ handle: 'bims', canonical_title: 'Bims', intro: 'Luftige Mischung.', evidence: 'private-review', verified_at: 'private-timestamp' }],
    knowledge: [{ question: 'Was macht Bims?', answer: 'Bims lockert die Mischung.', long_tail_keywords: ['internal-strategy'], source_refs: ['private-review-url'] }],
    articles: [{ title: 'Substrat', body: 'Bims hilft.', primary_keyword: 'internal-strategy' }]
  });
  const serialized = JSON.stringify(context);
  assert.match(serialized, /Bims lockert die Mischung/);
  assert.doesNotMatch(serialized, /internal-strategy|private-review|private-timestamp/);
});


test('unsourced and low-confidence knowledge stays out of model and fallback context', async () => {
  const app = runtime('key', '', {
    knowledge_qa: [
      { id: 'qa1', question: 'Bims Quellen', answer: 'Approved sourced answer.', approval_status: 'approved', source_refs: ['https://example.test/bims'], factuality_score: .95 },
      { id: 'qa2', question: 'Bims Quellen', answer: 'UNSOURCED', approval_status: 'approved', source_refs: [], factuality_score: 1 },
      { id: 'qa3', question: 'Bims Quellen', answer: 'LOW-CONFIDENCE', approval_status: 'approved', source_refs: ['https://example.test/bims'], factuality_score: .5 }
    ],
    content_articles: [
      { id: 'a1', title: 'Bims', body_html: '<p>UNSOURCED-ARTICLE</p>', status: 'published', source_citations: [] }
    ]
  });
  const response = await app.send({ message: 'Bims Quellen', locale: 'de' });
  assert.equal(response.status, 200);
  assert.match(app.requests[0].instructions, /Approved sourced answer/);
  assert.doesNotMatch(app.requests[0].instructions, /UNSOURCED|LOW-CONFIDENCE/);
});

const learningFixture = {
  nature_learning_public_releases:[{release_id:'learning-test-v1',snapshot:{
    scenarios:[{id:'amoc',title:{de:'Atlantik',en:'Atlantic'},assumptions:[],limits:[{de:'Lernmodell',en:'Teaching model'}],source_ids:['s1'],variants:[
      {label:{de:'Erster Schritt',en:'First step'},narration:{de:'Dichte verändert sich. Salz spielt eine Rolle.',en:'Density changes. Salt matters.'},description:{de:'Wasser',en:'Water'},evidence_kind:'observation',changes:[]},
      {label:{de:'Zweiter Schritt',en:'Second step'},narration:{de:'Die Strömung ändert sich.',en:'Circulation changes.'},evidence_kind:'model-projection',changes:[]}
    ]}],sources:[{id:'s1',label:'Source',publisher:'Test',url:'https://example.test/source',note:{de:'Bezug',en:'Scope'}}]
  }}]
};
const learningRef = {releaseId:'learning-test-v1',scenarioId:'amoc',step:2,revision:1};
test('Nature Explorer returns the selected immutable release step and public sources only', async () => {
  const app = runtime('', '', learningFixture);
  const response = await app.send({action:'learning_context',learning:learningRef,path:'/pages/nature-explorer',locale:'de'});
  assert.equal(response.status,200);
  const {learning} = await response.json();
  assert.equal(learning.step,2);
  assert.equal(learning.stepTitle,'Zweiter Schritt');
  assert.equal(learning.evidenceKind,'model-projection');
  assert.equal(learning.sources[0].url,'https://example.test/source');
  assert.equal(learning.segments.length,1);
  assert.equal(app.requests.length,0);
  assert.equal((await app.send({action:'learning_context',learning:{...learningRef,step:99},path:'/pages/nature-explorer'})).status,404);
  assert.equal((await app.send({action:'learning_context',learning:learningRef,path:'/products/test'})).status,404);
});
test('Nature Explorer realtime config registers scientific context and explicit tutor controls only on atlas', async () => {
  const app=runtime('test-key','',learningFixture);
  await app.send({action:'voice_connect',sdp:offer,path:'/pages/nature-explorer'});
  assert.ok(app.requests[0].config.tools.some(t=>t.name==='get_active_learning_context'));
  assert.ok(app.requests[0].config.tools.some(t=>t.name==='learning_tutor_control'));
  await app.send({action:'voice_connect',sdp:offer,path:'/products/test'});
  assert.ok(!app.requests[1].config.tools.some(t=>t.name==='learning_tutor_control'));
});
test('Nature Explorer text fallback is honest about model unavailability and uses selected step', async () => {
  const app=runtime('','',learningFixture);
  const result=await (await app.send({message:'Was passiert hier?',learning:learningRef,path:'/pages/nature-explorer'})).json();
  assert.match(result.answer,/interaktive KI ist nicht verfügbar/);
  assert.match(result.answer,/Strömung ändert sich/);
});
test('tutor only commits a completed and played segment; barge-in preserves the checkpoint', () => {
  const {instance}=assistant();
  instance.voiceMode=true; instance.voiceEpoch=1; instance.realtimeTurn=0;
  instance.realtimeCancelled=new Set(); instance.learningRef=()=>learningRef;
  const key=instance.learningRefKey(learningRef);
  instance.tutor={key,cursor:0,playing:true};
  instance.tutorPending={token:'a',id:'a',cursor:0,done:true,stopped:false};
  instance.finishTutorSegment();
  assert.equal(instance.tutor.cursor,0);
  instance.handleRealtimeEvent({type:'input_audio_buffer.speech_started'},1);
  assert.equal(instance.tutor.cursor,0);
  assert.equal(instance.tutor.playing,false);
  instance.tutor.playing=true;
  instance.tutorPending={token:'b',id:'b',cursor:0,done:true,stopped:true};
  instance.finishTutorSegment();
  assert.equal(instance.tutor.cursor,1);
});


test('opt-in voice turn control avoids duplicate automatic responses but retains VAD interruption', async () => {
  const app = runtime('test-key');
  const response = await app.send({action:'voice_connect',sdp:offer,client_turn_control:true});
  assert.equal(response.status,200);
  assert.equal((await response.json()).capabilities.client_turn_control,true);
  assert.equal(app.requests[0].config.audio.input.turn_detection.create_response,false);
  assert.equal(app.requests[0].config.audio.input.turn_detection.interrupt_response,true);
  await app.send({action:'voice_connect',sdp:offer});
  assert.equal(app.requests[1].config.audio.input.turn_detection.create_response,true);
});

test('manual interruption cancels generation, clears playback, retains peer and checkpoint', () => {
  const {instance} = assistant();
  const events=[];
  const peer=instance.realtimePeer={};
  instance.voiceMode=true;instance.voiceEpoch=1;instance.realtimeTurn=4;
  instance.realtimeGenerating='generating';instance.realtimeResponse='playing';instance.voiceSpeaking=true;
  instance.realtimeAudio={muted:false};instance.realtimeCancelled=new Set();
  instance.tutor={cursor:2,playing:true};
  instance.sendRealtime=event=>events.push(event);
  instance.interruptVoice();
  assert.equal(instance.realtimePeer,peer);
  assert.equal(instance.voiceMode,true);
  assert.equal(instance.voiceActive,true);
  assert.equal(instance.realtimeAudio.muted,true);
  assert.equal(instance.tutor.cursor,2);
  assert.equal(instance.tutor.playing,false);
  assert.equal(instance.realtimeTurn,5);
  assert.equal(events[0].type,'response.cancel');
  assert.equal(events[1].type,'output_audio_buffer.clear');
  instance.handleRealtimeEvent({type:'error',error:{code:'response_cancel_not_active'}},1);
  instance.handleRealtimeEvent({type:'output_audio_buffer.started',response_id:'playing'},1);
  assert.equal(instance.voiceMode,true);
  assert.equal(instance.realtimeAudio.muted,true);
});

test('browser interruption keeps voice mode and ignores late synthesis callbacks', async () => {
  const {instance,window}=assistant();
  let resumed=0;instance.resumeVoice=()=>{resumed++;};
  await instance.startVoice();
  const old=window.lastSpeech;
  instance.interruptVoice();
  assert.equal(instance.voiceMode,true);
  assert.equal(instance.voiceSpeaking,false);
  old.onend();old.onerror();
  assert.equal(resumed,1);
  assert.equal(instance.voiceMode,true);
});

test('explicit bilingual shop navigation, scroll and scenario controls do not turn a question into an action',()=>{
  const {instance}=assistant();
  assert.equal(instance.matchVoiceCommand('Öffne den LED Finder.').destination,'/pages/pflanzenlicht-konfigurator');
  assert.equal(instance.matchVoiceCommand('Show me the plant lights').destination,'/collections/pflanzenbeleuchtung');
  assert.equal(instance.matchVoiceCommand('Öffne den Substratkonfigurator').destination,'/products/leafer-substrat-konfigurator');
  assert.equal(instance.matchVoiceCommand('Scrolle nach unten').control,'scroll_down');
  assert.equal(instance.matchVoiceCommand('Nächster Schritt').value,1);
  assert.equal(instance.matchVoiceCommand('Welche LEDs brauche ich?'),null);
  assert.equal(instance.matchVoiceCommand('Kaufe die LED'),null);
  assert.equal(instance.explicitNavigationRequested('Öffne nicht die Seite'),false);
  assert.equal(instance.explicitNavigationRequested('Wie hell ist die Lampe?'),false);
});

test('spoken stop in controlled mode never creates another assistant response', async()=>{
  const {instance}=assistant();
  const events=[];
  instance.voiceMode=true;instance.voiceEpoch=1;instance.realtimeTurn=0;
  instance.realtimeClientTurnControl=true;instance.realtimeCancelled=new Set();
  instance.sendRealtime=event=>events.push(event);
  instance.handleRealtimeEvent({type:'input_audio_buffer.speech_started',item_id:'a'},1);
  instance.handleRealtimeEvent({type:'input_audio_buffer.speech_stopped',item_id:'a'},1);
  await instance.completeRealtimeTurn('a','Stopp',1);
  await instance.completeRealtimeTurn('a','Stopp',1);
  assert.equal(instance.voiceMode,true);
  assert.equal(instance.history.length,1);
  assert.equal(events.filter(x=>x.type==='response.create').length,0);
});

test('a late navigation result cannot move the user after a new utterance',async()=>{
  let finish,navigated=0;
  const {instance}=assistant({location:{pathname:'/',assign(){navigated++;}}});
  instance.voiceMode=true;instance.voiceEpoch=1;instance.realtimeTurn=0;
  instance.realtimeClientTurnControl=true;instance.realtimeCancelled=new Set();
  instance.runVoiceCommand=()=>new Promise(resolve=>{finish=resolve;});
  instance.handleRealtimeEvent({type:'input_audio_buffer.speech_started',item_id:'old'},1);
  const pending=instance.completeRealtimeTurn('old','Öffne den Nature Explorer',1);
  instance.handleRealtimeEvent({type:'input_audio_buffer.speech_started',item_id:'new'},1);
  finish({ok:true,navigation:{href:'/pages/nature-explorer'}});
  await pending;
  assert.equal(navigated,0);
});

test('model navigation tools require an explicit current utterance in controlled mode',async()=>{
  const {instance}=assistant();
  const events=[];
  instance.voiceMode=true;instance.voiceEpoch=1;instance.realtimeTurn=2;
  instance.realtimeClientTurnControl=true;instance.realtimeCalls=new Set();
  instance.realtimeInput={turn:2,text:'Welche Lampe ist gut?'};
  instance.runVoiceCommand=()=>{throw Error('must not navigate');};
  instance.sendRealtime=event=>events.push(event);
  await instance.realtimeLookup([{name:'navigate_storefront',call_id:'x',arguments:'{"destination":"/pages/nature-explorer"}'}],1);
  assert.equal(JSON.parse(events[0].item.output).ok,false);
});

test('substrate voice navigation verifies the canonical product path in German and English', async () => {
  const origin = 'https://leaferservice.com';
  const requests = [];
  let redirected = false;
  const {instance} = assistant({
    URL,
    location: {origin, pathname: '/'},
    fetch: async (href, options) => {
      requests.push({href, method: options.method, credentials: options.credentials});
      return {ok: true, url: redirected ? origin + '/products/other' : href};
    },
  });
  const product = '/products/leafer-substrat-konfigurator';
  for (const phrase of ['Öffne den Substratkonfigurator', 'Öffne den Substrat-Konfigurator', 'Öffne den Substrat Konfigurator', 'Open the substrate configurator']) {
    assert.equal(instance.matchVoiceCommand(phrase).destination, product);
  }
  for (const [locale, phrase, path] of [['de', 'Öffne den Substratkonfigurator', product], ['en', 'Open the substrate configurator', '/en' + product]]) {
    instance.dataset.locale = locale;
    const result = await instance.runVoiceCommand(instance.matchVoiceCommand(phrase));
    assert.equal(result.ok, true);
    assert.equal(result.navigation.pathname, path);
    assert.deepEqual(requests.at(-1), {href: origin + path, method: 'HEAD', credentials: 'same-origin'});
  }
  redirected = true;
  assert.equal((await instance.runVoiceCommand(instance.matchVoiceCommand('Open the substrate configurator'))).ok, false);
  assert.equal(instance.matchVoiceCommand('Which substrate should I use?'), null);
});

test('edge handler rejects cross-origin, non-JSON, and oversized streams before any database or model call', async () => {
  const app = runtime('key');
  assert.equal((await app.send({message: 'Hallo'}, {origin: 'https://unrelated.example'})).status, 403);
  assert.equal((await app.send({message: 'Hallo'}, {'content-type': 'application/json-invalid'})).status, 415);
  assert.equal((await app.send(['not an object'])).status, 400);
  let cancelled = false;
  const input = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(4_500_001)); },
    cancel() { cancelled = true; },
  });
  const oversized = await app.raw(new Request('https://example.test', {
    method: 'POST', headers: {origin: 'https://leaferservice.com', 'content-type': 'application/json'},
    body: input, duplex: 'half',
  }));
  assert.equal(oversized.status, 413);
  assert.equal(cancelled, true);
  assert.equal(app.limits.length, 0);
  assert.equal(app.requests.length, 0);
});

test('wrong JPEG content never reaches the model', async () => {
  const app = runtime('key');
  assert.equal((await app.send({images: ['data:image/jpeg;base64,VGhpcyBpc24ndCBhIEpQRUc=']})).status, 415);
  assert.equal(app.requests.length, 0);
});

test('anonymous image, voice and text have independent shared budgets; limiter failures deny the model call', async () => {
  const app = runtime('key', '', {}, {
    limit: args => ({data: !args.p_fingerprint.endsWith(':global')}),
  });
  const image = await app.send({images: [plantImage]});
  const voice = await app.send({action: 'voice_connect', sdp: offer});
  const text = await app.send({message: 'Hallo'});
  assert.equal(image.headers.get('retry-after'), '60');
  assert.deepEqual([image.status, voice.status, text.status], [429, 429, 429]);
  assert.equal(app.requests.length, 0);
  assert.equal(app.limits.filter(args => args.p_fingerprint.endsWith(':global')).length, 3);

  const failed = runtime('key', '', {}, {limit: () => ({error: true})});
  assert.equal((await failed.send({message: 'Hallo'})).status, 503);
  assert.equal(failed.requests.length, 0);

  const allowed = runtime('key');
  await allowed.send({action: 'voice_connect', sdp: offer});
  assert.ok(allowed.limits.some(args => args.p_window_seconds === 3600));
});

test('reviewed but unpublished blog articles stay outside public voice and text context', async () => {
  const app = runtime('key', '', {content_articles: [
    {handle: 'entwurf', title: 'Alocasia', status: 'approved', source_citations: ['https://example.test/source'], body_html: '<p>FIXTURE-PRIVATE-CONTENT</p>'}
  ]});
  const response = await app.send({action: 'article_read', message: 'Alocasia', handle: 'entwurf'});
  assert.equal(response.status, 404);
  assert.doesNotMatch(await response.text(), /FIXTURE-PRIVATE-CONTENT/);
  const lookup = await app.send({action: 'knowledge_lookup', message: 'Alocasia'});
  assert.doesNotMatch(await lookup.text(), /FIXTURE-PRIVATE-CONTENT/);
  const text = await app.send({message: 'Alocasia'});
  assert.equal(text.status, 200);
  assert.doesNotMatch(app.requests[0].instructions, /FIXTURE-PRIVATE-CONTENT/);
});

test('publication RLS excludes an active-looking snapshot when it is absent from the current allowlist', async () => {
  const datasets = knowledgeFixture();
  datasets.publication_ids = [];
  const app = runtime('', '', datasets);
  const response = await app.send({action:'knowledge_lookup', message:'Venso Indoor Plants'});
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.context.products.length, 0);
});

test('specific XL and watt identifiers outrank a similar product and the previous page', async () => {
  const rows = [
    {product_gid:'small',handle:'venso-sunlite-7w',canonical_title:'Venso SUNLiTE 7W LED Pflanzenlampe',verified_at:'2026-12-01',intro:'Kompakte Lampe.'},
    {product_gid:'xl',handle:'venso-sunlite-xl-25w',canonical_title:'Venso SUNLiTE XL 25W LED Pflanzenlampe',verified_at:'2026-12-01',intro:'Große Pflanzen.'}
  ];
  const app=runtime('', '', {storefront_product_content:rows,publication_ids:['small','xl']});
  const result=await (await app.send({action:'knowledge_lookup',message:'VENSO SUNLiTE XL 25 Watt Abstand',path:'/products/venso-sunlite-7w'})).json();
  assert.equal(result.context.products[0].handle,'venso-sunlite-xl-25w');
  assert.equal(result.links[0].href,'/products/venso-sunlite-xl-25w');
});

test('voice knowledge follow-up uses prior user question and returns grounded links', async () => {
  const app=runtime('', '', knowledgeFixture());
  const result=await (await app.send({action:'knowledge_lookup',message:'Und welcher Abstand?',history:[{role:'user',content:'Venso Indoor Plants'}],path:'/pages/contact'})).json();
  assert.equal(result.context.products[0].handle,'venso-indoor');
  assert.match(JSON.stringify(result.context.products[0]),/30–40 cm/);
  assert.equal(result.links[0].href,'/products/venso-indoor');
});

test('safe links preserve local encoded articles but deny external, checkout and encoded slash destinations', () => {
  const {instance} = assistant({URL,location:{origin:'https://leaferservice.com',pathname:'/'}});
  const links=instance.safeLinks([
    {href:'/en/blogs/leafers-nice2know-blog/led-tipps',label:'Tipps'},
    {href:'/products/soltech-grove%E2%84%A2',label:'Lampe'},
    {href:'https://outside.test/products/test'},
    {href:'/checkout'},
    {href:'/products/a%2Fb'}
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(links.map(x=>x.href))),['/en/blogs/leafers-nice2know-blog/led-tipps','/products/soltech-grove%E2%84%A2']);
});

test('same-tab history retains up to twelve turns and only valid links across documents', () => {
  const items=Array.from({length:15},(_,i)=>({role:i%2?'user':'assistant',content:'turn '+i,links:[{href:'/products/bims',label:'Bims'},{href:'https://other.example/products/a'}]}));
  const {instance}=assistant({URL,location:{origin:'https://leaferservice.com',pathname:'/products/bims'},sessionStorage:{getItem:()=>JSON.stringify(items)}});
  instance.storageKey='test';
  const restored=instance.restoreHistory();
  assert.equal(restored.length,12);
  assert.equal(restored[0].content,'turn 3');
  assert.equal(restored[11].links.length,1);
});


test('product lookup discovers a specification present only in public synchronized metafields', async () => {
  const datasets = knowledgeFixture();
  datasets.storefront_product_content[0] = {product_gid:'p1',handle:'lamp-model',canonical_title:'Lampe Modell',verified_at:null};
  datasets.shopify_metafield_state.push({product_gid:'draft',namespace:'lighting',key:'safety_notes',parsed_value:'VEGA-DRAFT-SECRET',validation_status:'valid',synced_at:'2026-10-07',dirty_for_shopify:false});
  const app=runtime('', '', datasets);
  const result=await (await app.send({action:'knowledge_lookup',message:'VEGA'})).json();
  assert.equal(result.context.products[0].handle,'lamp-model');
  assert.match(JSON.stringify(result.context.products[0]),/nicht mit VEGA/);
  assert.doesNotMatch(JSON.stringify(result),/VEGA-DRAFT-SECRET|PRIVATE-MARGIN|UNSYNCED/);
});

test('second lookup yields new approved destinations even when first lookup used four slots', () => {
  const {instance} = assistant({URL,location:{origin:'https://leaferservice.com',pathname:'/'}});
  instance.history=[];
  const old=Array.from({length:4},(_,i)=>({label:'Produkt '+i,href:'/products/p'+i}));
  instance.realtimeApprovedLinks=instance.mergeNavigationLinks([{label:'SUNLiTE XL',href:'/products/sunlite-xl'},{label:'Produkt 1',href:'/products/p1'},{label:'Unsicher',href:'https://outside.test/products/x'}],old);
  assert.equal(instance.resolveNamedNavigation('SUNLiTE XL'),'/products/sunlite-xl');
  assert.equal(instance.navigationLinks().length,5);
  assert.equal(instance.navigationLinks().filter(x=>x.href==='/products/p1').length,1);
  assert.equal(instance.safeLinks(instance.navigationLinks()).length,4);
});

 test('tokenless product-page follow-up retains current published facts', async () => {
  const app=runtime('', '', knowledgeFixture());
  const result=await (await app.send({action:'knowledge_lookup',message:'Wie viel?',path:'/products/venso-indoor'})).json();
  assert.equal(result.context.products[0].handle,'venso-indoor');
  assert.match(JSON.stringify(result.context.products[0]),/30–40 cm/);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE-MARGIN|DRAFT-CONTENT/);
});


test('a browser voice action runs once and a superseded command cannot navigate', async () => {
  const {instance} = assistant({location:{pathname:'/',assign(){throw Error('must not navigate');}}});
  instance.voiceMode=true; instance.voiceEpoch=1; instance.voiceCommandSerial=1;
  let calls=0, finish;
  instance.runVoiceCommand=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
  const pending=instance.runBrowserVoiceCommand({destination:'/pages/nature-explorer'});
  instance.voiceCommandSerial++;
  finish({ok:true,navigation:{href:'/pages/nature-explorer'}});
  await pending;
  assert.equal(calls,1);
  assert.equal(instance.history.length,0);
});

test('completed controlled turn records one utterance and keeps named lookup context', async () => {
  const {instance}=assistant();
  instance.voiceMode=true; instance.voiceEpoch=1; instance.realtimeTurn=0;
  instance.realtimeClientTurnControl=true; instance.realtimeCancelled=new Set();
  const events=[];
  instance.sendRealtime=event=>events.push(event);
  instance.handleRealtimeEvent({type:'input_audio_buffer.speech_started',item_id:'a'},1);
  instance.handleRealtimeEvent({type:'input_audio_buffer.speech_stopped',item_id:'a'},1);
  await instance.completeRealtimeTurn('a','Öffne die SUNLiTE XL',1);
  assert.equal(instance.realtimeNavigationTarget,'sunlite xl');
  assert.equal(instance.history.length,1);
  assert.equal(events.filter(x=>x.type==='response.create').length,1);
  await instance.completeRealtimeTurn('old','Öffne die falsche Seite',1);
  assert.equal(instance.realtimeNavigationTarget,'sunlite xl');
});

test('long browser speech is chunked, only the last chunk resumes listening, and a lost onend is recovered', async () => {
  const spoken = [];
  const { instance, window, timers } = assistant();
  window.speechSynthesis.speak = value => { spoken.push(value); window.lastSpeech = value; };
  let resumes = 0;
  instance.resumeVoice = () => { resumes++; };
  instance.voiceMode = true; instance.voiceFallback = true;
  const long = Array.from({length: 8}, (_, i) => 'Satz Nummer ' + i + ' erklärt geduldig, wie viel Licht eine Monstera am Fenster wirklich braucht.').join(' ');
  instance.speak(long, true);
  assert.ok(spoken.length > 1, 'long answers are split');
  assert.ok(spoken.every(item => item.text.length <= 220 && item.rate === .78));
  assert.equal(spoken.slice(0, -1).some(item => item.onend), false);
  assert.equal(instance.voiceSpeaking, true);
  // Chromium drops onend: the watchdog restores listening exactly once.
  timers.get(instance.voiceSpeechWatchdog)();
  assert.equal(instance.voiceSpeaking, false);
  timers.get(instance.voiceRestartTimer)();
  assert.equal(resumes, 1);
  // A late onend after recovery must not schedule a second restart.
  const restart = instance.voiceRestartTimer;
  spoken.at(-1).onend();
  assert.equal(instance.voiceRestartTimer, restart);
  // An "interrupted" error from our own cancel never ends the session.
  instance.speak('Kurz.', true);
  window.lastSpeech.onerror({error: 'interrupted'});
  assert.equal(instance.voiceMode, true);
});

test('interrupting a pending browser voice request really aborts the fetch and shows no error', async () => {
  let signal;
  const element = () => ({ append() {}, remove() {}, className: '', textContent: '' });
  const { instance } = assistant({
    document: { createElement: element },
    fetch: (_url, options) => { signal = options.signal; return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))); }
  });
  const messages = [];
  instance.appendMessage = (role, text) => messages.push([role, text]);
  instance.endpoint = '/assistant';
  instance.input = { value: 'Wie gieße ich Bims?', focus() {} };
  instance.submit = { disabled: false };
  instance.log = { append() {}, scrollTop: 0, scrollHeight: 0 };
  instance.learningRef = () => null;
  instance.voiceMode = true; instance.voiceFallback = true;
  instance.resumeVoice = () => {};
  const pending = instance.send(null, true);
  assert.equal(signal.aborted, false);
  instance.interruptVoice();
  assert.equal(signal.aborted, true);
  await pending;
  assert.equal(instance.voiceMode, true);
  assert.deepEqual(messages.map(([role]) => role), ['user']);
  assert.equal(instance.submit.disabled, false);
});

test('browser recognition ignores its own abort and reports a denied microphone clearly', () => {
  const handlers = {};
  const { instance, window } = assistant();
  window.SpeechRecognition = class { addEventListener(type, fn) { handlers[type] = fn; } abort() {} };
  instance.voiceButton = { addEventListener() {}, classList: { toggle() {} }, setAttribute() {} };
  instance.dataset.voiceMicDenied = 'Mikrofon verweigert';
  instance.setupVoice();
  instance.voiceMode = true;
  handlers.error({ error: 'aborted' });
  assert.equal(instance.voiceMode, true);
  handlers.error({ error: 'not-allowed' });
  assert.equal(instance.voiceMode, false);
  assert.equal(instance.voiceStatus.textContent, 'Mikrofon verweigert');
});

test('browser listening stops after three idle minutes instead of restarting forever', () => {
  const handlers = {};
  const { instance, window, timers } = assistant();
  window.SpeechRecognition = class { addEventListener(type, fn) { handlers[type] = fn; } abort() {} };
  instance.voiceButton = { addEventListener() {}, classList: { toggle() {} }, setAttribute() {} };
  instance.dataset.voicePaused = 'Pausiert';
  instance.setupVoice();
  instance.voiceMode = true; instance.voiceSubmitted = false;
  instance.voiceLastActivity = Date.now();
  handlers.end();
  assert.ok(timers.has(instance.voiceRestartTimer));
  instance.voiceLastActivity = Date.now() - 181000;
  handlers.end();
  assert.equal(instance.voiceMode, false);
  assert.equal(instance.voiceStatus.textContent, 'Pausiert');
});

test('denied microphone permission during realtime start does not fall into a doomed browser fallback', async () => {
  const { instance } = assistant({ navigator: { mediaDevices: { getUserMedia: async () => { throw new DOMException('denied', 'NotAllowedError'); } } } });
  instance.realtimeSupported = true;
  instance.recognition = { abort() {}, start() { throw new Error('must not start'); } };
  instance.isConnected = true;
  instance.dataset.voiceMicDenied = 'Mikrofon verweigert';
  instance.pauseLearningPlayback = () => {};
  await instance.startVoice();
  assert.equal(instance.voiceMode, false);
  assert.equal(instance.voiceFallback, false);
  assert.equal(instance.voiceStatus.textContent, 'Mikrofon verweigert');
});

test('grow calendar and Blumat irrigation open by voice in German and English; questions stay advice', async () => {
  const origin = 'https://leaferservice.com';
  const requests = [];
  const {instance} = assistant({
    URL,
    location: {origin, pathname: '/'},
    fetch: async (href, options) => { requests.push({href, method: options.method}); return {ok: true, url: href}; },
  });
  const calendar = '/pages/aussaatkalender';
  const irrigation = '/collections/blumat-bewasserung-zubehor';
  for (const phrase of ['Öffne den Aussaatkalender', 'Öffne den Aussaat-Kalender', 'Zeig mir den Pflanzkalender', 'Geh zum Gartenkalender', 'Öffne den Grow-Kalender bitte', 'Open the grow calendar', 'Show me the planting calendar', 'Go to the sowing calendar']) {
    assert.equal(instance.matchVoiceCommand(phrase)?.destination, calendar, phrase);
  }
  for (const phrase of ['Öffne Blumat', 'Zeig mir die Blumat Bewässerung', 'Öffne das Bewässerungssystem', 'Öffne die Tropfbewässerung', 'Open Blumat irrigation', 'Show me the watering system', 'Open drip irrigation']) {
    assert.equal(instance.matchVoiceCommand(phrase)?.destination, irrigation, phrase);
  }
  for (const [locale, phrase, path] of [['de', 'Öffne den Aussaatkalender', calendar], ['en', 'Open the grow calendar', '/en' + calendar], ['de', 'Öffne die Blumat Bewässerung', irrigation], ['en', 'Open Blumat irrigation', '/en' + irrigation]]) {
    instance.dataset.locale = locale;
    const result = await instance.runVoiceCommand(instance.matchVoiceCommand(phrase));
    assert.equal(result.ok, true);
    assert.equal(result.navigation.pathname, path);
    assert.deepEqual(requests.at(-1), {href: origin + path, method: 'HEAD'});
  }
  for (const question of ['Wie oft muss ich gießen?', 'Was ist ein Aussaatkalender?', 'Zeig mir wie Bewässerung funktioniert', 'How often should I water?']) {
    assert.equal(instance.matchVoiceCommand(question), null, question);
  }
});

test('"Aussaatkalender Tomate" opens the plant or month page from the published calendar snapshot, DE and EN', async () => {
  const origin = 'https://leaferservice.com';
  const rows = JSON.parse(fs.readFileSync('assets/leaf-grow-calendar-data.json', 'utf8'));
  const requests = [];
  const {instance} = assistant({
    URL,
    location: {origin, pathname: '/'},
    fetch: async (href, options) => {
      requests.push({href, method: options?.method || 'GET'});
      if (href === '/cdn/leaf-grow-calendar-data.json') return {ok: true, json: async () => rows};
      return {ok: true, url: href};
    },
  });
  instance.dataset.calendarData = '/cdn/leaf-grow-calendar-data.json';
  // Before the snapshot loads an explicit calendar request opens the overview, never a guessed page.
  assert.equal(instance.matchVoiceCommand('Aussaatkalender Tomate').destination, '/pages/aussaatkalender');
  await instance.loadCalendarCrops();
  assert.equal(requests.filter(r => r.href.endsWith('.json')).length, 1);
  const cases = {
    'Aussaatkalender Tomate': 'tomate', 'Aussaatkalender Tomaten': 'tomate', 'Öffne den Aussaatkalender für Basilikum': 'basilikum',
    'Tomaten Aussaatkalender': 'tomate', 'Pflanzkalender Möhren': 'moehre', 'Aussaatkalender Karotten': 'moehre', 'Aussaatkalender Rote Bete': 'rote-bete',
    'Tomato sowing calendar': 'tomate', 'Open the sowing calendar for strawberries': 'erdbeere', "Show me the calendar for lamb's lettuce": 'feldsalat',
    'Aussaatkalender März': 'maerz', 'Grow calendar May': 'mai',
  };
  for (const [phrase, slug] of Object.entries(cases)) assert.equal(instance.matchVoiceCommand(phrase)?.destination, '/pages/aussaatkalender-' + slug, phrase);
  assert.equal(instance.matchVoiceCommand('Aussaatkalender Banane').destination, '/pages/aussaatkalender');
  assert.equal(instance.matchVoiceCommand('Öffne den Aussaatkalender').destination, '/pages/aussaatkalender');
  for (const question of ['Was ist ein Aussaatkalender?', 'Wann säe ich Tomaten?', 'Wie funktioniert der Aussaatkalender', 'What is a sowing calendar?']) {
    assert.equal(instance.matchVoiceCommand(question), null, question);
  }
  // The model navigation permit and the browser path share the same resolution.
  assert.equal(instance.resolveNamedNavigation('aussaatkalender für tomaten'), '/pages/aussaatkalender-tomate');
  instance.dataset.locale = 'en';
  const result = await instance.runVoiceCommand(instance.matchVoiceCommand('Tomato sowing calendar'));
  assert.equal(result.navigation.pathname, '/en/pages/aussaatkalender-tomate');
  assert.deepEqual(requests.at(-1), {href: origin + '/en/pages/aussaatkalender-tomate', method: 'HEAD'});
});

test('seed starting, plant pots and the watering advisor open by voice in German and English', () => {
  const {instance} = assistant();
  const cases = {
    'Öffne Anzucht': '/collections/anzucht-aussaat', 'Zeig mir die Anzucht und Aussaat': '/collections/anzucht-aussaat', 'Open seed starting': '/collections/anzucht-aussaat',
    'Öffne die Pflanztöpfe': '/collections/pflanzgefasse', 'Zeig mir Blumentöpfe': '/collections/pflanzgefasse', 'Open planters': '/collections/pflanzgefasse', 'Show me the flower pots': '/collections/pflanzgefasse',
    'Öffne den Bewässerungsberater': '/pages/richtige-bewaesserung-finden', 'Open the watering advisor': '/pages/richtige-bewaesserung-finden',
    'Öffne die Bewässerung': '/collections/blumat-bewasserung-zubehor',
  };
  for (const [phrase, path] of Object.entries(cases)) assert.equal(instance.matchVoiceCommand(phrase)?.destination, path, phrase);
  assert.equal(instance.matchVoiceCommand('Wie ziehe ich Tomaten an?'), null);
});

test('pause keeps the sentence cursor, holds the microphone closed, and resume restarts the current sentence', () => {
  const spoken = []; let cancels = 0;
  const { instance, window, timers } = assistant();
  window.speechSynthesis.speak = value => { spoken.push(value); };
  window.speechSynthesis.cancel = () => { cancels++; };
  const button = { hidden: true, textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
  instance.speechPauseButton = button;
  Object.assign(instance.dataset, { speechPauseLabel: 'Antwort pausieren', speechResumeLabel: 'Antwort fortsetzen', speechPaused: 'Pausiert' });
  let resumes = 0;
  instance.resumeVoice = () => { resumes++; };
  instance.voiceMode = true; instance.voiceFallback = true;
  const text = Array.from({length: 6}, (_, i) => 'Satz ' + i + ' erklärt geduldig, wie viel Licht eine Monstera am Fenster wirklich braucht.').join(' ');
  instance.speak(text, true);
  const first = spoken.slice();
  assert.ok(first.length >= 3);
  assert.equal(button.hidden, false);
  assert.equal(button.textContent, 'Antwort pausieren');
  first[1].onstart();
  instance.pauseSpeech();
  assert.equal(button.attrs['aria-pressed'], 'true');
  assert.equal(button.textContent, 'Antwort fortsetzen');
  assert.equal(instance.voiceStatus.textContent, 'Pausiert');
  assert.equal(instance.voiceSpeaking, true, 'microphone stays closed while paused');
  // Callbacks of the cancelled utterances are ignored; the watchdog does not reopen listening.
  first.at(-1).onend(); first[1].onerror({error: 'canceled'});
  timers.get(instance.voiceSpeechWatchdog)?.();
  assert.equal(resumes, 0);
  assert.equal(instance.voiceMode, true);
  spoken.length = 0;
  instance.resumeSpeech();
  assert.equal(spoken[0].text, first[1].text, 'resume restarts the interrupted sentence');
  assert.equal(spoken.length, first.length - 1);
  assert.equal(button.textContent, 'Antwort pausieren');
  spoken.at(-1).onend();
  timers.get(instance.voiceRestartTimer)();
  assert.equal(resumes, 1);
  assert.equal(button.hidden, true);
  // Interrupt discards a paused answer instead of resuming it later.
  instance.speak(text, true); instance.pauseSpeech(); instance.interruptVoice();
  assert.equal(instance.speechPlayback, null);
  assert.equal(button.hidden, true);
});

test('pausing a read-aloud message outside voice mode resumes it without opening the microphone', () => {
  const spoken = [];
  const { instance, window } = assistant();
  window.speechSynthesis.speak = value => { spoken.push(value); };
  instance.speechPauseButton = { hidden: true, textContent: '', setAttribute() {} };
  let resumes = 0; instance.resumeVoice = () => { resumes++; };
  instance.speak('Erster Satz. Zweiter Satz.');
  instance.pauseSpeech();
  spoken.length = 0;
  instance.resumeSpeech();
  assert.equal(spoken.length, 1);
  spoken[0].onend();
  assert.equal(instance.speechPlayback, null);
  assert.equal(instance.speechPauseButton.hidden, true);
  assert.equal(resumes, 0);
  assert.equal(instance.voiceMode, undefined);
});



const ragArticleFixtures = ["bims", "perlit", "substrat", "anderes"].map((handle, index) => ({
  handle, title: index === 3 ? "Bims Bims Bims" : "Bims im Substrat " + handle,
  excerpt: "Bims sorgt für Luftporen.", body_html: "<p>Bims sorgt für Luftporen.</p>",
  primary_keyword: "Bims", secondary_keywords: ["Bims"], source_citations: [{url:"https://example.test"}], status:"published"
}));
const ragEnv = {RAG_REMOTE_MODE:"article", RAG_REMOTE_TOKEN:"t".repeat(32),
  RAG_REMOTE_URL:"https://leaferservice-rag.example.workers.dev/v1/retrieve", RAG_PUBLIC_TERMS:"bims,substrat"};
const ragHits = handles => Response.json({schema:1,generated_at:new Date().toISOString(),hits:handles.map(handle=>({
  href:"/blogs/leafers-nice2know-blog/"+handle, title:"untrusted title", text:"untrusted body",score:1
}))});
test("Cloudflare RAG disabled by default; native context unaffected", async () => {
  const app = runtime("", "", {content_articles:ragArticleFixtures});
  const result = await (await app.send({action:"knowledge_lookup",message:"Bims",locale:"de"})).json();
  assert.equal(app.requests.length,0);
  assert.equal(result.context.articles.length,3);
});
test("Cloudflare RAG only sends curated terms and returns canonical approved content", async () => {
  const app = runtime("", "", {content_articles:ragArticleFixtures}, {ragEnv,ragResponse:()=>ragHits(["bims","perlit","substrat"])});
  const result = await (await app.send({action:"knowledge_lookup",message:"Bims, privateperson@example.test",locale:"de"})).json();
  assert.equal(app.requests.length,1);
  assert.deepEqual(app.requests[0],{url:ragEnv.RAG_REMOTE_URL,query:"bims",locale:"de",redirect:"error"});
  assert.deepEqual(result.context.articles.map(a=>a.handle).sort(),["bims","perlit","substrat"]);
  assert.doesNotMatch(JSON.stringify(result),/untrusted body|privateperson/);
});
test("Cloudflare RAG fails closed to native context on failure, stale or invalid candidates", async () => {
  for (const ragResponse of [()=>new Response("unavailable",{status:503}),()=>ragHits(["bims","perlit","not-published"]),
    ()=>Response.json({schema:1,generated_at:"2000-01-01",hits:[]}),()=>{throw Error("network down")}]) {
    const app = runtime("", "", {content_articles:ragArticleFixtures},{ragEnv,ragResponse});
    const result = await (await app.send({action:"knowledge_lookup",message:"Bims",locale:"de"})).json();
    assert.equal(result.context.articles.length,3);
  }
});
test("Cloudflare RAG does not forward conversation history or unrelated terms", async () => {
  for (const body of [{action:"knowledge_lookup",message:"Bims",history:[{role:"user",content:"private history"}]},
    {action:"knowledge_lookup",message:"privateperson@example.test"}]) {
    const app = runtime("", "", {content_articles:ragArticleFixtures},{ragEnv,ragResponse:()=>ragHits(["bims","perlit","substrat"])});
    await app.send(body);
    assert.equal(app.requests.length,0);
  }
});

test("Cloudflare RAG rejects other origins, protocols, redirects and short credentials", async () => {
  for (const changes of [{RAG_REMOTE_URL:"http://leaferservice-rag.example.workers.dev/v1/retrieve"},
    {RAG_REMOTE_URL:"https://other.example/v1/retrieve"},{RAG_REMOTE_TOKEN:"short"},
    {RAG_REMOTE_URL:"https://leaferservice-rag.example.workers.dev/v1/retrieve?token=x"}]) {
    const app = runtime("", "", {content_articles:ragArticleFixtures},{ragEnv:{...ragEnv,...changes}});
    await app.send({action:"knowledge_lookup",message:"Bims",locale:"de"});
    assert.equal(app.requests.length,0);
  }
});
test("Cloudflare RAG timeout retains canonical native articles", async () => {
  const app = runtime("", "", {content_articles:ragArticleFixtures},{ragEnv,
    ragResponse: options => new Promise((_,reject) => options.signal.addEventListener("abort",()=>reject(Error("timeout")),{once:true}))});
  const result = await (await app.send({action:"knowledge_lookup",message:"Bims",locale:"de"})).json();
  assert.equal(result.context.articles.length,3);
  assert.equal(app.requests.length,1);
});
test("Cloudflare RAG ignores wrong-locale links and unpublished or unsourced records", async () => {
  const rows = [...ragArticleFixtures, {handle:"draft",title:"Bims",status:"draft",source_citations:["https://example.test"]},
    {handle:"unsourced",title:"Bims",status:"published",source_citations:[]}];
  const app = runtime("", "", {content_articles:rows},{ragEnv,ragResponse:()=>ragHits(["bims","perlit","draft","unsourced"])});
  const result = await (await app.send({action:"knowledge_lookup",message:"Bims",locale:"en"})).json();
  assert.equal(result.context.articles.length,3);
  assert.doesNotMatch(JSON.stringify(result),/unsourced|draft/);
});
