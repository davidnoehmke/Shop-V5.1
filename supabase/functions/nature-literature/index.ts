import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.119.0";

const origins = new Set(["https://leaferservice.com", "https://www.leaferservice.com"]);
const base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
const MAX_BYTES = 2048;
const MAX_RESULTS = 6;
const clean = (v: unknown, n: number) => typeof v === "string" ? v.trim().slice(0, n) : "";
const validId = (v: unknown): v is string => typeof v === "string" && /^[1-9][0-9]{0,11}$/.test(v);

function adminClient() {
  const url = Deno.env.get("SUPABASE_URL") || "";
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    if (typeof keys.default === "string" && keys.default) key = keys.default;
  } catch { /* Legacy service-role fallback only. */ }
  return url && key ? createClient(url, key, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
  }) : null;
}
const admin = adminClient();

function response(origin: string, status: number, body: unknown = null) {
  const headers: Record<string, string> = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "vary": "Origin",
  };
  if (origins.has(origin)) headers["access-control-allow-origin"] = origin;
  if (status === 429) headers["retry-after"] = "60";
  return new Response(status === 204 ? null : JSON.stringify(body), {status, headers});
}

async function bodyText(req: Request) {
  if (Number(req.headers.get("content-length") || 0) > MAX_BYTES) throw new Error("payload_too_large");
  const reader = req.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let bytes = 0, text = "";
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) { await reader.cancel(); throw new Error("payload_too_large"); }
      text += decoder.decode(value, {stream: true});
    }
  } finally { reader.releaseLock(); }
}

async function quota(req: Request) {
  if (!admin) throw new Error("quota_unavailable");
  // Separate namespace: never consume the assistant or voice quota.
  const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("nature-literature:" + ip)));
  const fingerprint = "nature-literature:" + Array.from(hash.slice(0, 12), n => n.toString(16).padStart(2, "0")).join("");
  for (const [key, limit, window] of [[fingerprint, 3, 60], ["nature-literature:global-v1", 1, 10]] as const) {
    const {data, error} = await admin.rpc("consume_storefront_assistant_rate_limit", {
      p_fingerprint: key, p_limit: limit, p_window_seconds: window,
    });
    if (error) throw new Error("quota_unavailable");
    if (data !== true) return false;
  }
  return true;
}

async function ncbi(endpoint: "esearch" | "esummary", params: Record<string, string>, signal: AbortSignal) {
  const email = clean(Deno.env.get("NCBI_EMAIL"), 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("literature_not_configured");
  const url = new URL(endpoint + ".fcgi", base);
  url.search = new URLSearchParams({db: "pubmed", retmode: "json", tool: "LEAF_Nature_Explorer", email, ...params}).toString();
  const result = await fetch(url, {signal, redirect: "error", headers: {accept: "application/json"}});
  if (!result.ok) throw new Error("upstream_unavailable");
  const json = await result.json();
  if (!json || typeof json !== "object" || json.error || json.ERROR) throw new Error("upstream_unavailable");
  return json;
}

function metadata(id: string, row: any) {
  if (!row || typeof row !== "object" || String(row.uid) !== id || row.error) return null;
  const title = clean(row.title, 500);
  if (!title) return null;
  const ids = Array.isArray(row.articleids) ? row.articleids : [];
  const doi = clean(ids.find((item: any) => item?.idtype === "doi")?.value, 250);
  const pmcid = clean(ids.find((item: any) => item?.idtype === "pmc")?.value, 30);
  const publicationTypes = Array.isArray(row.pubtype) ? row.pubtype.filter((v: unknown) => typeof v === "string").slice(0, 12).map((v: string) => clean(v, 120)) : [];
  const typeText = publicationTypes.join(" ").toLowerCase();
  const status = /retract|withdraw|expression of concern/.test(typeText + " " + title.toLowerCase()) ? "warning" :
    /preprint/.test(typeText) ? "preprint" : "unreviewed";
  return {
    pmid: id, title, journal: clean(row.fulljournalname || row.source, 200),
    date: clean(row.pubdate, 50),
    authors: Array.isArray(row.authors) ? row.authors.slice(0, 5).map((a: any) => clean(a?.name, 120)).filter(Boolean) : [],
    publicationTypes, status,
    doi: /^10\.\d{4,9}\/\S+$/i.test(doi) ? doi : null,
    pmcid: /^PMC[1-9][0-9]*$/.test(pmcid) ? pmcid : null,
    url: "https://pubmed.ncbi.nlm.nih.gov/" + id + "/",
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (!origins.has(origin)) return response(origin, 403, {error: "origin_not_allowed"});
  if (req.method === "OPTIONS") return response(origin, 204);
  if (req.method !== "POST") return response(origin, 405, {error: "method_not_allowed"});
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return response(origin, 415, {error: "invalid_content_type"});
  let term: string;
  try {
    const body = JSON.parse(await bodyText(req));
    if (typeof body?.term !== "string" || body.term.length > 200) return response(origin, 400, {error: "invalid_query"});
    term = body.term.trim();
    if (term.length < 2 || /[\u0000-\u001f\u007f]/.test(term)) return response(origin, 400, {error: "invalid_query"});
  } catch (error) {
    return response(origin, error instanceof Error && error.message === "payload_too_large" ? 413 : 400, {error: "invalid_request"});
  }
  try {
    // Fail closed if NCBI contact is not configured, before using any quota.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(Deno.env.get("NCBI_EMAIL"), 254))) return response(origin, 503, {error: "literature_not_configured"});
    if (!(await quota(req))) return response(origin, 429, {error: "rate_limited"});
    const signal = AbortSignal.timeout(8000);
    const search = await ncbi("esearch", {term, retmax: String(MAX_RESULTS), sort: "relevance"}, signal);
    const list = search.esearchresult?.idlist;
    if (!Array.isArray(list)) throw new Error("upstream_unavailable");
    const ids = [...new Set<string>(list.filter(validId))].slice(0, MAX_RESULTS);
    if (!ids.length) return response(origin, 200, {source: "PubMed", reviewed: false, records: []});
    // Two upstream requests per search, with a conservative global budget and spacing.
    await new Promise(resolve => setTimeout(resolve, 1100));
    const summaries = await ncbi("esummary", {id: ids.join(",")}, signal);
    if (!summaries.result || typeof summaries.result !== "object") throw new Error("upstream_unavailable");
    const records = ids.map(id => metadata(id, summaries.result[id])).filter(Boolean);
    return response(origin, 200, {source: "PubMed", reviewed: false, records});
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return response(origin, code === "quota_unavailable" || code === "literature_not_configured" ? 503 : 502, {error: "literature_unavailable"});
  }
});
