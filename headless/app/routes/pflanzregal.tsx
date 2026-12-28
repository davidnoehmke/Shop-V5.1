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
import {models, packs, valid, type Plan} from '~/lib/rack';
import inventory from '~/lib/rack-images.json';
import css from '~/styles/rack.css?url';

export const links = () => [{rel: 'stylesheet', href: css}];
export const meta: Route.MetaFunction = () => [
  {title: '3D-Pflanzregal planen · Barrina & ALEA GARDEN | LEAFerservice'},
  {
    name: 'description',
    content:
      'Barrina CX91 oder CX83Z in 3D bepflanzen, 30 ALEA GARDEN Sorten vergleichen und Regal mit passenden 10er-Packs in den Warenkorb legen.',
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
  if (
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
const blank = (model: number): Plan => ({
  model,
  rows: Array.from({length: models[model].levels}, () => []),
});
export default function Rack() {
  const {products} = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const busy = useNavigation().state !== 'idle';
  const [plans, setPlans] = useState<Plan[]>([blank(0), blank(1)]);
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
    model = models[m],
    row = plan.rows[level],
    list = packs(plan);
  const total =
    list.reduce(
      (s, x) => s + x.quantity * Math.round(products[x.id].price * 100),
      0,
    ) / 100;
  function edit(next: Plan) {
    setPlans((old) => old.map((p, i) => (i === next.model ? next : p)));
    notify(false);
  }
  function change(items: number[]) {
    if (items.length <= model.slots)
      edit({...plan, rows: plan.rows.map((r, j) => (level === j ? items : r))});
  }
  useEffect(() => {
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
            {real ? (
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
                    (m ? 'rk-tent ' : '') +
                    (light ? 'rk-lit' : '')
                  }
                  style={{
                    transform:
                      'rotateX(-8deg) rotateY(' +
                      angle +
                      'deg) scale3d(' +
                      [zoom, zoom, zoom].join(',') +
                      ')',
                    width: model.width * 2.7 + 'px',
                  }}
                >
                  {[-1, 1].flatMap((x) =>
                    [-1, 1].map((z) => (
                      <i
                        key={x + ':' + z}
                        style={{
                          left: x < 0 ? 0 : '100%',
                          transform:
                            'translateZ(' + z * model.depth * 1.35 + 'px)',
                        }}
                      />
                    )),
                  )}
                  {plan.rows.map((r, j) => (
                    <div
                      key={j}
                      className={
                        'rk-row ' + (j === level && tab === 1 ? 'chosen' : '')
                      }
                      style={{bottom: 4 + (j * 89) / (model.levels - 1) + '%'}}
                    >
                      <div
                        className="rk-tray"
                        style={{
                          height: model.depth * 2.7,
                          transform: 'translateY(50%) rotateX(90deg)',
                        }}
                      />
                      {r.map((id, k) => (
                        <div
                          key={k}
                          className="rk-pot"
                          style={{transform: 'rotateY(' + -angle + 'deg)'}}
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
            <button onClick={() => show(!real)}>
              {real ? '3D-Modell' : 'Originalfoto'}
            </button>
            {!real && (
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
            {real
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
              {models.map((s, i) => (
                <button
                  className="rk-card"
                  key={i}
                  aria-pressed={m === i}
                  onClick={() => {
                    select(i);
                    setLevel(0);
                    notify(false);
                  }}
                >
                  <img src={photo(i, 260)} alt="" />
                  <span>
                    <b>Barrina {s.name}</b>
                    <br />
                    {s.width} × {s.depth} × 150 cm
                    <br />
                    {s.levels} Ebenen · {s.watts} W LED
                    <br />
                    {products[i].price ? eur(products[i].price) : 'Preis fehlt'}
                  </span>
                </button>
              ))}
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
                        disabled={
                          !products[i].available || row.length >= model.slots
                        }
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
                Barrina {model.name} · {plan.rows.flat().length} Pflanzen
                platziert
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
                      ? '1 Regal'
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
              <Form method="post">
                <input type="hidden" name="plan" value={JSON.stringify(plan)} />
                <input
                  type="hidden"
                  name="quote"
                  value={JSON.stringify(list.map((x) => products[x.id].price))}
                />
                <button
                  className="rk-next"
                  disabled={busy || list.some((x) => !products[x.id].available)}
                >
                  {busy
                    ? 'Bitte warten …'
                    : list.every((x) => products[x.id].available)
                      ? eur(total) + ' · In den Warenkorb'
                      : 'Auswahl nicht verfügbar'}
                </button>
              </Form>
              {actionData?.error && <p role="alert">{actionData.error}</p>}
              <button onClick={() => void share()}>
                {copied ? 'Link kopiert' : 'Plan teilen'}
              </button>{' '}
              <button onClick={() => window.print()}>Drucken</button>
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
