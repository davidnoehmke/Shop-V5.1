import assert from 'node:assert/strict';
import test from 'node:test';
import {assistantDeadline, microphoneFailure, ASSISTANT_PROXY_TIMEOUT_MS, ASSISTANT_REQUEST_TIMEOUT_MS} from '../app/lib/assistant-transport.ts';

test('text and voice HTTP requests are bounded and the proxy expires before the browser', async () => {
  const deadline = assistantDeadline(undefined, 5);
  await new Promise(resolve => deadline.signal.addEventListener('abort', resolve, {once: true}));
  assert.equal(deadline.timedOut(), true);
  assert.ok(ASSISTANT_PROXY_TIMEOUT_MS < ASSISTANT_REQUEST_TIMEOUT_MS);
  deadline.dispose();
});

test('user cancellation propagates immediately and is not classified as a timeout', () => {
  const parent = new AbortController();
  const deadline = assistantDeadline(parent.signal, 1000);
  parent.abort('cancelled');
  assert.equal(deadline.signal.aborted, true);
  assert.equal(deadline.signal.reason, 'cancelled');
  assert.equal(deadline.timedOut(), false);
  deadline.dispose();
});

test('missing microphone, denied permission and device busy have distinct fallbacks', () => {
  assert.equal(microphoneFailure({name: 'NotFoundError'}), 'micMissing');
  assert.equal(microphoneFailure({name: 'NotAllowedError'}), 'micPermission');
  assert.equal(microphoneFailure({name: 'NotReadableError'}), 'micBusy');
  assert.equal(microphoneFailure(undefined), 'connectionFailed');
});
