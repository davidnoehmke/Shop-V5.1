export const ASSISTANT_SLOW_REPLY_NOTICE_MS = 8_000;
export const ASSISTANT_PROXY_TIMEOUT_MS = 27_000;
export const ASSISTANT_REQUEST_TIMEOUT_MS = 29_000;
export const ASSISTANT_VOICE_START_TIMEOUT_MS = 35_000;

export function assistantDeadline(parent: AbortSignal | undefined, milliseconds: number) {
  const request = new AbortController();
  let timedOut = false;
  const cancel = () => request.abort(parent?.reason);
  if (parent?.aborted) cancel();
  else parent?.addEventListener('abort', cancel, {once: true});
  const timer = setTimeout(() => {
    timedOut = true;
    request.abort();
  }, milliseconds);
  return {
    signal: request.signal,
    timedOut: () => timedOut,
    dispose() {
      clearTimeout(timer);
      parent?.removeEventListener('abort', cancel);
    },
  };
}

export function microphoneFailure(error: unknown) {
  const name = error && typeof error === 'object' && 'name' in error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'micPermission';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return 'micMissing';
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'micBusy';
  return 'connectionFailed';
}

// Only locally computed durations are exposed; never forward provider headers or user data.
export function assistantServerTiming(receiveMs: number, upstreamMs: number) {
  const format = (value: number) => Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return `assistant_receive;dur=${format(receiveMs)}, assistant_upstream;dur=${format(upstreamMs)}`;
}
