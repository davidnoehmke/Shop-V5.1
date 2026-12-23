export function isJsonContentType(headers) {
  return headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() === 'application/json';
}

// Public endpoints do not treat same-origin metadata as identity. This only
// prevents a browser on another origin from borrowing a visitor's access.
export function isSameOriginBrowserRequest(request) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  return (!origin || origin === new URL(request.url).origin) &&
    (!site || site === 'same-origin');
}

/**
 * @param {Request | Response} message
 * @param {number} maxBytes
 * @param {AbortSignal} [signal]
 * @returns {Promise<Record<string, unknown>>}
 */
export async function readBoundedObject(message, maxBytes, signal) {
  if (!isJsonContentType(message.headers)) throw new Error('invalid_content_type');
  if (Number(message.headers.get('content-length')) > maxBytes) throw new Error('payload_too_large');
  if (!message.body) throw new Error('invalid_request');

  const reader = message.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const decoder = new TextDecoder('utf-8', {fatal: true});
  let received = 0;
  let json = '';
  signal?.addEventListener('abort', cancel, {once: true});
  try {
    signal?.throwIfAborted();
    for (;;) {
      const {done, value} = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) throw new Error('payload_too_large');
      json += decoder.decode(value, {stream: true});
    }
    const value = JSON.parse(json + decoder.decode());
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('invalid_request');
    }
    return value;
  } catch (error) {
    cancel();
    throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}

export function hardenResponseHeaders(headers) {
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Keep the storefront assistant microphone. The photo portal uses a file
  // picker; neither a live camera stream nor third-party mic access is needed.
  headers.set('Permissions-Policy', 'camera=(), microphone=(self)');
  return headers;
}
