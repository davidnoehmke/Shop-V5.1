# LEAF Assistant voice hardening

This change keeps the existing WebRTC VAD, verified knowledge lookup, tutor cursor, same-origin navigation, and browser half-duplex fallback. It adds opt-in client-controlled turns, a manual interrupt button in the expanded/minimized assistant, fixed bilingual navigation/scroll/step commands, stale-turn guards and abortable browser voice requests. New backend + old theme keeps automatic VAD responses; old backend + new theme falls back to the existing automatic flow. No checkout or order submission is authorized by speech.

## Release acceptance (physical devices)
- With the real OpenAI credential configured, start voice on iOS Safari and desktop Chromium; interrupt a long spoken answer mid-sentence three times. No old audio should replay. A new question must be answered without reconnecting.
- Say stop while a tutor segment is spoken; then say explanation resume. The interrupted segment restarts, not the entire scenario. Say next step and verify the visible step.
- Open LED Finder, substrate configurator, plant lighting, Nature Explorer and a verified article/product via speech. Check German and English paths, actual route status, preserved history, and browser microphone permission on the next page. If automatic microphone restart is denied, use the voice button again; no cross-page uninterrupted WebRTC guarantee.
- Scroll up/down; test unsupported URLs and commerce actions. Never navigate on a recommendation-only question or late interrupted result.
- With model access unavailable, use browser recognition if supported; tap Interrupt during TTS or while a voice fetch is pending. The next utterance must work. Browser fallback is half-duplex; natural barge-in requires real WebRTC access.
- Repeat in noisy environments, with denied microphone permission and background/tab switching. Stop session and verify microphone release. Measure interruption latency on actual devices; unit tests are not acoustic tests.

Deployment requires the matching storefront Edge Function and theme; do not activate paid model access or publish until the owner approves. Never read or log secret values.
