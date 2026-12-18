import {readFile, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

// Export the approved knowledge_entities.attributes->'nature_explorer_profile'
// objects from Supabase as a JSON array, in display order. Usage:
// node automation/nature-learning/project-cultivars.mjs export.json
export function renderProfiles(profiles) {
  const esc = (s) => String(s).replace(/[&<>"'{}]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
  const valid = (u, allowed) => {const uri = String(u); if(!/^https:\/\/[^/?#]+\//.test(uri)||/[\s"<>]/.test(uri)||allowed&&!allowed.test(uri)) throw new Error('Unsupported profile URL');return esc(uri);};
  if (!Array.isArray(profiles)||profiles.length<1||profiles.length>100||new Set(profiles.map(x=>x.handle)).size!==profiles.length) throw new Error('Expected 1–100 unique houseplant profiles');
  for(const x of profiles) if(!/^alea-garden-[a-z0-9-]+$/.test(x.handle)||x.product_path!==`/products/${x.handle}`||!x.care?.de?.trim()||!x.care?.en?.trim()||!x.photo?.creator||!x.photo?.license||!x.sources?.length) throw new Error('Incomplete plant profile');
  const existing = new Set(['monstera-deliciosa','alocasia-macrorrhizos','zamioculcas-zamiifolia']);
  const copy = {
    de: ['Zimmerpflanzen: Pflegeprofile','Pflege und natürliche Herkunft sind nicht dasselbe. Hier findest du Kulturformen und Arten für die Wohnung; die Fotos zeigen Referenzpflanzen, keine Liefercharge.','Referenzfoto','Originalfoto','Quellen','Art im Pflanzenatlas','Optional zum 10er-Pack'],
    en: ['Houseplants: care profiles','Indoor care and native habitats are not the same. Explore cultivated forms and species for growing indoors. Photos show reference plants, not the stock you would receive.','Reference photo','Original photo','Sources','Species in the plant atlas','Optional: view the 10-pack']
  };
  const branch = (lang) => {
    const [title,intro,photo,original,sources,atlas,offer] = copy[lang], prefix = lang === 'en' ? '/en' : '';
    const cards = profiles.map(x => {
      const ph=x.photo, refs=[...new Set([...(x.taxon_source?[x.taxon_source]:[]),...x.sources])];
      const refLinks=refs.map(url=>{let src=url.split('/')[2].replace(/^www\./,'');return `<li><a href="${valid(url)}">${esc(src)}</a></li>`;}).join('');
      return `<article class="leaf-cultivars__card" id="nature-care-${esc(x.handle)}" aria-labelledby="nature-care-title-${esc(x.handle)}">
  <figure><img src="${valid(ph.url,/^https:\/\/cdn\.shopify\.com\//)}" alt="${esc(photo+': '+x.title)}" loading="lazy" decoding="async" width="360" height="270"><figcaption>${esc(photo)}: ${esc(ph.creator)} · <a href="${valid(ph.source)}">${esc(original)}</a> · <a href="${valid(ph.license_url)}">${esc(ph.license)}</a>${ph.modified ? ' · '+esc(lang==='de'?ph.modified:'Reference reproduction; original linked.') : ''}</figcaption></figure>
  <div class="leaf-cultivars__copy"><h3 id="nature-care-title-${esc(x.handle)}">${esc(x.title)}</h3><p class="leaf-cultivars__taxon"><i translate="no">${esc(x.species)}</i>${x.cultivar?' · '+esc(x.cultivar):''}</p>
  <p>${esc(x.care[lang])}</p>
  ${existing.has(x.species_id)?`<p><a href="#nature-plant-${esc(x.species_id)}">${esc(atlas)}</a></p>`:''}
  <details><summary>${esc(sources)}</summary><ul>${refLinks}</ul></details>
  <p><a class="leaf-cultivars__offer" href="${prefix}${esc(x.product_path)}">${esc(offer)}<span class="visually-hidden">: ${esc(x.title)}</span></a></p></div>
</article>`;
    }).join('\n');
    return `<section id="NatureCultivars" class="leaf-cultivars" aria-labelledby="NatureCultivarsHeading" lang="${lang}"><header><h2 id="NatureCultivarsHeading">${esc(title)}</h2><p>${esc(intro)}</p></header><div class="leaf-cultivars__grid">${cards}</div></section>`;
  };
  return `{% comment %} Generated from the Supabase Nature Explorer care-profile projection. Refresh with automation/nature-learning/project-cultivars.mjs. {% endcomment %}\n{{ 'leaf-nature-cultivars.css' | asset_url | stylesheet_tag }}\n{% assign leaf_cultivar_language = request.locale.iso_code | slice: 0, 2 %}\n{% if leaf_cultivar_language == 'de' %}\n${branch('de')}\n{% else %}\n${branch('en')}\n{% endif %}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Pass the ordered Supabase profile export JSON path.');
  const data = JSON.parse(await readFile(process.argv[2], 'utf8'));
  await writeFile(new URL('../../snippets/leaf-nature-cultivars.liquid', import.meta.url), renderProfiles(data));
}
