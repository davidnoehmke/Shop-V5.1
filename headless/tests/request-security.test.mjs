import assert from 'node:assert/strict';
import test from 'node:test';
import {hardenResponseHeaders, isSameOriginBrowserRequest, readBoundedObject} from '../app/lib/request-security.server.mjs';

test('rejects explicit cross-origin browser requests while leaving same-origin storefront requests intact', () => {
  const request = headers => new Request('https://preview.example/api/assistant', {headers});
  assert.equal(isSameOriginBrowserRequest(request({origin: 'https://preview.example', 'sec-fetch-site': 'same-origin'})), true);
  assert.equal(isSameOriginBrowserRequest(request({origin: 'https://elsewhere.example'})), false);
  assert.equal(isSameOriginBrowserRequest(request({'sec-fetch-site': 'cross-site'})), false);
  assert.equal(isSameOriginBrowserRequest(request({origin: 'null'})), false);
});

test('accepts UTF-8 bytes within budget and rejects non-JSON, arrays, and invalid UTF-8', async () => {
  assert.deepEqual(await readBoundedObject(new Response('{"hello":"Grün"}', {
    headers: {'Content-Type': 'Application/JSON; charset=utf-8'},
  }), 31), {hello: 'Grün'});
  await assert.rejects(readBoundedObject(new Response('<p>failure</p>'), 100), /invalid_content_type/);
  await assert.rejects(readBoundedObject(Response.json([]), 100), /invalid_request/);
  await assert.rejects(readBoundedObject(new Response(Uint8Array.of(255), {
    headers: {'Content-Type': 'application/json'},
  }), 100), {name: "TypeError"});
});

test('rejects oversized chunked streams by byte length and cancels the reader', async () => {
  let cancelled = false;
  const message = new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"note":"'));
      controller.enqueue(new TextEncoder().encode('Ö'.repeat(10)));
    },
    cancel() { cancelled = true; },
  }), {headers: {'Content-Type': 'application/json'}});
  await assert.rejects(readBoundedObject(message, 25), /payload_too_large/);
  assert.equal(cancelled, true);
});

test('cancellation interrupts a pending body stream without accepting partial JSON', async () => {
  const controller = new AbortController();
  const message = new Response(new ReadableStream({}), {headers: {'Content-Type': 'application/json'}});
  const result = readBoundedObject(message, 25, controller.signal);
  controller.abort();
  await assert.rejects(result, {name: 'AbortError'});
});

test('headers permit the first-party microphone and preserve existing cache and CSP policy', () => {
  const headers = hardenResponseHeaders(new Headers({
    'cache-control': 'public, max-age=120',
    'content-security-policy': "default-src 'self'",
  }));
  assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(headers.get('Permissions-Policy'), 'camera=(), microphone=(self)');
  assert.equal(headers.get('Cache-Control'), 'public, max-age=120');
  assert.equal(headers.get('Content-Security-Policy'), "default-src 'self'");
});
