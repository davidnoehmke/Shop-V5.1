import {Link, useLoaderData} from 'react-router';
import {Image, Money} from '@shopify/hydrogen';
import type {Route} from './+types/_index';
import {HomeLightingHighlights} from '~/components/HomeLightingHighlights';
import {LeafAtrium} from '~/components/LeafAtrium';
import {loadEntryHomepage} from '~/lib/entry-home.server';
import entryStyles from '~/styles/entry-gateway.css?url';

// Keep the established home URL with descriptive search metadata.
export const meta: Route.MetaFunction = () => [
  {title: 'LED-Pflanzenlampen für Zimmerpflanzen | LEAFerservice'},
  {name: 'description', content: 'LED-Pflanzenlampen für dunkle Räume, große Monstera und Pflanzenregale. VENSO, SANSI und weitere Marken vergleichen, passende Substrate entdecken.'},
  {property: 'og:title', content: 'LED-Pflanzenlampen für Zimmerpflanzen | LEAFerservice'},
  {property: 'og:description', content: 'LED-Pflanzenlampen für dunkle Räume, große Monstera und Pflanzenregale. VENSO, SANSI und weitere Marken vergleichen, passende Substrate entdecken.'},
  {property: 'og:type', content: 'website'},
  {tagName: 'link', rel: 'canonical', href: 'https://leaferservice.com/'},
  {tagName: 'link', rel: 'alternate', hrefLang: 'de', href: 'https://leaferservice.com/'},
  {tagName: 'link', rel: 'alternate', hrefLang: 'en', href: 'https://leaferservice.com/en'},
  {tagName: 'link', rel: 'alternate', hrefLang: 'x-default', href: 'https://leaferservice.com/'},
];
export const links: Route.LinksFunction = () => [{rel: 'stylesheet', href: entryStyles}];

export async function loader({context}: Route.LoaderArgs) {
  return loadEntryHomepage(context);
}

export default function Homepage() {
  const {substrateCollection, stories, heroImage} = useLoaderData<typeof loader>();
  return <LeafEntryGateway locale="de" heroImage={heroImage} stories={stories} products={substrateCollection?.products.nodes ?? []} />;
  const {substrateCollection, lightingProducts} = useLoaderData<typeof loader>();
  const substrateProducts = substrateCollection?.products.nodes ?? [];

  function openLeafAssistant() {
    window.dispatchEvent(new Event('leaf:assistant:open'));
  }

  return (
    <main className="leafer-home leaf-homepage">
      <section className="leaf-home-entry" aria-labelledby="leaf-home-title">
        <div className="leaf-home-entry__copy">
          <p className="page-eyebrow">LEAFerservice · Pflanzenwohl beginnt mit Licht</p>
          <h1 id="leaf-home-title">LED-Pflanzenlampen für Zimmerpflanzen</h1>
          <p className="leaf-home-entry__lead">
            LED-Pflanzenlampen für dunkle Räume, Pflanzenregale und große Zimmerpflanzen wie Monstera oder Ficus. Vergleiche Leuchten nach Standort und Lichtbedarf und ergänze dein Setup mit passenden Substraten und Pflanzgefäßen.
          </p>
          <div className="leaf-home-entry__actions">
            <Link className="leaf-home-entry__assistant" to="/marken/venso" prefetch="intent">VENSO-Pflanzenlampen entdecken</Link>
            <Link to="/pflanzenlicht-vergleich" prefetch="intent">Licht vergleichen</Link>
            <button type="button" onClick={openLeafAssistant}>Frag LEAF</button>
          </div>
          <p className="leaf-home-entry__trust">
            Ohne Login nutzbar · Keine Werbe-Pop-ups · Beratung nur auf Wunsch · Shopify-Checkout
          </p>
        </div>
        <div className="leaf-home-entry__visual">
          <img
            className="leaf-home-entry__image"
            src="/brand/home-sunlite-xl.webp"
            alt="VENSO SUNLiTE XL 25 W über einer Monstera im Einsatz"
            width={768}
            height={1024}
            fetchPriority="high"
          />
        </div>
      </section>

      <aside className="leaf-quiet-advice" aria-label="Sortimentsneuheit">
        <div>
          <h2> Neu: Secret Jardin Cosmorrow</h2>
          <p>Modulare LED-Pflanzenbeleuchtung und Netzteile. Voraussichtlich ab Mitte Januar 2027 verfügbar.</p>
        </div>
        <div className="leaf-quiet-advice__actions">
          <a href="https://leaferservice.com/collections/secret-jardin">Sortiment entdecken →</a>
        </div>
      </aside>

      <HomeLightingHighlights locale="de" products={lightingProducts} />

      <section className="leaf-quiet-advice" aria-label="Pflanzenlicht- und Substrat-Ratgeber">
        <div>
          <h2>Welche Pflanzenlampe und welches Substrat passen?</h2>
          <p>Wähle Pflanzenlicht nach Tageslicht, Pflanzenhöhe und Blattfläche. Stimme das Substrat auf Pflanzenart, Topf und Gießroutine ab.</p>
        </div>
        <div className="leaf-quiet-advice__actions">
          <Link to="/blogs/leafers-nice2know-blog/pflanzenlampe-dunkler-raum-zimmerpflanzen" prefetch="intent">Pflanzenlampen für dunkle Räume →</Link>
          <Link to="/blogs/leafers-nice2know-blog/pflanzenlicht-im-winter-led-abstand-dauer" prefetch="intent">Pflanzenlicht im Winter: Dauer und Abstand →</Link>
          <Link to="/pages/anthurium-substrat" prefetch="intent">Anthurium-Substrat auswählen →</Link>
        </div>
      </section>


      <nav className="leaf-mobile-shortcuts" aria-label="Schnelleinstieg in die Produktwelten">
        <Link to="/marken/venso" prefetch="intent">VENSO-Pflanzenlampen <span aria-hidden="true">↗</span></Link>
        <Link to="/products/leafer-substrat-konfigurator" prefetch="intent">Substrat mischen <span aria-hidden="true">↗</span></Link>
        <Link to="/raumplaner-3d" prefetch="intent">Raum planen <span aria-hidden="true">↗</span></Link>
        <Link to="/search" prefetch="intent">Produkte finden <span aria-hidden="true">↗</span></Link>
      </nav>

      <section className="leaf-studio-gateway" aria-label="Interaktive Pflanzentools">
        <div>
          <p className="page-eyebrow">LEAF Studio · Werkzeuge für deine Entscheidung</p>
          <h2>Planen und vergleichen, bevor du kaufst.</h2>
          <p>Nutze die Tools kostenlos und ohne Anmeldung. Wähle passende Produkte bewusst statt auf Werbeversprechen zu vertrauen.</p>
        </div>
        <div className="leaf-studio-gateway__links">
          <Link to="/raumplaner-3d" prefetch="intent"><strong>3D-Raumplaner</strong><span>Sechs Bereiche erkunden →</span></Link>
          <Link to="/pflanzregal" prefetch="intent"><strong>3D-Pflanzregal</strong><span>Barrina mit ALEA GARDEN planen →</span></Link>
          <Link to="/pflanzenlicht-vergleich" prefetch="intent"><strong>Leuchtmittel vergleichen</strong><span>Zwei echte Produkte gegenüberstellen →</span></Link>
          <Link to="/products/leafer-substrat-konfigurator" prefetch="intent"><strong>3D-Substratkonfigurator</strong><span>Eigene 100-%-Mischung erstellen →</span></Link>
        </div>
      </section>
      <section className="leaf-home-substrate" aria-labelledby="leaf-substrate-title">
        <div className="leaf-home-substrate__intro">
          <p className="page-eyebrow">LEAFerservice Special · Substrat</p>
          <h2 id="leaf-substrate-title">Mischen, auswählen oder selbst konfigurieren.</h2>
          <p>
            Gesundes Pflanzenwachstum braucht neben passendem Licht auch einen passenden Wurzelraum. Wähle eine fertige Mischung oder konfiguriere dein eigenes Substrat.
          </p>
        </div>

        <div className="leaf-home-substrate__paths">
          <Link to="/products/leafer-substrat-konfigurator" prefetch="intent" className="leaf-home-path leaf-home-path--primary">
            <span>01 · Konfigurator</span>
            <strong>Eigenen Mix bauen</strong>
            <p>Bis zu vier Komponenten kombinieren, auf 100 % ausbalancieren und direkt in den Warenkorb legen.</p>
            <b>Konfigurator öffnen →</b>
          </Link>
          <Link to="/collections/substratwelt-pflanzsubstrate-mischungen-zusatze" prefetch="intent" className="leaf-home-path">
            <span>02 · Fertigmischungen</span>
            <strong>Bewährte Mischung wählen</strong>
            <p>Für Aroids, Tropical, Orchideen, Bonsai und weitere Anwendungen ohne eigenes Rezept.</p>
            <b>Mischungen ansehen →</b>
          </Link>
          <Link to="/collections/substratwelt-pflanzsubstrate-mischungen-zusatze#einzelbestandteile" prefetch="intent" className="leaf-home-path">
            <span>03 · Komponenten</span>
            <strong>Einzelbestandteile kaufen</strong>
            <p>Lava, Perlite, Pinienrinde, Seramis und weitere Bestandteile für eigene Rezepturen.</p>
            <b>Bestandteile ansehen →</b>
          </Link>
        </div>

        {substrateProducts.length ? (
          <div className="leaf-home-substrate__products" aria-label="Ausgewählte Substratprodukte">
            {substrateProducts.slice(0, 6).map((product) => (
              <article key={product.id}>
                <Link to={`/products/${product.handle}`} prefetch="intent">
                  {product.featuredImage ? (
                    <Image
                      data={product.featuredImage}
                      sizes="(min-width: 1000px) 16vw, (min-width: 650px) 30vw, 46vw"
                    />
                  ) : (
                    <div className="leaf-home-product-placeholder">LEAF</div>
                  )}
                  <span>{product.vendor || 'LEAFerservice'}</span>
                  <h3>{product.title}</h3>
                </Link>
                <Money data={product.priceRange.minVariantPrice} />
              </article>
            ))}
          </div>
        ) : null}
      </section>

      <section className="leaf-quiet-advice" aria-label="Freiwillige Produkthilfe">
        <div>
          <p className="page-eyebrow">Passende Produkte statt Werbedruck</p>
          <h2>Finde in Ruhe, was deine Pflanzen brauchen.</h2>
          <p>Entdecke passende Materialien im Sortiment. Wenn du Unterstützung möchtest, ist LEAF für dich da – ohne automatisch geöffnete Fenster und ohne Verkaufsdruck.</p>
        </div>
        <div className="leaf-quiet-advice__actions">
          <Link to="/collections/all" prefetch="intent">Produkte ansehen →</Link>
          <button type="button" onClick={openLeafAssistant}>Freiwillig beraten lassen</button>
        </div>
      </section>
      <section className="leaf-home-assistant" aria-labelledby="leaf-assistant-home-title">
        <div>
          <p className="page-eyebrow">Zweite Bedienebene · LEAF</p>
          <h2 id="leaf-assistant-home-title">Nicht suchen. Fragen.</h2>
          <p>
            LEAF ist nicht nur ein Chatfenster, sondern ein direkter Zugang zu Wissen, Navigation
            und passenden Shop-Inhalten. Text und Realtime-Sprache bleiben verfügbar, während du
            dich durch den Shop bewegst.
          </p>
        </div>
        <div className="leaf-home-assistant__examples">
          <button type="button" onClick={openLeafAssistant}>„Welches Substrat passt zu meiner Alocasia?“</button>
          <button type="button" onClick={openLeafAssistant}>„Welche Lampe reicht für dieses Regal?“</button>
          <button type="button" onClick={openLeafAssistant}>„Bring mich zu Bewässerung für drei Pflanzen.“</button>
        </div>
      </section>

      <LeafAtrium locale="de" showAtrium={false} />

      <section className="leaf-campus-shortcut" aria-labelledby="leaf-shortcut-title">
        <div>
          <p className="page-eyebrow">Direkter Weg</p>
          <h2 id="leaf-shortcut-title">Du weißt schon, was du brauchst?</h2>
          <p>
            Die Erlebnisstruktur ist kein Zwangspfad. Sortiment, Suche, Warenkorb und Checkout
            bleiben jederzeit direkt erreichbar.
          </p>
        </div>
        <div className="leaf-campus-shortcut__links">
          <Link to="/collections/all" prefetch="intent">Gesamtes Sortiment →</Link>
          <Link to="/search" prefetch="intent">Produkte suchen →</Link>
          <Link to="/products/leafer-substrat-konfigurator" prefetch="intent">Substrat konfigurieren →</Link>
        </div>
      </section>
      <aside aria-label="Live Labs Entwicklungstagebuch" style={{borderTop: '1px solid rgba(100,120,100,.25)',padding: '22px 0 30px',marginTop: '36px'}}>
        <div style={{display: 'flex',flexWrap: 'wrap',alignItems: 'center',justifyContent: 'space-between',gap: '14px'}}>
          <div>
            <p style={{fontSize: '11px',letterSpacing: '.13em',textTransform: 'uppercase',opacity: .7,marginBottom: '5px'}}>Live Labs · Einblicke in die Entwicklung</p>
            <p style={{fontSize: '14px',margin: 0}}>Wie ich LEAFerservice technisch weiterentwickle – transparent und Schritt für Schritt.</p>
          </div>
          <a href="https://leaferservice.com/blogs/live-labs/shopify-liquid-headless-commerce-migration-werkstattbericht" style={{fontSize: '13px',textDecoration: 'underline',textUnderlineOffset: '4px'}}>Entwicklungstagebuch lesen →</a>
        </div>
      </aside>
    </main>
  );
}
