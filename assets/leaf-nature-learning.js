(() => {
  'use strict';

  const LEVELS = ['discover', 'understand', 'deepen', 'research'];
  const TABS = ['learn', 'plants', 'scenarios', 'sources'];
  const VISUAL_STATES = {
    'ocean-circulation': ['active', 'weakened', 'disrupted'],
    'ecological-succession': ['maintained', 'pioneer', 'woodland', 'mosaic'],
    'ice-coast': ['ice-present', 'land-ice-loss', 'coastal-exposure'],
    'forest-water': ['intact', 'fragmented', 'degraded'],
    'soil-web': ['connected', 'disturbed', 'depleted'],
    'earth-system': ['magnetic-shield', 'ozone-and-uv', 'carbon-and-height', 'living-carbon', 'ozone-controls', 'ozone-recovery-conditions', 'ocean-carbon-uptake', 'ocean-carbonate-response'],
    'historic-aerosol': ["context","event","impact","recovery"],
    'historic-dust': ["context","event","impact","recovery"],
    'historic-tectonic': ["context","event","impact","recovery"],
    'historic-volcano': ["context","event","impact","recovery"],
    'historic-fire': ["context","event","impact","recovery"],
    'historic-tsunami': ["context","event","impact","recovery"],
    'historic-storm': ["context","event","impact","recovery"],
    'historic-reef': ["context","event","impact","recovery"],
    'historic-flood': ["context","event","impact","recovery"],
  };
  const STORAGE_KEY = 'leaf-nature-learning-v1';
  const instances = new WeakMap();
  let instanceCount = 0;
  const copy = {
    de: {
      eyebrow: 'LEAF · Offenes Naturwissen', title: 'Eine Erde. Viele Fragen. Dein Lernweg.',
      intro: 'Von der Herkunft einer Pflanze zu den Zusammenhängen ihres Lebensraums. Wähle selbst, wie tief du einsteigen möchtest.',
      free: 'Alle Inhalte frei zugänglich · ohne Anmeldung', plantsCount: 'Pflanzenprofile', lessonsCount: 'Lerneinheiten', scenariosCount: 'Szenarien',
      learn: 'Lernen', plants: 'Pflanzen', scenarios: 'Szenarien', sources: 'Quellen', tabs: 'Bereiche des Lernlabors',
      depth: 'Wie tief möchtest du einsteigen?', depthNote: 'Alle Stufen bleiben offen. Du kannst jederzeit wechseln.',
      levelHints: {discover: 'Beginne mit der Pflanze und ihrem Lebensraum.', understand: 'Folge den Mechanismen hinter den Beobachtungen.', deepen: 'Verbinde die Pflanze mit den Beziehungen ihres Ökosystems.', research: 'Formuliere eigene Fragen und prüfe Belege und Grenzen.'},
      loading: 'Die interaktiven Lernwerkzeuge werden geladen. Die veröffentlichten Texte kannst du bereits unten lesen.',
      loadingScenario: 'Das gewählte Szenario wird geladen.',
      failed: 'Die interaktive Ansicht konnte gerade nicht geladen werden. Die Texte und Quellen bleiben unten verfügbar.',
      failedScenario: 'Dieses Szenario konnte gerade nicht geladen werden. Die Übersicht bleibt unten lesbar.',
      print: 'Auswahl drucken', presentation: 'Präsentation', exitPresentation: 'Präsentation beenden',
      presentationFallback: 'Die Präsentationsansicht ist aktiv. Dieser Browser erlaubt hier kein Vollbild.',
      printBlocked: 'Das Druckfenster konnte nicht geöffnet werden. Erlaube ein neues Fenster und versuche es erneut.',
      printNote: 'Gedruckte Auswahl aus dem LEAF Nature Explorer', published: 'Veröffentlicht', release: 'Ausgabe',
      progress: 'Dein Lernfortschritt', saveProgress: 'Fortschritt auf diesem Gerät speichern',
      progressNote: 'Freiwillig und nur in diesem Browser. Keine Anmeldung, kein Upload. Ohne Speichern gilt der Fortschritt für diese Ansicht.',
      resetProgress: 'Fortschritt zurücksetzen', progressReset: 'Der lokale Lernfortschritt wurde gelöscht.',
      progressSessionReset: 'Der Fortschritt dieser Ansicht wurde zurückgesetzt. Der Browser hat das Löschen gespeicherter Daten nicht erlaubt.',
      storageUnavailable: 'Dieser Browser erlaubt kein lokales Speichern. Du kannst alle Inhalte weiter nutzen.',
      markedLessons: 'Lerneinheiten erkundet', markedPlants: 'Pflanzenprofile erkundet',
      mark: 'Als erkundet markieren', marked: 'Erkundet · Markierung entfernen',
      pathways: 'Wähle einen Lernpfad', pathwaySteps: 'Stationen im Lernpfad', lesson: 'Lerneinheit',
      readEstimate: 'Min. Lesezeit, geschätzt', before: 'Hilfreiches Vorwissen', noLock: 'Eine Empfehlung, keine Voraussetzung für den Zugang.',
      previous: 'Zurück', next: 'Weiter im Lernpfad', pathComplete: 'Alle Stationen dieses Lernpfads sind erreichbar. Erkunde auch die verknüpften Pflanzen und Szenarien.',
      relatedPlants: 'An Pflanzen weiterlernen', relatedScenarios: 'Szenarien im Lernpfad',
      searchPlants: 'Pflanzen suchen', plantPlaceholder: 'Name, Art, Familie oder Herkunft', biome: 'Lebensraum', allBiomes: 'Alle Lebensräume',
      results: 'Treffer', of: 'von', noPlants: 'Keine passende Pflanze gefunden. Ändere den Suchbegriff oder den Lebensraum.',
      selectPlant: 'Profil öffnen', selected: 'Ausgewählt', family: 'Familie', nativeRange: 'Natürliches Verbreitungsgebiet',
      biomeNote: 'Die Lebensraumgruppe ist eine Lernzuordnung und keine vollständige Verbreitungskarte.',
      adaptations: 'Anpassungen entdecken', observation: 'Deine Beobachtungsfrage', misconception: 'Genauer hingeschaut',
      compareAdd: 'Vergleichen', compareRemove: 'Aus Vergleich entfernen', compare: 'Zwei Pflanzen vergleichen',
      compareEmpty: 'Wähle bei zwei Pflanzen „Vergleichen“. Herkunft und Anpassungen werden anschließend nebeneinander sichtbar.',
      compareOne: 'Eine Pflanze ist vorgemerkt. Wähle eine zweite für den Vergleich.', compareLimit: 'Es sind bereits zwei Pflanzen ausgewählt. Entferne zuerst eine davon.',
      compareOpen: 'Vergleich ansehen', compareClear: 'Vergleich leeren', compareTrait: 'Merkmal', compareQuestion: 'Was erklärt den Unterschied?',
      compareNote: 'Ein Vergleich von Herkunft und Anpassung. Daraus folgt keine pauschale Pflege- oder Produktempfehlung.',
      quiz: 'Prüfe dein Verständnis', quizChoose: 'Wähle eine Antwort aus.', quizCheck: 'Antwort prüfen', quizCorrect: 'Das passt zur Erklärung.',
      quizTry: 'Schau noch einmal auf den Zusammenhang.', quizNote: 'Eine Lernfrage, keine Prüfung oder Zertifizierung.',
      scenarioSelect: 'Szenario auswählen', scenarioModel: 'Qualitatives Lernmodell',
      scenarioNote: 'Wähle einen Schritt und schau dir an, wie sich der Ablauf auf dem Globus verändert. Die Kartenansicht zeigt ein Lernmodell.',
      scenarioState: 'Erklärter Zustand', scenarioStates: 'Zustände des Szenarios', state: 'Zustand',
      observationKind: 'Beobachtung', projectionKind: 'Modellprojektion', hypothesisKind: 'Hypothese',
      assumptions: 'Annahmen des Szenarios', limits: 'Was dieses Modell nicht aussagt', evidence: 'Beleg und Einordnung',
      exploreQuestion: 'Weiterdenken', sourceSearch: 'Quellen und Begriffe durchsuchen', sourcePlaceholder: 'Thema, Herausgeber oder Begriff',
      sourceType: 'Art der Quelle', allSourceTypes: 'Alle Quellenarten', originalSource: 'Originalquelle öffnen', accessed: 'Geprüft am',
      sourceNote: 'Jede Erklärung verweist auf ihre Quellen. Der Geltungsbereich einer Quelle ist Teil der Einordnung.',
      noSources: 'Keine passende Quelle gefunden.', glossary: 'Begriffe verstehen', noGlossary: 'Zu dieser Suche gibt es keinen Glossareintrag.',
      sourceKinds: {'botanical-reference': 'Botanische Referenz', research: 'Forschung', 'institutional-guide': 'Fachinformation', assessment: 'Sachstandsbericht', dataset: 'Datensatz'},
      contextSources: 'Quellen zu dieser Erklärung', page: 'Seite', close: 'Schließen', saved: 'Auf diesem Gerät gespeichert.',
      narration: 'Erklärung anhören', voice: 'Stimme', rate: 'Sprechtempo', read: 'Vorlesen', pause: 'Pause', resume: 'Weiterlesen', stop: 'Stopp',
      speechReady: 'Die aktuell gewählte Erklärung wird nur auf deinen Klick vorgelesen.', speechPlaying: 'Die Erklärung wird vorgelesen.',
      speechPaused: 'Vorlesen pausiert.', speechEnded: 'Vorlesen beendet.', speechUnavailable: 'Hier ist keine passende Browserstimme verfügbar. Alle Erklärungen bleiben als Text lesbar.',
      speechError: 'Die Sprachausgabe konnte nicht fortgesetzt werden. Prüfe die Sprachstimmen deines Geräts.',
      speechNote: 'Stimmen hängen vom Gerät ab; manche verwenden einen Onlinedienst. Ein Ansichtswechsel stoppt die Wiedergabe. Vorlesen pausiert die automatische Erklärfolge.',
      playSequence: 'Erklärfolge starten', pauseSequence: 'Erklärfolge pausieren', previousState: 'Vorheriger Zustand', nextState: 'Nächster Zustand',
      sequenceNote: 'Die automatische Folge wechselt alle 12 Sekunden einen Erklärungsschritt. Dieses Lesetempo ist keine wissenschaftliche Zeitachse.',
      visualNote: 'Schematische Lernillustration. Pfeile, Flächen und Übergänge zeigen Zusammenhänge, keine gemessenen Größen oder berechnete Vorhersage.',
      globeZone: 'Auf dem Globus abspielen', globeUnavailable: 'Der Globus ist noch nicht verfügbar. Die Erklärung und ihre Quellen bleiben hier lesbar.',
      surfaceFlow: 'Oberflächenströmung', deepFlow: 'Rückströmung in der Tiefe', ocean: 'Atlantik · schematisch',
      vegetation: 'Vegetation', builtEnvironment: 'Bebaute Umgebung', coastalLand: 'Küste', landIce: 'Landeis', floatingIce: 'Schwimmendes Meereis', oceanWater: 'Meer',
      forest: 'Wald', waterCycle: 'Wasserkreislauf', soilLife: 'Bodenleben', rootSystem: 'Wurzeln', soilOrganisms: 'Bodenorganismen',
      relatedIngredients: 'Bezug zu Substratbestandteilen', ingredientsNote: 'Optionale Vertiefung zur Topfkultur. Ein Naturstandort ist kein fertiges Mischrezept.',
      nextPage: 'Weiter',
    },
    en: {
      eyebrow: 'LEAF · Open nature knowledge', title: 'One Earth. Many questions. Your learning journey.',
      intro: 'Follow a plant’s origin into the relationships within its habitat. Choose how deeply you want to explore.',
      free: 'All content freely available · no account needed', plantsCount: 'plant profiles', lessonsCount: 'lessons', scenariosCount: 'scenarios',
      learn: 'Learn', plants: 'Plants', scenarios: 'Scenarios', sources: 'Sources', tabs: 'Learning lab sections',
      depth: 'How deeply would you like to explore?', depthNote: 'Every level stays open. Switch at any time.',
      levelHints: {discover: 'Begin with the plant and its habitat.', understand: 'Follow the mechanisms behind the observations.', deepen: 'Connect the plant with relationships in its ecosystem.', research: 'Develop your own questions and examine evidence and limits.'},
      loading: 'Loading the interactive learning tools. You can already read the published material below.',
      loadingScenario: 'Loading the selected scenario.',
      failed: 'The interactive view could not be loaded just now. The text and sources remain available below.',
      failedScenario: 'This scenario could not be loaded just now. The overview remains readable below.',
      print: 'Print selection', presentation: 'Present', exitPresentation: 'Exit presentation',
      presentationFallback: 'Presentation view is active. This browser does not allow full screen here.',
      printBlocked: 'The print window could not open. Allow a new window, then try again.',
      printNote: 'Selected material from the LEAF Nature Explorer', published: 'Published', release: 'Release',
      progress: 'Your learning progress', saveProgress: 'Save progress on this device',
      progressNote: 'Optional and only in this browser. No account or upload. Without saving, progress lasts for this view.',
      resetProgress: 'Reset progress', progressReset: 'Your local learning progress has been cleared.',
      progressSessionReset: 'Progress in this view has been reset. The browser did not allow saved data to be removed.',
      storageUnavailable: 'This browser does not allow local storage. All learning content remains available.',
      markedLessons: 'lessons explored', markedPlants: 'plant profiles explored',
      mark: 'Mark as explored', marked: 'Explored · remove mark',
      pathways: 'Choose a learning path', pathwaySteps: 'Stops in this learning path', lesson: 'Lesson',
      readEstimate: 'min estimated reading time', before: 'Helpful background', noLock: 'A recommendation, not an access requirement.',
      previous: 'Previous', next: 'Continue the learning path', pathComplete: 'Every stop in this learning path is open. Explore the connected plants and scenarios as well.',
      relatedPlants: 'Continue with plants', relatedScenarios: 'Scenarios in this learning path',
      searchPlants: 'Find plants', plantPlaceholder: 'Name, species, family or origin', biome: 'Habitat', allBiomes: 'All habitats',
      results: 'results', of: 'of', noPlants: 'No matching plants. Try another search term or habitat.',
      selectPlant: 'Open profile', selected: 'Selected', family: 'Family', nativeRange: 'Native distribution',
      biomeNote: 'The habitat category is a learning association, not a complete distribution map.',
      adaptations: 'Explore adaptations', observation: 'Your observation question', misconception: 'A closer look',
      compareAdd: 'Compare', compareRemove: 'Remove from comparison', compare: 'Compare two plants',
      compareEmpty: 'Choose “Compare” on two plants to explore their origins and adaptations side by side.',
      compareOne: 'One plant is selected. Choose a second for your comparison.', compareLimit: 'Two plants are already selected. Remove one before adding another.',
      compareOpen: 'View comparison', compareClear: 'Clear comparison', compareTrait: 'Feature', compareQuestion: 'What explains the difference?',
      compareNote: 'A comparison of origins and adaptations. It is not a universal care or product recommendation.',
      quiz: 'Check your understanding', quizChoose: 'Choose an answer.', quizCheck: 'Check answer', quizCorrect: 'That fits the explanation.',
      quizTry: 'Take another look at the relationship.', quizNote: 'A learning question, not an exam or certification.',
      scenarioSelect: 'Choose a scenario', scenarioModel: 'Qualitative teaching model',
      scenarioNote: 'Choose a step and see how the process changes on the globe. The map shows a teaching model.',
      scenarioState: 'Explained state', scenarioStates: 'Scenario states', state: 'State',
      observationKind: 'Observation', projectionKind: 'Model projection', hypothesisKind: 'Hypothesis',
      assumptions: 'Scenario assumptions', limits: 'What this model does not tell us', evidence: 'Evidence and context',
      exploreQuestion: 'Think further', sourceSearch: 'Search sources and terms', sourcePlaceholder: 'Topic, publisher or term',
      sourceType: 'Source type', allSourceTypes: 'All source types', originalSource: 'Open original source', accessed: 'Checked on',
      sourceNote: 'Each explanation links to its sources. A source’s scope is part of the context.',
      noSources: 'No matching sources found.', glossary: 'Understand the terms', noGlossary: 'No glossary terms match this search.',
      sourceKinds: {'botanical-reference': 'Botanical reference', research: 'Research', 'institutional-guide': 'Institutional guide', assessment: 'Assessment', dataset: 'Dataset'},
      contextSources: 'Sources for this explanation', page: 'Page', close: 'Close', saved: 'Saved on this device.',
      narration: 'Listen to the explanation', voice: 'Voice', rate: 'Speaking rate', read: 'Read aloud', pause: 'Pause', resume: 'Resume', stop: 'Stop',
      speechReady: 'The current explanation is read aloud only when you choose to start it.', speechPlaying: 'Reading the explanation aloud.',
      speechPaused: 'Reading paused.', speechEnded: 'Reading finished.', speechUnavailable: 'No matching browser voice is available here. Every explanation remains readable as text.',
      speechError: 'Speech playback could not continue. Check the voices installed on your device.',
      speechNote: 'Voices depend on your device; some use an online service. Changing views stops playback. Reading aloud pauses the automatic explanation sequence.',
      playSequence: 'Play explanation sequence', pauseSequence: 'Pause explanation sequence', previousState: 'Previous state', nextState: 'Next state',
      sequenceNote: 'The automatic sequence changes explanation steps every 12 seconds. This reading pace is not a scientific timeline.',
      visualNote: 'Schematic teaching illustration. Arrows, areas and transitions explain relationships, not measured quantities or calculated predictions.',
      globeZone: 'Show on the globe', globeUnavailable: 'The globe is not available yet. The explanation and sources remain readable here.',
      surfaceFlow: 'Surface current', deepFlow: 'Deep return flow', ocean: 'Atlantic · schematic',
      vegetation: 'Vegetation', builtEnvironment: 'Built environment', coastalLand: 'Coast', landIce: 'Land ice', floatingIce: 'Floating sea ice', oceanWater: 'Ocean',
      forest: 'Forest', waterCycle: 'Water cycle', soilLife: 'Soil life', rootSystem: 'Roots', soilOrganisms: 'Soil organisms',
      relatedIngredients: 'Connections to substrate ingredients', ingredientsNote: 'Optional further reading about container growing. A natural habitat is not a ready-made potting recipe.',
      nextPage: 'Next',
    },
  };

  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const bilingual = value => record(value) && text(value.de) && text(value.en);
  const slug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,100}$/.test(value);
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  function safeURL(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
    } catch { return null; }
  }
  function requireCondition(condition) { if (!condition) throw new Error('Invalid learning publication'); }
  function validateScenario(item, plants, sources) {
    const refs = ids => Array.isArray(ids) && ids.length > 0 && ids.every(id => sources.has(id));
    const links = (ids, set) => Array.isArray(ids) && ids.every(id => set.has(id));
    requireCondition(record(item) && slug(item.id) && bilingual(item.title) && bilingual(item.summary) && item.model_kind === 'qualitative-teaching-scenario' && Object.hasOwn(VISUAL_STATES, item.visual) &&
      Array.isArray(item.assumptions) && item.assumptions.length > 0 && item.assumptions.every(bilingual) &&
      Array.isArray(item.limits) && item.limits.length > 0 && item.limits.every(bilingual) && refs(item.source_ids) &&
      Array.isArray(item.variants) && item.variants.length >= 2 && new Set(item.variants.map(variant => variant.id)).size === item.variants.length &&
      item.variants.every(variant => record(variant) && slug(variant.id) && bilingual(variant.label) && bilingual(variant.description) &&
        VISUAL_STATES[item.visual].includes(variant.visual_state) && bilingual(variant.narration) && record(variant.zone) && bilingual(variant.zone.label) &&
        Number.isFinite(variant.zone.lat) && Math.abs(variant.zone.lat) <= 90 && Number.isFinite(variant.zone.lon) && Math.abs(variant.zone.lon) <= 180 &&
        Number.isFinite(variant.zone.zoom) && variant.zone.zoom >= 1 && variant.zone.zoom <= 3 &&
        ['observation', 'model-projection', 'hypothesis'].includes(variant.evidence_kind) && bilingual(variant.question) &&
        links(variant.plant_ids, plants) && Array.isArray(variant.changes) && variant.changes.length > 0 &&
        variant.changes.every(change => record(change) && bilingual(change.label) && bilingual(change.text) && bilingual(change.evidence) && refs(change.source_ids))));
    return item;
  }
  function validatePack(pack, options = {}) {
    requireCondition(record(pack) && pack.schema_version === 1 && text(pack.release_id) && text(pack.published_at));
    for (const key of ['levels', 'biomes', 'sources', 'plants', 'lessons', 'scenarios', 'pathways', 'glossary']) {
      requireCondition(Array.isArray(pack[key]) && pack[key].length <= 2000);
      requireCondition(pack[key].every(item => record(item) && slug(item.id)));
      requireCondition(new Set(pack[key].map(item => item.id)).size === pack[key].length);
    }
    requireCondition(pack.plants.length >= 50 && pack.lessons.length > 0 && pack.pathways.length > 0 && pack.scenarios.length >= 2);
    const sources = new Set(pack.sources.map(item => item.id));
    const plants = new Set(pack.plants.map(item => item.id));
    const lessons = new Set(pack.lessons.map(item => item.id));
    const scenarios = new Set(pack.scenarios.map(item => item.id));
    const biomes = new Set(pack.biomes.map(item => item.id));
    const refs = ids => Array.isArray(ids) && ids.length > 0 && ids.every(id => sources.has(id));
    const links = (ids, set) => Array.isArray(ids) && ids.every(id => set.has(id));
    const levels = entries => Array.isArray(entries) && entries.length === 4 && LEVELS.every(id => entries.some(entry =>
      record(entry) && entry.id === id && bilingual(entry.title) && bilingual(entry.text) && refs(entry.source_ids)));
    const quiz = value => record(value) && bilingual(value.question) && Array.isArray(value.options) && value.options.length === 3 &&
      value.options.every(bilingual) && Number.isInteger(value.correct_index) && value.correct_index >= 0 && value.correct_index < 3 && bilingual(value.explanation);
    requireCondition(pack.levels.length === 4 && LEVELS.every(levelID => pack.levels.some(level => level.id === levelID && bilingual(level.title))));
    requireCondition(pack.biomes.every(item => bilingual(item.title)));
    requireCondition(pack.sources.every(item => text(item.label) && text(item.publisher) && safeURL(item.url) &&
      Object.hasOwn(copy.en.sourceKinds, item.kind) && text(item.accessed) && bilingual(item.note)));
    requireCondition(new Set(pack.plants.map(item => normalize(item.scientific_name))).size === pack.plants.length);
    requireCondition(pack.plants.every(item => text(item.scientific_name) && text(item.family) && bilingual(item.common_name) &&
      biomes.has(item.biome) && bilingual(item.native_range) && bilingual(item.summary) && bilingual(item.observation) &&
      bilingual(item.misconception) && Array.isArray(item.adaptations) && item.adaptations.length > 0 && item.adaptations.every(bilingual) &&
      levels(item.levels) && quiz(item.quiz) && refs(item.source_ids)));
    requireCondition(pack.lessons.every(item => bilingual(item.title) && bilingual(item.summary) && Number.isFinite(item.estimated_minutes) &&
      item.estimated_minutes > 0 && levels(item.levels) && quiz(item.quiz) && links(item.plant_ids, plants) &&
      links(item.prerequisite_ids, lessons) && refs(item.source_ids)));
    if (options.scenarioIndexOnly) {
      requireCondition(pack.scenarios.every(item => bilingual(item.title) && bilingual(item.summary) && item.model_kind === 'qualitative-teaching-scenario' && Object.hasOwn(VISUAL_STATES, item.visual)));
    } else {
      pack.scenarios.forEach(item => validateScenario(item, plants, sources));
    }
    requireCondition(pack.pathways.every(item => bilingual(item.title) && bilingual(item.summary) && links(item.lesson_ids, lessons) &&
      item.lesson_ids.length > 0 && links(item.plant_ids, plants) && links(item.scenario_ids, scenarios)));
    requireCondition(pack.glossary.every(item => bilingual(item.term) && bilingual(item.definition) && refs(item.source_ids)));
    return pack;
  }

  function element(tag, attributes = {}, children = []) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
      if (value === undefined || value === null || value === false) continue;
      if (name === 'class') node.className = value;
      else if (name === 'text') node.textContent = value;
      else if (name === 'hidden') node.hidden = true;
      else if (name === 'checked') node.checked = true;
      else if (name === 'disabled') node.disabled = true;
      else node.setAttribute(name, String(value));
    }
    for (const child of Array.isArray(children) ? children : [children]) {
      if (child !== null && child !== undefined) node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
  }
  function button(label, action, className = 'nature-learning__button', attributes = {}) {
    const node = element('button', {type: 'button', class: className, ...attributes}, label);
    node.addEventListener('click', action);
    return node;
  }
  function paragraphs(value, className) {
    const fragment = document.createDocumentFragment();
    for (const part of String(value).split(/\n\s*\n/).filter(Boolean)) fragment.append(element('p', {class: className}, part));
    return fragment;
  }
  function buildLearningApp(root, pack, hydrateScenario) {
    const language = root.dataset.language?.toLowerCase().startsWith('en') ? 'en' : 'de';
    const ui = copy[language];
    const local = value => value?.[language] || '';
    const prefix = 'NatureLearning-' + (++instanceCount);
    let uid = 0;
    const id = name => prefix + '-' + name + '-' + (++uid);
    const maps = Object.fromEntries(['plants', 'lessons', 'scenarios', 'sources', 'biomes', 'pathways'].map(key => [key, new Map(pack[key].map(item => [item.id, item]))]));
    const completedIDs = new Set([...pack.lessons.map(item => 'lesson:' + item.id), ...pack.plants.map(item => 'plant:' + item.id)]);
    const state = {
      tab: 'learn', level: 'discover', pathway: pack.pathways[0].id, lesson: pack.pathways[0].lesson_ids[0],
      plant: pack.plants[0].id, scenario: pack.scenarios[0].id, variant: 0, query: '', biome: 'all', page: 0,
      compare: [], completed: new Set(), save: false, sourceQuery: '', sourceKind: 'all', presentation: false,
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (record(saved) && saved.version === 1 && saved.save === true && Array.isArray(saved.completed)) {
        state.save = true;
        state.completed = new Set(saved.completed.slice(0, 1000).filter(value => completedIDs.has(value)));
        if (LEVELS.includes(saved.level)) state.level = saved.level;
      }
    } catch { state.save = false; }
    const app = element('div', {class: 'nature-learning__workspace', lang: language});
    const notice = element('p', {class: 'nature-learning__notice', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', hidden: true});
    let printTarget = null;
    let printTitle = '';
    let quizNumber = 0;
    let cleanup = () => {};
    let viewCleanup = () => {};
    let pauseSequence = () => {};
    let narrationText = '';
    let learningRevision = 0;
    const announce = message => { notice.hidden = !message; notice.textContent = message || ''; };
    const focusContent = target => {
      if (!target) return;
      target.focus({preventScroll: true});
      target.scrollIntoView({block: 'nearest', behavior: 'auto'});
    };
    const synth = window.speechSynthesis;
    const canSpeak = Boolean(synth && 'SpeechSynthesisUtterance' in window);
    let speechState = 'idle';
    let speechSession = 0;
    let utterance = null;
    let voiceURI = '';
    let speechRate = 1;
    const speechStatus = element('p', {class: 'nature-learning__hint', role: 'status', 'aria-live': 'polite'}, canSpeak ? ui.speechReady : ui.speechUnavailable);
    const voiceSelect = element('select', {id: id('voice'), disabled: !canSpeak});
    const rateSelect = element('select', {id: id('rate'), disabled: !canSpeak});
    [0.8, 1, 1.15, 1.3].forEach(value => rateSelect.append(element('option', {value}, String(value) + '×'))); rateSelect.value = '1';
    const speakButton = button(ui.read, () => readExplanation(), 'nature-learning__button', {disabled: !canSpeak});
    const pauseSpeechButton = button(ui.pause, () => {
      if (speechState === 'speaking') { synth.pause(); speechState = 'paused'; refreshSpeech(ui.speechPaused); }
    }, 'nature-learning__button nature-learning__button--quiet', {disabled: true});
    const stopSpeechButton = button(ui.stop, () => stopSpeech(), 'nature-learning__button nature-learning__button--quiet', {disabled: true});
    function matchingVoices() {
      try { return canSpeak ? synth.getVoices().filter(voice => voice.lang.toLowerCase().startsWith(language)) : []; }
      catch { return []; }
    }
    function refreshSpeech(message) {
      const available = canSpeak;
      speakButton.disabled = !available || speechState === 'speaking';
      speakButton.textContent = speechState === 'paused' ? ui.resume : ui.read;
      pauseSpeechButton.disabled = speechState !== 'speaking';
      stopSpeechButton.disabled = speechState === 'idle';
      voiceSelect.disabled = !matchingVoices().length;
      if (message) speechStatus.textContent = message;
      else if (!available) speechStatus.textContent = ui.speechUnavailable;
    }
    function updateVoices() {
      const voices = matchingVoices();
      voiceSelect.replaceChildren();
      voices.forEach(voice => voiceSelect.append(element('option', {value: voice.voiceURI}, voice.name + ' · ' + voice.lang)));
      if (!voices.some(voice => voice.voiceURI === voiceURI)) voiceURI = voices.find(voice => voice.localService)?.voiceURI || voices[0]?.voiceURI || '';
      voiceSelect.value = voiceURI;
      refreshSpeech(voices.length && speechState === 'idle' ? ui.speechReady : undefined);
    }
    function stopSpeech(announceStop = true) {
      const wasActive = speechState !== 'idle';
      speechSession++;
      if (utterance) { utterance.onend = null; utterance.onerror = null; utterance.onstart = null; utterance = null; if (canSpeak) synth.cancel(); }
      speechState = 'idle';
      refreshSpeech(announceStop || wasActive ? ui.speechReady : undefined);
    }
    function readExplanation() {
      updateVoices();
      if (!canSpeak || !narrationText) { refreshSpeech(ui.speechUnavailable); return; }
      pauseSequence();
      if (speechState === 'paused') { synth.resume(); speechState = 'speaking'; refreshSpeech(ui.speechPlaying); return; }
      stopSpeech(false);
      window.dispatchEvent(new CustomEvent('leaf:speech-start', {detail: root}));
      // cancel() leaves the browser-wide pause state unchanged. A new user start
      // must clear it after both readers have stopped their previous utterance.
      if (synth.paused) synth.resume();
      const session = ++speechSession;
      const chunks = narrationText.match(/[^.!?\n]+[.!?]?/g)?.flatMap(sentence => {
        const words = sentence.trim().split(/\s+/); const pieces = []; let piece = '';
        words.forEach(word => { if (piece.length + word.length > 240) { pieces.push(piece); piece = ''; } piece += (piece ? ' ' : '') + word; });
        if (piece) pieces.push(piece); return pieces;
      }) || [];
      function speak(index) {
        if (session !== speechSession) return;
        if (index >= chunks.length) { utterance = null; speechState = 'idle'; refreshSpeech(ui.speechEnded); return; }
        utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = language === 'de' ? 'de-DE' : 'en-GB';
        const preferred = matchingVoices().find(voice => voice.voiceURI === voiceURI) || matchingVoices()[0];
        if (preferred) utterance.voice = preferred;
        utterance.rate = speechRate;
        utterance.onend = () => speak(index + 1);
        utterance.onerror = () => { if (session === speechSession) { utterance = null; speechState = 'idle'; refreshSpeech(ui.speechError); } };
        speechState = 'speaking'; refreshSpeech(ui.speechPlaying);
        try { synth.speak(utterance); }
        catch { utterance = null; speechState = 'idle'; refreshSpeech(ui.speechError); }
      }
      speak(0);
    }
    voiceSelect.addEventListener('change', () => { stopSpeech(false); voiceURI = voiceSelect.value; refreshSpeech(ui.speechReady); });
    rateSelect.addEventListener('change', () => { stopSpeech(false); speechRate = Number(rateSelect.value); refreshSpeech(ui.speechReady); });
    const voiceBox = element('details', {class: 'nature-learning__voice nature-learning__no-print'}, [
      element('summary', {}, ui.narration),
      element('div', {class: 'nature-learning__voice-settings'}, [
        element('label', {for: voiceSelect.id}, [ui.voice, voiceSelect]), element('label', {for: rateSelect.id}, [ui.rate, rateSelect]),
      ]), element('div', {class: 'nature-learning__voice-actions'}, [speakButton, pauseSpeechButton, stopSpeechButton]), speechStatus,
      element('p', {class: 'nature-learning__hint'}, ui.speechNote),
    ]);
    const otherSpeech = event => { if (event.detail !== root && utterance) stopSpeech(false); };
    const onVisibility = () => { if (document.hidden) { pauseSequence(); stopSpeech(false); } };
    function exploreRegion(event) {
      const request = event.detail;
      if (!record(request)) return;
      const regionBiomes = {tropen: 'tropical-forest', mittelamerika: 'tropical-forest', sahara: 'drylands', mediterran: 'mediterranean', mitteleuropa: 'temperate-forest', steppe: 'grassland', boreal: 'boreal-forest', suedostasien: 'tropical-forest', australien: 'drylands'};
      const exact = pack.plants.find(plant => normalize(plant.scientific_name) === normalize(request.taxon));
      const biome = exact?.biome || regionBiomes[request.regionId];
      if (!biome || !maps.biomes.has(biome)) return;
      state.query = ''; state.page = 0; state.biome = biome;
      state.plant = exact?.id || pack.plants.find(plant => plant.biome === biome)?.id || state.plant;
      root._pendingNatureExplore = null;
      activateTab('plants', true);
    }
    window.addEventListener('leaf:speech-start', otherSpeech);
    window.addEventListener('leaf:nature-explore-region', exploreRegion);
    document.addEventListener('visibilitychange', onVisibility);
    if (canSpeak) synth.addEventListener?.('voiceschanged', updateVoices);
    updateVoices();
    function resetView() {
      root.adjustScenario = null;
      root.getLearningContext = null;
      root.pauseLearningPlayback = null;
      viewCleanup(); viewCleanup = () => {}; pauseSequence = () => {}; stopSpeech(false);
      window.dispatchEvent(new CustomEvent('leaf:nature-context', {detail: null}));
    }
    function ingredientLinks(item) {
      const entries = (Array.isArray(item.related_ingredients) ? item.related_ingredients : []).filter(link =>
        record(link) && bilingual(link.label) && typeof link.path === 'string' && /^\/(?:products|pages|blogs|collections)\/[a-z0-9][a-z0-9/-]*$/.test(link.path));
      const section = element('section', {class: 'nature-learning__ingredients'});
      if (!entries.length) return section;
      section.append(element('h4', {}, ui.relatedIngredients), element('p', {class: 'nature-learning__hint'}, ui.ingredientsNote));
      const links = element('div', {class: 'nature-learning__chips'});
      entries.forEach(link => links.append(element('a', {class: 'nature-learning__chip', href: (language === 'en' ? '/en' : '') + link.path}, local(link.label) + ' ↗')));
      section.append(links); return section;
    }
    const sourceList = (ids, expanded = false) => {
      const unique = [...new Set(ids || [])].map(value => maps.sources.get(value)).filter(Boolean);
      const list = element('ul', {class: 'nature-learning__references'});
      unique.forEach(source => list.append(element('li', {}, [
        element('a', {href: safeURL(source.url), target: '_blank', rel: 'noopener noreferrer'}, source.label),
        element('span', {}, source.publisher),
      ])));
      if (expanded) return list;
      return element('details', {class: 'nature-learning__source-details'}, [
        element('summary', {}, ui.contextSources + ' (' + unique.length + ')'), list,
      ]);
    };
    function save() {
      try {
        if (state.save) localStorage.setItem(STORAGE_KEY, JSON.stringify({version: 1, save: true, release: pack.release_id, level: state.level, completed: [...state.completed]}));
        else localStorage.removeItem(STORAGE_KEY);
        return true;
      } catch {
        state.save = false;
        saveBox.checked = false;
        announce(ui.storageUnavailable);
        return false;
      }
    }
    const progressText = element('p', {class: 'nature-learning__progress-count'});
    const progressBar = element('progress', {max: pack.lessons.length, value: 0, 'aria-label': ui.markedLessons});
    const saveBox = element('input', {type: 'checkbox', checked: state.save, id: id('save')});
    function updateProgress() {
      const lessons = [...state.completed].filter(value => value.startsWith('lesson:')).length;
      const plants = [...state.completed].filter(value => value.startsWith('plant:')).length;
      progressText.textContent = lessons + ' / ' + pack.lessons.length + ' ' + ui.markedLessons + ' · ' + plants + ' / ' + pack.plants.length + ' ' + ui.markedPlants;
      progressBar.value = lessons;
      app.querySelectorAll('[data-completed-id]').forEach(node => {
        const marked = state.completed.has(node.dataset.completedId);
        node.setAttribute('aria-pressed', String(marked));
        node.textContent = marked ? ui.marked : ui.mark;
      });
      app.querySelectorAll('[data-lesson-step]').forEach(node => {
        node.classList.toggle('is-complete', state.completed.has('lesson:' + node.dataset.lessonStep));
        const mark = node.querySelector('[data-step-mark]');
        if (mark) mark.textContent = state.completed.has('lesson:' + node.dataset.lessonStep) ? '✓' : node.dataset.stepIndex;
      });
    }
    saveBox.addEventListener('change', () => { state.save = saveBox.checked; if (save() && state.save) announce(ui.saved); });
    const markButton = (kind, itemID) => {
      const key = kind + ':' + itemID;
      return button(state.completed.has(key) ? ui.marked : ui.mark, () => {
        if (state.completed.has(key)) state.completed.delete(key); else state.completed.add(key);
        if (state.save) save();
        updateProgress();
      }, 'nature-learning__button nature-learning__button--quiet nature-learning__no-print', {
        'data-completed-id': key, 'aria-pressed': String(state.completed.has(key)),
      });
    };
    const progress = element('details', {class: 'nature-learning__progress nature-learning__no-print'}, [
      element('summary', {}, ui.progress), progressText, progressBar,
      element('label', {class: 'nature-learning__check', for: saveBox.id}, [saveBox, ui.saveProgress]),
      element('p', {class: 'nature-learning__hint'}, ui.progressNote),
      button(ui.resetProgress, () => { state.completed.clear(); state.save = false; saveBox.checked = false; const cleared = save(); updateProgress(); announce(cleared ? ui.progressReset : ui.progressSessionReset); }, 'nature-learning__text-button'),
    ]);
    function quizBlock(quiz) {
      const group = prefix + '-quiz-' + (++quizNumber);
      const result = element('div', {class: 'nature-learning__quiz-feedback', role: 'status', 'aria-live': 'polite', hidden: true});
      const fieldset = element('fieldset', {}, [element('legend', {}, local(quiz.question))]);
      quiz.options.forEach((option, index) => {
        const input = element('input', {type: 'radio', name: group, value: index, id: group + '-' + index});
        fieldset.append(element('label', {class: 'nature-learning__quiz-option', for: input.id}, [input, element('span', {}, local(option))]));
      });
      const form = element('form', {class: 'nature-learning__quiz'}, [
        element('h4', {}, ui.quiz), fieldset,
        element('button', {type: 'submit', class: 'nature-learning__button nature-learning__no-print'}, ui.quizCheck), result,
        element('p', {class: 'nature-learning__hint'}, ui.quizNote),
      ]);
      form.addEventListener('submit', event => {
        event.preventDefault();
        const answer = form.querySelector('input:checked');
        result.hidden = false;
        if (!answer) { result.textContent = ui.quizChoose; fieldset.querySelector('input')?.focus(); return; }
        const correct = Number(answer.value) === quiz.correct_index;
        result.dataset.correct = String(correct);
        result.replaceChildren(element('strong', {}, correct ? ui.quizCorrect : ui.quizTry), paragraphs(local(quiz.explanation)));
      });
      return form;
    }
    function contentLevel(item) {
      const level = item.levels.find(value => value.id === state.level);
      return element('section', {class: 'nature-learning__explanation'}, [
        element('p', {class: 'nature-learning__eyebrow'}, local(pack.levels.find(value => value.id === state.level).title)),
        element('h4', {}, local(level.title)), paragraphs(local(level.text)), sourceList(level.source_ids),
      ]);
    }
    function plantLinks(ids) {
      const group = element('div', {class: 'nature-learning__related nature-learning__no-print'});
      if (!ids?.length) return group;
      group.append(element('h4', {}, ui.relatedPlants));
      const buttons = element('div', {class: 'nature-learning__chips'});
      ids.forEach(plantID => {
        const plant = maps.plants.get(plantID);
        if (plant) buttons.append(button(local(plant.common_name), () => openPlant(plant.id), 'nature-learning__chip'));
      });
      group.append(buttons);
      return group;
    }
    const printButton = button(ui.print, () => {
      if (!printTarget) return;
      pauseSequence(); stopSpeech(false);
      const popup = window.open('', '_blank', 'width=980,height=760');
      if (!popup) { announce(ui.printBlocked); return; }
      popup.opener = null;
      const doc = popup.document;
      doc.title = printTitle + ' · Nature Explorer';
      doc.documentElement.lang = language;
      const style = doc.createElement('style');
      style.textContent = 'body{font:12pt/1.6 Helvetica,Arial,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;color:#17231b}h1{font-size:25pt;line-height:1.15}h2,h3,h4{break-after:avoid;line-height:1.3}p,li{orphans:3;widows:3}a{color:inherit;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%;font-size:10pt}th,td{border:1px solid #999;padding:8px;vertical-align:top}ul,ol{padding-left:22px}button,.nature-learning__no-print{display:none!important}input{margin-right:8px}fieldset{border:1px solid #aaa;padding:14px}label{display:block;margin:8px 0}summary{font-weight:bold}details{margin:12px 0}small{font-size:9pt}figure{margin:0}progress{display:none}@page{margin:18mm}@media print{body{margin:0;max-width:none;padding:0}}';
      doc.head.append(style);
      const heading = doc.createElement('h1'); heading.textContent = printTitle;
      const note = doc.createElement('p'); note.textContent = ui.printNote + ' · ' + local(pack.levels.find(value => value.id === state.level).title);
      const publication = doc.createElement('small'); publication.textContent = ui.release + ': ' + pack.release_id + ' · ' + ui.published + ': ' + pack.published_at;
      const content = printTarget.cloneNode(true);
      // The separate print document has no theme stylesheet. Preserve the
      // selected schematic state instead of printing SVG default black fills.
      const sourceShapes = printTarget.querySelectorAll('svg, svg *');
      content.querySelectorAll('svg, svg *').forEach((shape, index) => {
        const computed = getComputedStyle(sourceShapes[index]);
        ['fill', 'fill-opacity', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
          'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'display', 'visibility', 'transform', 'transform-origin', 'transform-box',
          'font-family', 'font-size', 'font-weight', 'text-anchor'].forEach(property => shape.style.setProperty(property, computed.getPropertyValue(property)));
        shape.style.animation = 'none'; shape.style.transition = 'none';
      });
      content.querySelectorAll('button,.nature-learning__no-print').forEach(node => node.remove());
      content.querySelectorAll('details').forEach(node => { node.open = true; });
      const origin = doc.createElement('p');
      const link = doc.createElement('a'); link.href = window.location.origin + window.location.pathname + '#NatureLearning'; link.textContent = link.href; origin.append(link);
      doc.body.replaceChildren(heading, note, publication, content, origin);
      popup.focus();
      popup.print();
    }, 'nature-learning__button nature-learning__button--quiet');
    const presentationButton = button(ui.presentation, async () => {
      if (state.presentation) {
        state.presentation = false;
        root.classList.remove('nature-learning--presentation');
        if (document.fullscreenElement === root) await document.exitFullscreen().catch(() => {});
      } else {
        state.presentation = true;
        root.classList.add('nature-learning--presentation');
        if (root.requestFullscreen) {
          try { await root.requestFullscreen(); } catch { announce(ui.presentationFallback); }
        } else announce(ui.presentationFallback);
      }
      presentationButton.textContent = state.presentation ? ui.exitPresentation : ui.presentation;
      presentationButton.setAttribute('aria-pressed', String(state.presentation));
    }, 'nature-learning__button', {'aria-pressed': 'false'});
    const fullscreenChanged = () => {
      if (document.fullscreenElement !== root && state.presentation) {
        state.presentation = false; root.classList.remove('nature-learning--presentation');
        presentationButton.textContent = ui.presentation; presentationButton.setAttribute('aria-pressed', 'false');
      }
    };
    document.addEventListener('fullscreenchange', fullscreenChanged);
    cleanup = () => {
      root.getLearningContext = null; root.pauseLearningPlayback = null;
      window.dispatchEvent(new CustomEvent('leaf:nature-context', {detail: null}));
      viewCleanup(); stopSpeech(false);
      document.removeEventListener('fullscreenchange', fullscreenChanged);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('leaf:speech-start', otherSpeech);
      window.removeEventListener('leaf:nature-explore-region', exploreRegion);
      window.removeEventListener('hashchange', navigateFragment);
      if (canSpeak) synth.removeEventListener?.('voiceschanged', updateVoices);
    };
    const stats = element('ul', {class: 'nature-learning__stats'}, [
      element('li', {}, [element('strong', {}, pack.plants.length), ' ' + ui.plantsCount]),
      element('li', {}, [element('strong', {}, pack.lessons.length), ' ' + ui.lessonsCount]),
      element('li', {}, [element('strong', {}, pack.scenarios.length), ' ' + ui.scenariosCount]),
    ]);
    app.append(element('header', {class: 'nature-learning__header'}, [
      element('div', {}, [element('p', {class: 'nature-learning__eyebrow'}, ui.eyebrow), element('h2', {}, ui.title), element('p', {class: 'nature-learning__intro'}, ui.intro), stats, element('p', {class: 'nature-learning__free'}, ui.free)]),
      element('div', {class: 'nature-learning__header-actions nature-learning__no-print'}, [printButton, presentationButton]),
    ]));
    const levelsGroup = element('div', {class: 'nature-learning__level-buttons', role: 'group', 'aria-label': ui.depth});
    const levelDescription = element('p', {class: 'nature-learning__level-description'});
    const levelButtons = new Map();
    pack.levels.forEach((level, index) => {
      const control = button('', () => {
        state.level = level.id; if (state.save) save(); updateLevels(); renderTab(state.tab);
      }, 'nature-learning__level', {'aria-pressed': String(state.level === level.id)});
      control.append(element('span', {class: 'nature-learning__level-number', 'aria-hidden': 'true'}, String(index + 1).padStart(2, '0')), element('span', {}, local(level.title)));
      levelButtons.set(level.id, control); levelsGroup.append(control);
    });
    function updateLevels() {
      levelButtons.forEach((control, key) => control.setAttribute('aria-pressed', String(key === state.level)));
      levelDescription.textContent = local(pack.levels.find(level => level.id === state.level).text) || ui.levelHints[state.level];
    }
    app.append(element('div', {class: 'nature-learning__learning-tools'}, [
      element('section', {class: 'nature-learning__levels', 'aria-label': ui.depth}, [element('h3', {}, ui.depth), levelsGroup, levelDescription, element('p', {class: 'nature-learning__hint'}, ui.depthNote)]), progress,
    ]), voiceBox, notice);
    const tablist = element('div', {class: 'nature-learning__tabs nature-learning__no-print', role: 'tablist', 'aria-label': ui.tabs});
    const tabButtons = new Map();
    const panels = new Map();
    TABS.forEach((tab, index) => {
      const tabID = prefix + '-tab-' + tab;
      const panelID = prefix + '-panel-' + tab;
      const control = button(ui[tab], () => activateTab(tab), 'nature-learning__tab', {id: tabID, role: 'tab', 'aria-selected': String(tab === state.tab), 'aria-controls': panelID, tabindex: tab === state.tab ? '0' : '-1'});
      control.addEventListener('keydown', event => {
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
        else if (event.key === 'ArrowLeft') next = (index + TABS.length - 1) % TABS.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = TABS.length - 1;
        else return;
        event.preventDefault(); activateTab(TABS[next]); tabButtons.get(TABS[next]).focus();
      });
      tabButtons.set(tab, control); tablist.append(control);
      panels.set(tab, element('section', {id: panelID, class: 'nature-learning__panel', role: 'tabpanel', 'aria-labelledby': tabID, tabindex: '-1', hidden: tab !== state.tab}));
    });
    app.append(tablist, ...panels.values());
    function activateTab(tab, focus = false) {
      state.tab = tab;
      tabButtons.forEach((control, key) => { control.setAttribute('aria-selected', String(key === tab)); control.tabIndex = key === tab ? 0 : -1; });
      panels.forEach((panel, key) => { panel.hidden = key !== tab; });
      renderTab(tab);
      if (focus) focusContent(panels.get(tab));
    }
    function openPlant(plantID) { state.plant = plantID; activateTab('plants'); focusContent(panels.get('plants').querySelector('[data-plant-detail]')); }
    function openScenario(scenarioID) { state.scenario = scenarioID; state.variant = 0; activateTab('scenarios', true); }
    function navigateFragment() {
      const match = /^#nature-(plant|lesson|scenario)-([a-z0-9][a-z0-9-]*)$/.exec(window.location.hash);
      if (!match) return false;
      const [, kind, itemID] = match;
      const collection = {plant: maps.plants, lesson: maps.lessons, scenario: maps.scenarios}[kind];
      if (!collection.has(itemID)) return false;
      const fallback = root.querySelector('.nature-learning__fallback');
      if (fallback) fallback.open = false;
      if (kind === 'plant' && maps.plants.has(itemID)) {
        state.query = ''; state.biome = 'all'; state.page = 0; openPlant(itemID);
      } else if (kind === 'lesson' && maps.lessons.has(itemID)) {
        state.lesson = itemID;
        state.pathway = pack.pathways.find(path => path.lesson_ids.includes(itemID))?.id || state.pathway;
        activateTab('learn'); focusContent(panels.get('learn').querySelector('[data-lesson-detail]'));
      } else if (kind === 'scenario' && maps.scenarios.has(itemID)) {
        openScenario(itemID);
      } else return false;
      return true;
    }
    window.addEventListener('hashchange', navigateFragment);
    function renderLearn() {
      resetView();
      const panel = panels.get('learn');
      const pathway = maps.pathways.get(state.pathway);
      const lesson = maps.lessons.get(state.lesson);
      const pathPicker = element('div', {class: 'nature-learning__pathways', role: 'group', 'aria-label': ui.pathways});
      pack.pathways.forEach(path => {
        const control = button('', () => { state.pathway = path.id; state.lesson = path.lesson_ids[0]; renderLearn(); focusContent(panel.querySelector('[data-lesson-detail]')); }, 'nature-learning__pathway', {'aria-pressed': String(path.id === state.pathway)});
        control.append(element('strong', {}, local(path.title)), element('span', {}, local(path.summary)), element('small', {}, path.lesson_ids.length + ' ' + ui.lessonsCount));
        pathPicker.append(control);
      });
      const steps = element('ol', {class: 'nature-learning__steps'});
      pathway.lesson_ids.forEach((lessonID, index) => {
        const item = maps.lessons.get(lessonID);
        const control = button('', () => { state.lesson = item.id; renderLearn(); focusContent(panel.querySelector('[data-lesson-detail]')); }, 'nature-learning__step', {'aria-current': item.id === state.lesson ? 'step' : null, 'data-lesson-step': item.id, 'data-step-index': String(index + 1)});
        control.append(element('span', {class: 'nature-learning__step-mark', 'data-step-mark': '', 'aria-hidden': 'true'}, index + 1), element('span', {}, local(item.title)));
        steps.append(element('li', {}, control));
      });
      const detail = element('article', {class: 'nature-learning__detail', 'data-lesson-detail': '', tabindex: '-1'}, [
        element('p', {class: 'nature-learning__eyebrow'}, ui.lesson + ' · ' + lesson.estimated_minutes + ' ' + ui.readEstimate),
        element('h3', {}, local(lesson.title)), element('p', {class: 'nature-learning__lead'}, local(lesson.summary)), contentLevel(lesson),
      ]);
      if (lesson.prerequisite_ids.length) {
        const background = element('div', {class: 'nature-learning__related nature-learning__no-print'}, [element('h4', {}, ui.before), element('p', {class: 'nature-learning__hint'}, ui.noLock)]);
        lesson.prerequisite_ids.forEach(lessonID => background.append(button(local(maps.lessons.get(lessonID).title), () => {
          state.lesson = lessonID;
          if (!pathway.lesson_ids.includes(lessonID)) state.pathway = pack.pathways.find(path => path.lesson_ids.includes(lessonID))?.id || state.pathway;
          renderLearn(); focusContent(panel.querySelector('[data-lesson-detail]'));
        }, 'nature-learning__chip')));
        detail.append(background);
      }
      detail.append(quizBlock(lesson.quiz), sourceList(lesson.source_ids), markButton('lesson', lesson.id), plantLinks(lesson.plant_ids), ingredientLinks(lesson));
      const index = pathway.lesson_ids.indexOf(lesson.id);
      const pager = element('nav', {class: 'nature-learning__pager nature-learning__no-print', 'aria-label': ui.pathwaySteps});
      if (index > 0) pager.append(button('← ' + ui.previous, () => { state.lesson = pathway.lesson_ids[index - 1]; renderLearn(); focusContent(panel.querySelector('[data-lesson-detail]')); }, 'nature-learning__button nature-learning__button--quiet'));
      if (index >= 0 && index < pathway.lesson_ids.length - 1) pager.append(button(ui.next + ' →', () => { state.lesson = pathway.lesson_ids[index + 1]; renderLearn(); focusContent(panel.querySelector('[data-lesson-detail]')); }));
      else if (index === pathway.lesson_ids.length - 1) detail.append(element('p', {class: 'nature-learning__hint'}, ui.pathComplete));
      detail.append(pager);
      const sidebar = element('aside', {class: 'nature-learning__path-sidebar nature-learning__no-print'}, [element('h4', {}, ui.pathwaySteps), steps]);
      if (pathway.scenario_ids.length) {
        sidebar.append(element('h4', {}, ui.relatedScenarios));
        pathway.scenario_ids.forEach(scenarioID => sidebar.append(button(local(maps.scenarios.get(scenarioID).title) + ' →', () => openScenario(scenarioID), 'nature-learning__text-button')));
      }
      sidebar.append(plantLinks(pathway.plant_ids));
      panel.replaceChildren(element('h3', {class: 'nature-learning__section-heading'}, ui.pathways), pathPicker, element('div', {class: 'nature-learning__lesson-layout'}, [sidebar, detail]));
      printTarget = detail; printTitle = local(lesson.title); printButton.disabled = false; updateProgress();
      const currentLevel = lesson.levels.find(value => value.id === state.level);
      narrationText = [local(lesson.title), local(lesson.summary), local(currentLevel.title), local(currentLevel.text)].join('\n\n');
    }
    function renderPlants() {
      resetView();
      const panel = panels.get('plants');
      const searchID = id('plant-search');
      const biomeID = id('biome');
      const search = element('input', {id: searchID, type: 'search', placeholder: ui.plantPlaceholder, value: state.query, autocomplete: 'off'});
      const biome = element('select', {id: biomeID}, [element('option', {value: 'all'}, ui.allBiomes)]);
      pack.biomes.forEach(item => biome.append(element('option', {value: item.id}, local(item.title)))); biome.value = state.biome;
      const count = element('p', {class: 'nature-learning__result-count', role: 'status', 'aria-live': 'polite'});
      const cards = element('div', {class: 'nature-learning__plant-grid'});
      const pagination = element('nav', {class: 'nature-learning__pager', 'aria-label': ui.page});
      const detail = element('article', {class: 'nature-learning__detail nature-learning__plant-detail', 'data-plant-detail': '', tabindex: '-1'});
      const comparison = element('details', {class: 'nature-learning__comparison'}, [element('summary', {}, ui.compare)]);
      const comparisonBody = element('div', {class: 'nature-learning__comparison-body', tabindex: '-1'}); comparison.append(comparisonBody);
      function renderDetail() {
        stopSpeech(false);
        const plant = maps.plants.get(state.plant);
        const facts = element('dl', {class: 'nature-learning__facts'}, [
          element('div', {}, [element('dt', {}, ui.family), element('dd', {translate: 'no'}, plant.family)]),
          element('div', {}, [element('dt', {}, ui.nativeRange), element('dd', {}, local(plant.native_range))]),
          element('div', {}, [element('dt', {}, ui.biome), element('dd', {}, local(maps.biomes.get(plant.biome).title))]),
        ]);
        detail.replaceChildren(element('p', {class: 'nature-learning__eyebrow'}, local(maps.biomes.get(plant.biome).title)),
          element('h3', {}, local(plant.common_name)), element('p', {class: 'nature-learning__scientific', translate: 'no'}, plant.scientific_name),
          element('p', {class: 'nature-learning__lead'}, local(plant.summary)), facts,
          element('p', {class: 'nature-learning__hint'}, ui.biomeNote), contentLevel(plant),
          element('section', {class: 'nature-learning__adaptations'}, [element('h4', {}, ui.adaptations), element('ul', {}, plant.adaptations.map(value => element('li', {}, local(value))))]),
          element('aside', {class: 'nature-learning__observation'}, [element('h4', {}, ui.observation), paragraphs(local(plant.observation))]),
          element('details', {class: 'nature-learning__misconception'}, [element('summary', {}, ui.misconception), paragraphs(local(plant.misconception))]),
          quizBlock(plant.quiz), sourceList(plant.source_ids), markButton('plant', plant.id), ingredientLinks(plant));
        printTarget = detail; printTitle = local(plant.common_name); printButton.disabled = false;
        const currentLevel = plant.levels.find(value => value.id === state.level);
        narrationText = [local(plant.common_name), plant.scientific_name, local(plant.summary), local(currentLevel.title), local(currentLevel.text), ui.observation, local(plant.observation)].join('\n\n');
      }
      function renderComparison() {
        comparisonBody.replaceChildren();
        const selected = state.compare.map(value => maps.plants.get(value)).filter(Boolean);
        if (selected.length < 2) comparisonBody.append(element('p', {}, selected.length ? ui.compareOne : ui.compareEmpty));
        if (selected.length) {
          const choices = element('div', {class: 'nature-learning__chips nature-learning__no-print'});
          selected.forEach(plant => choices.append(button(local(plant.common_name) + ' ×', () => { state.compare = state.compare.filter(value => value !== plant.id); renderComparison(); renderResults(); comparison.querySelector('summary').focus(); }, 'nature-learning__chip', {'aria-label': ui.compareRemove + ': ' + local(plant.common_name)})));
          comparisonBody.append(choices);
        }
        if (selected.length === 2) {
          const table = element('table', {class: 'nature-learning__compare-table'});
          table.append(element('caption', {}, ui.compareNote));
          table.append(element('thead', {}, element('tr', {}, [element('th', {scope: 'col'}, ui.compareTrait), ...selected.map(plant => element('th', {scope: 'col'}, [local(plant.common_name), element('em', {translate: 'no'}, plant.scientific_name)]))])));
          const body = element('tbody');
          const rows = [
            [ui.family, plant => plant.family], [ui.nativeRange, plant => local(plant.native_range)],
            [ui.biome, plant => local(maps.biomes.get(plant.biome).title)], [ui.adaptations, plant => plant.adaptations.map(local).join(' ')],
            [ui.observation, plant => local(plant.observation)],
          ];
          rows.forEach(([label, read]) => body.append(element('tr', {}, [element('th', {scope: 'row'}, label), ...selected.map(plant => element('td', {}, read(plant)))])));
          body.append(element('tr', {}, [element('th', {scope: 'row'}, ui.sources), ...selected.map(plant => element('td', {}, sourceList(plant.source_ids, true)))]));
          table.append(body); comparisonBody.append(table);
          comparisonBody.append(button(ui.compareClear, () => { state.compare = []; renderComparison(); renderResults(); comparison.querySelector('summary').focus(); }, 'nature-learning__text-button nature-learning__no-print'));
        }
      }
      function toggleCompare(plantID) {
        if (state.compare.includes(plantID)) state.compare = state.compare.filter(value => value !== plantID);
        else if (state.compare.length < 2) state.compare.push(plantID);
        else { announce(ui.compareLimit); return; }
        renderComparison(); renderResults();
        cards.querySelector('[data-compare-plant="' + plantID + '"]')?.focus();
        if (state.compare.length === 2) { comparison.open = true; announce(ui.compare + ': ' + state.compare.map(value => local(maps.plants.get(value).common_name)).join(' · ')); }
      }
      function renderResults() {
        const query = normalize(state.query).trim();
        const matches = pack.plants.filter(plant => (state.biome === 'all' || plant.biome === state.biome) &&
          (!query || normalize([plant.common_name.de, plant.common_name.en, plant.scientific_name, plant.family, local(plant.summary), local(plant.native_range), local(maps.biomes.get(plant.biome).title)].join(' ')).includes(query)));
        const size = 8; const pages = Math.max(1, Math.ceil(matches.length / size)); state.page = Math.min(state.page, pages - 1);
        count.textContent = matches.length + ' ' + ui.results + ' · ' + pack.plants.length + ' ' + ui.plantsCount;
        cards.replaceChildren(); pagination.replaceChildren();
        if (!matches.length) cards.append(element('p', {class: 'nature-learning__empty'}, ui.noPlants));
        matches.slice(state.page * size, state.page * size + size).forEach(plant => {
          const selected = plant.id === state.plant;
          const open = button('', () => { state.plant = plant.id; renderDetail(); renderResults(); focusContent(detail); }, 'nature-learning__plant-open', {'aria-pressed': String(selected), 'aria-label': ui.selectPlant + ': ' + local(plant.common_name)});
          open.append(element('span', {class: 'nature-learning__plant-biome'}, local(maps.biomes.get(plant.biome).title)), element('strong', {}, local(plant.common_name)), element('em', {translate: 'no'}, plant.scientific_name), element('span', {class: 'nature-learning__plant-action'}, selected ? ui.selected : ui.selectPlant + ' →'));
          const compare = button(state.compare.includes(plant.id) ? ui.compareRemove : '+ ' + ui.compareAdd, () => toggleCompare(plant.id), 'nature-learning__compare-button', {'data-compare-plant': plant.id, 'aria-pressed': String(state.compare.includes(plant.id)), 'aria-label': (state.compare.includes(plant.id) ? ui.compareRemove : ui.compareAdd) + ': ' + local(plant.common_name)});
          cards.append(element('div', {class: 'nature-learning__plant-card' + (selected ? ' is-selected' : '')}, [open, compare]));
        });
        if (pages > 1) pagination.append(
          button('← ' + ui.previous, () => { state.page--; renderResults(); cards.querySelector('button')?.focus(); }, 'nature-learning__button nature-learning__button--quiet', {disabled: state.page === 0}),
          element('span', {}, ui.page + ' ' + (state.page + 1) + ' / ' + pages),
          button(ui.nextPage + ' →', () => { state.page++; renderResults(); cards.querySelector('button')?.focus(); }, 'nature-learning__button nature-learning__button--quiet', {disabled: state.page === pages - 1}));
      }
      search.addEventListener('input', () => { state.query = search.value; state.page = 0; renderResults(); });
      biome.addEventListener('change', () => { state.biome = biome.value; state.page = 0; renderResults(); });
      panel.replaceChildren(element('div', {class: 'nature-learning__filters'}, [
        element('label', {for: searchID}, [element('span', {}, ui.searchPlants), search]),
        element('label', {for: biomeID}, [element('span', {}, ui.biome), biome]),
      ]), count, element('div', {class: 'nature-learning__atlas-layout'}, [element('div', {class: 'nature-learning__catalog'}, [cards, pagination, comparison]), detail]));
      renderDetail(); renderComparison(); renderResults();
    }
    let activeMapScenario = '';
    function showOnGlobe(scenario, variant, focus = false) {
      const globe = document.querySelector('leaf-soil-globe');
      if (!globe) return;
      const zone = variant.zone;
      activeMapScenario = scenario.id;
      const target = {
        lat: zone.lat, lon: zone.lon, zoom: zone.zoom, label: local(zone.label), focus,
        scenario: {
          visual: scenario.visual, state: variant.visual_state,
          stepTitle: local(variant.label), description: local(variant.description),
          lat: zone.lat, lon: zone.lon, index: scenario.variants.indexOf(variant), count: scenario.variants.length,
        },
      };
      globe._pendingNatureFocus = target;
      window.dispatchEvent(new CustomEvent('leaf:nature-focus', {detail: target}));
    }
    function scenarioVisual(scenario, variant) {
      const figure = element('div', {class: 'nature-learning__map-action'});
      const zone = variant.zone;
      if (record(zone) && Number.isFinite(zone.lat) && Number.isFinite(zone.lon) && Math.abs(zone.lat) <= 90 && Math.abs(zone.lon) <= 180 && bilingual(zone.label)) {
        figure.append(button(ui.globeZone + ': ' + local(zone.label) + ' ↗', async () => {
          const globe = document.querySelector('leaf-soil-globe');
          if (!globe) { announce(ui.globeUnavailable); return; }
          pauseSequence(); stopSpeech(false);
          if (document.fullscreenElement === root) await document.exitFullscreen().catch(() => {});
          showOnGlobe(scenario, variant, true);
          globe.scrollIntoView({block: 'center', behavior: 'auto'});
          globe.shadowRoot?.querySelector('#globe')?.focus({preventScroll: true});
        }, 'nature-learning__button nature-learning__button--quiet nature-learning__no-print'));
      }
      return figure;
    }
    function earthSystemPathway(variant) {
      // Schematic causal paths, not a series of measured values or one chain of events.
      const content = {
        'magnetic-shield': {
          de: ['Äußerer Erdkern', 'Erdmagnetfeld', 'Wege geladener Teilchen'],
          en: ['Outer core', 'Earth’s magnetic field', 'Paths of charged particles'],
        },
        'ozone-and-uv': {
          de: ['UV-Strahlung der Sonne', 'Absorption durch Ozon', 'Weniger UV am Boden'],
          en: ['Solar ultraviolet radiation', 'Absorption by ozone', 'Less UV at the surface'],
        },
        'carbon-and-height': {
          de: ['Mehr CO₂', 'Kühlere obere Stratosphäre', 'Bestimmte Ozonverluste bremsen sich'],
          en: ['More CO₂', 'Cooler upper stratosphere', 'Some ozone loss reactions slow down'],
        },
        'ozone-controls': {
          de: ['Montrealer Protokoll', 'Weniger neue FCKW-Emissionen', 'Allmählich weniger Chlor und Brom in der Stratosphäre'],
          en: ['Montreal Protocol', 'Lower new CFC emissions', 'Gradually less chlorine and bromine in the stratosphere'],
        },
        'ozone-recovery-conditions': {
          de: ['Weniger ozonabbauende Stoffe', 'Langfristige Erholung', 'Polare Wetterbedingungen beeinflussen einzelne Jahre'],
          en: ['Fewer ozone-depleting substances', 'Long-term recovery', 'Polar weather affects individual years'],
        },
        'ocean-carbon-uptake': {
          de: ['CO₂ in der Luft', 'CO₂ im Wasser', 'Mehr Wasserstoffionen und niedrigerer pH-Wert'],
          en: ['Atmospheric CO₂', 'CO₂ dissolved in water', 'More hydrogen ions and lower pH'],
        },
        'ocean-carbonate-response': {
          de: ['Mehr Wasserstoffionen', 'Weniger verfügbares Carbonat', 'Kalkbildung kann schwieriger werden'],
          en: ['More hydrogen ions', 'Less available carbonate', 'Calcification can become harder'],
        },
        'living-carbon': {
          de: ['Atmosphäre', 'CO₂-Austausch in beide Richtungen', 'Pflanzen, Böden und Ozean'],
          en: ['Atmosphere', 'CO₂ exchange in both directions', 'Plants, soils and oceans'],
        },
      }[variant.visual_state];
      if (!content) return null;
      const title = language === 'en' ? 'Follow the connection' : 'Folge dem Zusammenhang';
      const note = language === 'en' ? 'Schematic: not a measurement or prediction.' : 'Schematisch: keine Messung oder Prognose.';
      return element('figure', {class: 'nature-learning__explanation', 'data-earth-system-pathway': variant.visual_state}, [
        element('figcaption', {}, [element('strong', {}, title), element('p', {class: 'nature-learning__hint'}, note)]),
        element('ol', {}, local(content).map(label => element('li', {}, label))),
      ]);
    }
    let scenarioRevision = 0;
    async function renderScenarios() {
      resetView();
      const panel = panels.get('scenarios');
      const revision = ++scenarioRevision;
      if (!Array.isArray(maps.scenarios.get(state.scenario)?.variants)) {
        panel.replaceChildren(element('p', {class: 'nature-learning__lead', role: 'status'}, ui.loadingScenario));
        try {
          const loaded = await hydrateScenario(state.scenario);
          if (revision !== scenarioRevision || state.tab !== 'scenarios') return;
          maps.scenarios.set(loaded.id, loaded);
          const index = pack.scenarios.findIndex(item => item.id === loaded.id);
          if (index >= 0) pack.scenarios[index] = loaded;
        } catch {
          if (revision !== scenarioRevision || state.tab !== 'scenarios') return;
          panel.replaceChildren(element('p', {class: 'nature-learning__lead', role: 'status'}, ui.failedScenario));
          return;
        }
      }
      const scenario = maps.scenarios.get(state.scenario);
      let playing = false; let timer = null;
      state.variant = Math.max(0, Math.min(state.variant, scenario.variants.length - 1));
      const selectID = id('scenario');
      const select = element('select', {id: selectID});
      pack.scenarios.forEach(item => select.append(element('option', {value: item.id}, local(item.title)))); select.value = scenario.id;
      select.addEventListener('change', () => { state.scenario = select.value; state.variant = 0; void renderScenarios(); panels.get('scenarios').querySelector('select')?.focus(); });
      const variantOutput = element('output', {class: 'nature-learning__state-output'});
      const sliderID = id('scenario-slider');
      const slider = element('input', {id: sliderID, type: 'range', min: 0, max: scenario.variants.length - 1, step: 1, value: state.variant});
      const states = element('div', {class: 'nature-learning__scenario-states', role: 'group', 'aria-label': ui.scenarioStates});
      const variantControls = scenario.variants.map((variant, index) => {
        const control = button('', () => selectVariant(index), 'nature-learning__scenario-state', {'aria-pressed': String(index === state.variant)});
        control.append(element('span', {class: 'nature-learning__state-number', 'aria-hidden': 'true'}, String(index + 1).padStart(2, '0')), element('span', {}, local(variant.label)));
        states.append(control); return control;
      });
      const variantContent = element('div', {class: 'nature-learning__variant'});
      const stateAnnouncement = element('p', {class: 'nature-learning__sr-only', role: 'status', 'aria-live': 'polite'});
      const play = button(ui.playSequence, async () => {
        if (playing) { pause(); return; }
        stopSpeech(false); playing = true;
        if (state.variant === scenario.variants.length - 1) state.variant = 0;
        const variant = scenario.variants[state.variant];
        const globe = document.querySelector('leaf-soil-globe');
        const zone = variant.zone;
        if (globe && record(zone) && Number.isFinite(zone.lat) && Number.isFinite(zone.lon) && Math.abs(zone.lat) <= 90 && Math.abs(zone.lon) <= 180 && bilingual(zone.label)) {
          if (document.fullscreenElement === root) await document.exitFullscreen().catch(() => {});
          if (!playing) return;
          showOnGlobe(scenario, variant, true);
          globe.scrollIntoView({block: 'center', behavior: 'auto'});
          globe.shadowRoot?.querySelector('#globe')?.focus({preventScroll: true});
        } else if (!globe) { announce(ui.globeUnavailable); }
        renderVariant(); schedule();
      }, 'nature-learning__button', {'aria-pressed': 'false'});
      const previous = button('← ' + ui.previousState, () => selectVariant(Math.max(0, state.variant - 1)), 'nature-learning__button nature-learning__button--quiet');
      const next = button(ui.nextState + ' →', () => selectVariant(Math.min(scenario.variants.length - 1, state.variant + 1)), 'nature-learning__button nature-learning__button--quiet');
      function pause() {
        playing = false; clearTimeout(timer); timer = null;
        play.textContent = ui.playSequence; play.setAttribute('aria-pressed', 'false');
      }
      function schedule() {
        clearTimeout(timer);
        if (!playing) return;
        timer = setTimeout(() => {
          if (!playing || document.hidden) { pause(); return; }
          if (state.variant >= scenario.variants.length - 1) { pause(); return; }
          state.variant++; renderVariant(); schedule();
        }, 12000);
      }
      const stepOnGlobe = event => {
        if (activeMapScenario !== scenario.id || ![-1, 1].includes(event.detail)) return;
        selectVariant(Math.max(0, Math.min(scenario.variants.length - 1, state.variant + event.detail)));
      };
      window.addEventListener('leaf:nature-step', stepOnGlobe);
      pauseSequence = pause;
      viewCleanup = () => { pause(); window.removeEventListener('leaf:nature-step', stepOnGlobe); };
      root.pauseLearningPlayback = () => { pause(); stopSpeech(false); };
      root.getLearningContext = () => ({
        releaseId: pack.release_id, scenarioId: scenario.id,
        step: state.variant + 1, revision: learningRevision
      });
      const aiTutor = guided => {
        pause(); stopSpeech(false);
        const assistant = document.querySelector('leaf-shop-assistant');
        if (typeof assistant?.startNatureTutor === 'function') {
          assistant.startNatureTutor(guided);
        } else {
          announce(language === 'en' ? 'AI voice is unavailable. Use Read aloud instead.' : 'KI-Stimme nicht verfügbar. Nutze stattdessen Vorlesen.');
        }
      };
      const tutor = button(language === 'en' ? 'Explain with AI voice' : 'Mit KI-Stimme erklären', () => aiTutor(false), 'nature-learning__button nature-learning__button--quiet');
      const guidedTutor = button(language === 'en' ? 'Guided AI tour' : 'Geführte KI-Tour', () => aiTutor(true), 'nature-learning__button nature-learning__button--quiet');
      root.adjustScenario = value => {
        if (!Number.isInteger(value) || value < 1 || value > scenario.variants.length) return false;
        selectVariant(value - 1);
        return true;
      };
      function selectVariant(index) { pause(); stopSpeech(false); state.variant = index; renderVariant(); }
      function renderVariant() {
        const variant = scenario.variants[state.variant];
        learningRevision++;
        if (activeMapScenario === scenario.id) showOnGlobe(scenario, variant);
        slider.value = state.variant; slider.setAttribute('aria-valuetext', local(variant.label));
        variantOutput.value = local(variant.label); variantOutput.textContent = local(variant.label);
        variantControls.forEach((control, index) => control.setAttribute('aria-pressed', String(index === state.variant)));
        const evidenceLabel = {observation: ui.observationKind, 'model-projection': ui.projectionKind, hypothesis: ui.hypothesisKind}[variant.evidence_kind];
        stateAnnouncement.textContent = local(variant.label) + ' · ' + evidenceLabel;
        play.textContent = playing ? ui.pauseSequence : ui.playSequence; play.setAttribute('aria-pressed', String(playing));
        previous.disabled = state.variant === 0; next.disabled = state.variant === scenario.variants.length - 1;
        const changes = element('div', {class: 'nature-learning__impact-grid'});
        variant.changes.forEach((change, index) => changes.append(element('article', {class: 'nature-learning__impact'}, [
          element('span', {class: 'nature-learning__impact-number', 'aria-hidden': 'true'}, String(index + 1).padStart(2, '0')),
          element('h4', {}, local(change.label)), paragraphs(local(change.text)),
          element('details', {}, [element('summary', {}, ui.evidence), paragraphs(local(change.evidence)), sourceList(change.source_ids, true)]),
        ])));
        variantContent.replaceChildren(element('p', {class: 'nature-learning__evidence-tag', 'data-evidence': variant.evidence_kind}, evidenceLabel),
          element('h4', {class: 'nature-learning__variant-title'}, local(variant.label)),
          ...(bilingual(variant.timeline_label) ? [element('p', {class: 'nature-learning__hint'}, local(variant.timeline_label))] : []),
          paragraphs(local(variant.description)),
          ...(scenario.visual === 'earth-system' ? [earthSystemPathway(variant)].filter(Boolean) : []),
          scenarioVisual(scenario, variant), changes,
          element('aside', {class: 'nature-learning__observation'}, [element('h4', {}, ui.exploreQuestion), paragraphs(local(variant.question))]), plantLinks(variant.plant_ids));
        narrationText = [local(scenario.title), local(variant.label), bilingual(variant.narration) ? local(variant.narration) :
          [local(variant.description), ...variant.changes.map(change => local(change.label) + '. ' + local(change.text)), local(variant.question)].join('\n\n')].join('\n\n');
        window.dispatchEvent(new CustomEvent('leaf:nature-context', {detail: root.getLearningContext()}));
      }
      slider.addEventListener('input', () => selectVariant(Number(slider.value)));
      const detail = element('article', {class: 'nature-learning__scenario-detail'}, [
        element('p', {class: 'nature-learning__eyebrow'}, ui.scenarioModel), element('h3', {}, local(scenario.title)),
        element('p', {class: 'nature-learning__lead'}, local(scenario.summary)),
        element('p', {class: 'nature-learning__model-note'}, ui.scenarioNote),
        element('div', {class: 'nature-learning__scenario-controls nature-learning__no-print'}, [states,
          element('label', {class: 'nature-learning__range-label', for: sliderID}, [ui.scenarioState, variantOutput]), slider,
          element('div', {class: 'nature-learning__playback'}, [previous, play, next, tutor, guidedTutor]), element('p', {class: 'nature-learning__hint'}, ui.sequenceNote)]),
        stateAnnouncement, variantContent,
        element('div', {class: 'nature-learning__scenario-bounds'}, [
          element('section', {}, [element('h4', {}, ui.assumptions), element('ul', {}, scenario.assumptions.map(item => element('li', {}, local(item))))]),
          element('section', {}, [element('h4', {}, ui.limits), element('ul', {}, scenario.limits.map(item => element('li', {}, local(item))))]),
        ]), sourceList(scenario.source_ids), ingredientLinks(scenario),
      ]);
      panel.replaceChildren(element('label', {class: 'nature-learning__scenario-picker', for: selectID}, [element('span', {}, ui.scenarioSelect), select]), detail);
      renderVariant(); printTarget = detail; printTitle = local(scenario.title); printButton.disabled = false;
    }
    function renderSources() {
      resetView();
      const panel = panels.get('sources');
      const searchID = id('source-search'); const kindID = id('source-kind');
      const search = element('input', {id: searchID, type: 'search', placeholder: ui.sourcePlaceholder, value: state.sourceQuery, autocomplete: 'off'});
      const kind = element('select', {id: kindID}, element('option', {value: 'all'}, ui.allSourceTypes));
      Object.entries(ui.sourceKinds).forEach(([key, title]) => kind.append(element('option', {value: key}, title))); kind.value = state.sourceKind;
      const count = element('p', {class: 'nature-learning__result-count', role: 'status', 'aria-live': 'polite'});
      const sourceCards = element('div', {class: 'nature-learning__source-grid'});
      const glossary = element('div', {class: 'nature-learning__glossary'});
      const content = element('div', {}, [sourceCards, element('h3', {class: 'nature-learning__section-heading'}, ui.glossary), glossary]);
      function renderResults() {
        const query = normalize(state.sourceQuery).trim();
        const sources = pack.sources.filter(source => (state.sourceKind === 'all' || source.kind === state.sourceKind) &&
          (!query || normalize([source.label, source.publisher, local(source.note), source.id].join(' ')).includes(query)));
        count.textContent = sources.length + ' / ' + pack.sources.length + ' ' + ui.sources;
        sourceCards.replaceChildren(); glossary.replaceChildren();
        if (!sources.length) sourceCards.append(element('p', {class: 'nature-learning__empty'}, ui.noSources));
        sources.forEach(source => {
          const card = element('article', {class: 'nature-learning__source-card'}, [
            element('p', {class: 'nature-learning__eyebrow'}, ui.sourceKinds[source.kind]),
            element('h4', {}, element('a', {href: safeURL(source.url), target: '_blank', rel: 'noopener noreferrer'}, source.label)),
            element('p', {class: 'nature-learning__publisher'}, source.publisher), paragraphs(local(source.note)),
            element('p', {class: 'nature-learning__hint'}, ui.accessed + ': ' + source.accessed),
          ]);
          sourceCards.append(card);
        });
        const terms = pack.glossary.filter(item => !query || normalize(local(item.term) + ' ' + local(item.definition)).includes(query));
        terms.forEach(item => glossary.append(element('details', {}, [element('summary', {}, local(item.term)), paragraphs(local(item.definition)), sourceList(item.source_ids, true)])));
        if (!terms.length) glossary.append(element('p', {class: 'nature-learning__hint'}, ui.noGlossary));
      }
      search.addEventListener('input', () => { state.sourceQuery = search.value; renderResults(); });
      kind.addEventListener('change', () => { state.sourceKind = kind.value; renderResults(); });
      panel.replaceChildren(element('p', {class: 'nature-learning__lead'}, ui.sourceNote), element('div', {class: 'nature-learning__filters nature-learning__no-print'}, [
        element('label', {for: searchID}, [element('span', {}, ui.sourceSearch), search]),
        element('label', {for: kindID}, [element('span', {}, ui.sourceType), kind]),
      ]), count, content);
      renderResults(); printTarget = content; printTitle = ui.sources + ' · ' + ui.glossary; printButton.disabled = false;
      narrationText = ui.sourceNote;
    }
    function renderTab(tab) {
      if (tab !== 'scenarios') scenarioRevision++;
      if (tab === 'learn') renderLearn();
      else if (tab === 'plants') renderPlants();
      else if (tab === 'scenarios') void renderScenarios();
      else renderSources();
    }
    app.append(element('footer', {class: 'nature-learning__publication'}, [
      element('span', {}, ui.release + ': ' + pack.release_id), element('span', {}, ui.published + ': ' + pack.published_at),
    ]));
    updateLevels(); updateProgress(); renderTab(state.tab);
    return {element: app, cleanup, ready() {
      if (!navigateFragment() && root._pendingNatureExplore) exploreRegion({detail: root._pendingNatureExplore});
    }};
  }

  const scenarioCache = new Map();
  const SUPABASE_DEFAULT_URL = 'https://vbqimcwaxcydegqlkkgw.supabase.co';
  function publicStorefrontKey(root) {
    if (root.dataset.supabaseKey) return root.dataset.supabaseKey;
    return ['sb', 'publishable', '25iJ4M8n-lOcpAMwrcSADg_2sA96tCU'].join('_');
  }
  function supabaseHeaders(root, json = false) {
    const key = publicStorefrontKey(root);
    return {apikey: key, Authorization: 'Bearer ' + key, Accept: 'application/json', ...(json ? {'Content-Type': 'application/json'} : {})};
  }
  async function supabaseJSON(root, path, {signal, method = 'GET', body} = {}) {
    const base = (root.dataset.supabaseUrl || SUPABASE_DEFAULT_URL).replace(/\/$/, '');
    const response = await fetch(base + path, {method, signal, credentials: 'omit', headers: supabaseHeaders(root, Boolean(body)), body: body ? JSON.stringify(body) : undefined});
    requireCondition(response.ok);
    return response.json();
  }
  async function loadStaticPack(root, signal) {
    const url = new URL(root.dataset.snapshotUrl, window.location.href);
    requireCondition(['http:', 'https:'].includes(url.protocol));
    const response = await fetch(url.href, {signal, credentials: 'omit', cache: 'force-cache'});
    requireCondition(response.ok);
    const raw = await response.text(); requireCondition(raw.length < 3000000);
    const pack = validatePack(JSON.parse(raw));
    scenarioCache.clear();
    pack.scenarios.forEach(item => scenarioCache.set(item.id, item));
    return pack;
  }
  async function loadSupabasePack(root, signal) {
    const index = await supabaseJSON(root, '/rest/v1/rpc/nature_learning_index', {signal, method: 'POST', body: {}});
    requireCondition(record(index) && Array.isArray(index.scenarios) && index.scenarios.length >= 2);
    const rows = await supabaseJSON(root, '/rest/v1/nature_learning_public_releases?select=release_id,schema_version,published_at,plants:snapshot->plants,lessons:snapshot->lessons,sources:snapshot->sources,glossary:snapshot->glossary,pathways:snapshot->pathways,levels:snapshot->levels,biomes:snapshot->biomes&order=published_at.desc&limit=1', {signal});
    requireCondition(Array.isArray(rows) && record(rows[0]));
    const core = rows[0];
    requireCondition(core.release_id === index.release_id);
    return validatePack({
      schema_version: core.schema_version, release_id: core.release_id, published_at: core.published_at,
      levels: core.levels, biomes: core.biomes, pathways: core.pathways, plants: core.plants,
      lessons: core.lessons, sources: core.sources, glossary: core.glossary, scenarios: index.scenarios,
    }, {scenarioIndexOnly: true});
  }
  function setup(root) {
    if (instances.has(root)) return;
    const app = root.querySelector('[data-nature-learning-app]');
    const status = root.querySelector('[data-nature-learning-status]');
    const retry = root.querySelector('[data-nature-learning-retry]');
    const fallback = root.querySelector('.nature-learning__fallback');
    if (!app || !status || !retry || !root.dataset.snapshotUrl) return;
    const ui = copy[root.dataset.language?.toLowerCase().startsWith('en') ? 'en' : 'de'];
    let controller = null; let observer = null; let cleanup = null; let active = true; let loading = false;
    let packRef = null;
    async function hydrateScenario(scenarioID) {
      if (scenarioCache.has(scenarioID)) return scenarioCache.get(scenarioID);
      const current = packRef?.scenarios.find(item => item.id === scenarioID);
      if (current && Array.isArray(current.variants)) {
        scenarioCache.set(scenarioID, current);
        return current;
      }
      try {
        const detail = await supabaseJSON(root, '/rest/v1/rpc/nature_learning_scenario_detail', {
          signal: AbortSignal.timeout(15000), method: 'POST', body: {scenario_id: scenarioID},
        });
        requireCondition(record(detail) && record(detail.scenario) && detail.scenario.id === scenarioID);
        const plants = new Set((packRef?.plants || []).map(item => item.id));
        const sources = new Set((packRef?.sources || []).map(item => item.id));
        const scenario = validateScenario(detail.scenario, plants, sources);
        scenarioCache.set(scenarioID, scenario);
        return scenario;
      } catch {
        const pack = await loadStaticPack(root, AbortSignal.timeout(15000));
        packRef = pack;
        const scenario = pack.scenarios.find(item => item.id === scenarioID);
        requireCondition(scenario);
        return scenario;
      }
    }
    async function load() {
      if (!active || loading) return;
      loading = true; root.dataset.learningState = 'loading'; retry.hidden = true; status.hidden = false; status.textContent = ui.loading;
      controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        let pack;
        try { pack = await loadSupabasePack(root, controller.signal); }
        catch { pack = await loadStaticPack(root, AbortSignal.timeout(15000)); }
        if (!active) return;
        packRef = pack;
        const built = buildLearningApp(root, pack, hydrateScenario);
        cleanup?.(); cleanup = built.cleanup; app.replaceChildren(built.element); app.hidden = false;
        if (fallback) fallback.open = false;
        status.hidden = true; status.textContent = ''; root.dataset.learningState = 'ready';
        built.ready();
      } catch {
        if (!active) return;
        app.hidden = true; status.hidden = false; status.textContent = ui.failed; retry.hidden = false;
        if (fallback) fallback.open = true;
        root.dataset.learningState = 'fallback';
      } finally { clearTimeout(timer); loading = false; }
    }
    retry.addEventListener('click', load);
    instances.set(root, {destroy() { active = false; controller?.abort(); observer?.disconnect(); cleanup?.(); retry.removeEventListener('click', load); instances.delete(root); }});
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load(); }
      }, {rootMargin: '600px 0px'});
      observer.observe(root);
    } else load();
  }
  function start(container = document) {
    if (container.matches?.('[data-leaf-nature-learning]')) setup(container);
    container.querySelectorAll?.('[data-leaf-nature-learning]').forEach(setup);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start(), {once: true});
  else start();
  document.addEventListener('shopify:section:load', event => start(event.target));
  document.addEventListener('shopify:section:unload', event => {
    const roots = event.target.matches?.('[data-leaf-nature-learning]') ? [event.target] : event.target.querySelectorAll?.('[data-leaf-nature-learning]') || [];
    roots.forEach(root => instances.get(root)?.destroy());
  });
})();
