import assert from 'node:assert/strict'
import test from 'node:test'
import { advisorCopy, parseAdvisorConfig, resolveAdvisorResult } from '../src/resolve.ts'

const hoyaConfig = {
  questions: [
    {
      id: 'wuchs',
      label: 'Wie wächst deine Hoya?',
      options: [
        ['aufrecht', 'Eher kompakt oder aufrecht'],
        ['haengend', 'Hängend, mit langen Trieben'],
        ['neu', 'Ich weiß es noch nicht'],
      ],
    },
    {
      id: 'problem',
      label: 'Was beschäftigt dich gerade?',
      options: [
        ['nass', 'Substrat bleibt lange nass'],
        ['trocken', 'Blätter wirken schrumpelig'],
        ['umtopfen', 'Ich möchte umtopfen'],
        ['start', 'Ich starte gerade mit Hoyas'],
      ],
    },
  ],
  results: {
    nass: {
      text: 'Wenn das Substrat lange nass bleibt, prüfe zuerst Abzugslöcher, Topfgröße und Standort.',
      links: [['/products/leafer-tropical-mix', 'Tropische Pflanzen – Substratmischung']],
    },
    start: {
      text: 'Für den Einstieg sind ein heller Platz und ein luftiges Substrat eine gute Grundlage.',
      links: [['/collections/zimmerpflanzen-1', 'Zimmerpflanzen entdecken']],
    },
  },
}

test('parses the live Hoya advisor config shape', () => {
  const parsed = parseAdvisorConfig(JSON.stringify(hoyaConfig))
  assert.ok(parsed)
  assert.equal(parsed?.questions.length, 2)
  assert.equal(parsed?.results.nass.links[0][0], '/products/leafer-tropical-mix')
})

test('rejects invalid advisor JSON so the details fallback can stay visible', () => {
  assert.equal(parseAdvisorConfig('{'), null)
  assert.equal(parseAdvisorConfig(JSON.stringify({ questions: [], results: {} })), null)
})

test('resolves a result from the problem answer used by the Hoya article', () => {
  const parsed = parseAdvisorConfig(JSON.stringify(hoyaConfig))
  assert.ok(parsed)
  const result = resolveAdvisorResult(parsed!, { wuchs: 'haengend', problem: 'nass' })
  assert.equal(result?.text, hoyaConfig.results.nass.text)
})

test('German advisor copy stays in friendly du-form', () => {
  const copy = advisorCopy('de')
  assert.match(copy.hint, /Wähle/)
  assert.match(copy.hint, /deiner Pflanze/)
  assert.doesNotMatch(copy.hint, /\bSie\b/)
})
