import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { createAdvisorHandler } from "./handler.mjs";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";

function readSecretKey() {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  if (raw) {
    try {
      const keys = JSON.parse(raw);
      if (typeof keys?.default === "string" && keys.default) return keys.default;
    } catch {
      console.error("plant-substrate-advisor could not parse SUPABASE_SECRET_KEYS");
    }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

function readPublishableKey() {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    if (typeof keys.default === "string" && keys.default) return keys.default;
  } catch {
    console.error("plant-substrate-advisor could not parse publishable keys");
  }
  return Deno.env.get("SUPABASE_ANON_KEY") || "";
}

const serviceRole = readSecretKey();
const publishableKey = readPublishableKey();
const supabaseAdmin = supabaseUrl && serviceRole
  ? createClient(supabaseUrl, serviceRole, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    })
  : null;
const publicCatalog = supabaseUrl && publishableKey
  ? createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    })
  : null;
const openaiKey = (Deno.env.get("OPENAI_API_KEY") ?? "").trim();
const model = (Deno.env.get("OPENAI_MODEL") ?? "").trim() || "gpt-4.1-mini";

async function readOpenAIKey() {
  if (openaiKey) return openaiKey;
  if (!supabaseAdmin) return "";
  const { data, error } = await supabaseAdmin.rpc("leaf_read_server_secret", { p_name: "OPENAI_API_KEY" });
  if (error) {
    console.error("plant-substrate-advisor model credential unavailable");
    return "";
  }
  return typeof data === "string" ? data.trim() : "";
}

async function fingerprint(req: Request) {
  const source = (req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for") || "").split(",", 1)[0].trim().slice(0, 64);
  const day = new Date().toISOString().slice(0, 10);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`leaf-plant-advisor:${day}:${source}`));
  return [...new Uint8Array(digest)].slice(0, 12).map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function rateStatus(req: Request): Promise<"allowed" | "limited" | "limited_hourly" | "unavailable"> {
  if (!supabaseAdmin) return "unavailable";
  const key = await fingerprint(req);
  const windows: Array<readonly [string, number, number]> = [
    [`plant-advisor:client:${key}`, 20, 60],
    ["plant-advisor:global", 60, 60]
  ];
  for (const [bucket, limit, window] of windows) {
    try {
      const { data, error } = await supabaseAdmin.rpc("consume_storefront_assistant_rate_limit", {
        p_fingerprint: bucket,
        p_limit: limit,
        p_window_seconds: window
      });
      if (error) throw new Error("rate_limit_unavailable");
      if (data !== true) return "limited";
    } catch {
      console.error("plant-substrate-advisor rate-limit check failed");
      return "unavailable";
    }
  }
  return "allowed";
}

async function loadPublicCatalog() {
  if (!publicCatalog) return [];
  const { data, error } = await publicCatalog
    .from("storefront_product_content")
    .select("handle,canonical_title,subtitle,intro,primary_function,use_cases,benefits,ingredients,mixing_ratio,application_steps,verified_at,storefront_schema")
    .order("handle");
  if (error) {
    console.error("plant-substrate-advisor public catalog unavailable");
    return [];
  }
  return (data ?? [])
    .filter((row) => row?.storefront_schema?.publication_status !== "draft")
    .map((row) => ({
      handle: row.handle,
      title: row.canonical_title,
      subtitle: row.subtitle,
      intro: row.intro,
      primary_function: row.primary_function,
      use_cases: row.use_cases,
      benefits: row.benefits,
      ingredients: row.ingredients,
      mixing_ratio: row.mixing_ratio,
      application_steps: row.application_steps,
      verified_at: row.verified_at,
      product_type: "",
      status: "active"
    }));
}

async function loadCatalog() {
  const empty = { products: [], crossSells: [], constraints: [], knowledge: [], snapshot: null };
  if (!supabaseAdmin) {
    return { ...empty, products: await loadPublicCatalog() };
  }
  const [rpc, constraints, knowledge, releases] = await Promise.all([
    supabaseAdmin.rpc("plant_substrate_advisor_catalog"),
    supabaseAdmin.from("recommendation_constraints").select("constraint_key,scope,condition,effect,target,severity,explanation,active").eq("active", true),
    supabaseAdmin.from("knowledge_qa").select("question,answer,intent,long_tail_keywords,source_refs,factuality_score").in("approval_status", ["approved_existing", "approved"]),
    supabaseAdmin.from("nature_learning_public_releases").select("release_id,published_at,snapshot").order("published_at", { ascending: false }).limit(1)
  ]);
  let products = Array.isArray(rpc.data?.products) ? rpc.data.products : [];
  let crossSells = Array.isArray(rpc.data?.cross_sells) ? rpc.data.cross_sells : [];
  if (rpc.error || !products.length) {
    products = await loadPublicCatalog();
    crossSells = [];
  }
  const snapshot = releases.data?.[0]?.snapshot ?? null;
  return {
    products,
    crossSells,
    constraints: constraints.data ?? [],
    knowledge: (knowledge.data ?? []).filter((row) => Number(row.factuality_score || 0) >= 0.9),
    snapshot
  };
}

function outputText(payload: any) {
  if (typeof payload?.output_text === "string") return payload.output_text.trim();
  const parts: string[] = [];
  for (const item of payload?.output ?? []) {
    if (item?.type !== "message") continue;
    for (const part of item?.content ?? []) {
      if (part?.type === "output_text" && typeof part?.text === "string") parts.push(part.text);
    }
  }
  return parts.join("\n").trim();
}

async function complete(args: {
  key: string;
  locale: string;
  input: any;
  ranked: any[];
  knowledge: any[];
  lessons: any[];
  query: string;
}) {
  const language = args.locale === "en" ? "English" : "German";
  const instructions = [
    `You are the LEAFerservice plant and substrate advisor. Answer in ${language}.`,
    "Be warm, concise and practical. Use du in German. Do not invent product handles, prices, stock or citations.",
    "Recommend only handles from the verified catalog. If none fit, return an empty recommendations array.",
    "Return JSON only with keys: answer, follow_up_questions, recommendations, soil_insight.",
    "recommendations items must use handle, title, role, reason, usage_tip.",
    "soil_insight may be null or {title, summary, nature_explorer_slug} using a lesson id from the supplied soil lessons.",
    `Verified catalog: ${JSON.stringify(args.ranked).slice(0, 12000)}`,
    `Approved knowledge: ${JSON.stringify(args.knowledge).slice(0, 6000)}`,
    `Published soil lessons: ${JSON.stringify(args.lessons).slice(0, 4000)}`
  ].join("\n");
  const history = (args.input.messages || []).map((item: any) => ({ role: item.role, content: item.content }));
  const llm = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(25_000),
    redirect: "error",
    headers: {
      authorization: `Bearer ${args.key}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      model,
      instructions,
      input: [
        ...history,
        { role: "user", content: args.query }
      ],
      max_output_tokens: 900,
      store: false
    })
  });
  const payload = await llm.json().catch(() => ({}));
  if (!llm.ok) throw new Error("model_failed");
  const text = outputText(payload);
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("model_unparsed");
  return JSON.parse(text.slice(start, end + 1));
}

Deno.serve(createAdvisorHandler({
  rateStatus,
  loadCatalog,
  readOpenAIKey,
  complete,
  log: (event: unknown) => console.error("plant-substrate-advisor", event)
}));
