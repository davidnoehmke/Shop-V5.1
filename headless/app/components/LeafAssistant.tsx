import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import type {CSSProperties, FormEvent, PointerEvent as ReactPointerEvent} from 'react';
import {Link, useLocation, useNavigate} from 'react-router';
import {ASSISTANT_COPY, type AssistantStatus} from '~/lib/assistant-copy';
import {localizedPath} from '~/lib/locale-path';
import {conversationLocale, conversationPath, createVoiceRun, routeContextEvent, typedNavigationDestination} from '~/lib/assistant-conversation';
import {assistantDeadline, ASSISTANT_REQUEST_TIMEOUT_MS, ASSISTANT_SLOW_REPLY_NOTICE_MS, ASSISTANT_VOICE_START_TIMEOUT_MS, microphoneFailure} from '~/lib/assistant-transport';

type ChatMessage = {role: 'user' | 'assistant'; content: string};
type AssistantLink = {label: string; href: string};
type Position = {x: number; y: number};

const MAX_HISTORY = 12;
const DRAG_STEP = 24;

function safePath(value: unknown) {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw.startsWith('/') || raw.startsWith('//')) return '';
  try {
    const url = new URL(raw, 'https://leaferservice.com');
    if (url.origin !== 'https://leaferservice.com') return '';
    const path = url.pathname + url.search + url.hash;
    if (conversationPath(url.pathname)) return path;
  } catch {
    return '';
  }
  return '';
}

export function LeafAssistant() {
  const navigate = useNavigate();
  const location = useLocation();
  const locale = conversationLocale(location.pathname);
  const routeRef = useRef({pathname: location.pathname, navigate});
  const text = ASSISTANT_COPY[locale];
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [position, setPosition] = useState<Position>({x: 0, y: 0});
  const [voiceActive, setVoiceActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [needsPlayback, setNeedsPlayback] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<AssistantStatus | ''>('');
  const statusText = needsPlayback ? text.statuses.playbackBlocked : status ? text.statuses[status] : '';
  const [links, setLinks] = useState<AssistantLink[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const historyRef = useRef<ChatMessage[]>([]);
  const dragRef = useRef<{pointerId: number; clientX: number; clientY: number; position: Position} | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<RTCDataChannel | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const responseRef = useRef<string | null>(null);
  const pendingTranscriptRef = useRef<{id: string; text: string} | null>(null);
  const cancelledRef = useRef(new Set<string>());
  const callsRef = useRef(new Set<string>());
  const responseTurnsRef = useRef(new Map<string, number>());
  const turnRef = useRef(0);
  const [voiceRun] = useState(createVoiceRun);
  const routeSentRef = useRef<string | null>(null);
  const textRequestRef = useRef<AbortController | null>(null);
  const voiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const assistantStyle = {'--leaf-assistant-x': `${position.x}px`, '--leaf-assistant-y': `${position.y}px`} as CSSProperties;

  useLayoutEffect(() => {
    routeRef.current = {pathname: location.pathname, navigate};
    sendRouteContext();
  }, [location.pathname, navigate]);

  useEffect(() => {
    const onPageHide = () => stopVoice();
    const onVisibilityChange = () => { if (document.visibilityState === 'hidden') stopVoice(); };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const openAssistant = () => {
      setOpen(true);
      setMinimized(false);
    };
    window.addEventListener('leaf:assistant:open', openAssistant);
    return () => {
      window.removeEventListener('leaf:assistant:open', openAssistant);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      textRequestRef.current?.abort();
      stopVoice();
    };
  }, []);

  function clampPosition(next: Position) {
    if (typeof window === 'undefined') return next;
    const keepVisible = 88;
    const maxX = Math.max(0, window.innerWidth - keepVisible);
    const maxY = Math.max(0, window.innerHeight - keepVisible);
    return {
      x: Math.max(-maxX, Math.min(maxX, next.x)),
      y: Math.max(-maxY, Math.min(maxY, next.y)),
    };
  }

  function beginDrag(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      position,
    };
  }

  function drag(event: ReactPointerEvent<HTMLElement>) {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    setPosition(clampPosition({
      x: active.position.x + event.clientX - active.clientX,
      y: active.position.y + event.clientY - active.clientY,
    }));
  }

  function endDrag(event: ReactPointerEvent<HTMLElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function moveWithKeyboard(event: React.KeyboardEvent<HTMLElement>) {
    let dx = 0;
    let dy = 0;
    if (event.key === 'ArrowLeft') dx = -DRAG_STEP;
    if (event.key === 'ArrowRight') dx = DRAG_STEP;
    if (event.key === 'ArrowUp') dy = -DRAG_STEP;
    if (event.key === 'ArrowDown') dy = DRAG_STEP;
    if (!dx && !dy) return;
    event.preventDefault();
    setPosition((current) => clampPosition({x: current.x + dx, y: current.y + dy}));
  }

  function append(role: ChatMessage['role'], content: string) {
    const clean = content.trim().slice(0, 3000);
    if (!clean) return;
    setMessages((current) => [...current, {role, content: clean}].slice(-20));
    const next = [...historyRef.current, {role, content: clean}].slice(-MAX_HISTORY);
    historyRef.current = next;
  }

  async function api(body: Record<string, unknown>, signal?: AbortSignal): Promise<any> {
    const pathname = conversationPath(routeRef.current.pathname);
    if (!pathname) throw new Error('assistant_unavailable');
    const deadline = assistantDeadline(signal, ASSISTANT_REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({...body, locale: conversationLocale(pathname), path: pathname}),
        signal: deadline.signal,
      });
      const payload: any = await response.json();
      if (!response.ok) throw new Error(typeof payload?.error === 'string' ? payload.error : 'assistant_unavailable');
      if (!payload || typeof payload !== 'object') throw new Error('assistant_unavailable');
      return payload;
    } catch (error) {
      if (deadline.timedOut()) throw new Error('assistant_timeout');
      throw error;
    } finally {
      deadline.dispose();
    }
  }

  async function executeNavigation(destination: unknown) {
    const destinationPath = safePath(destination);
    if (!destinationPath) return {ok: false, error: 'destination_not_allowed'};
    const path = localizedPath(destinationPath, routeRef.current.pathname);
    if (!safePath(path)) return {ok: false, error: 'destination_not_allowed'};
    if (channelRef.current?.readyState === 'open') setMinimized(true);
    await routeRef.current.navigate(path);
    return {ok: true, path};
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const message = input.trim();
    if (!message || busy || textRequestRef.current || connecting || channelRef.current?.readyState === 'open') return;
    const destination = typedNavigationDestination(message, locale);
    if (destination) {
      append('user', message);
      setInput('');
      setLinks([]);
      setStatus('');
      try {
        const result = await executeNavigation(destination);
        if (!result.ok) throw new Error('destination_not_allowed');
        append('assistant', text.navigationDone);
      } catch {
        append('assistant', text.navigationFailed);
      }
      return;
    }
    const previousHistory = historyRef.current;
    append('user', message);
    setInput('');
    setLinks([]);
    const request = new AbortController();
    textRequestRef.current = request;
    setBusy(true);
    setStatus('thinking');
    const slowReply = setTimeout(() => {
      if (textRequestRef.current === request && !request.signal.aborted) setStatus('textSlow');
    }, ASSISTANT_SLOW_REPLY_NOTICE_MS);
    let outcome: AssistantStatus | '' = '';
    try {
      const payload = await api({message, history: previousHistory}, request.signal);
      request.signal.throwIfAborted();
      if (typeof payload.answer !== 'string' || !payload.answer.trim()) throw new Error('assistant_unavailable');
      append('assistant', payload.answer);
      setLinks(Array.isArray(payload.links) ? payload.links.filter((item: any) =>
        typeof item?.label === 'string' && item.label.trim() && safePath(item.href)) : []);
    } catch (error) {
      if (textRequestRef.current === request) {
        historyRef.current = previousHistory;
        setMessages(messages => messages.slice(0, -1));
        setInput(draft => draft || message);
        outcome = request.signal.aborted ? 'textCancelled' :
          error instanceof Error && error.message === 'assistant_timeout' ? 'textTimeout' : 'textFailed';
      }
    } finally {
      clearTimeout(slowReply);
      if (textRequestRef.current === request) {
        textRequestRef.current = null;
        setBusy(false);
        setStatus(outcome);
      }
    }
  }

  function sendRealtime(event: unknown) {
    const channel = channelRef.current;
    if (channel?.readyState !== 'open') return false;
    try {
      channel.send(JSON.stringify(event));
      return true;
    } catch {
      return false;
    }
  }

  function sendRouteContext() {
    const path = conversationPath(routeRef.current.pathname);
    if (!path || path === routeSentRef.current) return;
    const event = routeContextEvent(path);
    if (event && sendRealtime(event)) routeSentRef.current = path;
  }

  async function handleToolCall(call: any, signal: AbortSignal, turn: number) {
    if (!voiceRun.isCurrent(signal)) return;
    const interrupted = () => turn !== turnRef.current;
    if (!call?.call_id || callsRef.current.has(call.call_id)) return;
    callsRef.current.add(call.call_id);
    let output: any = {ok: false, error: 'unsupported_tool'};
    try {
      if (interrupted()) {
        output = {ok: false, error: 'interrupted'};
      } else if (call.name === 'lookup_leaf_knowledge') {
        const args: any = JSON.parse(call.arguments || '{}');
        output = await api({action: 'knowledge_lookup', message: String(args.query || '').slice(0, 1600)}, signal);
      } else if (call.name === 'navigate_storefront') {
        const args: any = JSON.parse(call.arguments || '{}');
        output = await executeNavigation(args.destination);
      } else if (call.name === 'read_leaf_article') {
        const args: any = JSON.parse(call.arguments || '{}');
        output = await api({
          action: 'article_read',
          message: 'read article',
          handle: String(args.handle || '').slice(0, 180),
          offset: Math.max(0, Number(args.offset) || 0),
        }, signal);
      }
    } catch {
      output = {ok: false, error: 'tool_failed'};
    }
    if (!voiceRun.isCurrent(signal)) return;
    sendRealtime({
      type: 'conversation.item.create',
      item: {type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(output)},
    });
  }

  async function handleRealtimeEvent(event: any, signal: AbortSignal) {
    if (!voiceRun.isCurrent(signal)) return;
    if (event.type === 'input_audio_buffer.speech_started') {
      turnRef.current += 1;
      if (responseRef.current) cancelledRef.current.add(responseRef.current);
      responseRef.current = null;
      pendingTranscriptRef.current = null;
      setStatus('listening');
    } else if (event.type === 'response.created' && typeof event.response?.id === 'string') {
      responseTurnsRef.current.set(event.response.id, turnRef.current);
    } else if (event.type === 'output_audio_buffer.started') {
      if (cancelledRef.current.has(event.response_id)) return;
      responseRef.current = event.response_id || null;
      setStatus('speaking');
    } else if (event.type === 'conversation.item.input_audio_transcription.completed') {
      append('user', String(event.transcript || ''));
    } else if (event.type === 'response.output_audio_transcript.done' && !cancelledRef.current.has(event.response_id)) {
      pendingTranscriptRef.current = {id: event.response_id, text: String(event.transcript || '')};
    } else if (event.type === 'output_audio_buffer.stopped') {
      if (responseRef.current !== event.response_id || cancelledRef.current.has(event.response_id)) return;
      const pending = pendingTranscriptRef.current;
      if (pending && pending.id === event.response_id && !cancelledRef.current.has(event.response_id)) {
        append('assistant', pending.text);
      }
      pendingTranscriptRef.current = null;
      responseRef.current = null;
      setStatus('listening');
    } else if (event.type === 'response.done') {
      const id = event.response?.id;
      const turn = responseTurnsRef.current.get(id) ?? turnRef.current;
      responseTurnsRef.current.delete(id);
      if (event.response?.status !== 'completed') return;
      const calls = (event.response.output || []).filter((item: any) => item.type === 'function_call' && item.status === 'completed');
      for (const call of calls) await handleToolCall(call, signal, turn);
      if (calls.length && voiceRun.isCurrent(signal) && turn === turnRef.current) sendRealtime({type: 'response.create'});
    } else if (event.type === 'error') {
      setStatus('unavailable');
    }
  }

  async function startVoice() {
    if (voiceActive || connecting) {
      stopVoice();
      return;
    }
    if (textRequestRef.current) return;
    if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      return;
    }
    const signal = voiceRun.start();
    if (!signal) return;
    setConnecting(true);
    setOpen(true);
    setMinimized(false);
    setStatus('connecting');
    voiceTimerRef.current = setTimeout(() => {
      if (!voiceRun.isCurrent(signal)) return;
      stopVoice();
      setStatus('voiceTimeout');
    }, ASSISTANT_VOICE_START_TIMEOUT_MS);
    let microphoneAcquired = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true},
      });
      if (!voiceRun.isCurrent(signal)) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      microphoneAcquired = true;
      const peer = new RTCPeerConnection();
      peerRef.current = peer;
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', '');
      audioRef.current = audio;
      peer.ontrack = (event) => {
        if (!voiceRun.isCurrent(signal)) return;
        audio.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        audio.play().catch(() => {
          if (!voiceRun.isCurrent(signal)) return;
          setNeedsPlayback(true);
          setStatus('playbackBlocked');
        });
      };
      stream.getAudioTracks().forEach((track) => peer.addTrack(track, stream));
      const channel = peer.createDataChannel('oai-events');
      channelRef.current = channel;
      channel.addEventListener('message', (event) => {
        if (!voiceRun.isCurrent(signal)) return;
        try {
          void handleRealtimeEvent(JSON.parse(event.data), signal).catch(() => {
            if (voiceRun.isCurrent(signal)) setStatus('eventFailed');
          });
        } catch {
          setStatus('eventFailed');
        }
      });
      channel.addEventListener('open', () => {
        if (!voiceRun.isCurrent(signal)) return;
        clearVoiceTimer();
        setConnecting(false);
        setVoiceActive(true);
        setStatus('listening');
        sendRouteContext();
      });
      const disconnected = () => {
        if (!voiceRun.isCurrent(signal)) return;
        stopVoice();
        setStatus('connectionFailed');
      };
      channel.addEventListener('close', disconnected);
      channel.addEventListener('error', disconnected);
      peer.addEventListener('connectionstatechange', () => {
        if (peer.connectionState === 'failed' || peer.connectionState === 'closed') disconnected();
      });
      const offer = await peer.createOffer();
      if (!voiceRun.isCurrent(signal)) return;
      await peer.setLocalDescription(offer);
      if (!voiceRun.isCurrent(signal)) return;
      const payload = await api({
        action: 'voice_connect',
        sdp: offer.sdp,
        history: historyRef.current.slice(-MAX_HISTORY),
      }, signal);
      if (!voiceRun.isCurrent(signal)) return;
      if (typeof payload.sdp !== 'string' || !payload.sdp.trim()) throw new Error('voice_unavailable');
      await peer.setRemoteDescription({type: 'answer', sdp: payload.sdp});
    } catch (error) {
      if (!voiceRun.isCurrent(signal)) return;
      stopVoice();
      const code = error instanceof Error ? error.message : '';
      setStatus(!microphoneAcquired ? microphoneFailure(error) :
        code === 'assistant_timeout' ? 'voiceTimeout' :
        code === 'voice_unavailable' || code === 'assistant_unavailable' ? 'unavailable' : 'connectionFailed');
    }
  }

  function clearVoiceTimer() {
    if (voiceTimerRef.current !== null) clearTimeout(voiceTimerRef.current);
    voiceTimerRef.current = null;
  }

  async function restoreAudio() {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      await audio.play();
      if (audioRef.current !== audio) return;
      setNeedsPlayback(false);
      setStatus(responseRef.current ? 'speaking' : 'listening');
    } catch {
      if (audioRef.current === audio) setStatus('playbackBlocked');
    }
  }

  function stopVoice() {
    clearVoiceTimer();
    voiceRun.stop();
    routeSentRef.current = null;
    channelRef.current?.close();
    peerRef.current?.close();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
    }
    channelRef.current = null;
    peerRef.current = null;
    streamRef.current = null;
    audioRef.current = null;
    responseRef.current = null;
    pendingTranscriptRef.current = null;
    turnRef.current = 0;
    cancelledRef.current.clear();
    callsRef.current.clear();
    responseTurnsRef.current.clear();
    setConnecting(false);
    setVoiceActive(false);
    setNeedsPlayback(false);
    setStatus('');
  }

  function resetConversation() {
    stopVoice();
    textRequestRef.current?.abort();
    textRequestRef.current = null;
    historyRef.current = [];
    setMessages([]);
    setLinks([]);
    setInput('');
    setBusy(false);
    setMinimized(false);
  }

  return (
    <div role="complementary" className="leaf-assistant" aria-label={text.label} style={assistantStyle}>
      {!open ? (
        <button
          className="leaf-assistant__trigger"
          type="button"
          aria-expanded="false"
          aria-controls="leaf-assistant-panel"
          onClick={() => {
            setOpen(true);
            setMinimized(false);
          }}
        >
          <span aria-hidden="true">LEAF</span>
          <span className="sr-only">{text.open}</span>
        </button>
      ) : minimized ? (
        <div className={'leaf-assistant__minimized' + (voiceActive ? ' is-live' : '')}>
          <button
            className="leaf-assistant__drag-handle"
            type="button"
            aria-label={text.move}
            title={text.drag}
            onPointerDown={beginDrag}
            onPointerMove={drag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={moveWithKeyboard}
          >
            ⋮⋮
          </button>
          <button
            className="leaf-assistant__restore"
            type="button"
            onClick={() => setMinimized(false)}
            aria-label={text.restore}
          >
            <span>LEAF</span>
            <small>{voiceActive ? (statusText || text.activeVoice) : text.open}</small>
          </button>
          {voiceActive || connecting ? <button type="button" onClick={stopVoice} aria-label={text.stopVoice} title={text.stopVoice}>■</button> : null}
        </div>
      ) : (
        <section id="leaf-assistant-panel" className="leaf-assistant__panel" aria-live="polite">
          <header className="leaf-assistant__header">
            <button
              className="leaf-assistant__drag-handle"
              type="button"
              aria-label={text.move}
              title={text.drag}
              onPointerDown={beginDrag}
              onPointerMove={drag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={moveWithKeyboard}
            >
              ⋮⋮
            </button>
            <div className="leaf-assistant__header-copy">
              <p className="page-eyebrow">{text.eyebrow}</p>
              <h2>{text.title}</h2>
            </div>
            <div className="leaf-assistant__window-actions">
              <button
                type="button"
                onClick={() => setPosition({x: 0, y: 0})}
                aria-label={text.reset}
                title={text.resetTitle}
              >
                ↺
              </button>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                aria-label={text.minimize}
                title={voiceActive ? text.minimizeLive : text.minimizeTitle}
              >
                −
              </button>
              <button
                type="button"
                onClick={() => {
                  stopVoice();
                  setOpen(false);
                  setMinimized(false);
                }}
                aria-label={text.close}
                title={text.closeTitle}
              >
                ×
              </button>
            </div>
          </header>

          <div className="leaf-assistant__messages">
            <div className="leaf-assistant__message leaf-assistant__message--assistant">
              <strong>LEAF</strong>
              <p>{text.greeting}</p>
            </div>
            {messages.map((message, index) => (
              <div className={'leaf-assistant__message leaf-assistant__message--' + message.role} key={index}>
                <strong>{message.role === 'assistant' ? 'LEAF' : text.you}</strong>
                <p>{message.content}</p>
              </div>
            ))}
          </div>

          {links.length ? (
            <div className="leaf-assistant__links" aria-label={text.links}>
              {links.map((link) => (
                <button key={link.href} type="button" onClick={() => { void executeNavigation(link.href); }}>
                  {link.label}
                </button>
              ))}
            </div>
          ) : null}

          <form className="leaf-assistant__composer" onSubmit={(event) => { void submit(event); }}>
            <label htmlFor="leaf-assistant-input" className="sr-only">{text.message}</label>
            <textarea
              id="leaf-assistant-input"
              rows={2}
              maxLength={1600}
              value={input}
              onChange={(event) => setInput(event.currentTarget.value)}
              placeholder={text.placeholder}
            />
            <div className="leaf-assistant__actions">
              <button type="button" disabled={busy} className={voiceActive ? 'is-active' : ''} onClick={() => void startVoice()}>
                {voiceActive || connecting ? text.stopVoice : text.startVoice}
              </button>
              {busy ? <button type="button" onClick={() => textRequestRef.current?.abort()}>{text.cancelText}</button> :
                <button type="submit" disabled={voiceActive || connecting || !input.trim()}>{text.send}</button>}
              {needsPlayback && <button type="button" onClick={() => { void restoreAudio(); }}>{text.enablePlayback}</button>}
            </div>
          </form>
          <p className="leaf-assistant__status" role="status">{statusText}</p>
          <div className="leaf-assistant__actions"><button type="button" onClick={resetConversation}>{text.newConversation}</button></div>
          <p className="leaf-assistant__privacy"><Link to={`/portal/photo-analysis${locale === "en" ? "?lang=en" : ""}`}>{locale === "en" ? "Plant photo analysis · sign-in required" : "Pflanzen-Fotoanalyse · mit Anmeldung"}</Link></p>
          <p className="leaf-assistant__privacy">{text.privacy}</p>
        </section>
      )}
    </div>
  );
}

