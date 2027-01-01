// Public read-only VENSO catalogue for the dedicated landing page; adapted from PR #331.
const HANDLES = [
  "sunlite-7w-led-pflanzenlampe-mit-teleskopstab",
  "venso-sunlite-xl-25w-led-pflanzenlampe",
  "venso-grow-light-flexia-12w-pflanzenlampe-mit-klemme",
  "venso-e27-pflanzenlampe-indoor-plants-7w-15w",
  "venso-grow-light-winter-e27-pflanzenlampe-7w-15w",
  "venso-grow-light-cultura-e27-pflanzenlampe-7w-15w",
  "venso-plant-sun-7w-led-pflanzenlampe",
  "venso-plant-sun-xl-20w-led-pflanzenlampe",
  "venso-led-wall-spot-pflanzenleuchte-60-150-cm"
];
const KEYS = ["rated_power_w","mounting","spectrum","ppfd_reference","recommended_distance","coverage_guidance","socket_connector","cct_k","manufacturer","use_cases"];
const roles = new Map([["plant_light_recommendation","plant-light"],["aquascape_light_configurator","aquascape"],["plant_station","station"],["plant-light","plant-light"],["aquascape","aquascape"],["station","station"]]);
const ORIGINS = new Set(["https://leaferservice.com","https://www.leaferservice.com"]);
const clean = v => typeof v === "string" ? v.trim().slice(0,1000) : typeof v === "number" && Number.isFinite(v) ? String(v) : Array.isArray(v) ? v.slice(0,12).map(clean).filter(Boolean).join(", ").slice(0,1000) : "";
function safeImage(media) {
  for (const node of Array.isArray(media?.nodes) ? media.nodes : []) {
    if (node?.mediaContentType !== "IMAGE") continue;
    try {
      const u = new URL(node?.image?.url);
      if (u.protocol === "https:" && ["cdn.shopify.com","leaferservice.com","www.leaferservice.com"].includes(u.hostname) && !u.username && !u.password) return u.href;
    } catch { /* missing/invalid image */ }
  }
  return null;
}
// The registry is independent of Shopify publication. Missing/expired decisions deny recommendations.
export function recommendationAllowed(approval, now) {
  if (!approval || !["approved", "trial"].includes(approval.status) || approval.recommendation_allowed !== true) return false;
  const from = Date.parse(approval.valid_from);
  const until = approval.valid_until == null ? Infinity : Date.parse(approval.valid_until);
  return Number.isFinite(from) && from <= now && now < until;
}
export function toPublic(snapshot, fields, now, approval) {
  const p = snapshot?.payload;
  const handle = snapshot?.handle;
  if (!recommendationAllowed(approval, now) || approval.product_gid !== snapshot.shopify_id || !p || !HANDLES.includes(handle) || p.handle !== handle || p.status !== "ACTIVE" || !p.publishedAt || !Number.isFinite(Date.parse(p.publishedAt)) || Date.parse(p.publishedAt) > now || !clean(p.title)) return null;
  const field = (k) => clean(fields?.get("lighting." + k));
  const scenario = Array.isArray(p.metafields?.nodes) ? p.metafields.nodes.find(m=>m?.namespace==="leaf_configurator" && m?.key==="role")?.value : null;
  const role = roles.get(clean(fields?.get("leaf_configurator.role"))) || roles.get(clean(scenario)) || (/^LED-Pflanzenleucht(e|en)$/i.test(clean(p.productType)) ? "plant-light" : null);
  const watts = Number(field("rated_power_w"));
  return {
    handle, title:clean(p.title), brand:field("manufacturer") || clean(p.vendor), role,
    watts:watts>0 && watts<100000 ? watts : null,
    mount:field("mounting"), socket:field("socket_connector"), spectrum:field("spectrum"),
    ppfd:field("ppfd_reference"), distance:field("recommended_distance"), coverage:field("coverage_guidance"), cct:field("cct_k"), uses:field("use_cases"),
    image:approval.image_allowed === true && approval.approved_image_url === safeImage(p.media) ? safeImage(p.media) : null
  };
}
function keys(env, name) {
  try { const k=JSON.parse(env.get(name)||"{}"); return k && typeof k==="object"&&!Array.isArray(k)?k:{}; } catch { return {}; }
}
async function loadFromDatabase(env) {
  const base=env.get("SUPABASE_URL");
  const secret=keys(env,"SUPABASE_SECRET_KEYS").default;
  const key=typeof secret==="string"&&secret.startsWith("sb_secret_")?secret:env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) throw Error("configuration_missing");
  const headers = {apikey:key,...(key.startsWith("sb_secret_")?{}:{Authorization:"Bearer "+key})};
  async function rows(table, params) {
    const url = new URL("/rest/v1/"+table,base);
    Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
    const r=await fetch(url,{headers,signal:AbortSignal.timeout(6000)});
    if (!r.ok) throw Error("read_failed");
    const result=await r.json();
    if (!Array.isArray(result)) throw Error("invalid_response");
    return result;
  }
  const snapshots = [];
  for(let i=0;i<HANDLES.length;i+=7) {
    snapshots.push(...(await Promise.all(HANDLES.slice(i,i+7).map(handle=>rows("shopify_resource_snapshots",{
      select:"shopify_id,handle,captured_at,payloadHandle:payload->>handle,status:payload->>status,publishedAt:payload->>publishedAt,title:payload->>title,vendor:payload->>vendor,productType:payload->>productType,media:payload->media,metafields:payload->metafields",handle:"eq."+handle,resource_type:"eq.product",order:"captured_at.desc,id.desc",limit:"1"
    })))).flat());
  }
  const ids=snapshots.map(s=>s.shopify_id).filter(id=>typeof id==="string"&&/^gid:\/\/shopify\/Product\/\d+$/.test(id));
  const approvalRows=ids.length?await rows("supplier_product_approvals", {
    select:"product_gid,status,valid_from,valid_until,recommendation_allowed,image_allowed,approved_image_url",
    product_gid:"in.("+ids.join(",")+")"
  }):[];
  const approvals=new Map(approvalRows.map(row=>[row.product_gid,row]));
  const fieldRows=ids.length?await rows("shopify_metafield_state",{
    select:"product_gid,namespace,key,parsed_value,raw_value",product_gid:"in.("+ids.join(",")+")",
    validation_status:"eq.valid",or:"(and(namespace.eq.lighting,key.in.("+KEYS.join(",")+")),and(namespace.eq.leaf_configurator,key.eq.role))",limit:"400"
  }):[];
  const byId=new Map();
  for(const f of fieldRows) {
    if(!byId.has(f.product_gid)) byId.set(f.product_gid,new Map());
    byId.get(f.product_gid).set(f.namespace+"."+f.key,f.parsed_value??f.raw_value);
  }
  const now=Date.now();
  return {version:1,source:"supabase",products:snapshots.map(s=>toPublic({...s,payload:{...s,handle:s.payloadHandle}},byId.get(s.shopify_id),now,approvals.get(s.shopify_id))).filter(Boolean)};
}
export async function handle(request, env) {
  const origin=request.headers.get("origin");
  if(origin&&!ORIGINS.has(origin))return new Response(null,{status:403});
  const headers={"Content-Type":"application/json","X-Content-Type-Options":"nosniff","Vary":"Origin","Cache-Control":"no-store",...(origin?{"Access-Control-Allow-Origin":origin}:{}),"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"apikey"};
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(request.method!=="GET")return new Response(null,{status:405,headers:{...headers,Allow:"GET, OPTIONS"}});
  const supplied = request.headers.get("apikey");
  if (!supplied || !supplied.startsWith("sb_publishable_") || !Object.values(keys(env,"SUPABASE_PUBLISHABLE_KEYS")).includes(supplied)) {
    return new Response(JSON.stringify({error:"unauthorized"}),{status:401,headers});
  }
  try {
    return new Response(JSON.stringify(await loadFromDatabase(env)),{headers});
  } catch {
    return new Response(JSON.stringify({error:"catalog_unavailable"}),{status:503,headers});
  }
}
if (typeof Deno !== "undefined" && import.meta.main) Deno.serve(request=>handle(request,Deno.env));

