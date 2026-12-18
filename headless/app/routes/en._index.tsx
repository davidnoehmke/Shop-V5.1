import {Link, useLoaderData} from 'react-router';
import type {Route} from './+types/en._index';
import {HomeLightingHighlights} from '~/components/HomeLightingHighlights';
import {LeafAtrium} from '~/components/LeafAtrium';
import {loadEntryHomepage} from '~/lib/entry-home.server';
import entryStyles from '~/styles/entry-gateway.css?url';

// Keep loader exports local to each route for React Router's client/server split.
export async function loader({context}: Route.LoaderArgs) {
  return loadEntryHomepage(context);
}
export const links: Route.LinksFunction = () => [{rel: 'stylesheet', href: entryStyles}];
export const meta: Route.MetaFunction = () => [
  {title: 'LED grow lights & plant care | LEAFerservice'},
  {name: 'description', content: 'Discover LED grow lights from VENSO, SANSI and more. Find lighting, custom substrates and practical guidance for your indoor plants at LEAFerservice.'},
];
export default function EnglishHome() {
  const {lightingProducts} = useLoaderData<typeof loader>();
  function openLeafAssistant() {
    window.dispatchEvent(new Event('leaf:assistant:open'));
  }

  return (
    <main className="leafer-home leaf-homepage">
      <section className="leaf-home-entry" aria-labelledby="leaf-home-title-en">
        <div className="leaf-home-entry__copy">
          <p className="page-eyebrow">LEAFerservice · Plant wellbeing starts with light</p>
          <h1 id="leaf-home-title-en">Make your world greener.</h1>
          <p className="leaf-home-entry__lead">
            Discover carefully selected LED grow lights for your houseplants, from a small plant corner to a large Monstera. Complete your setup with the right substrates, pots and care.
          </p>
          <div className="leaf-home-entry__actions">
            <Link className="leaf-home-entry__assistant" to="/en/collections/pflanzenbeleuchtung" prefetch="intent">Explore grow lights</Link>
            <Link to="/en/pflanzenlicht-vergleich" prefetch="intent">Compare lights</Link>
            <button type="button" onClick={openLeafAssistant}>Ask LEAF</button>
          </div>
          <p className="leaf-home-entry__trust">
            No login required · Shopify checkout · Guidance and purchasing remain separate steps
          </p>
        </div>
        <div className="leaf-home-entry__visual">
          <img
            className="leaf-home-entry__image"
            src="/brand/home-sunlite-xl.webp"
            alt="VENSO SUNLiTE XL 25 W in use above a Monstera"
            width={768}
            height={1024}
            fetchPriority="high"
          />
        </div>
      </section>

      <HomeLightingHighlights locale="en" products={lightingProducts} />

      <section className="leaf-home-substrate" aria-labelledby="leaf-substrate-title-en">
        <div className="leaf-home-substrate__intro">
          <div>
            <p className="page-eyebrow">LEAFerservice special · Substrates</p>
            <h2 id="leaf-substrate-title-en">Mix it, choose it or configure it yourself.</h2>
          </div>
          <p>
            Healthy plants need the right root environment as well as suitable light. Choose a ready mix or configure your own substrate.
          </p>
        </div>

        <div className="leaf-home-substrate__paths">
          <Link to="/en/products/leafer-substrat-konfigurator" prefetch="intent" className="leaf-home-path leaf-home-path--primary">
            <span>01 · Configurator</span>
            <strong>Build your own mix</strong>
            <p>Combine up to four components, balance them to 100% and add the recipe to cart.</p>
            <b>Open configurator →</b>
          </Link>
          <Link to="/en/substrate" prefetch="intent" className="leaf-home-path">
            <span>02 · Ready mixes</span>
            <strong>Choose a proven mix</strong>
            <p>Prepared substrate concepts for common indoor plant requirements.</p>
            <b>Explore mixes →</b>
          </Link>
          <Link to="/en/substrate#components" prefetch="intent" className="leaf-home-path">
            <span>03 · Components</span>
            <strong>Buy individual components</strong>
            <p>Build or refine your own substrate recipe from individual materials.</p>
            <b>Explore components →</b>
          </Link>
        </div>
      </section>

      <section className="leaf-home-assistant" aria-labelledby="leaf-assistant-home-title-en">
        <div>
          <p className="page-eyebrow">Second interface · LEAF</p>
          <h2 id="leaf-assistant-home-title-en">Don’t search. Ask.</h2>
          <p>
            LEAF is a direct route into knowledge, navigation and relevant storefront content.
            Text and realtime voice remain available while you move through the shop.
          </p>
        </div>
        <div className="leaf-home-assistant__examples">
          <button type="button" onClick={openLeafAssistant}>“Which substrate suits my Alocasia?”</button>
          <button type="button" onClick={openLeafAssistant}>“Which grow light fits this shelf?”</button>
          <button type="button" onClick={openLeafAssistant}>“Take me to watering for three plants.”</button>
        </div>
      </section>

      <LeafAtrium locale="en" showAtrium={false} />

      <section className="leaf-campus-shortcut" aria-labelledby="leaf-shortcut-title-en">
        <div>
          <p className="page-eyebrow">Direct route</p>
          <h2 id="leaf-shortcut-title-en">Already know what you need?</h2>
          <p>Collections, search, cart and checkout remain directly accessible at all times.</p>
        </div>
        <div className="leaf-campus-shortcut__links">
          <Link to="/en/collections/all" prefetch="intent">All products →</Link>
          <Link to="/en/search" prefetch="intent">Search products →</Link>
          <Link to="/en/products/leafer-substrat-konfigurator" prefetch="intent">Configure substrate →</Link>
        </div>
      </section>
    </main>
  );
}
