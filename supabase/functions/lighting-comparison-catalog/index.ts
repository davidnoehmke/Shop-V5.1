// Public, read-only projection of the 14 products already in the lighting planner.
const HANDLES = [
  "sansi-a19-10w-led-pflanzenlampe-vollspektrum",
  "sansi-br30-24w-led-pflanzenlampe-e27-vollspektrum",
  "sansi-br30-36w-led-pflanzenlampe-e27-vollspektrum",
  "sansi-60w-led-pflanzenlampe-faltbare-flugel-e27",
  "daytime-onex-plant-modulares-led-pflanzenlicht",
  "sera-led-x-change-tube-plantcolor-sunrise",
  "barrina-cx83z-indoor-gewachshaus-mit-grow-light",
  "barrina-cx91-5-stockiges-pflanzenregal-mit-grow-lights",
  "sunlite-7w-led-pflanzenlampe-mit-teleskopstab",
  "neusius-led-bloom-20w-3500k-pflanzenleuchte",
  "neusius-aurora-76-cm-led-pflanzenleuchte-15w",
  "venso-sunlite-xl-25w-led-pflanzenlampe",
  "venso-e27-pflanzenlampe-indoor-plants-7w-15w",
  "mother-plantspectrum-16-32-pflanzenleuchte"
];
const KEYS = ["rated_power_w","mounting","spectrum","ppfd_reference","recommended_distance","coverage_guidance","socket_connector","cct_k","manufacturer","use_cases"];
const roles = new Map([["plant_light_recommendation","plant-light"],["aquascape_light_configurator","aquascape"],["plant_station","station"],["plant-light","plant-light"],["aquascape","aquascape"],["station","station"]]);
const ORIGINS = new Set(["https://leaferservice.com","https://www.leaferservice.com"]);
const clean = v => typeof v === "string" ? v.trim().slice(0,1000) : typeof v === "number" && Number.isFinite(v) ? String(v) : Array.isArray(v) ? v.slice(0,12).map(clean).filter(Boolean).join(", ").slice(0,1000) : "";
const amount = v => typeof v === "string" && /^\d{1,7}(\.\d{1,2})?$/.test(v) ? Number(v) : null;
const hours = 36 * 3600000;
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
export function toPublic(snapshot, fields, now) {
  const p = snapshot?.payload;
  const handle = snapshot?.handle;
  if (!p || !HANDLES.includes(handle) || p.handle !== handle || p.status !== "ACTIVE" || !p.publishedAt || !Number.isFinite(Date.parse(p.publishedAt)) || Date.parse(p.publishedAt) > now || !clean(p.title)) return null;
  const field = (k) => clean(fields?.get("lighting." + k));
  const variantNodes = Array.isArray(p.variants?.nodes) ? p.variants.nodes : [];
  const captured = Date.parse(snapshot.captured_at);
  const recent = Number.isFinite(captured) && captured <= now && now-captured<=hours;
  const prices = variantNodes.map(v=>amount(v?.price));
  const full = variantNodes.length > 0 && p.variants?.pageInfo?.hasNextPage === false;
  const usable = full && recent && prices.every(p=>p !== null);
  const scenario = Array.isArray(p.metafields?.nodes) ? p.metafields.nodes.find(m=>m?.namespace==="leaf_configurator" && m?.key==="role")?.value : null;
  const role = roles.get(clean(fields?.get("leaf_configurator.role"))) || roles.get(clean(scenario)) || (/^LED-Pflanzenleucht(e|en)$/i.test(clean(p.productType)) ? "plant-light" : null);
  const watts = Number(field("rated_power_w"));
  const state = v => v?.inventoryPolicy === "CONTINUE" || p.tracksInventory === false || v?.inventoryItem?.tracked === false || (typeof v?.inventoryQuantity === "number" && v.inventoryQuantity > 0) ? true : v?.inventoryPolicy === "DENY" && typeof v?.inventoryQuantity === "number" && (v?.inventoryItem?.tracked === true || p.tracksInventory === true) ? false : null;
  const states = variantNodes.map(state);
  return {
    handle, title:clean(p.title), brand:field("manufacturer") || clean(p.vendor), role,
    watts:watts>0 && watts<100000 ? watts : null,
    mount:field("mounting"), socket:field("socket_connector"), spectrum:field("spectrum"),
    ppfd:field("ppfd_reference"), distance:field("recommended_distance"), coverage:field("coverage_guidance"), cct:field("cct_k"), uses:field("use_cases"),
    image:safeImage(p.media), currency:"EUR", minPrice:usable?Math.min(...prices):null,
    priceVaries:usable && new Set(prices).size>1,
    orderable:full && recent ? states.includes(true)?true:states.every(x=>x===false)?false:null : null,
    capturedAt:Number.isFinite(captured)?new Date(captured).toISOString():null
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
      select:"shopify_id,handle,captured_at,payloadHandle:payload->>handle,status:payload->>status,publishedAt:payload->>publishedAt,title:payload->>title,vendor:payload->>vendor,productType:payload->>productType,tracksInventory:payload->tracksInventory,variants:payload->variants,media:payload->media,metafields:payload->metafields",handle:"eq."+handle,resource_type:"eq.product",order:"captured_at.desc,id.desc",limit:"1"
    })))).flat());
  }
  const ids=snapshots.map(s=>s.shopify_id).filter(id=>typeof id==="string"&&/^gid:\/\/shopify\/Product\/\d+$/.test(id));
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
  return {version:1,source:"supabase",products:snapshots.map(s=>toPublic({...s,payload:{...s,handle:s.payloadHandle}},byId.get(s.shopify_id),now)).filter(Boolean)};
}
let cached=null, expires=0, inflight=null;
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
    if(!cached||Date.now()>=expires) {
      inflight ??= loadFromDatabase(env).then(result=>{cached=result;expires=Date.now()+60000;return result;}).finally(()=>{inflight=null;});
      await inflight;
    }
    return new Response(JSON.stringify(cached),{headers:{...headers,"Cache-Control":"public, max-age=60"}});
  } catch {
    return new Response(JSON.stringify({error:"catalog_unavailable"}),{status:503,headers});
  }
}
if (typeof Deno !== "undefined" && import.meta.main) Deno.serve(request=>handle(request,Deno.env));

