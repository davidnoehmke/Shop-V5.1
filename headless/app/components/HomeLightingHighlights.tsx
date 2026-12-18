import {Image, Money} from '@shopify/hydrogen';
import {Link} from 'react-router';
import type {EntryProduct} from '~/components/LeafEntryGateway';

const FLEXIA_HANDLE = 'venso-grow-light-flexia-12w-pflanzenlampe-mit-klemme';
const SUNLITE_HANDLE = 'venso-sunlite-xl-25w-led-pflanzenlampe';
const SANSI_HANDLE = 'sansi-br30-36w-led-pflanzenlampe-e27-vollspektrum';

const details = {
  [SUNLITE_HANDLE]: {de: 'Für größere Zimmerpflanzen · Teleskopstab', en: 'For larger houseplants · telescopic stake'},
  [FLEXIA_HANDLE]: {de: 'Für flexible Pflanzenplätze · Klemmleuchte', en: 'For flexible plant spaces · clip-on light'},
  [SANSI_HANDLE]: {de: 'Für passende vorhandene E27-Leuchten', en: 'For compatible existing E27 fixtures'},
};

export function HomeLightingHighlights({products, locale}: {products: EntryProduct[]; locale: 'de' | 'en'}) {
  const de = locale === 'de';
  const prefix = de ? '' : '/en';
  return (
    <section className="leaf-home-lighting" aria-labelledby="leaf-home-lighting-title">
      <header className="leaf-home-lighting__heading">
        <div>
          <p className="page-eyebrow">{de ? 'Unsere Lichtauswahl' : 'Our lighting selection'}</p>
          <h2 id="leaf-home-lighting-title">{de ? 'Passendes Licht für deine Pflanzen.' : 'The right light for your plants.'}</h2>
          <p>{de ? 'Drei verschiedene Lösungen für deinen Pflanzenplatz.' : 'Three different solutions for your plant space.'}</p>
        </div>
        <Link to={`${prefix}/collections/pflanzenbeleuchtung`} prefetch="intent">{de ? 'Alle Pflanzenlampen ansehen →' : 'Explore all grow lights →'}</Link>
      </header>
      {products.length > 0 && (
        <div className="leaf-home-lighting__grid">
          {products.map((product) => {
            const detail = details[product.handle as keyof typeof details]?.[locale];
            return (
              <article key={product.id} className="leaf-home-lighting__card">
                <Link to={`${prefix}/products/${product.handle}`} prefetch="intent">
                  {product.handle === FLEXIA_HANDLE ? (
                    <img src="/brand/home-flexia.webp" width={768} height={1024} loading="lazy" decoding="async" alt={de ? 'VENSO Flexia im Einsatz über einer Zimmerpflanze' : 'VENSO Flexia in use above a houseplant'} className="leaf-home-lighting__own-photo" />
                  ) : product.featuredImage ? (
                    <Image data={product.featuredImage} alt={product.featuredImage.altText || product.title} sizes="(min-width: 1000px) 30vw, (min-width: 680px) 45vw, 90vw" loading="lazy" />
                  ) : <div className="leaf-home-lighting__placeholder">{product.vendor}</div>}
                  <span className="leaf-home-lighting__vendor">{product.vendor}</span>
                  <h3>{product.title}</h3>
                  {detail && <p>{detail}</p>}
                  <span className="leaf-home-lighting__price"><Money data={product.priceRange.minVariantPrice} /></span>
                  <span className="leaf-home-lighting__cta">{de ? 'Produkt ansehen →' : 'View product →'}</span>
                </Link>
              </article>
            );
          })}
        </div>
      )}
      <Link to={`${prefix}/pflanzenlicht-vergleich`} prefetch="intent" className="leaf-home-lighting__advice">{de ? 'Unsicher? Pflanzenlampen vergleichen →' : 'Not sure? Compare grow lights →'}</Link>
    </section>
  );
}
