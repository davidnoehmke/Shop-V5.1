import {useEffect, useRef, useState} from 'react';
import {data, Link, useLoaderData} from 'react-router';
import type {Route} from './+types/pages.nature-explorer';
import {publishedRegions, regionStations} from '~/lib/nature-explorer.server';
import type {Photo} from '~/lib/nature-explorer.server';
import {explorerUrl, isShopLearningPath} from '~/lib/nature-navigation';
import {NatureGlobe} from '~/components/NatureGlobe';
import styles from '~/styles/nature-explorer.css?url';

export const links = () => [{rel: 'stylesheet', href: styles}];

type LocalText = {de: string; en: string};
type AtlasPlant = {id: string; scientific_name: string; family: string; biome?: string; common_name: LocalText; summary: LocalText; native_range: LocalText; source_ids: string[]};
type AtlasSource = {id: string; label: string; url: string};
const knowledgeKeys = ['biomes','levels','lessons','glossary','pathways','scenarios','sources'] as const;
type KnowledgeKey = typeof knowledgeKeys[number];
type KnowledgeItem = Record<string, unknown>;
function isRecord(value: unknown): value is KnowledgeItem {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function localized(value: unknown, english: boolean): string {
  if (typeof value === 'string') return value;
  if (isRecord(value)) {
    const result = value[english ? 'en' : 'de'] ?? value[english ? 'de' : 'en'];
    return typeof result === 'string' ? result : '';
  }
  return '';
}
function itemTitle(item: KnowledgeItem, english: boolean) {
  return localized(item.title ?? item.term ?? item.label ?? item.common_name ?? item.id, english);
}

async function publishedPlants(env: Env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return null;
  try {
    const url = new URL('/rest/v1/nature_learning_public_releases', env.SUPABASE_URL);
    url.search = new URLSearchParams({select:'snapshot',order:'published_at.desc',limit:'1'}).toString();
    const response = await fetch(url, {headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY},signal:AbortSignal.timeout(4500)});
    if (!response.ok) return null;
    const payload = await response.json() as {snapshot?: {plants?: AtlasPlant[]; sources?: AtlasSource[]} & Partial<Record<KnowledgeKey, unknown>>}[];
    const snapshot = payload[0]?.snapshot;
    if (!Array.isArray(snapshot?.plants)) return null;
    return {plants:snapshot.plants.filter(p => p && typeof p.id === 'string' && typeof p.scientific_name === 'string'),sources:Array.isArray(snapshot.sources)?snapshot.sources:[], blocks: knowledgeKeys.map(key => ({key, available: Array.isArray(snapshot[key]), items: Array.isArray(snapshot[key]) ? (snapshot[key] as unknown[]).filter(isRecord) : []}))};
  } catch {return null;}
}

export async function loader({context, request}: Route.LoaderArgs) {
  const url = new URL(request.url);
  const english = url.pathname.startsWith('/en/');
  const regionId = url.searchParams.get('region');
  const stationId = url.searchParams.get('station');
  const more = url.searchParams.get('info') === '1';
  const query = (url.searchParams.get('q') ?? '').trim().slice(0, 120);
  const requestedPage = Number(url.searchParams.get('plant_page') ?? '1');
  const plantPage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const validSlug = (value: string | null) => value === null || /^[a-z0-9][a-z0-9-]{0,100}$/.test(value);
  if (!validSlug(regionId) || !validSlug(stationId) || (stationId && !regionId)) {
    throw new Response(english ? 'Stop not found' : 'Station nicht gefunden', {status: 404});
  }
  const [regions, stations, botanical] = await Promise.all([
    publishedRegions(context.env), regionId ? regionStations(context.env, regionId) : Promise.resolve([]),
    !regionId && !more ? publishedPlants(context.env) : Promise.resolve(null),
  ]).catch(() => {throw new Response(english ? 'Atlas temporarily unavailable' : 'Atlas vorübergehend nicht verfügbar', {status: 503});});
  const region = regions.find((item) => item.slug === regionId);
  const station = stations.find((item) => item.slug === stationId);
  if ((regionId && !region) || (stationId && !station)) throw new Response(english ? 'Stop not found' : 'Station nicht gefunden', {status: 404});
  return data({regions, stations, region, station, english, more, query, botanical, plantPage}, {headers: {'Cache-Control': 'no-store'}});
}

export const meta: Route.MetaFunction = ({data: page}) => {
  if (!page) return [{title: 'Nature Explorer | LEAFerservice'}];
  const {english, station, region} = page;
  const title = (english && (station?.explorer_data?.title_en || region?.title_en)) || station?.title_de || region?.title_de || 'Nature Explorer';
  const description = (english && (station?.explorer_data?.teaser_en || region?.explorer_data?.summary_en)) || station?.teaser_de || region?.summary_de ||
    (english ? 'Explore plant habitats and measured soil profiles.' : 'Erkunde Pflanzenstandorte und gemessene Bodenprofile.');
  return [{title: title + ' | LEAFerservice'}, {name: 'description', content: description}];
};

const earth: Photo = {
  path: '/nature/earth.webp', caption_de: 'Westliche Hemisphäre · Satellitenmosaik',
  caption_en: 'Western Hemisphere · satellite mosaic', credit: 'NASA / Blue Marble',
  source: 'https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/',
  license: 'NASA', license_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
};
function https(value?: string) {
  try {return value && new URL(value).protocol === 'https:' ? value : undefined;} catch {return undefined;}
}

function PlantNarration({text, english}: {text: string; english: boolean}) {
  const [available, setAvailable] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    setAvailable('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window);
    return () => { if (active.current) { active.current.onend = null; active.current.onerror = null; window.speechSynthesis.cancel(); active.current = null; } };
  }, []);
  if (!available || !text) return null;
  function toggle() {
    if (active.current) { window.speechSynthesis.cancel(); active.current = null; setSpeaking(false); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = english ? 'en-US' : 'de-DE';
    const finish = () => { if (active.current === utterance) { active.current = null; setSpeaking(false); } };
    utterance.onend = finish;
    utterance.onerror = finish;
    active.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }
  return <button type="button" onClick={toggle} aria-pressed={speaking}>{speaking ? (english ? 'Stop reading' : 'Vorlesen stoppen') : (english ? 'Read aloud' : 'Vorlesen')}</button>;
}

function KnowledgeValue({value, english, references}: {value: unknown; english: boolean; references: Map<string, {title: string; href: string}>}) {
  if (value == null) return null;
  if (typeof value === 'string') {
    const ref = references.get(value);
    return ref ? <a href={ref.href}>{ref.title}</a> : https(value) ? <a href={value}>{value}</a> : <>{value}</>;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return <>{String(value)}</>;
  if (Array.isArray(value)) return <ul>{value.map((entry, index) => <li key={index}><KnowledgeValue value={entry} english={english} references={references}/></li>)}</ul>;
  if (isRecord(value)) {
    const local = localized(value, english);
    if (local) return <>{local}</>;
    return <dl>{Object.entries(value).map(([key, entry]) => <div key={key}><dt>{key.replaceAll('_',' ')}</dt><dd><KnowledgeValue value={entry} english={english} references={references}/></dd></div>)}</dl>;
  }
  return null;
}

export default function NatureExplorer() {
  const {regions, stations, station, region, english, more, query, botanical, plantPage} = useLoaderData<typeof loader>();
  const t = (de: string, en: string) => english ? en : de;
  const link = (r?: string, s?: string, info = false) => explorerUrl(english, r, s, info);
  const normalize = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const matches = regions.filter(r => terms.every(term => normalize([r.title_de, r.title_en, r.summary_de, r.explorer_data?.summary_en].filter(Boolean).join(' ')).includes(term)));
  const plantMatches = (botanical?.plants ?? []).filter(p => terms.every(term => normalize([p.scientific_name,p.family,p.biome,p.common_name?.de,p.common_name?.en,p.native_range?.de,p.native_range?.en].filter(Boolean).join(' ')).includes(term)));
  const blockLabels: Record<KnowledgeKey, [string,string]> = {biomes:['Biome','Biomes'],levels:['Lernstufen','Learning levels'],lessons:['Lerneinheiten','Lessons'],glossary:['Glossar','Glossary'],pathways:['Lernpfade','Learning paths'],scenarios:['Szenarien','Scenarios'],sources:['Quellen','Sources']};
  const references = new Map<string, {title: string; href: string}>();
  for (const block of botanical?.blocks ?? []) for (const item of block.items) {
    if (typeof item.id === 'string') references.set(item.id, {title:itemTitle(item, english),href:link() + '#knowledge-' + block.key + '-' + encodeURIComponent(item.id)});
  }
  for (const plant of botanical?.plants ?? []) references.set(plant.id,{title:plant.scientific_name,href:link() + '?q=' + encodeURIComponent(plant.scientific_name) + '#plant-atlas'});
  const pageCount = Math.max(1, Math.ceil(plantMatches.length / 20));
  const currentPage = Math.min(plantPage, pageCount);
  const visiblePlants = plantMatches.slice((currentPage - 1) * 20, currentPage * 20);
  const pageLink = (page: number) => link() + '?' + new URLSearchParams({q:query,plant_page:String(page)}).toString() + '#plant-atlas';
  const details = station?.explorer_data ?? region?.explorer_data;
  const title = station ? (english && details?.title_en || station.title_de) :
    region ? (english && region.title_en || region.title_de) : t('Die Erde erkunden', 'Explore the Earth');
  const intro = station ? (english && details?.teaser_en || station.teaser_de) :
    region ? (english && details?.summary_en || region.summary_de) :
    t('Wähle eine Region. Entdecke, was dort wächst und wie der Boden unter den Wurzeln entsteht.',
      'Choose a region. Discover what grows there and how the soil beneath its roots forms.');
  const index = stations.findIndex((s) => s.slug === station?.slug);
  const next = region ? stations[index + 1] : undefined;
  const nextUrl = region ? (next ? link(region.slug, next.slug) : undefined) :
    regions.length === 1 ? link(regions[0].slug) : undefined;
  const backUrl = more ? link(region?.slug, station?.slug) :
    station ? (index > 0 ? link(region?.slug, stations[index - 1].slug) : link(region?.slug)) :
    region ? link() : (english ? '/en' : '/');
  const photo = region ? details?.media : earth;
  const rawSources = station?.source_citations ?? region?.source_citations;
  const sources = Array.isArray(rawSources) ? rawSources : [];
  const paths = (Array.isArray(station?.related_paths) ? station.related_paths : []).filter((path) => typeof path === 'string' && isShopLearningPath(path));
  const stepLabel = station ? t('Station', 'Stop') + ' ' + (index + 1) + ' / ' + stations.length :
    region ? t('Region', 'Region') : t('Welt', 'World');
  return (
    <article className="nature-atlas" aria-label="Nature Explorer">
      <header className="nature-atlas__bar">
        <Link to={backUrl} aria-label={t('Zurück', 'Back')}>←</Link>
        <Link to={link()}>Nature Explorer</Link>
        <Link to={english ? '/en' : '/'}>Shop ↗</Link>
      </header>
      <div id="nature-globe" className="nature-atlas__stage" key={(station?.slug ?? region?.slug ?? 'world') + String(more)}>
        {photo && /^\/nature\/[\w-]+\.webp$/.test(photo.path) && (
          <figure className={'nature-atlas__photo' + (!region ? ' nature-atlas__photo--earth' : '')}>
             {region ? <img src={photo.path} alt={english ? photo.caption_en : photo.caption_de} fetchPriority="high" /> :
              <NatureGlobe regions={regions} english={english} />}
            {region && nextUrl && !more && <Link className="nature-atlas__zoom" to={nextUrl}
              aria-label={t('Näher erkunden', 'Explore closer')}>＋</Link>}
            <figcaption>{english ? photo.caption_en : photo.caption_de}</figcaption>
          </figure>
        )}
        <section className="nature-atlas__card">
          <span className="nature-atlas__level">{stepLabel}</span>
          <h1>{title}</h1>
          <p>{more && station ? (english && details?.detail_en || station.detail_de) : intro}</p>
          {!more && details?.depth_cm && <p className="nature-atlas__metrics">
            <strong>{details.depth_cm.join('–')} cm</strong>
            {details.horizon && <span>{t('Horizont', 'Horizon')} {details.horizon}</span>}
            {typeof details.ph === 'number' && <span>pH {details.ph.toLocaleString(english ? 'en' : 'de', {minimumFractionDigits: 1})}</span>}
          </p>}
          {more && <div className="nature-atlas__refs">
            {details?.plot_id && <span>{details.plot_id} · {details.observed_on}</span>}
            {sources.filter((s, i, all) => https(s?.url) && all.findIndex((other) => other?.url === s.url) === i).map((s) => <a href={s.url} key={s.url}>{s.label || t('Fachquelle', 'Source')} ↗</a>)}
            {!region && <a href="https://commons.wikimedia.org/wiki/File:Land_ocean_ice_2048.jpg">{t('Erdtextur', 'Globe texture')} · NASA / Reto Stöckli ↗</a>}
            {photo && <span>{t('Bild', 'Image')} · <a href={https(photo.source)}>{photo.credit}</a> · <a href={https(photo.license_url)}>{photo.license}</a> · WebP</span>}
          </div>}
          {!region && !more && <form className="nature-atlas__select" action={link()} role="search">
            <label htmlFor="nature-search">{t('Wissen, Pflanzen und Regionen suchen', 'Search knowledge, plants and regions')}</label>
            <input id="nature-search" name="q" type="search" maxLength={120} defaultValue={query} />
            <button type="submit">{t('Suchen', 'Search')}</button>
          </form>}
          {!region && !more && query && <section aria-label={t('Suchergebnisse', 'Search results')}>
            <p role="status">{matches.length} {t('Regionen gefunden', 'regions found')}</p>
            <ul>{matches.map(r => <li key={r.slug}><Link to={link(r.slug)}>{english && r.title_en || r.title_de}</Link></li>)}</ul>
            {!matches.length && <p>{t('Versuche einen anderen Suchbegriff.', 'Try another search term.')}</p>}
          </section>}
          {!region && !more && <section id="plant-atlas" aria-label={t('Pflanzenatlas', 'Plant atlas')}>
            <h2>{t('Wissenschaftlicher Pflanzenatlas', 'Scientific plant atlas')}</h2>
            {!botanical ? <p>{t('Pflanzendaten vorübergehend nicht verfügbar.', 'Plant data temporarily unavailable.')}</p> : <>
              <p>{plantMatches.length} {t('Pflanzenprofile', 'plant profiles')}</p>
              {visiblePlants.map(p => <details key={p.id} id={'plant-' + p.id}>
                <summary>{p.scientific_name} · {english ? p.common_name?.en : p.common_name?.de}</summary>
                <p>{p.family} · {english ? p.native_range?.en : p.native_range?.de}</p>
                <p>{english ? p.summary?.en : p.summary?.de}</p>
                <PlantNarration key={p.id + String(english)} english={english} text={[p.scientific_name, english ? p.common_name?.en : p.common_name?.de, english ? p.native_range?.en : p.native_range?.de, english ? p.summary?.en : p.summary?.de].filter(Boolean).join('. ')} />
                {p.biome && <p>{t('Biom', 'Biome')}: <Link to={link() + '?q=' + encodeURIComponent(p.biome)}>{p.biome}</Link></p>}
                {p.family && <p><Link to={link() + '?q=' + encodeURIComponent(p.family)}>{t('Weitere Arten dieser Familie', 'Other species in this family')}</Link></p>}
                {p.biome && <p>{t('Weitere Pflanzen desselben Bioms', 'Other plants in the same biome')}: {(botanical.plants.filter(other => other.id !== p.id && other.biome === p.biome).slice(0, 5)).map(other => <span key={other.id}><Link to={link() + '?q=' + encodeURIComponent(other.scientific_name)}>{other.scientific_name}</Link>{' · '}</span>)}</p>}
                {botanical.sources.filter(s => Array.isArray(p.source_ids) && p.source_ids.includes(s.id) && https(s.url)).map(s => <p key={s.id}><a href={s.url}>{s.label}</a></p>)}
              </details>)}
              {pageCount > 1 && <nav aria-label={t('Pflanzenseiten', 'Plant pages')}>
                {currentPage > 1 && <Link to={pageLink(currentPage - 1)}>{t('Vorherige Seite', 'Previous page')}</Link>}
                <p>{t('Seite', 'Page')} {currentPage} / {pageCount}</p>
                {currentPage < pageCount && <Link to={pageLink(currentPage + 1)}>{t('Nächste Seite', 'Next page')}</Link>}
              </nav>}
            </>}
          </section>}
          {!region && !more && botanical && <section id="knowledge-library" aria-label={t('Wissensbibliothek','Knowledge library')}>
            <h2>{t('Wissensbibliothek','Knowledge library')}</h2>
            <nav aria-label={t('Wissensbereiche','Knowledge sections')}><ul><li><a href="#plant-atlas">{t('Pflanzen','Plants')} ({botanical.plants.length})</a></li>{botanical.blocks.map(block => <li key={block.key}><a href={'#knowledge-' + block.key}>{t(...blockLabels[block.key])} ({block.items.length})</a></li>)}</ul></nav>
            {botanical.blocks.map(block => {
              const filtered = block.items.filter(item => terms.every(term => normalize(JSON.stringify(item)).includes(term)));
              return <section key={block.key} id={'knowledge-' + block.key}>
                <h3>{t(...blockLabels[block.key])} ({filtered.length}/{block.items.length})</h3>
                {!block.available && <p>{t('Wissensblock nicht verfügbar.','Knowledge block unavailable.')}</p>}
                {filtered.map((item,index) => <details key={String(item.id ?? index)} id={'knowledge-' + block.key + '-' + encodeURIComponent(String(item.id ?? index))}>
                  <summary>{itemTitle(item,english) || String(index+1)}</summary>
                  {Object.entries(item).filter(([key]) => !['id','title','term','label'].includes(key)).map(([key,value]) => <div key={key}><strong>{key.replaceAll('_',' ')}</strong><KnowledgeValue value={value} english={english} references={references}/></div>)}
                  {block.key === 'scenarios' && <p><a href="#nature-globe">{t('Zum Globus','Go to globe')}</a></p>}
                </details>)}
              </section>;
            })}
          </section>}
          {!region && !more && regions.length > 1 && <form className="nature-atlas__select" action={link()}>
            <select name="region" aria-label={t('Region auswählen', 'Choose region')}>{regions.map(r => <option value={r.slug} key={r.slug}>{english && r.title_en || r.title_de}</option>)}</select>
            <button type="submit">{t('Erkunden', 'Explore')}</button>
          </form>}
          {!region && !regions.length && <p>{t('Neue Regionen erscheinen hier nach der Veröffentlichung.', 'New regions appear here when published.')}</p>}
          {!more && paths.map(path => <Link className="nature-atlas__shop" key={path} to={(english ? '/en' : '') + path}>
            {path === '/products/leafer-substrat-konfigurator' ? t('Eigene Substratmischung planen', 'Plan your substrate mix') : path.split('/').pop()?.replaceAll('-', ' ')} ↗
          </Link>)}
          <nav className="nature-atlas__actions" aria-label={t('Erkunden', 'Explore')}>
            {!more && nextUrl && <Link viewTransition className="nature-atlas__next" to={nextUrl}>{next ? (english && next.explorer_data?.title_en || next.title_de) :
              (english && regions[0]?.title_en || regions[0]?.title_de)} →</Link>}
            {!more && region && !nextUrl && <Link className="nature-atlas__next" to={link()}>{t('Zur Welt', 'World view')} →</Link>}
            <Link className="nature-atlas__info" to={link(region?.slug, station?.slug, !more)}>
              {more ? t('Zur Ansicht', 'Back to view') : t('Info & Quellen', 'Info & sources')}</Link>
          </nav>
        </section>
      </div>
    </article>
  );
}
