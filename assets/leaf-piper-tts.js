(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LeafPiperTts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CACHE_NAME = 'leaf-piper-tts-v1';
  const DEFAULT_MODEL_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main';
  const DEFAULT_ONNX_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
  const DEFAULT_PHONEMIZER_BASE = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/';

  const VOICES = {
    'de_DE-thorsten-high': {
      id: 'de_DE-thorsten-high',
      path: 'de/de_DE/thorsten/high/de_DE-thorsten-high.onnx',
      sizeBytes: 113895201,
      sampleRate: 22050
    },
    'de_DE-thorsten-medium': {
      id: 'de_DE-thorsten-medium',
      path: 'de/de_DE/thorsten/medium/de_DE-thorsten-medium.onnx',
      sizeBytes: 63221984,
      sampleRate: 22050
    }
  };

  const scriptPromises = new Map();

  function loadScript(url) {
    if (scriptPromises.has(url)) return scriptPromises.get(url);
    const promise = new Promise((resolve, reject) => {
      if (typeof document === 'undefined') {
        reject(new Error('document_unavailable'));
        return;
      }
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromises.delete(url);
        reject(new Error('script_load_failed:' + url));
      };
      document.head.appendChild(script);
    });
    scriptPromises.set(url, promise);
    return promise;
  }

  function normalizeForSpeech(text, locale = 'de') {
    let out = String(text || '');
    // Strip URLs and markdown syntax before speaking.
    out = out
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^[\s]*#{1,6}\s+/gm, '')
      .replace(/^[\s]*[-*•]\s+/gm, '')
      .replace(/[*#_`~]+/g, '')
      .replace(/\r\n?/g, '\n');

    const isGerman = !String(locale || 'de').toLowerCase().startsWith('en');
    if (isGerman) {
      // Brand pronunciation respelling (TTS input only; visible chat keeps LEAF).
      out = out
        .replace(/\bLEAFerservice\b/gi, 'Lieferservice')
        .replace(/\bLEAF\b/gi, 'Lief');

      // Prices in EUR / €
      out = out
        .replace(/(?:€|EUR)\s*(\d+)[.,](\d{2})\b/gi, (_, eur, ct) => (ct === '00' ? eur + ' Euro' : eur + ' Euro ' + ct))
        .replace(/\b(\d+)[.,](\d{2})\s*(?:€|EUR\b)/gi, (_, eur, ct) => (ct === '00' ? eur + ' Euro' : eur + ' Euro ' + ct))
        .replace(/(?:€|EUR)\s*(\d+)\b/gi, '$1 Euro')
        .replace(/\b(\d+)\s*(?:€|EUR\b)/gi, '$1 Euro');

      // Common German abbreviations & units
      out = out
        .replace(/\bz\.\s*B\./gi, 'zum Beispiel')
        .replace(/\bca\./gi, 'zirka')
        .replace(/\bbzw\./gi, 'beziehungsweise')
        .replace(/\bu\.\s*a\./gi, 'unter anderem')
        .replace(/\binkl\./gi, 'inklusive')
        .replace(/\bzzgl\./gi, 'zuzüglich')
        .replace(/(\d+(?:[.,]\d+)?)\s*°\s*C\b/g, '$1 Grad Celsius')
        .replace(/(\d+(?:[.,]\d+)?)\s*%/g, '$1 Prozent')
        .replace(/(\d+(?:[.,]\d+)?)\s*m²/g, '$1 Quadratmeter')
        .replace(/(\d+(?:[.,]\d+)?)\s*cm\b/g, '$1 Zentimeter')
        .replace(/(\d+(?:[.,]\d+)?)\s*mm\b/g, '$1 Millimeter')
        .replace(/(\d+(?:[.,]\d+)?)\s*ml\b/g, '$1 Milliliter')
        .replace(/(\d+(?:[.,]\d+)?)\s*(?:l|L)\b/g, '$1 Liter')
        .replace(/(\d+(?:[.,]\d+)?)\s*kg\b/g, '$1 Kilogramm')
        .replace(/(\d+(?:[.,]\d+)?)\s*g\b/g, '$1 Gramm')
        .replace(/(\d+(?:[.,]\d+)?)\s*W\b/g, '$1 Watt');
    }

    return out
      .replace(/\n+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const ABBREV_RE = /(?:^|\s)(?:z|B|ca|bzw|u|a|inkl|zzgl|Nr|Dr|Prof|Min|Std|vgl|usw|etc|d|h)\.$/i;

  function extractCompleteSentences(buffer) {
    const sentences = [];
    let rest = String(buffer || '');
    const boundaryRe = /([.!?…]+|\n+)(\s+)/g;
    let lastCut = 0;
    let match;
    while ((match = boundaryRe.exec(rest)) !== null) {
      const end = match.index + match[1].length;
      const candidate = rest.slice(lastCut, end).trim();
      if (!candidate) {
        lastCut = end + match[2].length;
        continue;
      }
      // Avoid splitting right after common abbreviations or ordinal numbers like "1."
      if (match[1] === '.' && (ABBREV_RE.test(candidate) || /\b\d+\.$/.test(candidate))) {
        continue;
      }
      sentences.push(candidate);
      lastCut = end + match[2].length;
    }
    return { sentences, rest: rest.slice(lastCut) };
  }

  async function fetchWithCache(url, onProgress) {
    let cache = null;
    if (typeof caches !== 'undefined' && caches && typeof caches.open === 'function') {
      try { cache = await caches.open(CACHE_NAME); } catch {}
    }
    if (cache) {
      try {
        const cached = await cache.match(url);
        if (cached && cached.ok) {
          const buf = await cached.arrayBuffer();
          if (onProgress) onProgress({ url, loaded: buf.byteLength, total: buf.byteLength, cached: true });
          return buf;
        }
      } catch {}
    }

    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('model_fetch_failed:' + res.status);

    const total = Number(res.headers.get('content-length') || 0);
    let buffer;
    if (res.body && typeof res.body.getReader === 'function' && onProgress) {
      const reader = res.body.getReader();
      const chunks = [];
      let loaded = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.byteLength;
        onProgress({ url, loaded, total, cached: false });
      }
      const merged = new Uint8Array(loaded);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      buffer = merged.buffer;
    } else {
      buffer = await res.arrayBuffer();
      if (onProgress) onProgress({ url, loaded: buffer.byteLength, total: total || buffer.byteLength, cached: false });
    }

    if (cache) {
      try {
        const headers = new Headers();
        const ct = res.headers.get('content-type');
        if (ct) headers.set('content-type', ct);
        headers.set('content-length', String(buffer.byteLength));
        await cache.put(url, new Response(buffer.slice(0), { status: 200, headers }));
      } catch {}
    }
    return buffer;
  }

  function pcmToWav(pcm, sampleRate = 22050) {
    const numSamples = pcm.length;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const s = Math.max(-1, Math.min(1, pcm[i]));
      view.setInt16(offset, s < 0 ? s * 32768 : s * 32767, true);
      offset += 2;
    }
    return buffer;
  }

  class PiperEngine {
    constructor(options = {}) {
      const voiceId = VOICES[options.voiceId] ? options.voiceId : 'de_DE-thorsten-high';
      this.voice = VOICES[voiceId];
      this.modelBaseUrl = (options.modelBaseUrl || DEFAULT_MODEL_BASE).replace(/\/$/, '');
      this.onnxBaseUrl = (options.onnxBaseUrl || DEFAULT_ONNX_BASE).replace(/\/?$/, '/');
      this.phonemizerBaseUrl = (options.phonemizerBaseUrl || DEFAULT_PHONEMIZER_BASE).replace(/\/?$/, '/');
      this.lengthScale = Number.isFinite(options.lengthScale) ? options.lengthScale : 1.0;
      this.config = null;
      this.session = null;
      this.ort = null;
      this.readyPromise = null;
      this.loadedFromCache = false;
    }

    async init(onProgress) {
      if (this.session) return this;
      if (this.readyPromise) return this.readyPromise;
      this.readyPromise = (async () => {
        if (!globalThis.ort) {
          await loadScript(this.onnxBaseUrl + 'ort.wasm.min.js');
        }
        if (!globalThis.createPiperPhonemize) {
          await loadScript(this.phonemizerBaseUrl + 'piper_phonemize.js');
        }
        const ort = globalThis.ort;
        if (!ort || !globalThis.createPiperPhonemize) {
          throw new Error('piper_runtime_unavailable');
        }
        this.ort = ort;
        if (ort.env && ort.env.wasm) {
          ort.env.wasm.wasmPaths = this.onnxBaseUrl;
          ort.env.wasm.simd = true;
          // SharedArrayBuffer threads require COOP/COEP headers; fall back to 1 thread on standard storefronts.
          ort.env.wasm.numThreads = (typeof self !== 'undefined' && self.crossOriginIsolated)
            ? Math.min(4, (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2)
            : 1;
        }

        const modelUrl = this.modelBaseUrl + '/' + this.voice.path;
        const configUrl = modelUrl + '.json';
        const [configBuf, modelBuf] = await Promise.all([
          fetchWithCache(configUrl),
          fetchWithCache(modelUrl, (p) => {
            if (p.cached) this.loadedFromCache = true;
            if (onProgress) onProgress(p);
          })
        ]);
        this.config = JSON.parse(new TextDecoder().decode(configBuf));
        this.session = await ort.InferenceSession.create(modelBuf, {
          executionProviders: ['wasm']
        });
        return this;
      })().catch((err) => {
        this.readyPromise = null;
        throw err;
      });
      return this.readyPromise;
    }

    async phonemize(text) {
      const voice = (this.config && this.config.espeak && this.config.espeak.voice) || 'de';
      const input = JSON.stringify([{ text: String(text || '').trim() }]);
      return new Promise((resolve, reject) => {
        let settled = false;
        globalThis.createPiperPhonemize({
          print: (data) => {
            if (settled) return;
            try {
              const parsed = JSON.parse(data);
              if (Array.isArray(parsed.phoneme_ids)) {
                settled = true;
                resolve(parsed.phoneme_ids);
              }
            } catch {}
          },
          printErr: (msg) => {
            if (!settled && msg && !String(msg).includes('warning')) {
              // Some espeak builds write benign info to stderr; only reject if callMain throws.
            }
          },
          locateFile: (file) => {
            if (file.endsWith('.wasm')) return this.phonemizerBaseUrl + 'piper_phonemize.wasm';
            if (file.endsWith('.data')) return this.phonemizerBaseUrl + 'piper_phonemize.data';
            return this.phonemizerBaseUrl + file;
          }
        }).then((mod) => {
          mod.callMain(['-l', voice, '--input', input, '--espeak_data', '/espeak-ng-data']);
          if (!settled) {
            settled = true;
            resolve([]);
          }
        }).catch((err) => {
          if (!settled) {
            settled = true;
            reject(err);
          }
        });
      });
    }

    async synthesize(text) {
      await this.init();
      const cleaned = String(text || '').trim();
      if (!cleaned) return { pcm: new Float32Array(0), sampleRate: this.sampleRate };
      const phonemeIds = await this.phonemize(cleaned);
      if (!phonemeIds.length) return { pcm: new Float32Array(0), sampleRate: this.sampleRate };

      const inf = (this.config && this.config.inference) || {};
      const noiseScale = Number.isFinite(inf.noise_scale) ? inf.noise_scale : 0.667;
      const lengthScale = Number.isFinite(this.lengthScale) ? this.lengthScale : (Number.isFinite(inf.length_scale) ? inf.length_scale : 1.0);
      const noiseW = Number.isFinite(inf.noise_w) ? inf.noise_w : 0.8;

      const feeds = {
        input: new this.ort.Tensor('int64', BigInt64Array.from(phonemeIds, (id) => BigInt(id)), [1, phonemeIds.length]),
        input_lengths: new this.ort.Tensor('int64', BigInt64Array.from([BigInt(phonemeIds.length)]), [1]),
        scales: new this.ort.Tensor('float32', new Float32Array([noiseScale, lengthScale, noiseW]), [3])
      };
      if (this.config && this.config.speaker_id_map && Object.keys(this.config.speaker_id_map).length) {
        feeds.sid = new this.ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
      }

      const result = await this.session.run(feeds);
      const raw = result.output.data;
      const pcm = new Float32Array(raw.length);
      let peak = 0;
      for (let i = 0; i < raw.length; i++) {
        const a = Math.abs(raw[i]);
        if (a > peak) peak = a;
      }
      const gain = peak > 1e-6 ? 0.9 / peak : 1.0;
      for (let i = 0; i < raw.length; i++) pcm[i] = raw[i] * gain;
      return { pcm, sampleRate: this.sampleRate };
    }

    get sampleRate() {
      return (this.config && this.config.audio && this.config.audio.sample_rate) || this.voice.sampleRate || 22050;
    }
  }

  class PiperSpeechQueue {
    constructor(engine, options = {}) {
      this.engine = engine;
      this.locale = options.locale || 'de';
      this.onStart = options.onStart || null;
      this.onIdle = options.onIdle || null;
      this.onError = options.onError || null;
      this.audioContext = options.audioContext || null;
      this.epoch = 0;
      this.textBuffer = '';
      this.synthQueue = [];
      this.playQueue = [];
      this.synthesizing = false;
      this.playing = false;
      this.speaking = false;
      this.currentSource = null;
      this.responseDone = true;
    }

    unlock() {
      const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioContext) this.audioContext = new Ctx();
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {});
      }
    }

    beginResponse() {
      this.responseDone = false;
      this.textBuffer = '';
    }

    pushDelta(delta) {
      if (!delta) return;
      this.textBuffer += delta;
      const { sentences, rest } = extractCompleteSentences(this.textBuffer);
      this.textBuffer = rest;
      for (const s of sentences) this.enqueue(s);
    }

    flush() {
      this.responseDone = true;
      const tail = this.textBuffer.trim();
      this.textBuffer = '';
      if (tail) this.enqueue(tail);
      else this.maybeIdle(this.epoch);
    }

    enqueue(sentence) {
      const spoken = normalizeForSpeech(sentence, this.locale);
      if (!spoken) return;
      this.synthQueue.push({ text: spoken, epoch: this.epoch });
      this.pumpSynth();
    }

    async pumpSynth() {
      if (this.synthesizing) return;
      this.synthesizing = true;
      try {
        while (this.synthQueue.length) {
          const item = this.synthQueue.shift();
          if (item.epoch !== this.epoch) continue;
          const out = await this.engine.synthesize(item.text);
          if (item.epoch !== this.epoch) continue;
          if (out && out.pcm && out.pcm.length) {
            this.playQueue.push({ pcm: out.pcm, sampleRate: out.sampleRate, epoch: item.epoch });
            this.pumpPlay();
          }
        }
      } catch (err) {
        if (this.onError) this.onError(err);
      } finally {
        this.synthesizing = false;
        this.maybeIdle(this.epoch);
      }
    }

    pumpPlay() {
      if (this.playing || !this.playQueue.length) return;
      const item = this.playQueue.shift();
      if (item.epoch !== this.epoch) {
        this.pumpPlay();
        return;
      }
      this.unlock();
      if (!this.audioContext) {
        this.maybeIdle(item.epoch);
        return;
      }
      this.playing = true;
      if (!this.speaking) {
        this.speaking = true;
        if (this.onStart) this.onStart();
      }
      const buffer = this.audioContext.createBuffer(1, item.pcm.length, item.sampleRate);
      buffer.copyToChannel(item.pcm, 0);
      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.audioContext.destination);
      this.currentSource = source;
      source.onended = () => {
        if (this.currentSource === source) this.currentSource = null;
        this.playing = false;
        if (item.epoch !== this.epoch) return;
        if (this.playQueue.length) this.pumpPlay();
        else this.maybeIdle(item.epoch);
      };
      try {
        source.start(0);
      } catch (err) {
        this.currentSource = null;
        this.playing = false;
        if (this.onError) this.onError(err);
        this.maybeIdle(item.epoch);
      }
    }

    maybeIdle(epoch) {
      if (epoch !== this.epoch) return;
      if (this.responseDone && !this.synthesizing && !this.playing && !this.synthQueue.length && !this.playQueue.length && !this.textBuffer.trim()) {
        if (this.speaking) {
          this.speaking = false;
          if (this.onIdle) this.onIdle();
        }
      }
    }

    stop() {
      this.epoch += 1;
      this.textBuffer = '';
      this.synthQueue = [];
      this.playQueue = [];
      this.responseDone = true;
      const src = this.currentSource;
      this.currentSource = null;
      this.playing = false;
      if (src) {
        try { src.onended = null; src.stop(); } catch {}
        try { src.disconnect(); } catch {}
      }
      const wasSpeaking = this.speaking;
      this.speaking = false;
      return wasSpeaking;
    }

    destroy() {
      this.stop();
      if (this.audioContext && typeof this.audioContext.close === 'function') {
        this.audioContext.close().catch(() => {});
      }
      this.audioContext = null;
    }
  }

  const engines = new Map();
  function getEngine(options = {}) {
    const id = VOICES[options.voiceId] ? options.voiceId : 'de_DE-thorsten-high';
    if (!engines.has(id)) engines.set(id, new PiperEngine({ ...options, voiceId: id }));
    return engines.get(id);
  }

  return {
    CACHE_NAME,
    VOICES,
    PiperEngine,
    PiperSpeechQueue,
    getEngine,
    normalizeForSpeech,
    extractCompleteSentences,
    pcmToWav
  };
});
