import type {Route} from './+types/api.assistant';
import {assistantDeadline, assistantServerTiming, ASSISTANT_PROXY_TIMEOUT_MS} from '~/lib/assistant-transport';

const ENDPOINT = 'https://vbqimcwaxcydegqlkkgw.supabase.co/functions/v1/storefront-assistant';
const errorResponse = (error: string, status: number, timing?: string) =>
  Response.json({error}, {status, headers: {
    'cache-control': 'no-store',
    ...(timing ? {'server-timing': timing} : {}),
  }});

export async function action({request}: Route.ActionArgs) {
  if (request.method !== 'POST') return errorResponse('method_not_allowed', 405);
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return errorResponse('invalid_content_type', 415);
  if (Number(request.headers.get('content-length')) > 100_000) return errorResponse('payload_too_large', 413);

  const receiveStart = performance.now();
  let raw: string;
  try {
    raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 100_000) return errorResponse('payload_too_large', 413);
    if (!raw.trim()) return errorResponse('invalid_request', 400);
  } catch {
    return errorResponse('invalid_request', 400);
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
        'user-agent': request.headers.get('user-agent') || 'LEAFerservice Hydrogen',
      },
      body: raw,
      signal: deadline.signal,
    });

    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'content-type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'server-timing': timing(),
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
