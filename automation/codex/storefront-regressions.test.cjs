const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');

const source = fs.readFileSync('supabase/functions/storefront-assistant/index.ts', 'utf8');
const helpers = source.slice(source.indexOf('function clean('), source.indexOf('async function contextFor('))
  + source.slice(source.indexOf('function fallbackAnswer('), source.indexOf('function outputText('));
const scope = vm.createContext({});
vm.runInContext(stripTypeScriptTypes(helpers), scope);

test('Bims question excludes generic question words and matches the ingredient', () => {
  const needles = scope.tokens('Was macht Bims im Substrat?');
  assert.deepEqual(Array.from(needles), ['bims', 'substrat']);
  const bims = scope.scoreText(['Bims – mineralischer Substratzusatz'], needles);
  const mat = scope.scoreText(['Wasserdichte Umtopfmatte für sauberes Umtopfen und Mischen'], needles);
  assert.equal(mat, 0);
  assert.ok(bims > mat);
  assert.ok(scope.scoreText(['Kräuter'], scope.tokens('Für Kräuter')) > 0);
});

test('approved knowledge answers precede a product advertisement', () => {
  assert.equal(scope.fallbackAnswer({ knowledge: [{ answer: 'Bims lockert die Mischung.' }], products: [{ canonical_title: 'Umtopfmatte', intro: 'Wasserdicht' }] }, 'de'), 'Bims lockert die Mischung.');
  assert.match(scope.fallbackAnswer({ knowledge: [], products: [] }, 'de'), /möchte ich dir nichts Falsches sagen/);
});

test('pro recipe and volume are enabled on the submitted product form', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  let Selector;
  vm.runInNewContext(liquid.split('{% javascript %}')[1].split('{% endjavascript %}')[0], {
    HTMLElement: class {}, customElements: { get() {}, define(name, value) { Selector = value; } }
  });
  const fields = Object.fromEntries(['profile', 'volume', 'recipe', 'version'].map(key => [`[data-property-${key}]`, { disabled: true, value: '' }]));
  const instance = new Selector();
  instance.querySelector = key => fields[key];
  instance.setProperty('[data-property-recipe]', 'Pinienrinde 50 % (1 L) · Bims 50 % (1 L)');
  instance.setProperty('[data-property-volume]', '2 L');
  assert.equal(fields['[data-property-recipe]'].disabled, false);
  assert.match(fields['[data-property-recipe]'].value, /Bims 50/);
  assert.equal(fields['[data-property-volume]'].value, '2 L');
  assert.match(liquid, /class: 'leafer-substrate__form js-leafer-cart-form'/);
  assert.match(fs.readFileSync('layout/theme.liquid', 'utf8'), /cart-forms\.js/);
});


test('pro mixer exposes per-component sliders and material previews', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  assert.match(liquid, /data-custom-slider-list/);
  assert.match(liquid, /data-custom-segment-slider/);
  assert.match(liquid, /component_product\.featured_image/);
  assert.match(liquid, /balanceCustomSegment\(selected, rawValue\)/);
  assert.doesNotMatch(liquid, /data-custom-share-slider/);
});


test('dedicated mixer supports bounded auto-balance and visual drag ordering', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  const parseShopifyJson = path => JSON.parse(fs.readFileSync(path, 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
  const index = parseShopifyJson('templates/index.json');
  assert.match(liquid, /leafer-substrate--home-usp/);
  assert.match(liquid, /pointerdown/);
  assert.match(liquid, /reorderCustomSegments\(dragged, clientY\)/);
  assert.match(liquid, /moveCustomSegment\(segment, direction\)/);
  assert.match(liquid, /100 - othersMax/);
  assert.match(liquid, /touch-action: none/);
  assert.match(liquid, /data-order=/);
  // Preserve the storefront's core hierarchy without binding it to a generated app section ID.
  const activeSections = index.order.filter(id => !index.sections[id].disabled);
  // Core hierarchy stays intact; the assortment shelves (NEUSIUS, Pflanzgefäße, ELHO) sit between lighting recommendations and the botanical room.
  const coreTypes = ['leaf-conversion-home', 'leaf-lighting-recommendations', 'leaf-botanical-room', 'apps', 'leaf-led-home-finder', 'home-guides'];
  const activeTypes = activeSections.map(id => index.sections[id].type);
  assert.deepEqual(activeTypes.filter(type => type !== 'leaf-home-shelf'), coreTypes);
  assert.deepEqual(activeTypes, ['leaf-conversion-home', 'leaf-lighting-recommendations', 'leaf-home-shelf', 'leaf-home-shelf', 'leaf-home-shelf', 'leaf-botanical-room', 'apps', 'leaf-led-home-finder', 'home-guides']);
  assert.equal(activeSections[0], 'leaf_conversion');
  assert.equal(activeSections[1], 'leaf_lighting_recommendations');
  assert.equal(activeSections[5], 'leaf_worlds');
  assert.equal(activeSections[7], 'leaf_led_finder');
  assert.equal(activeSections[8], 'home_guides');
  const reviews = index.sections[activeSections[6]];
  assert.ok(reviews.block_order.some(id => {
    const block = reviews.blocks[id];
    return block && block.disabled !== true && /^shopify:\/\/apps\/loox-reviews\/blocks\/loox-testimonial-carousel-section\//.test(block.type);
  }), 'the active app section must retain an enabled Loox testimonial carousel');
  assert.ok(!index.order.includes('leaf_christmas_2026'));
  assert.ok(!Object.values(index.sections).some(section => section.type === 'leaf-christmas'));
  assert.notEqual(index.sections.leaf_led_finder.disabled, true);
  assert.equal(index.sections.leaf_conversion.settings.show_hero_actions, true);
  assert.equal(index.sections.leaf_worlds.settings.compact_navigation, true);
  assert.equal(index.sections.leaf_led_finder.type, 'leaf-led-home-finder');
  const commerce = index.sections.leaf_conversion;
  assert.equal(commerce.type, 'leaf-conversion-home');
  assert.deepEqual(commerce.block_order.slice(0, 6), ['cat_lighting', 'cat_substrates', 'cat_planters', 'cat_watering', 'cat_plants', 'cat_seed']);
  assert.deepEqual(commerce.block_order.slice(6), ['prod_venso', 'prod_flexia', 'prod_alocasia', 'prod_elho', 'prod_blumat', 'prod_seed']);
  const commerceSection = fs.readFileSync('sections/leaf-conversion-home.liquid', 'utf8');
  assert.match(commerceSection, /<h1 id="LeafConversionTitle-/);
  assert.match(commerceSection, /product\.price \| money/);
  assert.match(commerceSection, /section\.settings\.heading_de/);
  assert.match(commerceSection, /pages\/pflanzenlicht-konfigurator/);
  const world = index.sections.leaf_worlds;
  assert.equal(world.type, 'leaf-botanical-room');
  assert.deepEqual(world.block_order, ['plants', 'lighting', 'planters', 'substrates', 'propagation', 'knowledge']);
  const targets = {
    plants: '/collections/zimmerpflanzen-1',
    lighting: '/pages/pflanzenlicht-konfigurator',
    planters: '/collections/pflanzgefasse',
    substrates: '/collections/substratwelt-pflanzsubstrate-mischungen-zusatze',
    propagation: '/collections/anzucht-aussaat',
    knowledge: '/blogs/leafers-nice2know-blog'
  };
  for (const [id, target] of Object.entries(targets)) {
    assert.equal(world.blocks[id].settings.landing_url, target);
    assert.equal(world.blocks[id].settings.show_hotspot, true);
  }
  assert.equal(world.settings.setup_url, '/collections/interieur-solutions');
  const landing = parseShopifyJson('templates/page.substratewelt.json');
  assert.equal(landing.sections.main.type, 'leafer-substrate-selector');
  assert.ok(landing.order.includes('main'));

});


test('pro mixer is capped at four components across UI and locale copy', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  const parseShopifyJson = path => JSON.parse(fs.readFileSync(path, 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
  const de = parseShopifyJson('locales/de.default.json');
  const en = parseShopifyJson('locales/en.json');
  const substrateWorld = fs.readFileSync('templates/page.substratewelt.json', 'utf8');
  assert.match(liquid, /data-max-components="4"/);
  assert.match(liquid, /\{% for pot_index in \(1\.\.4\) %\}/);
  assert.match(liquid, /data-customizer-count>0<\/b>\/4<\/span>/);
  assert.match(liquid, /activeCustomSegments\(\)\.length >= this\.maxCustomComponents/);
  assert.doesNotMatch(liquid, /bis zu fünf Komponenten/i);
  assert.match(de.configurator.advanced.intro, /vier Komponenten/i);
  assert.match(en.configurator.advanced.intro, /four components/i);
  assert.match(substrateWorld, /bis zu vier auswählbare Komponenten/i);
  assert.doesNotMatch(substrateWorld, /bis zu fünf auswählbare Komponenten/i);
});

test('mobile pro mixer keeps the pot above a readable vertical component list', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  const potDesktop = liquid.indexOf('.leafer-substrate--home-usp .leafer-substrate__pot-slider { width: min(100%, 250px); height: 330px; }');
  const responsive = liquid.search(/@media \(max-width: 620px\) \{\r?\n    \.leafer-substrate__advanced-summary/);
  assert.ok(potDesktop > -1 && responsive > potDesktop, 'mobile pot sizing must override the desktop homepage rule');
  const mobile = liquid.slice(responsive, liquid.indexOf('@media (max-width: 620px) and (max-height: 700px)', responsive));
  assert.match(mobile, /customizer-grid \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(mobile, /custom-options \{[^}]*display: grid; grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(mobile, /custom-option \{[^}]*min-width: 0;[^}]*width: 100%/);
  assert.doesNotMatch(mobile, /custom-options \{[^}]*overflow-x: auto/);
  assert.match(mobile, /home-usp \.leafer-substrate__pot-slider \{[^}]*height: clamp\(165px, 26svh, 220px\)/);
  assert.match(liquid, /The pot visualises loose substrate, never packaged product photography/);
});

test('layer reordering preserves shares while slider balancing stays at 100 percent', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  let Selector;
  vm.runInNewContext(liquid.split('{% javascript %}')[1].split('{% endjavascript %}')[0], {
    HTMLElement: class {},
    customElements: { get() {}, define(name, value) { Selector = value; } }
  });
  const makeSegment = (name, index, order, share, top) => ({
    hidden: false,
    dataset: {
      name,
      index: String(index),
      order: String(order),
      share: String(share),
      proMin: '0',
      proMax: '100'
    },
    getBoundingClientRect() { return { top, height: 40 }; }
  });
  const a = makeSegment('A', 0, 0, 25, 20);
  const b = makeSegment('B', 1, 1, 25, 70);
  const c = makeSegment('C', 2, 2, 25, 120);
  const d = makeSegment('D', 3, 3, 25, 170);
  const instance = new Selector();
  instance.customSegments = [a, b, c, d];
  instance.updateCustomSegmentVisuals = () => {};
  instance.updateCustomSliderValues = () => {};
  instance.updateProFeedback = () => {};
  instance.renderCustomSliders = () => {};
  instance.refreshCustomRecipe = () => {};

  instance.balanceCustomSegment(a, 40);
  assert.equal(instance.customSegments.reduce((sum, segment) => sum + Number(segment.dataset.share), 0), 100);
  const before = Object.fromEntries(instance.customSegments.map(segment => [segment.dataset.name, segment.dataset.share]));

  instance.visualCustomSegments = () => [a, b, c, d];
  instance.reorderCustomSegments(d, 5);
  const after = Object.fromEntries(instance.customSegments.map(segment => [segment.dataset.name, segment.dataset.share]));
  assert.deepEqual(after, before);
  assert.equal(d.dataset.order, '3');
  assert.match(liquid, /event\.pointerType === 'mouse'/);
  assert.match(liquid, /event\.type !== 'pointercancel'/);
  assert.match(liquid, /touch-action: none/);
});

test('SSOT component profile JSON falls back when metaobject reference is absent', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  assert.match(liquid, /component_profile_data/);
  assert.match(liquid, /component_profile_data\.min_percent/);
  assert.match(liquid, /component_profile_data\.max_percent/);
  assert.match(liquid, /component_profile_data\.aeration/);
  assert.match(liquid, /component_profile_data\.structure/);
  assert.match(liquid, /data-pro-max="{{ pro_max }}"/);
});


test('German and English locale keys stay in parity', () => {
  const parseShopifyJson = path => JSON.parse(fs.readFileSync(path, 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
  const flattenKeys = (value, prefix = '', out = []) => {
    for (const [key, child] of Object.entries(value)) {
      const next = prefix ? `${prefix}.${key}` : key;
      if (child && typeof child === 'object' && !Array.isArray(child)) flattenKeys(child, next, out);
      else out.push(next);
    }
    return out.sort();
  };
  const de = flattenKeys(parseShopifyJson('locales/de.default.json'));
  const en = flattenKeys(parseShopifyJson('locales/en.json'));
  assert.deepEqual(en, de);
});

test('English plant profiles resolve canonical recipes with nonzero litre amounts', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  let Selector;
  const node = () => ({ style: { setProperty() {} }, append() {}, replaceChildren() {}, cloneNode() { return node(); } });
  vm.runInNewContext(liquid.split('{% javascript %}')[1].split('{% endjavascript %}')[0], {
    HTMLElement: class {},
    document: { createElement: node, createDocumentFragment: node },
    customElements: { get() {}, define(name, value) { Selector = value; } }
  });
  const instance = new Selector();
  instance.dataset = { locale: 'en' };
  instance.matrix = { recipes: { 'Kräuter & Balkon': {
    percent: { Kokosfasern: 55, Perlite: 25, Wurmhumus: 20 },
    sizes_l: { '5': { Kokosfasern: 2.75, Perlite: 1.25, Wurmhumus: 1 } }
  } } };
  const nodes = Object.fromEntries(['empty', 'total', 'basis', 'version', 'notes', 'base-recipe-selection'].map(key => [`[data-recipe-${key}]`, node()]));
  instance.querySelector = selector => nodes[selector];
  instance.querySelectorAll = () => [node(), node()];
  instance.formatNumber = value => String(value);
  instance.renderNotes = () => {};
  const recipe = instance.renderRecipe('Herbs & Balcony', '5 L');
  assert.equal(recipe, 'Coconut fibre 55 % (2.75 L) · Perlite 25 % (1.25 L) · Worm castings 20 % (1 L)');
  assert.equal(nodes['[data-recipe-total]'].textContent, '100 % · 5 L');
  assert.equal(instance.recipeForProfile('Kräuter & Balkon'), instance.recipeForProfile('Herbs & Balcony'));
  assert.equal(instance.recipeForProfile('Unknown'), undefined);
  // The live English product uses Quantity, while the translated theme setting uses Volume.
  assert.match(liquid, /when 'Menge', 'Quantity', 'Volume'\s+assign volume_option_name = product_option.name/);
});

test('interior zone transitions decode translated entities before safe text output', () => {
  const liquid = fs.readFileSync('sections/leaf-interior-story.liquid', 'utf8');
  const decoder = liquid.slice(liquid.indexOf('  const entities ='), liquid.indexOf('  zones.forEach'));
  const context = vm.createContext({});
  vm.runInContext(decoder + '\nglobalThis.decode = plainText;', context);
  assert.equal(context.decode('Planter &amp; substrate'), 'Planter & substrate');
  assert.equal(context.decode('the plant&#39;s light requirement'), "the plant's light requirement");
  assert.equal(context.decode('&lt;img&gt;'), '<img>');
  assert.match(liquid, /kicker.textContent=zone.kicker/);
  assert.match(liquid, /zone.points.map\(p=>'<li>'\+esc\(p\)/);
});


test('shop assistant exposes bounded plant photo analysis while voice remains accessible', () => {
  const liquid = fs.readFileSync('snippets/leaf-shop-assistant.liquid', 'utf8');
  assert.match(liquid, /utterance\.rate = \.78/);
  assert.match(liquid, /payload\.speech/);
  assert.match(liquid, /this\.resumeVoice\(\)/);
  assert.match(liquid, /data-assistant-photo/);
  assert.match(liquid, /type="file"[^>]*image\/jpeg,image\/png,image\/webp/);
  assert.match(liquid, /files\.slice\(0, 3\)/);
  assert.match(liquid, /maxDimension = 1280/);
  assert.match(liquid, /canvas\.toDataURL\('image\/jpeg', quality\)/);
  assert.match(liquid, /dataUrl\.length <= 1400000/);
  assert.match(liquid, /data-assistant-voice/);
});


test('desktop assistant exposes hover actions and keeps the collapsed launcher away from the corner', () => {
  const liquid = fs.readFileSync('snippets/leaf-shop-assistant.liquid', 'utf8');
  assert.match(liquid, /data-assistant-action-chat/);
  assert.match(liquid, /data-assistant-action-voice/);
  assert.match(liquid, /data-assistant-action-photo/);
  assert.match(liquid, /@media \(min-width: 701px\)[\s\S]*leaf-shop-assistant:hover[\s\S]*leaf-shop-assistant__quick-actions/);
  assert.match(liquid, /right: max\(1\.5rem, env\(safe-area-inset-right\)\)/);
  assert.match(liquid, /bottom: max\(1\.5rem, env\(safe-area-inset-bottom\)\)/);
  assert.match(liquid, /leaf-shop-assistant\.is-open \.leaf-shop-assistant__quick-actions/);
});

test('voice assistant greets first, speaks slower and resumes listening after speech', () => {
  const liquid = fs.readFileSync('snippets/leaf-shop-assistant.liquid', 'utf8');
  assert.match(liquid, /data-voice-greeting=/);
  assert.match(liquid, /startVoiceConversation\(\)/);
  assert.match(liquid, /utterance\.rate = \.78/);
  assert.match(liquid, /preferredVoice\(utterance\.lang\)/);
  assert.match(liquid, /utterance\.onend[\s\S]*setTimeout\(\(\) => this\.resumeVoice\(\), 400\)/);
  assert.match(liquid, /voice: Boolean\(speakResponse\)/);
});

test('assistant locale parity includes desktop actions and a spoken greeting', () => {
  const parseShopifyJson = path => JSON.parse(fs.readFileSync(path, 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
  const de = parseShopifyJson('locales/de.default.json').shop_assistant;
  const en = parseShopifyJson('locales/en.json').shop_assistant;
  for (const key of ['actions', 'action_chat', 'action_voice', 'action_photo', 'action_advisor', 'voice_greeting']) {
    assert.equal(typeof de[key], 'string');
    assert.equal(typeof en[key], 'string');
    assert.ok(de[key].length > 0);
    assert.ok(en[key].length > 0);
  }
});

test('spoken assistant requests use conversational server instructions', () => {
  const assistant = fs.readFileSync('supabase/functions/storefront-assistant/index.ts', 'utf8');
  assert.match(assistant, /const voiceMode = body\?\.voice === true/);
  assert.match(assistant, /This is an active spoken conversation/);
  assert.match(assistant, /warm, natural and human/);
});


test('assistant product links encode verified handles and preserve the storefront locale', () => {
  assert.equal(scope.productHref('soltech-grove™-led-grow-light', 'de'), '/products/soltech-grove%E2%84%A2-led-grow-light');
  assert.equal(scope.productHref('soltech-grove™-led-grow-light', 'en'), '/en/products/soltech-grove%E2%84%A2-led-grow-light');
  assert.equal(scope.productHref('../outside', 'de'), '');
  assert.equal(scope.productHref('bad/handle', 'de'), '');
  const links = scope.productLinks([{ canonical_title: 'Soltech Grove™ LED Grow Light', handle: 'soltech-grove™-led-grow-light' }], 'en');
  assert.deepEqual(JSON.parse(JSON.stringify(links)), [{
    label: 'Soltech Grove™ LED Grow Light',
    href: '/en/products/soltech-grove%E2%84%A2-led-grow-light'
  }]);
});

test('assistant frontend accepts same-origin encoded product and sourced article links', () => {
  const liquid = fs.readFileSync('snippets/leaf-shop-assistant.liquid', 'utf8');
  assert.match(liquid, /new URL\(link\.href, location\.origin\)/);
  assert.match(liquid, /target\.origin !== location\.origin/);
  assert.match(liquid, /products.*blogs/);
  assert.match(liquid, /%\(\?:2f\|5c\|00\)/);
  assert.doesNotMatch(liquid, /\^\\\/products\\\/\[a-z0-9-\]\+\$/i);
});


test('assistant excludes products with fact-critical readiness blockers', () => {
  assert.equal(scope.hasCriticalProductBlocker([{ rule: 'identity_confirmed' }]), true);
  assert.equal(scope.hasCriticalProductBlocker([{ rule: 'supplier_confirmed' }]), true);
  assert.equal(scope.hasCriticalProductBlocker([{ rule: 'safety_reviewed' }]), true);
  assert.equal(scope.hasCriticalProductBlocker([{ rule: 'content_evidence_present' }]), true);
  assert.equal(scope.hasCriticalProductBlocker([{ rule: 'seo_title_present' }, { rule: 'media_present' }, { rule: 'inventory_sellable' }]), false);
  assert.equal(scope.hasCriticalProductBlocker([]), false);
});


test('assistant factual context requires sourced approved knowledge and sourced articles', () => {
  const assistant = fs.readFileSync('supabase/functions/storefront-assistant/index.ts', 'utf8');
  assert.match(assistant, /refs\.length > 0 && Number\(row\.factuality_score \|\| 0\) >= 0\.9/);
  assert.match(assistant, /Array\.isArray\(row\.source_citations\) && row\.source_citations\.length > 0/);
  assert.doesNotMatch(assistant, /if \(!hasImage\) return true;/);
});

test('empty custom-mix slots render safely before and after selecting components in DE/EN', () => {
  const liquid = fs.readFileSync('sections/leafer-substrate-selector.liquid', 'utf8');
  let Selector;
  vm.runInNewContext(liquid.split('{% javascript %}')[1].split('{% endjavascript %}')[0], {
    HTMLElement: class {},
    customElements: {get() {}, define(name, value) {Selector = value;}}
  });
  for (const locale of ['de', 'en']) {
    const instance = new Selector();
    instance.dataset = {locale};
    assert.equal(instance.translateIngredient(undefined), '');
    assert.equal(instance.translateIngredient(''), '');
    assert.equal(instance.translateIngredient('Perlite'), 'Perlite');
    instance.t = key => key;
    instance.formatText = (key, data) => `${data.name}: ${data.share}`;
    const slot = name => ({dataset: name ? {name, share: '25'} : {}, style: {removeProperty() {}}, setAttribute() {}});
    instance.customSegments = [slot('Perlite'), slot(), slot(), slot()];
    instance.updateCustomSegmentVisuals();
    assert.match(instance.customSegments[0].textContent, /25%/);
    assert.equal(instance.customSegments[1].textContent, '');
  }
});

test('Social Greens enterprise templates expose bilingual editable concepts and clear idea status', () => {
  const section = fs.readFileSync('sections/leaf-social-greens.liquid', 'utf8');
  const template = JSON.parse(fs.readFileSync('templates/page.social-greens.json', 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
  assert.match(section, /data-sg-filter/);
  assert.match(section, /data-sg-category/);
  assert.match(section, /Projektidee|Konzeptidee/);
  assert.match(section, /request.locale.iso_code == 'en'/);
  assert.equal(template.sections.main.type, 'leaf-social-greens');
  assert.equal(template.sections.main.block_order.length, 3);
  for (const id of template.sections.main.block_order) {
    const block = template.sections.main.blocks[id];
    assert.equal(block.type, 'project');
    assert.ok(block.settings.title_de && block.settings.title_en);
    assert.ok(block.settings.text_de && block.settings.text_en);
  }
});


test('Shopify plant-photo portal remains opt-in, secure and translated', () => {
  const schema = JSON.parse(fs.readFileSync('config/settings_schema.json', 'utf8'));
  const group = schema.find(item => item.name === 'LEAF Pflanzenfotoanalyse');
  assert.ok(group, 'Shopify theme must expose portal settings');
  const enable = group.settings.find(item => item.id === 'leaf_photo_portal_enabled');
  assert.equal(enable.type, 'checkbox');
  assert.equal(enable.default, false);
  assert.equal(group.settings.find(item => item.id === 'leaf_photo_portal_url').type, 'url');
  const snippet = fs.readFileSync('snippets/leaf-shop-assistant.liquid', 'utf8');
  assert.match(snippet, /if settings\.leaf_photo_portal_enabled and photo_portal_url != blank/);
  assert.match(snippet, /photo_portal_scheme == 'https:\/\/'/);
  assert.match(snippet, /photo_portal_href \| append: '\?lang=en'/);
  assert.match(snippet, /photo_portal_href \| append: '&lang=en'/);
  assert.match(snippet, /\{% if photo_portal_enabled %\}[\s\S]*?target="_blank" rel="noopener noreferrer"/);
  assert.match(snippet, /shop_assistant\.photo_portal_note/);
  for (const locale of ['locales/de.default.json', 'locales/en.json']) {
    const data = JSON.parse(fs.readFileSync(locale, 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
    assert.ok(data.shop_assistant.photo_portal_link);
    assert.ok(data.shop_assistant.photo_portal_note);
  }
  assert.match(snippet, /data-assistant-action-photo hidden aria-hidden="true" tabindex="-1"/);
});

test('homepage lighting recommendations resolve four specific variants without simulated sale prices', () => {
  const index = JSON.parse(fs.readFileSync('templates/index.json', 'utf8').replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
  const shelf = index.sections.leaf_lighting_recommendations;
  assert.equal(index.order[0], 'leaf_conversion');
  assert.equal(index.order[1], 'leaf_lighting_recommendations');
  assert.notEqual(shelf.disabled, true);
  assert.deepEqual(shelf.block_order, ['xl_white', 'xl_grey', 'floris', 'bloom']);
  assert.deepEqual(shelf.block_order.map(id => {
    const { product, variant_sku } = shelf.blocks[id].settings;
    return [product, variant_sku];
  }), [
    ['venso-sunlite-xl-25w-led-pflanzenlampe', 'E504199'],
    ['venso-sunlite-xl-25w-led-pflanzenlampe', 'E504 198'],
    ['neusius-floris-grow-150w-vollspektrum-pflanzenlampe', 'N1500WN'],
    ['neusius-led-bloom-20w-3500k-pflanzenleuchte', 'KB-20']
  ]);
  assert.match(shelf.blocks.xl_white.settings.image, /weiss-original/);
  assert.match(shelf.blocks.xl_grey.settings.image, /grau-original/);
  const liquid = fs.readFileSync('sections/leaf-lighting-recommendations.liquid', 'utf8');
  assert.match(liquid, /lamp\.variants \| where: 'sku', block\.settings\.variant_sku/);
  assert.match(liquid, /lamp_variant\.price \| money/);
  assert.match(liquid, /leaf-localized-url', url: lamp_variant\.url/);
  assert.match(liquid, /block\.settings\.image/);
  assert.doesNotMatch(liquid, /compare_at_price|<s>|<del>|349[.,]99|110[.,]00/);
});

 test('shop-first home keeps SEO hero, genuine product media, native purchase controls and puts advice after commerce', () => {
  const index = JSON.parse(fs.readFileSync('templates/index.json','utf8').replace(/^\/\*[\s\S]*?\*\/\s*/,''));
  const home=index.sections.leaf_conversion;
  assert.equal(home.settings.hero_image,index.sections.leaf_lighting_recommendations.blocks.xl_white.settings.image);
  assert.equal(home.settings.primary_link,'/collections/pflanzenbeleuchtung');
  assert.equal(home.settings.secondary_link,'/collections/all');
  assert.equal(home.blocks.cat_seed.settings.collection,'anzucht-aussaat');
  assert.equal(home.blocks.prod_alocasia.settings.product,'leafer-alocasia-mix');
  assert.equal(home.blocks.cat_plants.disabled,undefined);
  const source=fs.readFileSync('sections/leaf-conversion-home.liquid','utf8');
  assert.ok(source.indexOf('LeafConversionTitle-')<source.indexOf('leaf-conversion__categories'));
  assert.ok(source.indexOf('id="HomeProducts-')<source.indexOf('<nav class="leaf-conversion__service"'));
  assert.ok(source.indexOf('<nav class="leaf-conversion__service"')<source.indexOf("render 'leaf-shared-advisor'"));
  assert.ok(source.indexOf("render 'leaf-shared-advisor'")<source.indexOf('aria-labelledby="LeafHomeGuide-'));
  assert.match(source,/pages\/venso-pflanzenlampen-kaufberatung/);
  assert.match(source,/pages\/nature-explorer/);
  assert.match(source,/data-home-variant/);
 });
