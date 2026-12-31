import {useEffect, useRef, useState} from 'react';
import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
  type HeadersFunction,
} from 'react-router';
import type {Route} from './+types/pflanzregal';
import {
  models,
  packs,
  valid,
  rackSpec,
  validCustom,
  blankPlan,
  readCustomCatalog,
  rackCount,
  compareRackFit,
  MAX_RACKS_PER_PLAN,
  type AvailableSpace,
  type CustomRack,
  type Plan,
} from '~/lib/rack';
import inventory from '~/lib/rack-images.json';
import css from '~/styles/rack.css?url';

export const links = () => [{rel: 'stylesheet', href: css}];
export const meta: Route.MetaFunction = () => [
  {title: '3D-Pflanzregal planen · Barrina & ALEA GARDEN | LEAFerservice'},
  {
    name: 'description',
    content:
      'Barrina oder eigene Pflanzenregale in 3D planen, 30 ALEA GARDEN Sorten vergleichen und passende 10er-Packs in den Warenkorb legen.',
  },
];
export const headers: HeadersFunction = ({actionHeaders}) => {
  const h = new Headers(actionHeaders);
  h.set('Cache-Control', 'private, no-store');
  return h;
};
type Price = {handle: string; variant: string; price: number};
type Variant = {
  id: string;
  product: {handle: string};
  price: {amount: string; currencyCode: string};
  availableForSale: boolean;
};
async function catalog(context: Route.LoaderArgs['context']) {
  const {env, storefront} = context;
  const prices = async () => {
    if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return null;
    const r = await fetch(
      new URL('/rest/v1/rpc/leaf_rack_prices_v1', env.SUPABASE_URL),
      {
        headers: {apikey: env.SUPABASE_PUBLISHABLE_KEY},
        signal: AbortSignal.timeout(4500),
      },
    );
    if (!r.ok) return null;
    const rows = (await r.json()) as Price[];
    return Array.isArray(rows) ? rows : null;
  };
  const [rows, shop] = await Promise.all([
    prices().catch(() => null),
    storefront
      .query<{nodes: (Variant | null)[]}>(
        `query RackVariants($ids:[ID!]!) @inContext(country:DE) { nodes(ids:$ids){... on ProductVariant {id availableForSale price{amount currencyCode} product{handle}}}}`,
        {
          variables: {ids: inventory.map((i) => i.variant)},
          cache: storefront.CacheNone(),
        },
      )
      .catch(() => null),
  ]);
  return inventory.map((item) => {
    const v = shop?.nodes?.find(
      (x) => x?.id === item.variant && x.product.handle === item.handle,
    );
    const match = rows?.filter(
      (x) => x.handle === item.handle && x.variant === item.variant,
    );
    const ssot = match?.length === 1 ? Number(match[0].price) : 0;
    const price = v?.price.currencyCode === 'EUR' ? Number(v.price.amount) : 0;
    return {
      price: price || ssot,
      synced: ssot > 0 && ssot === price,
      available: !!v?.availableForSale && price > 0 && price === ssot,
    };
  });
}
export async function loader({context}: Route.LoaderArgs) {
  return {products: await catalog(context)};
}
export async function action({request, context}: Route.ActionArgs) {
  if (
    request.method !== 'POST' ||
    (request.headers.get('Origin') &&
      new URL(request.url).origin !== request.headers.get('Origin'))
  )
    throw new Response(null, {status: 403});
  const form = await request.formData();
  let plan: Plan;
  try {
    plan = JSON.parse(String(form.get('plan'))) as Plan;
  } catch {
    return {error: 'Plan nicht lesbar.'};
  }
  if (!valid(plan)) return {error: 'Bitte prüfe die Ebenen.'};
  const products = await catalog(context);
  const list = packs(plan);
  if (!list.length)
    return {error: 'Der Plan enthält keine bestellbaren Artikel.'};
  if (
    !list.length ||
    list.some((x) => !products[x.id].available) ||
    String(form.get('quote')) !==
      JSON.stringify(list.map((x) => products[x.id].price))
  )
    return {
      error:
        'Preis oder Bestand hat sich geändert. Bitte prüfe die Übersicht erneut.',
    };
  const result = await context.cart.addLines(
    list.map(({id, quantity}) => ({
      merchandiseId: inventory[id].variant,
      quantity,
    })),
  );
  if (!result.cart?.id)
    return {error: 'Hinzufügen fehlgeschlagen. Prüfe deinen Warenkorb.'};
  const h = context.cart.setCartId(result.cart.id);
  if (result.errors?.length || result.warnings?.length)
    return redirect('/cart?rack=check', {headers: h});
  return redirect('/cart', {headers: h});
}
const eur = (value: number) =>
  new Intl.NumberFormat('de-DE', {style: 'currency', currency: 'EUR'}).format(
    value,
  );
const photo = (i: number, w = 140) => inventory[i].image + '&width=' + w;
const catalogKey = 'leaf-rack-custom-v1';
export default function Rack() {
  const {products} = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const busy = useNavigation().state !== 'idle';
  const [plans, setPlans] = useState<Plan[]>([blankPlan(0), blankPlan(1)]);
  const [customCatalog, setCustomCatalog] = useState<CustomRack[]>([]);
  const [editing, setEditing] = useState(false);
  const [customError, setCustomError] = useState('');
  const [space, setSpace] = useState<AvailableSpace>({
    width: 180,
    depth: 50,
    height: 200,
    gap: 5,
  });
  const [projectCopied, setProjectCopied] = useState(false);
  const [m, select] = useState(0),
    [level, setLevel] = useState(0),
    [tab, setTab] = useState(0),
    [query, search] = useState('');
  const [angle, rotate] = useState(-23),
    [zoom, scale] = useState(1),
    [light, toggle] = useState(true),
    [real, show] = useState(false),
    [copied, notify] = useState(false);
  const start = useRef(0);
  const plan = plans[m],
    model = rackSpec(plan)!,
    row = plan.rows[level],
    list = packs(plan);
  const quantity = rackCount(plan);
  const selectedFit = compareRackFit(space, model);
  const fitWarning = selectedFit !== null && quantity > selectedFit.max;
  const total =
    list.reduce(
      (s, x) => s + x.quantity * Math.round(products[x.id].price * 100),
      0,
    ) / 100;
  function edit(next: Plan) {
    setPlans((old) => {
      const copy = [...old];
      copy[next.model] = next;
      return copy;
    });
    notify(false);
    setProjectCopied(false);
  }
  function change(items: number[]) {
    if (items.length <= model.slots)
      edit({...plan, rows: plan.rows.map((r, j) => (level === j ? items : r))});
  }
  useEffect(() => {
    try {
      setCustomCatalog(readCustomCatalog(localStorage.getItem(catalogKey)));
    } catch {
      /* Storage may be unavailable. */
    }
    try {
      const p = JSON.parse(decodeURIComponent(location.hash.slice(1))) as Plan;
      if (valid(p)) {
        edit(p);
        select(p.model);
      }
    } catch {
      // Invalid shared URLs leave the default plan intact.
    }
  }, []);
  function chooseCustom(spec: CustomRack) {
    if (JSON.stringify(plans[2]?.custom) !== JSON.stringify(spec))
      edit(blankPlan(2, spec));
    select(2);
    setLevel(0);
    show(false);
  }
  function saveCustom(form: HTMLFormElement) {
    const data = new FormData(form);
    const spec = {
      manufacturer: String(data.get('manufacturer') || '').trim(),
      name: String(data.get('name') || '').trim(),
      width: Number(data.get('width')),
      depth: Number(data.get('depth')),
      height: Number(data.get('height')),
      levels: Number(data.get('levels')),
      slots: Number(data.get('slots')),
      watts: Number(data.get('watts')),
      ...(String(data.get('price') || '').trim()
        ? {price: Number(data.get('price'))}
        : {}),
      ...(String(data.get('url') || '').trim()
        ? {url: String(data.get('url')).trim()}
        : {}),
    };
    if (!validCustom(spec)) {
      setCustomError('Bitte prüfe die Maße und Eingaben.');
      return;
    }
    const next = [...customCatalog, spec];
    if (next.length > 20) {
      setCustomError('Maximal 20 eigene Regale.');
      return;
    }
    setCustomCatalog(next);
    try {
      localStorage.setItem(catalogKey, JSON.stringify(next));
    } catch {
      setCustomError(
        'Lokales Speichern nicht möglich. Das Regal ist für diese Sitzung verfügbar.',
      );
    }
    chooseCustom(spec);
    setEditing(false);
  }
  function chooseFit(
    index: number,
    spec: CustomRack | undefined,
    count: number,
  ) {
    const existing = plans[index];
    const next =
      index === 2 && JSON.stringify(existing?.custom) !== JSON.stringify(spec)
        ? blankPlan(index, spec)
        : (existing ?? blankPlan(index, spec));
    edit({...next, rackCount: count});
    select(index);
    setLevel(0);
    show(false);
  }
  const projectSummary = [
    'Unverbindliche Anfrage: gewerbliches Pflanzregal-Projektleasing',
    selectedFit
      ? `Stellfläche (B × T × H): ${space.width} × ${space.depth} × ${space.height} cm; Zwischenraum ${space.gap} cm`
      : 'Stellfläche: Maße noch zu klären.',
    `${quantity} × ${model.manufacturer} ${model.name}, ${model.width} × ${model.depth} × ${model.height} cm`,
    ...list.map(
      ({id, count, quantity: q}) =>
        `${q} × ${inventory[id].title}${id >= 2 ? ` (10er-Pack; ${count} Pflanzen eingeplant)` : ''}`,
    ),
    list.length && list.every((x) => products[x.id].available)
      ? `Kaufpreis der Shop-Auswahl: ${eur(total)} zzgl. Versand`
      : 'Shop-Auswahl: Preise und Verfügbarkeit auf Anfrage prüfen.',
    ...(m === 2
      ? [
          'Eigenes Regal nicht im Shop-Warenkorb enthalten; Beschaffung auf Anfrage.',
        ]
      : []),
    'Bitte mögliche Leasingkonditionen, Laufzeit, Lieferumfang und Verfügbarkeit prüfen. Keine verbindliche Finanzierung oder Bestellung.',
  ].join('\n');
  async function copyProject() {
    try {
      await navigator.clipboard.writeText(projectSummary);
      setProjectCopied(true);
    } catch {
      setProjectCopied(false);
    }
  }
  async function share() {
    const url =
      location.href.split('#')[0] +
      '#' +
      encodeURIComponent(JSON.stringify(plan));
    try {
      await navigator.clipboard.writeText(url);
      notify(true);
    } catch {
      prompt('Planlink', url);
    }
  }
  return (
    <div className="rack">
      <h1>Dein 3D-Pflanzregal</h1>
      <div className="rk-grid">
        <section>
          <div className="rk-stage">
            {real && m < 2 ? (
              <img
                className="rk-photo"
                src={photo(m, 900)}
                alt={
                  'Barrina ' +
                  model.name +
                  ' – Produktfoto mit Beispielbepflanzung'
                }
              />
            ) : (
              <div
                className="rk-drag"
                onPointerDown={(e) => {
                  start.current = e.clientX - angle;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId))
                    rotate(e.clientX - start.current);
                }}
              >
                <div
                  className={
                    'rk-frame ' +
                    (m === 1 ? 'rk-tent ' : '') +
                    (light ? 'rk-lit' : '')
                  }
                  style={{
                    transform:
                      'rotateX(-8deg) rotateY(' +
                      angle +
                      'deg) scale3d(' +
                      [zoom, zoom, zoom].join(',') +
                      ')',
                    width:
                      model.width *
                        Math.min(2.7, 190 / model.width, 405 / model.height) +
                      'px',
                    height:
                      model.height *
                        Math.min(2.7, 190 / model.width, 405 / model.height) +
                      'px',
                  }}
                >
                  {[-1, 1].flatMap((x) =>
                    [-1, 1].map((z) => (
                      <i
                        key={x + ':' + z}
                        style={{
                          left: x < 0 ? 0 : '100%',
                          transform:
                            'translateZ(' +
                            (z *
                              model.depth *
                              Math.min(
                                2.7,
                                190 / model.width,
                                405 / model.height,
                              )) /
                              2 +
                            'px)',
                        }}
                      />
                    )),
                  )}
                  {plan.rows.map((r, j) => (
                    <div
                      key={j}
                      className={
                        'rk-row ' +
                        (j === level && tab === 1 ? 'chosen ' : '') +
                        (light && model.watts > 0 && (plan.lights?.[j] ?? true)
                          ? 'rk-level-lit'
                          : '')
                      }
                      style={{
                        bottom:
                          4 + (j * 89) / Math.max(1, model.levels - 1) + '%',
                      }}
                    >
                      <div
                        className="rk-tray"
                        style={{
                          height:
                            model.depth *
                            Math.min(
                              2.7,
                              190 / model.width,
                              405 / model.height,
                            ),
                          transform: 'translateY(50%) rotateX(90deg)',
                        }}
                      />
                      {r.map((id, k) => (
                        <div
                          key={k}
                          className="rk-pot"
                          style={{
                            transform: 'rotateY(' + -angle + 'deg)',
                            width: 95 / model.slots + '%',
                          }}
                        >
                          <img
                            draggable={false}
                            src={photo(id)}
                            alt={inventory[id].title}
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="rk-bar">
            {m < 2 && (
              <button onClick={() => show(!real)}>
                {real ? '3D-Modell' : 'Originalfoto'}
              </button>
            )}
            {(!real || m === 2) && (
              <>
                <button aria-label="Drehen" onClick={() => rotate(angle + 45)}>
                  ↻
                </button>
                <button
                  aria-label="Verkleinern"
                  onClick={() => scale(Math.max(0.65, zoom - 0.1))}
                >
                  −
                </button>
                <button
                  aria-label="Vergrößern"
                  onClick={() => scale(Math.min(1.3, zoom + 0.1))}
                >
                  +
                </button>
                <button aria-pressed={light} onClick={() => toggle(!light)}>
                  LED {light ? 'an' : 'aus'}
                </button>
              </>
            )}
          </div>
          <small>
            {real && m < 2
              ? 'Beispiel des Herstellers. Die gezeigten Pflanzen sind nicht enthalten.'
              : 'Ziehen zum Drehen. Die Fotos zeigen die Sorte, Größe und Wuchs können abweichen.'}
          </small>
        </section>
        <section>
          <div className="rk-bar">
            {['Regal', 'Pflanzen', 'Übersicht'].map((t, i) => (
              <button
                key={i}
                aria-pressed={tab === i}
                onClick={() => {
                  setTab(i);
                  show(false);
                }}
              >
                {i + 1} {t}
              </button>
            ))}
          </div>
          {tab === 0 && (
            <>
              <section
                className="rk-fit"
                aria-label="Regalgröße und Stellfläche vergleichen"
              >
                <h2>Stellfläche ausmessen und Regale vergleichen</h2>
                <p>
                  Maße der freien Stellfläche in cm angeben. Der Vergleich
                  berücksichtigt nebeneinander stehende Regale und den
                  Zwischenraum, nicht Traglast, Türöffnungen oder Pflanzenhöhe.
                </p>
                <div className="rk-custom">
                  {(
                    [
                      ['Verfügbare Länge / Breite', 'width', 20, 2000],
                      ['Verfügbare Tiefe', 'depth', 15, 500],
                      ['Verfügbare Höhe', 'height', 30, 500],
                      ['Abstand zwischen Regalen', 'gap', 0, 100],
                    ] as const
                  ).map(([label, key, min, max]) => (
                    <label key={key}>
                      {label} (cm)
                      <input
                        type="number"
                        min={min}
                        max={max}
                        step={1}
                        value={Number.isFinite(space[key]) ? space[key] : ''}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setSpace((old) => ({
                            ...old,
                            [key]: raw === '' ? NaN : Number(raw),
                          }));
                          setProjectCopied(false);
                        }}
                      />
                    </label>
                  ))}
                </div>
                {!selectedFit ? (
                  <p role="status">Bitte gültige Stellflächenmaße angeben.</p>
                ) : (
                  <div className="rk-fit-results" aria-live="polite">
                    {[...models, ...customCatalog].map((s, i) => {
                      const fit = compareRackFit(space, s)!;
                      const known = i < models.length;
                      return (
                        <article key={i} className="rk-fit-option">
                          <b>
                            {s.manufacturer} {s.name}
                          </b>
                          <p>
                            {s.width} × {s.depth} × {s.height} cm · {s.levels}{' '}
                            Ebenen
                          </p>
                          {fit.max ? (
                            <>
                              <div className="rk-fit-track" aria-hidden="true">
                                <span
                                  style={{
                                    width:
                                      100 * (fit.occupied / space.width) + '%',
                                  }}
                                />
                              </div>
                              <p>
                                {fit.max} passend · {fit.positions}{' '}
                                Planungsplätze · {fit.remaining} cm Restbreite
                              </p>
                              {known && products[i].available ? (
                                <p>
                                  {eur(products[i].price * fit.planned)} für{' '}
                                  {fit.planned} Regal(e), ohne Pflanzen und
                                  Versand.
                                </p>
                              ) : (
                                <p>
                                  {!known &&
                                  'price' in s &&
                                  typeof s.price === 'number'
                                    ? 'Ungeprüfter Richtpreis: ' +
                                      eur(s.price * fit.planned)
                                    : 'Preis / Verfügbarkeit auf Anfrage.'}
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  chooseFit(
                                    known ? i : 2,
                                    known
                                      ? undefined
                                      : customCatalog[i - models.length],
                                    fit.planned,
                                  )
                                }
                              >
                                {fit.planned} Regal(e) planen
                              </button>
                              {fit.max > MAX_RACKS_PER_PLAN && (
                                <small>
                                  Größere Mengen als individuelle
                                  Projektanfrage.
                                </small>
                              )}
                            </>
                          ) : (
                            <p>Passt nicht in diese Stellfläche.</p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
              {models.map((s, i) => (
                <button
                  className="rk-card"
                  key={i}
                  aria-pressed={m === i}
                  onClick={() => {
                    select(i);
                    show(false);
                    setLevel(0);
                    notify(false);
                  }}
                >
                  <img src={photo(i, 260)} alt="" />
                  <span>
                    <b>Barrina {s.name}</b>
                    <br />
                    {s.width} × {s.depth} × {s.height} cm
                    <br />
                    {s.levels} Ebenen · {s.watts} W LED
                    <br />
                    {products[i].price ? eur(products[i].price) : 'Preis fehlt'}
                  </span>
                </button>
              ))}
              <h2>Eigene Regale</h2>
              {customCatalog.map((spec, i) => (
                <button
                  key={i}
                  className="rk-card"
                  aria-pressed={
                    m === 2 &&
                    JSON.stringify(spec) === JSON.stringify(plan.custom)
                  }
                  onClick={() => chooseCustom(spec)}
                >
                  <span>
                    <b>
                      {spec.manufacturer} {spec.name}
                    </b>
                    <br />
                    {spec.width} × {spec.depth} × {spec.height} cm ·{' '}
                    {spec.levels} Ebenen
                  </span>
                </button>
              ))}
              <button
                aria-expanded={editing}
                onClick={() => {
                  setEditing(!editing);
                  setCustomError('');
                }}
              >
                {editing ? 'Formular schließen' : '+ Eigenes Regal'}
              </button>
              {editing && (
                <form
                  className="rk-custom"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveCustom(e.currentTarget);
                  }}
                >
                  <label>
                    Hersteller
                    <input name="manufacturer" required maxLength={80} />
                  </label>
                  <label>
                    Modell
                    <input name="name" required maxLength={80} />
                  </label>
                  {[
                    ['Breite (cm)', 'width', 90, 20, 200],
                    ['Tiefe (cm)', 'depth', 40, 15, 100],
                    ['Höhe (cm)', 'height', 160, 30, 250],
                    ['Ebenen', 'levels', 4, 1, 8],
                    ['Plätze je Ebene', 'slots', 4, 1, 8],
                    ['LED gesamt (W)', 'watts', 0, 0, 2000],
                  ].map(([label, name, value, min, max]) => (
                    <label key={name}>
                      {label}
                      <input
                        type="number"
                        name={String(name)}
                        defaultValue={Number(value)}
                        min={Number(min)}
                        max={Number(max)}
                        step={1}
                        required
                      />
                    </label>
                  ))}
                  <label>
                    Richtpreis (€)
                    <input
                      type="number"
                      name="price"
                      min="0"
                      max="100000"
                      step="0.01"
                      placeholder="Auf Anfrage"
                    />
                  </label>
                  <label>
                    Produktlink (HTTPS)
                    <input
                      type="url"
                      name="url"
                      maxLength={500}
                      placeholder="https://…"
                    />
                  </label>
                  <button className="rk-next" type="submit">
                    Regal hinzufügen
                  </button>
                </form>
              )}
              {customError && <p role="status">{customError}</p>}
              {m === 2 && (
                <p>
                  Eigenes Regal: nur Planung, kein Regalartikel im Warenkorb.
                  Eigene Katalogeinträge bleiben lokal auf diesem Gerät.
                </p>
              )}
              <label className="rk-count">
                Anzahl identischer Regale (1–{MAX_RACKS_PER_PLAN})
                <input
                  type="number"
                  min={1}
                  max={MAX_RACKS_PER_PLAN}
                  step={1}
                  value={quantity}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (
                      Number.isInteger(n) &&
                      n >= 1 &&
                      n <= MAX_RACKS_PER_PLAN
                    )
                      edit({...plan, rackCount: n});
                  }}
                />
              </label>
              <p>
                Deine Bepflanzung wird auf alle gewählten Regale übertragen.
                Pflanzen-Mengen werden je Sorte erst danach auf volle 10er-Packs
                aufgerundet.
              </p>
              {fitWarning && (
                <p role="status">
                  Die gewählte Menge überschreitet die eingegebene Stellfläche.
                </p>
              )}
              <button
                className="rk-next"
                onClick={() => {
                  setTab(1);
                  show(false);
                }}
              >
                Pflanzen auswählen →
              </button>
            </>
          )}
          {tab === 1 && (
            <>
              <h2>
                Ebene {level + 1} · {row.length} von {model.slots} Plätzen
              </h2>
              <div className="rk-bar">
                {plan.rows.map((_, j) => (
                  <button
                    key={j}
                    aria-pressed={j === level}
                    onClick={() => setLevel(j)}
                  >
                    {j + 1}
                  </button>
                ))}
              </div>
              <button
                disabled={model.watts === 0}
                aria-pressed={model.watts > 0 && (plan.lights?.[level] ?? true)}
                onClick={() =>
                  edit({
                    ...plan,
                    lights: plan.rows.map((_, j) =>
                      j === level
                        ? !(plan.lights?.[j] ?? model.watts > 0)
                        : (plan.lights?.[j] ?? model.watts > 0),
                    ),
                  })
                }
              >
                LED dieser Ebene{' '}
                {model.watts > 0 && (plan.lights?.[level] ?? true)
                  ? 'an'
                  : 'aus'}
              </button>
              {row.map((id, k) => (
                <button
                  key={k}
                  onClick={() => change(row.filter((_, j) => j !== k))}
                >
                  {inventory[id].title} ×
                </button>
              ))}
              <p>Ebene 1 ist unten. Jede Sorte wird im 10er-Pack verkauft.</p>
              <input
                type="search"
                aria-label="ALEA GARDEN durchsuchen"
                placeholder="30 Sorten durchsuchen"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <div className="rk-scroll">
                {inventory.map(
                  ({title}, i) =>
                    i >= 2 &&
                    title
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()) && (
                      <button
                        className="rk-card"
                        key={i}
                        disabled={row.length >= model.slots}
                        onClick={() => {
                          change([...row, i]);
                          show(false);
                        }}
                      >
                        <img src={photo(i, 180)} alt="" loading="lazy" />
                        <span>
                          {title}
                          <br />
                          {products[i].available
                            ? eur(products[i].price) + ' / 10 Stück'
                            : 'Zurzeit nicht bestellbar'}
                        </span>
                        <b>+</b>
                      </button>
                    ),
                )}
              </div>
              <button className="rk-next" onClick={() => setTab(2)}>
                Zur Übersicht →
              </button>
            </>
          )}
          {tab === 2 && (
            <>
              <h2>
                {quantity} × {model.manufacturer} {model.name} ·{' '}
                {quantity * plan.rows.flat().length} Pflanzen platziert
              </h2>
              {list.map(({id, count, quantity}) => (
                <Link
                  className="rk-card"
                  key={id}
                  to={'/products/' + inventory[id].handle}
                >
                  <img src={photo(id)} alt="" />
                  <span>
                    {inventory[id].title}
                    <br />
                    {id < 2
                      ? quantity + ' Regal(e)'
                      : count + ' platziert · ' + quantity + ' × 10 Stück'}
                    <br />
                    {products[id].available
                      ? eur(products[id].price * quantity)
                      : 'Bitte Verfügbarkeit prüfen'}
                  </span>
                </Link>
              ))}
              <p>
                Prüfe Topfmaß, Wuchshöhe, Lichtabstand und Traglast vor dem
                Kauf.
              </p>
              {m === 2 && (
                <p>
                  Das eigene Regal ist nicht enthalten. Nur Pflanzenpacks werden
                  bestellt.{' '}
                  {plan.custom?.price !== undefined && (
                    <>
                      Ungeprüfter Regal-Richtpreis: {eur(plan.custom.price)}
                      .{' '}
                    </>
                  )}
                  {plan.custom?.url && (
                    <a
                      href={plan.custom.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Eigenes Regal ansehen
                    </a>
                  )}
                </p>
              )}
              <p>
                {list
                  .filter((x) => x.id >= 2)
                  .reduce((sum, x) => sum + x.quantity * 10 - x.count, 0)}{' '}
                Pflanzen aus den 10er-Packs verbleiben nach der Planung.
              </p>
              {fitWarning && (
                <p role="status">
                  Hinweis: Die gewählte Regalanzahl überschreitet die
                  eingetragene Stellfläche.
                </p>
              )}
              <Form method="post">
                <input type="hidden" name="plan" value={JSON.stringify(plan)} />
                <input
                  type="hidden"
                  name="quote"
                  value={JSON.stringify(list.map((x) => products[x.id].price))}
                />
                <button
                  className="rk-next"
                  disabled={
                    busy ||
                    !list.length ||
                    list.some((x) => !products[x.id].available)
                  }
                >
                  {busy
                    ? 'Bitte warten …'
                    : list.length && list.every((x) => products[x.id].available)
                      ? eur(total) + ' · In den Warenkorb'
                      : 'Auswahl nicht verfügbar'}
                </button>
              </Form>
              {actionData?.error && <p role="alert">{actionData.error}</p>}
              <button onClick={() => void share()}>
                {copied ? 'Link kopiert' : 'Plan teilen'}
              </button>{' '}
              <button onClick={() => window.print()}>Drucken / PDF</button>
              <section
                className="rk-fit rk-project"
                aria-label="Gewerbliches Projektleasing anfragen"
              >
                <h2>Größeres Projekt? Leasing anfragen (B2B)</h2>
                <p>
                  Bestellbare Artikel können weiterhin in den Warenkorb gelegt
                  werden. Für gewerbliche Projekte prüfen wir auf Anfrage, ob
                  und zu welchen Konditionen ein Finanzierungspartner Leasing
                  anbieten kann. Keine zugesagte Finanzierung, keine
                  automatische Bestellung und keine monatliche Rate ohne
                  konkretes Angebot.
                </p>
                <label>
                  Projektübersicht zum Kopieren
                  <textarea readOnly rows={7} value={projectSummary} />
                </label>
                <button type="button" onClick={() => void copyProject()}>
                  {projectCopied
                    ? 'Projektübersicht kopiert'
                    : 'Projektübersicht kopieren'}
                </button>{' '}
                <Link to="/pages/contact">
                  Unverbindlich Leasing anfragen →
                </Link>
                <small>
                  Bitte die Projektübersicht in deine Kontaktanfrage übernehmen.
                  Eine Anfrage löst keinen Kauf aus.
                </small>
              </section>
            </>
          )}
          <p>
            <small>
              {products.filter((p) => p.synced).length} von 32 Preisen mit
              Supabase abgeglichen. DE-Preise in EUR zzgl. Versand.
            </small>
          </p>
        </section>
      </div>
      <section className="rk-print-summary">
        <h2>
          {quantity} × {model.manufacturer} {model.name} · {model.width} ×{' '}
          {model.depth} × {model.height} cm
        </h2>
        <p>
          {quantity * model.levels} Ebenen ·{' '}
          {quantity * plan.rows.flat().length} Pflanzen platziert ·{' '}
          {quantity * model.watts} W LED-Nennleistung gesamt
        </p>
        {m === 2 && (
          <p>
            Eigenes Regal, nicht im Warenkorb enthalten.{' '}
            {plan.custom?.price !== undefined
              ? 'Ungeprüfter Richtpreis: ' + eur(plan.custom.price)
              : ''}
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th>Artikel</th>
              <th>Menge</th>
              <th>Preis</th>
            </tr>
          </thead>
          <tbody>
            {list.map(({id, quantity}) => (
              <tr key={id}>
                <td>{inventory[id].title}</td>
                <td>
                  {id < 2 ? quantity + ' Regal(e)' : quantity + ' × 10 Stück'}
                </td>
                <td>
                  {products[id].available
                    ? eur(products[id].price * quantity)
                    : 'Nicht bestätigt'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          {list.length && list.every((x) => products[x.id].available)
            ? 'Summe: ' + eur(total) + ' zzgl. Versand'
            : 'Preise und Verfügbarkeit im Shop prüfen.'}
        </p>
        <p>
          Schematische Planung. Maße, Lichtabstand und Traglast vor Kauf prüfen.
        </p>
      </section>
      <details>
        <summary>Bildnachweise · ALEA GARDEN</summary>
        {inventory.slice(2).map((i) => (
          <p key={i.handle}>
            {i.title} · {i.author} · <a href={i.source}>Originalfoto</a> ·{' '}
            <a href={i.license}>{i.label || 'Lizenz'}</a>
          </p>
        ))}
      </details>
    </div>
  );
}
