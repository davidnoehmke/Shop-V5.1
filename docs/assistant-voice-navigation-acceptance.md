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

## Browser voice reliability (fallback path)
- Spoken answers are split into short sentence chunks (≤220 chars) with retained utterance references, so Chromium no longer stops long answers after ~15 s or loses `onend`. A watchdog restores listening once if the browser never reports the end of speech; a late `onend` cannot restart listening twice.
- Interrupt now really aborts a pending browser voice request (the request previously ignored the interrupt signal because a second `signal` option overrode it). The 45 s timeout still shows the normal error message.
- Denied, missing or busy microphones show a clear "allow microphone access or type your question" status instead of a generic error, and no longer fall into a browser fallback that cannot work. The recognition `aborted` event caused by our own abort no longer ends the session.
- Browser listening pauses after three idle minutes (same limit as WebRTC) instead of restarting the microphone indefinitely.
- Regression tests: `automation/codex/assistant-runtime.test.cjs` (5 new cases). Physical-device acceptance above still applies.
- Voice navigation now also understands common DE/EN names for the grow calendar (`/pages/aussaatkalender`: Aussaat-/Pflanz-/Garten-/Saat-/Grow-Kalender, grow/sowing/planting calendar) and Blumat irrigation (`/collections/blumat-bewasserung-zubehor`: Blumat Bewässerung, Bewässerungssystem, Tropfbewässerung, Blumat/drip irrigation, watering system). Questions such as "Wie oft muss ich gießen?" stay ordinary advice. Destinations are still HEAD-verified and `/en`-prefixed for English.
- Plant and month calendar pages open by voice: "Aussaatkalender Tomate", "Öffne den Aussaatkalender für Basilikum", "Tomato sowing calendar", "Aussaatkalender März". Plant names (DE/EN, plurals, a few synonyms such as Karotte) are matched against the published `assets/leaf-grow-calendar-data.json` snapshot, loaded once when a voice session starts. Unknown plants or a not-yet-loaded snapshot open the `/pages/aussaatkalender` overview; questions never navigate.
- Further voice targets: seed starting (`/collections/anzucht-aussaat`), plant pots (`/collections/pflanzgefasse`, incl. Blumentöpfe/planters) and the watering advisor (`/pages/richtige-bewaesserung-finden`).
- "Antwort pausieren / fortsetzen" button for browser speech (voice fallback and "Vorlesen"). Resume restarts the current sentence (`speechSynthesis.pause()` is avoided because it is unreliable on Android). The microphone stays closed while paused. Not shown for realtime WebRTC answers; use Interrupt there.
- Physical device checklist: [`docs/assistant-voice-device-checklist.md`](assistant-voice-device-checklist.md).
