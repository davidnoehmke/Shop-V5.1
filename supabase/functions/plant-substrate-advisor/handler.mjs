import {
  extractLessons,
  groundedFallback,
  pickRecommendations,
  profileQuery,
  rankCatalog,
  relevantKnowledge,
  sanitizeModelResult,
  validateAdvisorRequest
} from "./engine.mjs";

const origins = new Set(["https://leaferservice.com", "https://www.leaferservice.com"]);
const maxBytes = 32_000;

function corsHeaders(origin) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    vary: "Origin"
  };
  if (origins.has(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function json(origin, status, body, retryAfter = "60") {
  const headers = corsHeaders(origin);
  if (status === 405) headers.allow = "POST, OPTIONS";
  if (status === 429) headers["retry-after"] = retryAfter;
  return new Response(JSON.stringify(body), { status, headers });
}

async function readJson(req) {
  if (req.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new Error("invalid_content_type");
  }
  if (Number(req.headers.get("content-length")) > maxBytes) throw new Error("payload_too_large");
  if (!req.body) throw new Error("invalid_request");
  const reader = req.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("payload_too_large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid_request");
  return parsed;
}

export function createAdvisorHandler(deps) {
  return async function handleAdvisor(req) {
    const origin = req.headers.get("origin") || "";
    if (!origins.has(origin)) return json(origin, 403, { error: "origin_not_allowed" });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (req.method !== "POST") return json(origin, 405, { error: "method_not_allowed" });

    let input;
    try {
      input = validateAdvisorRequest(await readJson(req));
    } catch (error) {
      const code = error instanceof Error ? error.message : "invalid_request";
      if (code === "payload_too_large") return json(origin, 413, { error: code });
      if (code === "invalid_content_type") return json(origin, 415, { error: code });
      return json(origin, 400, { error: code === "profile_required" || code.startsWith("invalid_") ? code : "invalid_request" });
    }

    try {
      const rate = await deps.rateStatus(req);
      if (rate === "limited" || rate === "limited_hourly") {
        return json(origin, 429, { error: "rate_limited" }, rate === "limited_hourly" ? "3600" : "60");
      }

      const catalog = await deps.loadCatalog();
      const ranked = rankCatalog(catalog.products, input, catalog.constraints, catalog.crossSells);
      const knowledge = relevantKnowledge(catalog.knowledge, input);
      const lessons = extractLessons(catalog.snapshot);
      const fallback = groundedFallback({ input, ranked, knowledge, lessons });

      if (rate === "unavailable") return json(origin, 200, fallback);

      const key = await deps.readOpenAIKey();
      if (!key) return json(origin, 200, fallback);

      try {
        const model = await deps.complete({
          key,
          locale: input.locale,
          input,
          ranked: ranked.slice(0, 8).map((product) => ({
            handle: product.handle,
            title: product.title,
            product_type: product.product_type,
            intro: product.intro,
            use_cases: product.use_cases,
            mixing_ratio: product.mixing_ratio
          })),
          knowledge,
          lessons,
          query: profileQuery(input)
        });
        return json(origin, 200, sanitizeModelResult(model, { ranked, lessons, input }));
      } catch (error) {
        deps.log?.({ event: "model_failed", reason: error instanceof Error ? error.name : "error" });
        return json(origin, 200, fallback);
      }
    } catch (error) {
      deps.log?.({ event: "advisor_failed", reason: error instanceof Error ? error.name : "error" });
      try {
        const catalog = await deps.loadCatalog();
        const ranked = rankCatalog(catalog.products || [], input, catalog.constraints || [], catalog.crossSells || []);
        return json(origin, 200, groundedFallback({
          input,
          ranked,
          knowledge: relevantKnowledge(catalog.knowledge || [], input),
          lessons: extractLessons(catalog.snapshot)
        }));
      } catch {
        return json(origin, 200, {
          answer: input.locale === "en"
            ? "The advisor is using a safe fallback. Share the plant, light and watering, and I will match published LEAFerservice products as soon as the catalog is reachable."
            : "Der Berater nutzt gerade einen sicheren Fallback. Nenne Pflanze, Licht und Gießverhalten, dann gleiche ich veröffentlichte LEAFerservice-Produkte ab, sobald der Katalog erreichbar ist.",
          follow_up_questions: input.locale === "en"
            ? ["Which plant should we look at?", "How is the current mix watering?", "Is the goal repotting or a plant problem?"]
            : ["Welche Pflanze sollen wir uns ansehen?", "Wie gießt du die aktuelle Mischung?", "Geht es ums Umtopfen oder um ein Pflanzenproblem?"],
          recommendations: [],
          soil_insight: null,
          mode: "grounded-fallback"
        });
      }
    }
  };
}

export { pickRecommendations };
