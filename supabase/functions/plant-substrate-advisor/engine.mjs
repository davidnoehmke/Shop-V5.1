const LOCALES = new Set(["de", "en"]);
const ROLES = new Set(["user", "assistant"]);
const MAX_MESSAGES = 12;
const MAX_MESSAGE = 1600;
const MAX_FIELD = 240;
const HANDLE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SUBSTRATE_TYPES = new Set([
  "Humussubstrat & Bodenverbesserer",
  "Orchideensubstrat",
  "Substrat-Konfigurator",
  "Substrat-Mischung",
  "Substratbestandteil"
]);
const CARE_TYPES = new Set([
  "Dünger",
  "Pflanzenpflege-Zubehör",
  "Selbstbewässerungssystem",
  "Pflanzgefäß"
]);
const LIGHT_TYPES = new Set([
  "LED-Pflanzenbeleuchtung",
  "LED-Pflanzenlampe",
  "LED-Pflanzenleuchte",
  "LED-Pflanzenlichtsystem",
  "Premium LED-Pflanzenbeleuchtung"
]);

export function clean(value, max = MAX_FIELD) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function safeLocale(value) {
  const locale = clean(value, 12).toLowerCase();
  return locale.startsWith("en") ? "en" : "de";
}

export function isSafeHandle(value) {
  const handle = clean(value, 180);
  return Boolean(handle) && HANDLE_RE.test(handle);
}

function asList(value) {
  if (Array.isArray(value)) return value.map((item) => clean(typeof item === "string" ? item : JSON.stringify(item), 180)).filter(Boolean);
  if (typeof value === "string") return [clean(value, 400)].filter(Boolean);
  if (value && typeof value === "object") return Object.values(value).flatMap(asList);
  return [];
}

function haystack(product) {
  return [
    product.handle,
    product.title,
    product.subtitle,
    product.intro,
    product.primary_function,
    product.product_type,
    ...asList(product.use_cases),
    ...asList(product.benefits),
    ...asList(product.ingredients)
  ].join(" ").toLocaleLowerCase();
}

export function tokens(query) {
  return [...new Set(
    clean(query, 2000)
      .toLocaleLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9ß\s]/gi, " ")
      .split(/\s+/)
      .filter((token) => token.length >= 3)
  )].slice(0, 16);
}

export function validateAdvisorRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("invalid_request");
  }
  const locale = body.locale == null || body.locale === "" ? "de" : safeLocale(body.locale);
  if (body.locale != null && body.locale !== "" && !LOCALES.has(clean(body.locale, 12).toLowerCase()) && !clean(body.locale, 12).toLowerCase().startsWith("en") && !clean(body.locale, 12).toLowerCase().startsWith("de")) {
    throw new Error("invalid_locale");
  }
  const rawProfile = body.profile == null ? {} : body.profile;
  if (typeof rawProfile !== "object" || Array.isArray(rawProfile)) throw new Error("invalid_profile");
  const profile = {
    plant: clean(rawProfile.plant, MAX_FIELD),
    light: clean(rawProfile.light, MAX_FIELD),
    potSize: clean(rawProfile.potSize, MAX_FIELD),
    watering: clean(rawProfile.watering, MAX_FIELD),
    issueOrGoal: clean(rawProfile.issueOrGoal, 800)
  };
  if (body.messages != null && !Array.isArray(body.messages)) throw new Error("invalid_messages");
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-MAX_MESSAGES)
    .map((item) => {
      if (!item || typeof item !== "object" || !ROLES.has(item.role)) throw new Error("invalid_messages");
      const content = clean(item.content, MAX_MESSAGE);
      if (!content) throw new Error("invalid_messages");
      return { role: item.role, content };
    });
  const latestUser = [...messages].reverse().find((item) => item.role === "user")?.content || "";
  if (!profile.plant && !profile.issueOrGoal && !latestUser) throw new Error("profile_required");
  return { locale, profile, messages, latestUser };
}

export function profileQuery(input) {
  return [
    input.profile.plant,
    input.profile.light,
    input.profile.potSize,
    input.profile.watering,
    input.profile.issueOrGoal,
    input.latestUser,
    ...input.messages.filter((item) => item.role === "user").map((item) => item.content)
  ].filter(Boolean).join(" ");
}

function includesAny(text, needles) {
  return needles.some((needle) => text.includes(needle));
}

export function classifyIntent(input) {
  const text = profileQuery(input).toLocaleLowerCase();
  return {
    orchid: includesAny(text, ["orchidee", "orchid", "phalaenopsis"]),
    succulent: includesAny(text, ["sukkulente", "succulent", "kaktus", "cactus", "haworth"]),
    alocasia: includesAny(text, ["alocasia", "alocas"]),
    aroid: includesAny(text, ["monstera", "philodendron", "anthurium", "aroid", "epipremnum", "efeutute"]),
    palm: includesAny(text, ["palme", "palm"]),
    seed: includesAny(text, ["anzucht", "steckling", "seed", "cutting", "propagation"]),
    rootRot: includesAny(text, ["wurzelfäule", "wurzelfaule", "root rot", "faul", "matschig"]),
    gnats: includesAny(text, ["trauermücke", "trauermucke", "fungus gnat", "trauermuecke"]),
    repot: includesAny(text, ["umtopf", "repot", "umtöpfen", "umtopfen"]),
    dry: includesAny(text, ["trocken", "dry"]) || /wenig gie/.test(text),
    wet: includesAny(text, ["feucht", "wet", "nass", " Staunässe".trim(), "overwater"]),
    lowLight: includesAny(text, ["wenig", "low light", "dunkel", "dark"]),
    lamp: includesAny(text, ["pflanzenlampe", "grow light", "pflanzenlicht"])
  };
}

function typeBoost(product, intent) {
  const type = product.product_type || "";
  if (SUBSTRATE_TYPES.has(type)) return 8;
  if (intent.lamp || intent.lowLight) {
    if (LIGHT_TYPES.has(type)) return 5;
  }
  if (CARE_TYPES.has(type) && (intent.repot || intent.gnats || intent.rootRot)) return 3;
  if (!type && /mix|substrat|rinde|perlit|bims|sphagnum/i.test(product.handle + product.title)) return 6;
  return 0;
}

function intentBoost(product, intent) {
  const text = haystack(product);
  let score = 0;
  if (intent.orchid && /orchide|orchid|phalaenopsis|rinde|bark/.test(text)) score += 10;
  if (intent.succulent && /kaktus|cactus|sukkul|succulent|bims|mineral/.test(text)) score += 10;
  if (intent.alocasia && /alocasia|aroid/.test(text)) score += 10;
  if (intent.aroid && /tropical|monstera|philodendron|anthurium|aroid/.test(text)) score += 10;
  if (intent.palm && /palm/.test(text)) score += 10;
  if (intent.seed && /seed|anzucht|cutting|steckling|vermicul/.test(text)) score += 8;
  if ((intent.rootRot || intent.wet || intent.gnats) && /perlit|bims|rinde|luftig|drainage|pon|mineral/.test(text)) score += 6;
  if ((intent.rootRot || intent.wet) && /vermicul|staunu|wasserspeicher/.test(text)) score -= 4;
  if (intent.dry && /kaktus|cactus|sukkul|bims/.test(text)) score += 4;
  return score;
}

export function applyConstraints(products, constraints, profile) {
  const active = (Array.isArray(constraints) ? constraints : []).filter((row) => row && row.active !== false);
  const excludeUnavailable = active.some((row) => row.constraint_key === "exclude_unavailable" || row.condition?.availability === "unavailable");
  const penalizeLow = active.find((row) => row.constraint_key === "penalize_low_confidence_claims" || row.effect === "penalize");
  const potSize = clean(profile?.potSize, 40).toLowerCase();
  return products.flatMap((product) => {
    if (!isSafeHandle(product.handle) || !clean(product.title, 180)) return [];
    const quantity = Number(product.available_quantity);
    if (excludeUnavailable && Number.isFinite(quantity) && quantity <= 0) return [];
    if (product.status && String(product.status).toLowerCase() !== "active") return [];
    let penalty = 0;
    if (penalizeLow && !product.verified_at) penalty += 0.5;
    if (potSize && product.product_type === "Pflanzgefäß") {
      const text = haystack(product);
      const wantsSmall = /klein|small|s\b/.test(potSize);
      const wantsLarge = /groß|gross|large|l\b/.test(potSize);
      if (wantsSmall && /\b(l|large|80|50)\b/.test(text) && !/\b(s|small|14|18)\b/.test(text)) return [];
      if (wantsLarge && /\b(s|small|14)\b/.test(text) && !/\b(l|large|50|80)\b/.test(text)) return [];
    }
    return [{ ...product, _penalty: penalty }];
  });
}

export function rankCatalog(products, input, constraints = [], crossSells = []) {
  const intent = classifyIntent(input);
  const needles = tokens(profileQuery(input));
  const filtered = applyConstraints(products, constraints, input.profile);
  const related = new Map();
  for (const row of Array.isArray(crossSells) ? crossSells : []) {
    if (!isSafeHandle(row?.recommended_handle)) continue;
    related.set(row.recommended_handle, (related.get(row.recommended_handle) || 0) + 1);
  }
  return filtered.map((product) => {
    const text = haystack(product);
    const lexical = needles.reduce((score, needle) => score + (text.includes(needle) ? 1 : 0), 0);
    const score = lexical * 3 + typeBoost(product, intent) + intentBoost(product, intent) + Math.min(3, related.get(product.handle) || 0) - (product._penalty || 0);
    return { ...product, _score: score };
  }).filter((product) => product._score > 0)
    .sort((a, b) => b._score - a._score || a.handle.localeCompare(b.handle));
}

export function pickRecommendations(ranked, input, locale) {
  const intent = classifyIntent(input);
  const picked = [];
  const seen = new Set();
  for (const product of ranked) {
    if (seen.has(product.handle) || picked.length >= 4) continue;
    seen.add(product.handle);
    picked.push({
      handle: product.handle,
      title: clean(product.title, 180),
      role: roleFor(product, intent, locale),
      reason: reasonFor(product, input, locale),
      usage_tip: usageFor(product, locale)
    });
  }
  return picked;
}

function roleFor(product, intent, locale) {
  const type = product.product_type || "";
  if (SUBSTRATE_TYPES.has(type) || /mix|substrat/.test(product.handle)) {
    return locale === "en" ? "substrate" : "Substrat";
  }
  if (LIGHT_TYPES.has(type)) return locale === "en" ? "light" : "Licht";
  if (type === "Pflanzgefäß") return locale === "en" ? "planter" : "Gefäß";
  if (intent.repot) return locale === "en" ? "repotting aid" : "Umtopfhilfe";
  return locale === "en" ? "care" : "Pflege";
}

function reasonFor(product, input, locale) {
  const plant = input.profile.plant || (locale === "en" ? "your plant" : "deine Pflanze");
  const intro = clean(product.intro || product.primary_function, 220);
  if (intro) {
    return locale === "en"
      ? `${product.title} matches ${plant}: ${intro}`
      : `${product.title} passt zu ${plant}: ${intro}`;
  }
  return locale === "en"
    ? `${product.title} is an active LEAFerservice product that matches this consultation.`
    : `${product.title} ist ein aktives LEAFerservice-Produkt zu dieser Beratung.`;
}

function usageFor(product, locale) {
  const ratio = clean(product.mixing_ratio, 180);
  if (ratio) {
    return locale === "en" ? `Follow the verified mixing note: ${ratio}` : `Orientiere dich am geprüften Mischhinweis: ${ratio}`;
  }
  const steps = asList(product.application_steps)[0];
  if (steps) return clean(steps, 220);
  return locale === "en"
    ? "Check live availability on the product card and match the amount to pot size."
    : "Prüfe die Live-Verfügbarkeit auf der Produktkarte und passe die Menge an die Topfgröße an.";
}

export function pickSoilInsight(lessons, input, locale) {
  const intent = classifyIntent(input);
  const preferred = intent.rootRot || intent.wet || intent.gnats
    ? ["roots-and-oxygen", "water-and-pores", "ecosystem-to-pot"]
    : intent.dry || intent.succulent
      ? ["water-and-pores", "soil-formation", "ecosystem-to-pot"]
      : ["ecosystem-to-pot", "water-and-pores", "soil-formation"];
  const list = Array.isArray(lessons) ? lessons : [];
  for (const id of preferred) {
    const lesson = list.find((item) => item?.id === id);
    if (!lesson) continue;
    const title = clean(lesson.title?.[locale] || lesson.title?.de || lesson.title, 180);
    const summary = clean(lesson.summary?.[locale] || lesson.summary?.de || lesson.summary, 400);
    if (!title || !summary) continue;
    return { title, summary, nature_explorer_slug: id };
  }
  return null;
}

export function groundedFallback({ input, ranked, knowledge, lessons }) {
  const locale = input.locale;
  const recommendations = pickRecommendations(ranked, input, locale);
  const soil = pickSoilInsight(lessons, input, locale);
  const plant = input.profile.plant || (locale === "en" ? "your plant" : "deine Pflanze");
  const top = recommendations[0];
  const qa = (Array.isArray(knowledge) ? knowledge : [])[0];
  const intent = classifyIntent(input);
  let answer;
  if (locale === "en") {
    answer = [
      `For ${plant}, start with the root zone: airy structure, a pot that can drain, and watering that lets the mix breathe again.`,
      intent.rootRot ? "If roots smell sour or feel mushy, remove the damaged tissue, let the remaining roots dry briefly, and move to a more mineral, open mix." : "",
      intent.gnats ? "Fungus gnats usually follow a constantly wet surface. Let the top layer dry and avoid standing water in the cachepot." : "",
      top ? `A verified shop match is ${top.title}.` : "I could not verify a matching published product handle for this combination.",
      qa?.answer ? qa.answer : ""
    ].filter(Boolean).join(" ");
  } else {
    answer = [
      `Für ${plant} zählt zuerst der Wurzelraum: luftige Struktur, ein Topf mit Ablauf und Gießen, nach dem die Mischung wieder atmen kann.`,
      intent.rootRot ? "Wenn Wurzeln säuerlich riechen oder matschig sind, entferne das geschädigte Gewebe und setze auf eine mineralischere, offenere Mischung." : "",
      intent.gnats ? "Trauermücken folgen oft einer dauerhaft nassen Oberfläche. Lass die oberste Schicht antrocknen und vermeide stehendes Wasser im Übertopf." : "",
      top ? `Ein geprüftes Shop-Produkt dazu ist ${top.title}.` : "Für diese Kombination konnte ich keinen veröffentlichten Produkthandle verifizieren.",
      qa?.answer ? qa.answer : ""
    ].filter(Boolean).join(" ");
  }
  return {
    answer: clean(answer, 1800),
    follow_up_questions: followUps(input, locale),
    recommendations,
    soil_insight: soil,
    mode: "grounded-fallback"
  };
}

export function followUps(input, locale) {
  const plant = input.profile.plant;
  if (locale === "en") {
    return [
      plant ? `How quickly does the ${plant} mix dry after watering?` : "How quickly does the mix dry after watering?",
      "Is there standing water in the cachepot or a closed planter?",
      "Should the next step be a ready mix or individual substrate components?"
    ];
  }
  return [
    plant ? `Wie schnell trocknet die Mischung bei ${plant} nach dem Gießen?` : "Wie schnell trocknet die Mischung nach dem Gießen?",
    "Steht Wasser im Übertopf oder in einem geschlossenen Gefäß?",
    "Soll der nächste Schritt eine fertige Mischung oder einzelne Substratbestandteile sein?"
  ];
}

export function sanitizeModelResult(raw, { ranked, lessons, input }) {
  const locale = input.locale;
  const allowed = new Map(ranked.map((product) => [product.handle, product]));
  const recommendations = [];
  for (const item of Array.isArray(raw?.recommendations) ? raw.recommendations : []) {
    const handle = clean(item?.handle, 180);
    const product = allowed.get(handle);
    if (!product || recommendations.some((row) => row.handle === handle) || recommendations.length >= 4) continue;
    recommendations.push({
      handle,
      title: clean(product.title, 180),
      role: clean(item?.role, 80) || roleFor(product, classifyIntent(input), locale),
      reason: clean(item?.reason, 280) || reasonFor(product, input, locale),
      usage_tip: clean(item?.usage_tip, 240) || usageFor(product, locale)
    });
  }
  const fallback = groundedFallback({ input, ranked, knowledge: [], lessons });
  const questions = (Array.isArray(raw?.follow_up_questions) ? raw.follow_up_questions : [])
    .map((item) => clean(item, 180))
    .filter(Boolean)
    .slice(0, 3);
  const soilAllowed = new Set((Array.isArray(lessons) ? lessons : []).map((item) => item.id));
  let soil = null;
  if (raw?.soil_insight && soilAllowed.has(clean(raw.soil_insight.nature_explorer_slug, 80))) {
    soil = {
      title: clean(raw.soil_insight.title, 180),
      summary: clean(raw.soil_insight.summary, 400),
      nature_explorer_slug: clean(raw.soil_insight.nature_explorer_slug, 80)
    };
    if (!soil.title || !soil.summary) soil = pickSoilInsight(lessons, input, locale);
  } else {
    soil = pickSoilInsight(lessons, input, locale);
  }
  const answer = clean(raw?.answer, 2200);
  if (!answer) return fallback;
  return {
    answer,
    follow_up_questions: questions.length >= 2 ? questions : fallback.follow_up_questions,
    recommendations: Array.isArray(raw?.recommendations) ? recommendations : fallback.recommendations,
    soil_insight: soil,
    mode: "llm"
  };
}

export function extractLessons(snapshot) {
  const lessons = Array.isArray(snapshot?.lessons) ? snapshot.lessons : [];
  return lessons.map((lesson) => ({
    id: clean(lesson?.id, 80),
    title: lesson?.title || {},
    summary: lesson?.summary || {}
  })).filter((lesson) => lesson.id);
}

export function relevantKnowledge(rows, input) {
  const needles = tokens(profileQuery(input));
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => Array.isArray(row.source_refs) ? row.source_refs.length > 0 : true)
    .map((row) => {
      const text = `${row.question || ""} ${row.answer || ""}`.toLocaleLowerCase();
      const score = needles.reduce((sum, needle) => sum + (text.includes(needle) ? 1 : 0), 0);
      return { question: clean(row.question, 240), answer: clean(row.answer, 700), score };
    })
    .filter((row) => row.question && row.answer && row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
