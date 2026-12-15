import {Link, useParams} from 'react-router';
import type {Route} from './+types/welten.$world';

type WorldDefinition = {
  eyebrow: string;
  title: string;
  intro: string;
  house: string;
  houseHref: string;
  houseText: string;
  collectionHref: string;
  collectionLabel: string;
  tone: string;
};

const WORLDS: Record<string, WorldDefinition> = {
  licht: {
    eyebrow: 'LEAF Campus · Light Studio',
    title: 'Licht verstehen, bevor du eine Lampe auswählst.',
    intro: 'Fläche, Abstand, vorhandenes Tageslicht und Pflanzentyp bestimmen den sinnvollen Einstieg. Entdecke passende Pflanzenleuchten nach Einsatzbereich und Hersteller.',
    house: 'Venso',
    houseHref: '/marken/venso',
    houseText: 'Pflanzenlicht als eigene Markeninszenierung mit technischen Daten, Anwendung und Produkten.',
    collectionHref: '/search?q=Pflanzenleuchte&type=product',
    collectionLabel: 'Pflanzenleuchten durchsuchen',
    tone: 'light',
  },
  bewaesserung: {
    eyebrow: 'LEAF Campus · Water Systems',
    title: 'Bewässerung beginnt bei der Aufgabe, nicht beim Produkt.',
    intro: 'Einzelpflanze, Urlaubsversorgung, Tropfsystem oder Feuchtekontrolle: Erst das Problem klären, dann die passende Systemwelt betreten.',
    house: 'Blumat',
    houseHref: '/marken/blumat',
    houseText: 'Das Blumat-Haus ordnet Classic, Easy, Tropf-Blumat, Digital und Zubehör nach Bewässerungsaufgabe.',
    collectionHref: '/collections/pflanzenpflege-werkzeuge',
    collectionLabel: 'Bewässerung & Pflege ansehen',
    tone: 'water',
  },
  gefaesse: {
    eyebrow: 'LEAF Campus · Plant Container Gallery',
    title: 'Gefäße als Teil des gesamten Pflanzen-Setups.',
    intro: 'Topfgröße, Wurzelraum, Drainage, Bewässerung und Raumwirkung gehören zusammen. Die Galerie führt von der Aufgabe zur passenden Form.',
    house: 'elho',
    houseHref: '/marken/elho',
    houseText: 'Das elho-Haus verbindet Gefäßdesign, Größenwahl und funktionale Bewässerungslösungen.',
    collectionHref: '/collections/pflanzgefasse',
    collectionLabel: 'Pflanzgefäße ansehen',
    tone: 'gallery',
  },
  anzucht: {
    eyebrow: 'LEAF Campus · Propagation Lab',
    title: 'Anzucht als nachvollziehbarer Prozess.',
    intro: 'Keimung, Mikroklima, Wärme und Weiterkultur werden als zusammenhängender Ablauf erklärt – statt als lose Produktliste.',
    house: 'Romberg',
    houseHref: '/marken/romberg',
    houseText: 'Das Romberg-Haus inszeniert Anzucht wie ein Labor: vom Quelltab bis zum kontrollierten Mikroklima.',
    collectionHref: '/collections/anzucht-aussaat',
    collectionLabel: 'Anzucht & Aussaat ansehen',
    tone: 'lab',
  },
};

export const meta: Route.MetaFunction = ({params}) => {
  const world = params.world ? WORLDS[params.world] : undefined;
  return [
    {title: world ? `${world.title} | LEAFerservice` : 'LEAF Campus | LEAFerservice'},
    {name: 'robots', content: 'noindex,nofollow'},
  ];
};

export default function GermanWorld() {
  const {world: slug} = useParams();
  const world = slug ? WORLDS[slug] : undefined;
  if (!world) throw new Response('Themenwelt nicht gefunden', {status: 404});

  return (
    <div className={'page-shell leaf-experience-world leaf-experience-world--' + world.tone}>
      <nav className="leaf-experience-world__breadcrumb" aria-label="Brotkrümelnavigation">
        <Link to="/">Atrium</Link> / <span>{world.house}</span>
      </nav>
      <section className="leaf-experience-world__hero">
        <p className="page-eyebrow">{world.eyebrow}</p>
        <h1>{world.title}</h1>
        <p>{world.intro}</p>
      </section>
      {slug === "licht" && <section aria-labelledby="light-use-heading" style={{marginBlock:"1.5rem"}}>
        <h2 id="light-use-heading">Welches Licht passt zu dir?</h2>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 240px),1fr))",gap:"1rem"}}>
          {["Wohnraum","Überwinterung","Anzucht","Pflanzenregale"].map((label) => <div key={label} style={{padding:"1rem",border:"1px solid currentColor",borderRadius:".75rem"}}><h3>{label}</h3><Link style={{display:"inline-flex",alignItems:"center",minHeight:44}} to={world.collectionHref}>Leuchten entdecken →</Link></div>)}
        </div>
        <h2 style={{marginTop:"2rem"}}>Unsere Lichtmarken</h2>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%, 240px),1fr))",gap:"1rem"}}>
          {[{name:"Venso",href:"/marken/venso"},{name:"NEUSIUS",href:"/search?q=Neusius&type=product"}].map(brand => <Link key={brand.name} to={brand.href} style={{display:"flex",alignItems:"center",minHeight:64,padding:"1rem",border:"1px solid currentColor",borderRadius:".75rem"}}>{brand.name} entdecken →</Link>)}
        </div>
      </section>}
      <section className="leaf-experience-world__house">
        <div>
          <p className="page-eyebrow">Markenhaus</p>
          <h2>{world.house}</h2>
          <p>{world.houseText}</p>
        </div>
        <div className="leaf-experience-world__actions">
          <Link className="leaf-experience-world__primary" to={world.houseHref} prefetch="intent">
            {world.house}-Haus betreten →
          </Link>
          <Link to={world.collectionHref} prefetch="intent">{world.collectionLabel} →</Link>
        </div>
      </section>
      <Link className="leaf-experience-world__back" to="/">← Zurück ins LEAF Atrium</Link>
    </div>
  );
}
