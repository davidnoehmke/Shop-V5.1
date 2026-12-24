import test from "node:test";
import assert from "node:assert/strict";
import {
  applyConstraints,
  groundedFallback,
  rankCatalog,
  sanitizeModelResult,
  validateAdvisorRequest
} from "./engine.mjs";
import { createAdvisorHandler } from "./handler.mjs";

const catalog = [
  {
    handle: "leafer-tropical-mix",
    title: "Tropische Pflanzen - Substrat Mischung",
    intro: "Grob strukturierte Mischung für Monstera, Philodendron und andere Aroiden.",
    use_cases: ["Monstera", "Philodendron", "Aroiden"],
    product_type: "Substrat-Mischung",
    status: "active",
    verified_at: "2026-12-01T00:00:00Z",
    available_quantity: 12
  },
  {
    handle: "leafer-orchid-mix",
    title: "Orchideen - Substrat Mischung",
    intro: "Für epiphytische Orchideen mit viel Luft an den Wurzeln.",
    use_cases: ["Phalaenopsis", "Orchideen"],
    product_type: "Substrat-Mischung",
    status: "active",
    verified_at: "2026-12-01T00:00:00Z",
    available_quantity: 8
  },
  {
    handle: "leafer-cactus-succulent-mix",
    title: "Cactus & Succulent Mix",
    intro: "Mineralische Mischung für Kakteen und Sukkulenten.",
    use_cases: ["Sukkulente", "Kaktus"],
    product_type: "Substrat-Mischung",
    status: "active",
    verified_at: "2026-12-01T00:00:00Z",
    available_quantity: 4
  },
  {
    handle: "invented-secret-mix",
    title: "Should never appear",
    intro: "Not in catalog",
    product_type: "Substrat-Mischung",
    status: "draft",
    available_quantity: 9
  },
  {
    handle: "leafer-sold-out-mix",
    title: "Sold out mix",
    intro: "Unavailable substrate",
    use_cases: ["Monstera"],
    product_type: "Substrat-Mischung",
    status: "active",
    verified_at: "2026-12-01T00:00:00Z",
    available_quantity: 0
  }
];

const constraints = [
  { constraint_key: "exclude_unavailable", condition: { availability: "unavailable" }, effect: "exclude", active: true },
  { constraint_key: "penalize_low_confidence_claims", condition: { claim_confidence_lt: 0.7 }, effect: "penalize", active: true }
];

const lessons = [
  { id: "roots-and-oxygen", title: { de: "Warum Wurzeln Sauerstoff brauchen", en: "Why roots need oxygen" }, summary: { de: "Eine Pflanze kann auch in nassem Boden welken.", en: "A plant can wilt even in wet soil." } },
  { id: "ecosystem-to-pot", title: { de: "Vom natürlichen Habitat zum Topf", en: "From natural habitat to a pot" }, summary: { de: "Übertrage Funktionen statt eine Landschaft nachzubauen.", en: "Transfer functions instead of copying a landscape." } }
];

test("request validation accepts a German profile and rejects empty consultations", () => {
  const parsed = validateAdvisorRequest({
    locale: "de",
    profile: { plant: "Monstera", light: "hell indirekt", potSize: "mittel", watering: "ausgewogen" },
    messages: [{ role: "user", content: "Die Wurzeln riechen säuerlich." }]
  });
  assert.equal(parsed.locale, "de");
  assert.equal(parsed.profile.plant, "Monstera");
  assert.equal(parsed.messages.length, 1);
  assert.throws(() => validateAdvisorRequest({ locale: "de", profile: {}, messages: [] }), /profile_required/);
  assert.throws(() => validateAdvisorRequest({ profile: { plant: "Monstera" }, messages: [{ role: "system", content: "nope" }] }), /invalid_messages/);
});

test("catalog ranking prefers verified substrate handles and constraint filtering drops unavailable rows", () => {
  const input = validateAdvisorRequest({
    locale: "de",
    profile: { plant: "Monstera", watering: "oft feucht", issueOrGoal: "Wurzelfäule" }
  });
  const filtered = applyConstraints(catalog, constraints, input.profile);
  assert.equal(filtered.some((row) => row.handle === "leafer-sold-out-mix"), false);
  assert.equal(filtered.some((row) => row.handle === "invented-secret-mix"), false);
  const ranked = rankCatalog(catalog, input, constraints, []);
  assert.equal(ranked[0].handle, "leafer-tropical-mix");
  assert.equal(ranked.every((row) => catalog.some((item) => item.handle === row.handle)), true);
});

test("fallback never invents handles and still returns useful bilingual advice", () => {
  const input = validateAdvisorRequest({
    locale: "en",
    profile: { plant: "Orchid", issueOrGoal: "repotting" }
  });
  const ranked = rankCatalog(catalog, input, constraints, []);
  const result = groundedFallback({ input, ranked, knowledge: [], lessons });
  assert.equal(result.mode, "grounded-fallback");
  assert.equal(result.recommendations[0].handle, "leafer-orchid-mix");
  assert.equal(result.recommendations.every((row) => ["leafer-tropical-mix", "leafer-orchid-mix", "leafer-cactus-succulent-mix"].includes(row.handle)), true);
  assert.ok(result.follow_up_questions.length >= 2);
  assert.equal(result.soil_insight.nature_explorer_slug, "ecosystem-to-pot");
});

test("LLM sanitizer drops unknown handles and keeps verified recommendations", () => {
  const input = validateAdvisorRequest({ profile: { plant: "Monstera" } });
  const ranked = rankCatalog(catalog, input, constraints, []);
  const sanitized = sanitizeModelResult({
    answer: "Use an airy aroid mix.",
    follow_up_questions: ["How fast does it dry?", "Any standing water?"],
    recommendations: [
      { handle: "made-up-mix", title: "Fake", role: "substrate", reason: "nope", usage_tip: "nope" },
      { handle: "leafer-tropical-mix", title: "ignored", role: "substrate", reason: "Airy aroid structure.", usage_tip: "Fill loosely." }
    ],
    soil_insight: { title: "Pores", summary: "Air and water share the pore space.", nature_explorer_slug: "not-a-lesson" }
  }, { ranked, lessons, input });
  assert.deepEqual(sanitized.recommendations.map((row) => row.handle), ["leafer-tropical-mix"]);
  assert.equal(sanitized.mode, "llm");
  assert.equal(sanitized.soil_insight.nature_explorer_slug, "ecosystem-to-pot");
});

test("LLM sanitizer keeps an explicit empty recommendation list", () => {
  const input = validateAdvisorRequest({ profile: { plant: "Monstera" } });
  const ranked = rankCatalog(catalog, input, constraints, []);
  const sanitized = sanitizeModelResult({
    answer: "No published product is a safe match until the roots are checked.",
    follow_up_questions: ["How do the roots look?", "Is the mix staying wet?"],
    recommendations: []
  }, { ranked, lessons, input });
  assert.deepEqual(sanitized.recommendations, []);
  assert.equal(sanitized.mode, "llm");
});

function request(body, origin = "https://leaferservice.com") {
  return new Request("https://example.test/plant-substrate-advisor", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("handler returns grounded fallback when the model key is missing", async () => {
  const handler = createAdvisorHandler({
    rateStatus: async () => "allowed",
    loadCatalog: async () => ({ products: catalog, constraints, crossSells: [], knowledge: [], snapshot: { lessons } }),
    readOpenAIKey: async () => "",
    complete: async () => {
      throw new Error("should_not_run");
    }
  });
  const response = await handler(request({ locale: "de", profile: { plant: "Alocasia", issueOrGoal: "Umtopfen" } }));
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.mode, "grounded-fallback");
  assert.ok(payload.answer.includes("Alocasia") || payload.answer.includes("Wurzelraum"));
  assert.equal(payload.recommendations.every((row) => row.handle.startsWith("leafer-")), true);
});

test("handler rejects foreign origins and invalid payloads", async () => {
  const handler = createAdvisorHandler({
    rateStatus: async () => "allowed",
    loadCatalog: async () => ({ products: catalog, constraints, crossSells: [], knowledge: [], snapshot: { lessons } }),
    readOpenAIKey: async () => "",
    complete: async () => ({})
  });
  const forbidden = await handler(request({ profile: { plant: "Monstera" } }, "https://evil.example"));
  assert.equal(forbidden.status, 403);
  const invalid = await handler(request({ profile: {} }));
  assert.equal(invalid.status, 400);
});
