import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
import test from 'node:test';
import * as conversation from '../app/lib/assistant-conversation.ts';
import * as transport from '../app/lib/assistant-transport.ts';

const source = readFileSync(new URL('../app/components/LeafAssistant.tsx', import.meta.url), 'utf8');
const logic = source.slice(source.indexOf('type ChatMessage ='), source.indexOf('  return (\n    <div role="complementary"'))
  .replace('export function LeafAssistant()', 'function LeafAssistant()') +
  '  return {startVoice, stopVoice, handleRealtimeEvent, responseRef, pendingTranscriptRef, historyRef, executeNavigation, resetConversation, submit, setInput};\n}';
const component = stripTypeScriptTypes(logic);
const tick = () => new Promise(resolve => setImmediate(resolve));

function harness() {
  let index = 0, location = {pathname: '/products/old'}, resolveMic;
  let peers = 0, tracks = 0, stopped = 0, channel;
  const hooks = [], layout = [], sent = [], requests = [], transitions = [];
  const scope = vm.createContext({
    ...conversation, ...transport, URL, AbortController, setTimeout, clearTimeout,
    useLocation: () => location,
    useNavigate: () => async path => { transitions.push(path); location = {pathname: path}; render(); },
    useState(initial) {const i = index++; if (!hooks[i]) hooks[i] = {value: typeof initial === 'function' ? initial() : initial}; return [hooks[i].value, v => {hooks[i].value = typeof v === 'function' ? v(hooks[i].value) : v;}];},
    useRef(initial) {const i = index++; return hooks[i] ||= {current: initial};},
    useEffect() {},
    useLayoutEffect(callback) {layout.push(callback);},
    ASSISTANT_COPY: {de: {statuses: {}, navigationDone: 'Geöffnet.'}, en: {statuses: {}, navigationDone: 'Opened.'}},
    localizedPath: (path, current) => current.startsWith('/en/') && !path.startsWith('/en/') ? '/en' + path : path,
    window: {RTCPeerConnection: true},
    navigator: {mediaDevices: {getUserMedia: () => new Promise(r => {resolveMic = () => {
      const track = {stop() {stopped++;}};
      r({getTracks: () => [track], getAudioTracks: () => [track]});
    };})}},
    document: {createElement: () => ({pause() {}, setAttribute() {}})},
    fetch: async (_url, init) => {requests.push(JSON.parse(init.body)); return {ok: true, json: async () => ({sdp: 'answer', answer: 'A knowledge reply.'})};},
    RTCPeerConnection: class {
      constructor() {peers++;}
      addEventListener() {}
      close() {}
      addTrack() {tracks++;}
      createDataChannel() {
        const events = {};
        return channel = {
          readyState: 'connecting', close() {this.readyState = 'closed';},
          addEventListener(k,v) {events[k] = v;},
          open() {this.readyState = 'open'; events.open();},
          send(x) {sent.push(JSON.parse(x));},
          emit(x) {events.message({data: JSON.stringify(x)});},
        };
      }
      async createOffer() {return {sdp: 'offer'};}
      async setLocalDescription() {}
      async setRemoteDescription() {}
    },
  });
  vm.runInContext(component, scope);
  function render() {
    index = 0;
    const instance = scope.LeafAssistant();
    layout.splice(0).forEach(fn => fn());
    return instance;
  }
  return {
    render, navigate: path => {location = {pathname: path}; return render();},
    requests, sent, transitions, get counts() {return {peers, tracks, stopped};},
    resolveMic: () => resolveMic(), get channel() {return channel;},
  };
}

test('stop before mic permission cannot resurrect a connection', async () => {
  const h = harness();
  const assistant = h.render();
  const connecting = assistant.startVoice();
  assistant.stopVoice();
  h.resolveMic();
  await connecting;
  assert.deepEqual(h.counts, {peers: 0, tracks: 0, stopped: 1});
});

test('one live connection uses the newly committed page and retains conversation', async () => {
  const h = harness();
  const first = h.render();
  const setup = first.startVoice();
  h.resolveMic();
  await setup;
  h.channel.open();
  h.channel.emit({type: 'conversation.item.input_audio_transcription.completed', transcript: 'Ich habe eine Alocasia.'});
  await tick();
  for (const path of ['/en/worlds/light', '/en/substrate', '/raumplaner-3d']) {
    assert.equal(h.navigate(path).historyRef, first.historyRef);
    assert.ok(h.sent.some(e => e?.item?.role === 'system' && e.item.content[0].text.includes(path)));
    assert.deepEqual(h.counts, {peers: 1, tracks: 1, stopped: 0});
  }
  const next = h.navigate('/en/pages/nature-explorer');
  h.channel.emit({type: 'response.done', response: {status: 'completed', output: [
    {type: 'function_call', status: 'completed', call_id: 'lookup', name: 'lookup_leaf_knowledge', arguments: '{"query":"Alocasia"}'},
  ]}});
  await tick();
  assert.equal(first.historyRef, next.historyRef);
  assert.equal(next.historyRef.current[0].content, 'Ich habe eine Alocasia.');
  assert.equal(h.counts.peers, 1);
  assert.equal(h.counts.stopped, 0);
  assert.equal(h.requests.at(-1).locale, 'en');
  assert.equal(h.requests.at(-1).path, '/en/pages/nature-explorer');
  assert.ok(h.sent.some(e => e?.item?.role === 'system' && e.item.content[0].text.includes('/en/pages/nature-explorer')));
  assert.equal((await next.executeNavigation('/products/venso')).ok, true);
  assert.equal(h.transitions.at(-1), '/en/products/venso');
  assert.equal((await next.executeNavigation('/en/account/orders')).ok, false);
  next.resetConversation();
  assert.equal(next.historyRef.current.length, 0);
  assert.equal(h.counts.stopped, 1);
});

test('a late audio-end for an interrupted reply does not erase the next reply', async () => {
  const h = harness();
  const a = h.render();
  const setup = a.startVoice();
  h.resolveMic();
  await setup;
  h.channel.open();
  for (const e of [
    {type: 'output_audio_buffer.started', response_id: 'old'},
    {type: 'input_audio_buffer.speech_started'},
    {type: 'output_audio_buffer.started', response_id: 'new'},
    {type: 'response.output_audio_transcript.done', response_id: 'new', transcript: 'Neue Antwort'},
    {type: 'output_audio_buffer.stopped', response_id: 'old'},
  ]) h.channel.emit(e);
  assert.equal(a.responseRef.current, 'new');
  assert.equal(a.pendingTranscriptRef.current.text, 'Neue Antwort');
  h.channel.emit({type: 'output_audio_buffer.stopped', response_id: 'new'});
  assert.equal(a.historyRef.current[0].content, 'Neue Antwort');
  a.stopVoice();
});

test('a late navigation from a prior interrupted response is ignored', async () => {
  const h = harness();
  const a = h.render();
  const setup = a.startVoice();
  h.resolveMic();
  await setup;
  h.channel.open();
  h.channel.emit({type: 'response.created', response: {id: 'stale'}});
  h.channel.emit({type: 'input_audio_buffer.speech_started'});
  h.channel.emit({type: 'response.done', response: {id: 'stale', status: 'completed', output: [
    {type: 'function_call', status: 'completed', call_id: 'stale-nav', name: 'navigate_storefront', arguments: '{"destination":"/raumplaner-3d"}'},
  ]}});
  await tick();
  assert.equal(h.transitions.length, 0);
  assert.ok(h.sent.some(e => e?.item?.call_id === 'stale-nav' && JSON.parse(e.item.output).error === 'interrupted'));
  a.stopVoice();
});

test('typed command changes the route without fetching, ordinary question still fetches', async () => {
  const h = harness();
  const first = h.render();
  first.setInput('Bring mich zur Pflanzenlicht-Übersicht');
  await h.render().submit();
  assert.equal(h.transitions[0], '/collections/pflanzenbeleuchtung');
  assert.equal(h.requests.length, 0);
  assert.equal(first.historyRef.current[1].content, 'Geöffnet.');
  h.render().setInput('Welche Pflanzenlampe passt zu meiner Strelitzie?');
  await h.render().submit();
  assert.equal(h.transitions.length, 1);
  assert.equal(h.requests[0].path, '/collections/pflanzenbeleuchtung');
  assert.match(h.requests[0].message, /Strelitzie/);
});
