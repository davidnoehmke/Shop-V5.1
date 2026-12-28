import type {Route} from './+types/api.assistant';
import {assistantDeadline, assistantServerTiming, ASSISTANT_PROXY_TIMEOUT_MS} from '~/lib/assistant-transport';
import {isSameOriginBrowserRequest, readBoundedObject} from '~/lib/request-security.server.mjs';

const ENDPOINT = 'https://vbqimcwaxcydegqlkkgw.supabase.co/functions/v1/storefront-assistant';
const MAX_REQUEST_BYTES = 100_000;
const MAX_RESPONSE_BYTES = 512_000;
const errorResponse = (error: string, status: number, timing?: string) =>
  Response.json({error}, {status, headers: {
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    ...(status === 405 ? {allow: 'POST'} : {}),
    ...(timing ? {'server-timing': timing} : {}),
  }});

export async function action({request}: Route.ActionArgs) {
  if (request.method !== 'POST') return errorResponse('method_not_allowed', 405);
  if (!isSameOriginBrowserRequest(request)) return errorResponse('origin_not_allowed', 403);

  const receiveStart = performance.now();
  let input;
  const receive = assistantDeadline(request.signal, 8_000);
  try {
    input = await readBoundedObject(request, MAX_REQUEST_BYTES, receive.signal);
  } catch (error) {
    if (receive.signal.aborted) return errorResponse('request_cancelled', 408);
    const code = error instanceof Error ? error.message : '';
    if (code === 'payload_too_large') return errorResponse(code, 413);
    if (code === 'invalid_content_type') return errorResponse(code, 415);
    return errorResponse('invalid_request', 400);
  } finally {
    receive.dispose();
  }

  const upstreamStart = performance.now();
  const timing = () => assistantServerTiming(upstreamStart - receiveStart, performance.now() - upstreamStart);
  const deadline = assistantDeadline(request.signal, ASSISTANT_PROXY_TIMEOUT_MS);
  try {
    if (deadline.signal.aborted) return errorResponse('request_cancelled', 408);
    const upstream = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://leaferservice.com',
        'user-agent': 'LEAFerservice Hydrogen',
      },
      body: JSON.stringify(input),
      signal: deadline.signal,
      redirect: 'error',
    });

    // Never serve upstream HTML or arbitrary response headers on this origin.
    const body = await readBoundedObject(upstream, MAX_RESPONSE_BYTES, deadline.signal);
    const retryAfter = upstream.headers.get('retry-after');
    return Response.json(body, {
      status: upstream.status,
      headers: {
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
        'server-timing': timing(),
        ...(upstream.status === 429 && retryAfter && /^\d{1,4}$/.test(retryAfter)
          ? {'retry-after': retryAfter} : {}),
      },
    });
  } catch {
    if (deadline.timedOut()) return errorResponse('assistant_timeout', 504, timing());
    if (request.signal.aborted) return errorResponse('request_cancelled', 408);
    return errorResponse('assistant_unavailable', 502, timing());
  } finally {
    deadline.dispose();
  }
}

export async function loader() {
  return errorResponse('method_not_allowed', 405);
}
