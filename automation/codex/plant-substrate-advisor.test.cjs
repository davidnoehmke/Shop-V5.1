const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

async function load(name) {
  return import(pathToFileURL(path.join(__dirname, "../../supabase/functions/plant-substrate-advisor", name)).href);
}

test("plant substrate advisor validation, ranking and fallback stay catalog-bound", async () => {
  const engine = await load("engine.mjs");
  const parsed = engine.validateAdvisorRequest({
    locale: "de",
    profile: { plant: "Monstera", issueOrGoal: "Wurzelfäule" }
  });
  const products = [
    {
      handle: "leafer-tropical-mix",
      title: "Tropische Pflanzen - Substrat Mischung",
      intro: "Mischung für Monstera",
      use_cases: ["Monstera"],
      product_type: "Substrat-Mischung",
      status: "active",
      verified_at: "2026-12-01T00:00:00Z",
      available_quantity: 5
    },
    {
      handle: "leafer-sold-out-mix",
      title: "Sold out",
      intro: "Monstera",
      use_cases: ["Monstera"],
      product_type: "Substrat-Mischung",
      status: "active",
      available_quantity: 0
    }
  ];
  const ranked = engine.rankCatalog(products, parsed, [
    { constraint_key: "exclude_unavailable", condition: { availability: "unavailable" }, effect: "exclude", active: true }
  ], []);
  assert.equal(ranked[0].handle, "leafer-tropical-mix");
  const fallback = engine.groundedFallback({
    input: parsed,
    ranked,
    knowledge: [],
    lessons: [{ id: "roots-and-oxygen", title: { de: "Sauerstoff" }, summary: { de: "Wurzeln brauchen Luft." } }]
  });
  assert.equal(fallback.mode, "grounded-fallback");
  assert.deepEqual(fallback.recommendations.map((row) => row.handle), ["leafer-tropical-mix"]);
  const sanitized = engine.sanitizeModelResult({
    answer: "No published product is a safe match yet.",
    follow_up_questions: ["How do the roots look?", "Is the mix staying wet?"],
    recommendations: []
  }, { ranked, lessons: [], input: parsed });
  assert.deepEqual(sanitized.recommendations, []);
});
