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
