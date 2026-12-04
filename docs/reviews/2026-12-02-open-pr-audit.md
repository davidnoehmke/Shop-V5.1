# Audit der 21 offenen Alt-PRs vom 2. Dezember 2026

## Ergebnis und zeitlicher Bezug

Geprüft wurden alle 21 zu Beginn der Aufarbeitung offenen Alt-PRs in `davidnoehmke/Shop-V5.1`: #96, #190, #191, #195, #210, #227, #229, #232, #239, #242, #245, #247, #249, #261, #266, #267, #269, #283, #284, #306 und #313. Der gemeinsame Vergleichspunkt ist der feste Main-Commit [`fb3f16242c2775b1ba026a893774e05ab25e3b6c`](https://github.com/davidnoehmke/Shop-V5.1/commit/fb3f16242c2775b1ba026a893774e05ab25e3b6c). Angaben zu Konflikten, Dateigleichheit und Commitzahlen beziehen sich auf diesen Stand, nicht auf einen später bewegten `main`.

**Keiner dieser alten PR-Heads erhielt eine unmittelbare Release-Freigabe.** 20 haben nach einer lokalen Git-Merge-Probe echte Konflikte mit dem Vergleichspunkt. #313 ist konfliktfrei, bleibt aber ein GitHub-Draft mit einem fehlgeschlagenen Pipeline-Check und einer noch zu entscheidenden Analytics-Integration. Die API-Angabe zur Mergefähigkeit wurde nicht mit einer geprüften Release-Freigabe gleichgesetzt.

Die per PR aufsummierte Zahl von Commits außerhalb der Main-Abstammung beträgt **177**. Nach Auflösen der Überschneidungen sind es **136 verschiedene Commits**, darunter **131 Nicht-Merge-Commits**. Diese Zahlen sind **keine Zahl fehlender Funktionen**: Squash-Merges, andere Implementierungen derselben Funktion, gemeinsame Vorfahren mehrerer PRs und später ersetzte Lösungen müssen getrennt betrachtet werden. #306 und #242/#245 liefern konkrete Beispiele dafür.

**Keiner der 21 Alt-PRs wurde im Rahmen dieser Aufarbeitung geschlossen oder pauschal gemergt.** Zwei kleine, auf dem geprüften Main reproduzierbare Defekte wurden anschließend in einem frischen PR behoben. Die hier dokumentierten alten Entwurfs-, Freigabe- und Geschäftsentscheidungen bleiben davon getrennt.

### Nach dem ursprünglichen Audit bereits integriert

| Neuer PR | Bestätigter Merge | Umfang und Bedeutung für diesen Bericht |
|---|---|---|
| [#316](https://github.com/davidnoehmke/Shop-V5.1/pull/316) | [`a04a337036ae2686fa0369d146242eb2d5278934`](https://github.com/davidnoehmke/Shop-V5.1/commit/a04a337036ae2686fa0369d146242eb2d5278934) | Doppelte Produktbildausgabe aus dem Befund zu #284 entfernt; redundanten zweiten DOM-Observer aus #261 entfernt; Homepage-Motion nur auf der Startseite geladen. Keine Übernahme der alten Editorial-, Checkout- oder Startseitendesigns. |
| [#317](https://github.com/davidnoehmke/Shop-V5.1/pull/317) | [`96ba27b4f5bec5fd4a7cd997299e0204d22feb40`](https://github.com/davidnoehmke/Shop-V5.1/commit/96ba27b4f5bec5fd4a7cd997299e0204d22feb40) | Additives Schema für versionierte, quellenbasierte Nature-Explorer-Lernpublikationen. Dies ist ein eigener neuer Arbeitsumfang und keine Freigabe einer alten Bundle-, Assistant- oder Headless-Migration. |

Die Konfliktproben der 21 alten Heads wurden für diese Notiz nicht auf den späteren Main-Stand umgedeutet. Ein künftig weiterbearbeiteter PR benötigt eine neue Prüfung gegen seinen tatsächlichen Integrationsstand.

## Entscheidung je PR

„Entwurf“ bezeichnet in dieser Tabelle teilweise die ausdrücklich begrenzte fachliche Freigabe des PRs. Nur #313 war im erfassten API-Stand tatsächlich mit `draft:true` markiert; die übrigen 20 waren formal keine GitHub-Drafts.

| PR | Geprüfter Umfang | Einstufung | Konkrete nächste Handlung |
|---|---|---|---|
| [#96](https://github.com/davidnoehmke/Shop-V5.1/pull/96) | Ältere Social-Greens-Landingpage, Formular, Termine und Navigation | Durch neuere Umsetzung überholt | #285 bewahren; alte Formulare und feste Zeitversprechen nur nach einer neuen fachlichen Entscheidung übernehmen. |
| [#190](https://github.com/davidnoehmke/Shop-V5.1/pull/190) | Mobiler Substratmischer, Hero, Feedback, LED-Finder und Assistant | Nachbesserung; nützliche UX gezielt retten | Defekten alten Head nicht übernehmen; verbleibende konkrete UX-Änderungen von bereits vorhandenen Funktionen trennen. |
| [#191](https://github.com/davidnoehmke/Shop-V5.1/pull/191) | Bundle-only-Pilot, Liquid-Sperre, Datenmigration und Readback-Werkzeuge | Bewusst gesperrter Pilot | Serverprüfung aller sechs Varianten, native Bundle-Zerlegung, Preis-/Bestands-/Versandentscheidungen und aktuelle Schemabasis klären. |
| [#195](https://github.com/davidnoehmke/Shop-V5.1/pull/195) | Ältere Integration von Substrat-UX, kompakter Darstellung und Katalogverwaltung | Teilweise integriert; verbleibender Umfang überholt oder neu abzugrenzen | Bereits identische Katalogdateien bewahren; Rest gemeinsam mit #190 statt als zweites Gesamtpaket prüfen. |
| [#210](https://github.com/davidnoehmke/Shop-V5.1/pull/210) | Enterprise-V8-Vorschau plus globale Assistant-Änderung | Bewusster Entwurf | Isolierte Vorschau und globale Backend-Änderung trennen; heutige Produktdaten und echte Shopify-Vorschau prüfen. |
| [#227](https://github.com/davidnoehmke/Shop-V5.1/pull/227) | Headless-GELI-Markenwelt und Blumat-Bilddetails | Nachbesserung | Neue Routen gezielt auf aktuelle Bild-/Sprachkonventionen übertragen; Preview-Indexierung bewusst entscheiden. |
| [#229](https://github.com/davidnoehmke/Shop-V5.1/pull/229) | Headless-Produktgalerien und Commerce-Darstellung, Liquid-Sprachwähler | Nachbesserung | Aktuellen `fallbackImage`-Vertrag erhalten und tatsächlichen Produkt-/Warenkorbpfad prüfen. |
| [#232](https://github.com/davidnoehmke/Shop-V5.1/pull/232) | Romberg-Markenwelt und Beratung auf Basis von #229 | Abhängiger Entwurf | Zuerst #229 aktualisieren oder vier eigene Commits sauber auskoppeln; PR-Basis ist nicht Main. |
| [#239](https://github.com/davidnoehmke/Shop-V5.1/pull/239) | Raumplanung, Navigation, Liquid-Collection und alter Foto-API-Rollback | Aufteilen und nachbessern | Raumplanung getrennt übertragen; bestehende Pflanzenfoto-Funktion erhalten. |
| [#242](https://github.com/davidnoehmke/Shop-V5.1/pull/242) | Headless-Bilder, Blogparser und Raumdarstellung | Vollständiges Baumduplikat von #245 | Einen gemeinsamen aktualisierten PR als Träger wählen; Funktionen sind dadurch noch nicht in Main. |
| [#245](https://github.com/davidnoehmke/Shop-V5.1/pull/245) | Derselbe Dateibaum wie #242 | In #249 enthalten, nicht vollständig in Main | Mit #242/#249 konsolidieren; benötigte Blog-/Bild-/Raumfunktionen erhalten. |
| [#247](https://github.com/davidnoehmke/Shop-V5.1/pull/247) | Room Studio, Messpunkte, Import-/Drag-Sicherungen | Nachbesserung | PPFD-/Dimmfehler und EN-Parität beheben; neuere Import-/Drag-Sicherungen bei Konsolidierung behalten. |
| [#249](https://github.com/davidnoehmke/Shop-V5.1/pull/249) | Breiter Headless-Cutover-Kandidat mit #245 und älterem Room Studio | Release-Entwurf mit Checkout-Blocker | Kein Domain-Cutover; aktuellen Checkout-Host und tatsächlichen Commerce-Gate nachweisen, fehlende #247-Sicherungen übernehmen. |
| [#261](https://github.com/davidnoehmke/Shop-V5.1/pull/261) | DOM-/Motion-Optimierung, Editorial-Collection und Seitenübergänge | Technischer Teil in #316 erledigt; Design bleibt Entwurf | Editorial-H1 korrigieren und Design separat entscheiden. |
| [#266](https://github.com/davidnoehmke/Shop-V5.1/pull/266) | Produkt-Ratgeberlabels und Versandtexte | Bereits integriert bzw. durch präzisere Texte ersetzt | Keine alten Texte zurückspielen; spätere administrative Bereinigung möglich. |
| [#267](https://github.com/davidnoehmke/Shop-V5.1/pull/267) | Visuelle Startseite, Produktdialog und Editorial-Komponenten | Bewusster Designentwurf | Aktuelles Startseitenziel klären, Grundpreisunterstützung ergänzen und echte mobile Vorschau prüfen. |
| [#269](https://github.com/davidnoehmke/Shop-V5.1/pull/269) | Produktlabels und App-Embed-Abschaltung | Ziele überwiegend integriert; neuere Vitals-Konfiguration gesondert bewerten | Aktuelle App-Konfiguration nicht durch den alten Gesamtstand ersetzen. |
| [#283](https://github.com/davidnoehmke/Shop-V5.1/pull/283) | Mobiler Checkout, Conversion-Diagnostik und LED-Finder | Funktional integriert bzw. überholt | Später absichtlich deaktivierten Homepage-LED-Finder nicht durch alten Test wieder erzwingen. |
| [#284](https://github.com/davidnoehmke/Shop-V5.1/pull/284) | #283 plus Produktbild-/Versandkorrekturen | Überwiegend integriert; verbliebener Bildfehler in #316 erledigt | Kein erneuter Merge des alten Releasepakets. |
| [#306](https://github.com/davidnoehmke/Shop-V5.1/pull/306) | Nativer Grow Calendar und verpflichtender Theme Check | Vollständig durch #304 integriert | Als bereits integriert dokumentieren; spätere administrative Schließung bleibt gesondert. |
| [#313](https://github.com/davidnoehmke/Shop-V5.1/pull/313) | Vercel Analytics in der Nuxt-Kalender-App | Konfliktfreier GitHub-Draft; noch keine Release-Freigabe | Frische Integration prüfen und Analytics-Datenfluss entscheiden; alten Pipelinefehler korrekt zuordnen. |

## Nachgewiesene Übernahmen, Überholungen und Überschneidungen

### #306: vollständiger Baum bereits durch #304 integriert

Der vollständige Dateibaum von `4961ea1` ist identisch mit dem bereits gemergten Stand `7767ace` aus [#304](https://github.com/davidnoehmke/Shop-V5.1/pull/304): `git diff 4961ea1 7767ace` liefert keinen Unterschied. Damit sind alle 21 betroffenen Dateien und beide funktionalen Änderungen bereits übernommen. Der geprüfte Main enthält außerdem spätere native Kalenderverbesserungen. Dass `git cherry` die einzelnen alten Commits als `+` markiert, widerlegt die Baumgleichheit nach dem kombinierten Squash nicht.

### #96: Social Greens wurde später neu umgesetzt

Die alte Social-Greens-Umsetzung wurde durch [#285 / `a6f68ac`](https://github.com/davidnoehmke/Shop-V5.1/commit/a6f68ac) ersetzt. Die alte Section fehlt zwar unter ihrem früheren Dateinamen auf dem geprüften Main, das aktuelle Social-Greens-Template existiert jedoch in anderer Form. Ein fehlender alter Dateiname ist deshalb kein Nachweis einer fehlenden Seite. Das alte Formular und die festen Termin-/Zeitversprechen sind eigenständige Produktentscheidungen und sollten nicht als vermeintliche technische Reparatur zurückkehren.

### #266 und #269: Texte sind vorhanden, App-Konfiguration hat einen neueren Stand

Die Ratgeber- und Produktdetail-Labels existieren auf Main in DE und EN. Main enthält außerdem die getrennte Beschreibung von Bearbeitungszeit und Versandlaufzeit einschließlich Verfügbarkeitsausnahmen; die ältere #266-Fassung würde präzisere Formulierungen zurücksetzen. Die Weiterentwicklung ist unter anderem über [#257 / `2ac2f08`](https://github.com/davidnoehmke/Shop-V5.1/commit/2ac2f08) und [#275 / `34a5e2f`](https://github.com/davidnoehmke/Shop-V5.1/commit/34a5e2f) nachvollziehbar.

Bei #269 waren Zalify und Essential Trust auf dem geprüften Main deaktiviert. Vitals war dort aktiviert, weil der spätere Shopify-Sync [`8bbc353`](https://github.com/davidnoehmke/Shop-V5.1/commit/8bbc353) ausschließlich diesen Embed von `disabled:true` auf `disabled:false` geändert hatte. Das ist eine konkret nachweisbare neuere Konfigurationsänderung. Ob und welche Popups Vitals tatsächlich zeigt, wurde durch das Lesen des Embed-Schalters nicht festgestellt; App-interne Einstellungen waren nicht Teil dieses Audits.

### #283 und #284: gemeinsamer Verlauf und absichtlich geänderte Startseite

Der komplette #283-Head `5681ddd` ist Vorfahr von #284 (`9da8014`). Dessen sieben Commits dürfen nicht zweimal als unabhängige ausstehende Arbeit gezählt werden. Mobiler Warenkorb-Checkout, bestätigte AJAX-Add-to-Cart-Ereignisse und zustimmungsgebundene Diagnoseereignisse sind bereits vorhanden. Die aktuelle Diagnose ist um spätere Korrekturen und Homepage-Ereignisse erweitert. Die untersuchten Cart-Forms-/LED-Finder-Dateien unterscheiden sich zum Teil nur durch eine abschließende Leerzeile.

[#293 / `ecc8cb8`](https://github.com/davidnoehmke/Shop-V5.1/commit/ecc8cb8) deaktivierte den Homepage-LED-Finder ausdrücklich im Zuge der Vereinfachung der Startseite. Der alte Test aus #283/#284, der eine aktivierte Section verlangt, passt damit nicht zum späteren Seitenaufbau.

Die doppelte Produktbildausgabe auf dem Audit-Main war dagegen ein echter kleiner Defekt: In `sections/main-product.liquid` standen innerhalb derselben Bildschleife zwei `image_tag`-Ausgaben. Die frühere Korrektur war durch [#288 / `0b33f91`](https://github.com/davidnoehmke/Shop-V5.1/commit/0b33f91) wieder überlagert worden. Betroffen waren die Templates, die diese Section tatsächlich verwenden, darunter `product.Standard-Produkt` und `product.substrate-cross`; der Befund wurde nicht pauschal auf jede Produktseite übertragen. **#316 entfernt die doppelte Ausgabe und erhält den aktuellen 1200-Pixel-Pfad.** Versandhinweise waren schon vor dieser Korrektur vorhanden.

### #261: kleine Performancekorrektur erledigt, Editorial-Entwurf bleibt getrennt

Auf dem Audit-Main liefen zwei DOM-Cleanup-Observer, obwohl der erste bereits den erforderlichen inkrementellen Entfernungszweck abdeckte. Der zweite scannte bei Kindänderungen erneut den gesamten Body. `leaf-home-motion.js` wurde zugleich global geladen, obwohl die Datei außerhalb der Startseite sofort zurückkehrte. **#316 beseitigt den redundanten Observer und den unnötigen Download außerhalb der Startseite.**

Die spätere Editorial-Collection und die globalen Seitenübergänge in #261 sind ein anderer Umfang. Im Editorial-Template wird die normale Collection-H1 mit `hide_hero:true` ausgeblendet, während die neue Section nur eine H2 liefert. Vor einer Aktivierung muss die Hauptüberschrift wiederhergestellt werden. Seitenübergänge benötigen eine aktuelle Designentscheidung und eine Prüfung mit reduzierter Bewegung.

### #195: neun Dateien bereits identisch, Rest kein zweiter unabhängiger Funktionssatz

Die ältere Integration kombiniert Themen aus #190, #192 und #194. Neun Dateien sind bytegleich mit dem Audit-Main: die beiden Workflows für Katalogvertrag und kompakte Darstellung, `automation/catalog-sync/core.mjs` und sein Test, `edit-surfaces.mjs` und sein Test, die beiden Dokumente `SOLUTION_FIRST_CONFIGURATOR_STRATEGY.md`/`UNIFIED_CATALOG_SYNC.md` sowie `tests/compact-mobile-theme.test.mjs`. Ein weiterer Commit zur Loox-Section-Reihenfolge ist patch-äquivalent übernommen.

Die verbleibenden Unterschiede betreffen unter anderem die ältere UX aus #190, Sprachwechsel, Theme-Vorschau und globale Assistant-/Template-Dateien. Sie erfordern eine gezielte Prüfung gegen die neueren Implementierungen. Der in der PR-Beschreibung hinterlegte Vorschau-Marker zeigt auf `61686ed`, nicht auf den erfassten Head `e8da507`; er ist keine Freigabe für diesen Head.

### #242, #245, #249 und #247: zwei Dubletten, aber kein vollständiger gemeinsamer Endstand

#242 (`8aff73c`) und #245 (`1cedb74`) haben denselben vollständigen Git-Baum `d80043feb61baaa5dfaa14a5e948dd426581a328`. Unterschiedliche Commitverläufe erzeugen hier keinen zusätzlichen Produktstand. #245 ist wiederum in #249 enthalten. Keine dieser Beziehungen bedeutet, dass die gesamten Funktionen schon in Main liegen.

Der jüngste #247-Stand ist **nicht** vollständig in #249 enthalten. Neuere validierte Import-/Drag-Helfer und zugehörige Tests aus #247 fehlen in #249. Eine Konsolidierung muss diese Sicherungen erhalten. Einen alten Sammel-PR zu mergen und danach die übrigen als „enthalten“ zu schließen wäre durch diese Prüfung nicht gedeckt.

## Konkrete technische und fachliche Blocker

### #190: beschädigter tatsächlicher Head und veralteter Vorschau-Marker

Am tatsächlichen Branch-Head wurden Syntaxfehler durch doppelte Deklarationen/Imports, ungültiges `templates/index.json` und doppelte Locale-Schlüssel bestätigt. Dies ist nicht lediglich ein fehlgeschlagener hypothetischer Merge auf den heutigen Main. Die fehlgeschlagenen Repository-, Theme- und Pipeline-Prüfungen passen deshalb zu einem nicht freigabefähigen Kandidaten. Der alte Vorschau-Marker bindet an `0ca6cb7`, während der erfasste Head `7007a0e` lautet; historische Vorschauergebnisse dürfen nicht auf diesen späteren Head übertragen werden.

Nützliche mobile Konfigurator- oder Feedback-Details lassen sich nach Abgleich mit Main einzeln übernehmen. Die alte Assistant-Fassung deaktiviert Foto-Funktionalität und ist keine geeignete Gesamtersatzversion für den inzwischen weiterentwickelten Assistant.

### #191: offline geprüfter Pilot ist keine nachgewiesene Checkout-Sperre

Die isoliert aus dem tatsächlichen PR-Head ausgeführten **13 Offline-Tests sowie die Bundle-Invarianten bestanden**. Ein zuvor beobachteter historischer JSON-Fehler gehörte zu einem synthetischen Merge-Stand; er wurde dem tatsächlichen PR-Head nicht als eigener Syntaxfehler zugeschrieben.

Die verbleibenden Grenzen sind fachlich und operativ: Für sechs geplante Bundle-only-Varianten ist keine aktuelle serverseitige Durchsetzung belegt. Ein deaktivierter Liquid-Kaufbutton allein erzwingt keine Checkout-Regel. Native Bundle-Komponenten/Zerlegung, andere Verkaufskanäle, Bestände, Einkaufspreise, Versand und widersprüchliche Rabatt-/Preisdaten müssen vor Aktivierung geprüft werden. Der Pilot setzt außerdem bestehende Datenbankstrukturen voraus, deren vollständige Basis nicht in der versionierten Repository-Migrationskette vorliegt. Die damaligen SSOT-Einträge oder Readback-Fixtures belegen keinen heutigen Laufzeitstatus. Bei diesem Audit erfolgte keine Datenbankmutation.

### #210: isolierte Seite mit zusätzlichem globalem Backend-Umfang

Die Enterprise-V8-Section und ihr eigenes Seitentemplate sind nicht in Main integriert. Der PR enthält zusätzlich globale Prompt-/Verhaltensänderungen in `supabase/functions/storefront-assistant/index.ts`; sein Umfang beschränkt sich daher nicht auf eine optisch isolierte Vorschauseite.

Historische Prüfungen beschreiben Produktkanal-, Preis- und Übersetzungskonflikte sowie eine nicht erfolgreich erzeugte Shopify-Themekopie. Diese Informationen sind Freigabehinweise für den alten Kandidaten, keine aktuellen Live-Inventar- oder Preisangaben. Gleiches gilt für die damaligen Fehler im öffentlichen Linkcheck. Für eine Wiederaufnahme sind eine echte unveröffentlichte Shopify-Vorschau, heutige Produktdaten und ein separater Backend-Abgleich erforderlich.

### #227/#229/#232: Markenwelten und Galerien auf aktuelle Verträge übertragen

#227 ergänzt neue deutsche und englische GELI-Routen. Der fehlgeschlagene Theme-Check am erfassten Head betrifft einen veralteten Runtime-Übersetzungsfallback im Liquid-Sprachwähler. Dieser alte Zustand darf bei der Konfliktlösung nicht zurückkehren. Die neuen GELI-Routen tragen `noindex,nofollow`; das ist als Preview nachvollziehbar, aber vor einer suchsichtbaren Veröffentlichung bewusst zu ändern. Die damaligen Katalogqueries sind auf 100 Produkte und 20 Varianten je Produkt begrenzt.

#229 ersetzt die Headless-Komponente `ProductImage`. Der Audit-Main besitzt zusätzlich den Vertrag `fallbackImage`, den die aktuellen Produktrouten mit `product.featuredImage` bedienen. Der PR-Stand unterstützt diesen Parameter nicht. Die Galerie muss in den bestehenden Vertrag eingepasst werden, damit fehlende Variantenbilder nicht zu einem Rückschritt führen. Der als erfolgreich markierte Oxygen-Job übersprang die tatsächliche Commerce-Prüfung mangels Deployment-Token; er belegt keinen erfolgreichen Kaufablauf.

#232 basiert auf dem Branch von #229, nicht auf Main. Seine 17 außerhalb Main liegenden Commits umfassen 13 Vorgänger und vier eigene Commits. Eine konfliktfreie GitHub-Mergeangabe bezogen auf seine PR-Basis wäre kein Nachweis einer sauberen Main-Integration. Sechs originale Romberg-Helpertests wurden isoliert wiederholt und bestanden. Die neue Integration braucht trotzdem einen heutigen DE/EN-Produkt-, Preis-, Varianten- und Bildtest.

### #239: alte Foto-Rücknahme würde heutige Funktionalität entfernen

Der PR mischt Headless-Raumplanung und Navigation mit einer umfangreichen Liquid-Collection-Auslagerung und einem sachfremden Assistant-Rollback. Seine Assistant-Fassung setzt `image_analysis:false`, lehnt `body.image` mit `images_disabled` ab und entfernt den damaligen Analysepfad. Der Audit-Main unterstützt inzwischen validierte Pflanzenfoto-Anfragen mit bis zu drei Bildern. Der alte Rollback ist keine Voraussetzung für die Raumplanung und darf nicht übernommen werden. Belege: [PR-Assistant](https://github.com/davidnoehmke/Shop-V5.1/blob/4aa873a52e1f9108d16d3fd8c8e8ef3cacebb307/supabase/functions/storefront-assistant/index.ts) und [Assistant am Audit-Main](https://github.com/davidnoehmke/Shop-V5.1/blob/fb3f16242c2775b1ba026a893774e05ab25e3b6c/supabase/functions/storefront-assistant/index.ts).

### #247/#249: Messwerte dürfen nicht auf unbelegte Dimmstufen übertragen werden

Im tatsächlichen #247-Code berücksichtigt der Shopify-PPFD-Fallback nur den Abstand. Die Originalausdrücke wurden isoliert ausgewertet: Ein Messwert von 150 µmol/m²/s bei 30 cm wird für 100 %, 75 % und 50 % unverändert als 150 verwendet. Das kann die angezeigte Zielbereichsbewertung verfälschen.

Zusätzlich wird bei Hersteller-Messpunkten ein fehlendes `dimmingPercent` als beliebige Dimmstufe behandelt. Diese zweite Lücke besteht auch in #249. #249 begrenzt zwar seinen Shopify-Fallback korrekt auf 100 %, löst aber die Hersteller-Wildcard nicht. Nur dokumentierte Kombinationen aus Abstand und Dimmung dürfen eine entsprechende Messwertbewertung auslösen; aus unbekannten Kombinationen folgt kein belegter Wert. Die Reproduktion ist ein Code-/Berechnungsnachweis, keine Browser-End-to-End-Prüfung. Beleg: [RoomStudioEditor am #247-Head](https://github.com/davidnoehmke/Shop-V5.1/blob/f19218f9ffb4f10a98cde30b3af0960f8732ae4f/headless/app/components/RoomStudioEditor.tsx).

Fünf originale Tests zu Importvalidierung, ID-/Feldkontrolle, Grab-Offset, Snapping, Undo und Begrenzung wurden für #247 erfolgreich wiederholt. Diese neueren Sicherungen sind zu bewahren. Der neue Editor ist zudem deutsch; die englische Route nutzt nur den älteren RoomPlanner3D. Eine zweisprachige Veröffentlichung benötigt echte Funktionsparität.

### #249: Domainwechsel verlangt einen tatsächlich funktionierenden Shopify-Checkout

Der eigene [README-Stand des PRs](https://github.com/davidnoehmke/Shop-V5.1/blob/cbb6e4abbb756825fd6776dabafbe712189baba2/headless/README.md) beschreibt einen von Shopify gelieferten `cart.checkoutUrl` unter `https://leaferservice.com/cart/c/…`. Ein Umlegen dieses Hosts auf Vercel ohne vorherige Trennung des Checkout-Routings kann den Kaufpfad beeinträchtigen. Die Umgebungsvariable `PUBLIC_CHECKOUT_DOMAIN` allein ändert den autoritativen Shopify-Checkout-URL nicht.

Der dokumentierte Release-Gate verlangt deshalb zuerst den verifizierten Shopify-gehosteten Checkout-Host und anschließend `REQUIRE_HEADLESS_CHECKOUT=1` am tatsächlichen Staging-Produktionsdeployment. Der historische grüne Oxygen-Job übersprang die echte Commerce-Prüfung mangels Token. Aktuelle Checkout-Funktion, URL-Abdeckung und Rollback sind damit nicht nachgewiesen. Im Audit wurde keine Domain umgestellt.

### #267: Entwurfsbeschreibung und tatsächlicher Head unterscheiden sich

Die PR-Beschreibung begrenzt die Arbeit ausdrücklich auf einen nicht zu veröffentlichenden Designkandidaten mit ausstehender echter Mobilprüfung. Der Head enthält inzwischen 17 Einträge in der Startseitenreihenfolge, obwohl die Beschreibung fünf nennt. Main besitzt eine später absichtlich vereinfachte Startseite.

Die neuen Karten und der Produktdialog in `leaf-visual-shop` zeigen Preise, unterstützen aber noch keine `unit_price_measurement`-/`unit_price_with_measurement`-Ausgabe für Produkte, die eine solche Darstellung benötigen. Main hat entsprechende Unterstützung auf Shopflächen später ergänzt. Eine Wiederaufnahme braucht den heute gewünschten Seitenumfang, vollständige Preisdarstellung und aktuelle Vorschauprüfung.

### #313: korrektes Nuxt-Modul, aber kein grüner Gesamtkandidat

Die Einbindung von `@vercel/analytics` als Nuxt-Modul ist im untersuchten PR korrekt. Der rote historische Pipeline-Check ist kein Nachweis eines falschen Modulpfads: 134 von 135 damaligen Pipeline-Tests bestanden; der eine Fehler betrifft eine Homepage-Reihenfolgenannahme. Native Kalender- und Nuxt-Build-/Browserchecks waren grün.

Der PR bleibt dennoch ein unveränderter GitHub-Draft. Er verändert die separate Nuxt-App unter `apps/grow-calendar`, nicht automatisch den nativen Shopify-Kalender. Eine aktuelle Integration muss den heutigen Pipeline-Stand prüfen und den gewünschten Analytics-Datenfluss einschließlich Datenschutzentscheidung klären. Die alte PR-Beschreibung ist weder ein nachgewiesener Live-Tracking-Test noch eine Freigabe zum Aktivieren zusätzlicher Erfassung.

## Aussagekraft von CI und Vorschauen

Die unten verlinkten CI-Ergebnisse gehören jeweils zum angegebenen alten PR-Head. Bei wiederholten Checknamen wurde der zuletzt erfasste Lauf am selben Head ausgewertet. Grüne historische Tests beweisen keine korrekte Konfliktlösung gegen einen späteren Main.

Für #242 fehlen am jüngsten Head LEAF-/Hydrogen-Codechecks; ein grüner Vercel-Deploymentstatus ist vorhanden. #245 besitzt für den identischen Dateibaum grüne Codechecks. Das ist nützliche Dateibaum-Evidenz, ersetzt aber keine neue Integrationsprüfung. Supabase Preview war in den erfassten Checklisten übersprungen; daraus folgt keine geprüfte Datenbankmigration.

Ein öffentlicher DE/EN-Crawl prüft den tatsächlich angesprochenen Storefront-Stand. Ohne einen gültigen, an den genauen Kandidaten gebundenen Preview-Marker ist dies kein Nachweis für dessen Theme-Dateien. Die alten Marker von #190 und #195 stimmen nicht mit ihren erfassten Heads überein. Historische 404 und damalige Katalogzahlen werden hier nicht als aktuelle Produktionsfehler ausgegeben.

[DEPLOYMENT.md](../DEPLOYMENT.md) verlangt visuelle QA einer unveröffentlichten Shopify-Kopie vor einem Theme-Merge, weil Main mit Shopify synchronisiert. Die Storefront-Grenzen im [README](../../README.md) unterscheiden konkrete Fehlerkorrekturen von einer breiten, neu zu entscheidenden Layoutumstellung. Ein Merge von `headless/`-Dateien veröffentlicht deren Funktionen außerdem nicht automatisch im aktiven Liquid-Theme. Die zwei Auslieferungswege und ihre Checkout-/Release-Gates müssen getrennt geprüft werden.

## Empfohlene Reihenfolge der weiteren Aufarbeitung

1. **Bereits erledigte kleine Defekte als erledigt führen:** Produktbild und DOM-/Motion-Optimierung sind durch #316 übernommen. Keine alten Gesamtpakete dafür erneut mergen.
2. **Überholungen dokumentieren:** #306, #266, #96 und die integrierten Teile von #269/#283/#284 anhand der genannten Nachweise administrativ bereinigen, wenn dies gesondert beschlossen wird. Bis dahin bleiben die PRs unverändert offen.
3. **Dubletten konsolidieren:** #242/#245 und den enthaltenen #249-Stand in einem aktualisierten Arbeitsumfang zusammenführen; fehlende neuere #247-Sicherungen berücksichtigen.
4. **Konkrete Regressionen vor jedem Port verhindern:** Foto-API bei #239 erhalten, Produktbildfallback bei #229 erhalten, PPFD/Dimmung bei #247/#249 korrigieren und den Editorial-H1-Fehler aus #261 beheben.
5. **Kleinere fachliche Erweiterungen einzeln integrieren:** GELI, Galerie-/Commerce-Vertrag und darauf aufbauend Romberg eignen sich für getrennte aktuelle Kandidaten. Breite Startseiten-, Bundle-, Analytics- und Headless-Cutover-Entscheidungen bleiben eigene Freigaben.
6. **Jeden neuen Kandidaten am wirklichen Stand prüfen:** Konflikte auflösen, aktuelle Code-/Verhaltenstests ausführen, passende DE/EN-/Mobil-/Vorschau-/Checkout-Prüfung abschließen und erst den geprüften Head mergen. Alte grüne Checks nicht als neue Integrationsfreigabe verwenden.

## Prüfmethodik und Herkunft der Belege

Die Prüfung nutzte die vollständige Git-Historie und zentral bereitgestellte PR-Refs. Verglichen wurden Commit-Abstammung, Patch-Äquivalenz, vollständige Dateibäume, einzelne Implementierungen, PR-Beschreibungen, Head-Check-Runs sowie ausgewählte Fehler-/Skip-Logs. Konflikte wurden mit `git merge-tree` ermittelt; es gab keinen Checkout, keine Änderung des Index und keinen tatsächlichen Merge der alten PRs.

Zusätzliche gezielte Prüfungen: sechs originale Romberg-Helpertests aus #232, fünf originale Room-Studio-Helpertests aus #247, die PPFD-Reproduktion aus unveränderten Ausdrücken und 13 Offline-Tests samt Invarianten für #191. Dies war kein vollständiger neuer Hydrogen-Produktionsbuild und keine visuelle Abnahme sämtlicher alter Oberflächen. Die spätere kleine Korrektur #316 erhielt ihren eigenen Review und ihre eigene QA.

Diese Notiz konsolidiert die Arbeitsbelege `leaf-open-pr-audit.md/.json`, `pr-audit-227-249.md`, `pr-audit-227-249-git.json`, `nature-pr-audit-six-api.json`, `nature-pr-audit-data.json`, `nature-pr-file-comparison.json` sowie die ergänzenden Prüfungen der sechs älteren Kandidaten. Sie übernimmt deren wesentliche Aussagen und feste Git-/CI-Verweise in das Repository; temporäre Arbeitsdateien sind keine Voraussetzung zum Lesen des Ergebnisses.

Die folgenden Anhänge halten die exakten Kandidaten und Konfliktdateien fest. Die Commitzahlen wurden beim Schreiben dieser Notiz nochmals aus den gepinnten lokalen Refs gegen `fb3f16242c2775b1ba026a893774e05ab25e3b6c` berechnet.


## Anhang A: gepinnte Heads, Commitzahlen und historische CI

„Commits“ enthält alle außerhalb des Audit-Mains liegenden Commits / davon Nicht-Merge-Commits. Die Werte einzelner PRs überschneiden sich; sie dürfen nicht als unabhängige Funktionspakete addiert werden. „Konflikte“ zählt unterschiedliche Konfliktdateien der Git-Probe. Die verlinkten CI-Läufe sind historische Belege am jeweiligen Head.

| PR | Geprüfter Head | Commits | Konfliktdateien | Erfasste CI |
|---|---|---:|---:|---|
| #96 | [`989e1d27f652`](https://github.com/davidnoehmke/Shop-V5.1/commit/989e1d27f652752401bc66d8f180b6f9cc624d2e) | 12 / 12 | 4 | Code und Theme Check grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/36338831977). |
| #190 | [`7007a0ee2e29`](https://github.com/davidnoehmke/Shop-V5.1/commit/7007a0ee2e29692b9eef533284279d65aaeabfb3) | 15 / 13 | 4 | Repository, Theme, Pipeline und Links rot; Migration grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41107375862). |
| #191 | [`32eab3284a69`](https://github.com/davidnoehmke/Shop-V5.1/commit/32eab3284a69e1155fda080ffac597eba681bb6e) | 8 / 8 | 1 | Repository, Theme, Pipeline und Links rot; Migration grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/38147603598). |
| #195 | [`e8da507198ba`](https://github.com/davidnoehmke/Shop-V5.1/commit/e8da507198babcac334c93a1b856f8f3c9bcb024) | 8 / 7 | 17 | Vier Codejobs grün; Links rot; Mobile-/Katalogvertrag grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/38293062095). |
| #210 | [`d8a458db889e`](https://github.com/davidnoehmke/Shop-V5.1/commit/d8a458db889ebe745799774e37aef59faaac4529) | 4 / 4 | 3 | Vier Codejobs grün; Links rot; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/39365763423). |
| #227 | [`647a17c2416b`](https://github.com/davidnoehmke/Shop-V5.1/commit/647a17c2416b6ed73aea569d8007b2dad9012bc3) | 7 / 7 | 3 | Theme rot; Hydrogen und übrige Hauptchecks grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41004450698). |
| #229 | [`acffa9fcb381`](https://github.com/davidnoehmke/Shop-V5.1/commit/acffa9fcb381966447b0663b3895274aa1e65a8d) | 13 / 13 | 10 | LEAF/Hydrogen grün; echte Oxygen-Prüfung übersprungen; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41040181212). |
| #232 | [`93f43c96e29f`](https://github.com/davidnoehmke/Shop-V5.1/commit/93f43c96e29f7cae62a0f48c460a415046a82d51) | 17 / 17 | 11 | LEAF/Hydrogen grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41099310719). |
| #239 | [`4aa873a52e1f`](https://github.com/davidnoehmke/Shop-V5.1/commit/4aa873a52e1f9108d16d3fd8c8e8ef3cacebb307) | 3 / 3 | 7 | LEAF/Hydrogen grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41134180813). |
| #242 | [`8aff73c1a68a`](https://github.com/davidnoehmke/Shop-V5.1/commit/8aff73c1a68a8eb277d653e221323a7f49df0af5) | 4 / 4 | 4 | Keine LEAF-/Hydrogen-Checks am Head; Vercel-Status grün; [PR-Checks](https://github.com/davidnoehmke/Shop-V5.1/pull/242/checks). |
| #245 | [`1cedb74351c2`](https://github.com/davidnoehmke/Shop-V5.1/commit/1cedb74351c23f97782e21036b2c20c2c2aee638) | 6 / 5 | 4 | LEAF/Hydrogen grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41189840534). |
| #247 | [`f19218f9ffb4`](https://github.com/davidnoehmke/Shop-V5.1/commit/f19218f9ffb4f10a98cde30b3af0960f8732ae4f) | 18 / 18 | 1 | LEAF/Hydrogen grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41342743383). |
| #249 | [`cbb6e4abbb75`](https://github.com/davidnoehmke/Shop-V5.1/commit/cbb6e4abbb756825fd6776dabafbe712189baba2) | 27 / 25 | 12 | LEAF/Hydrogen grün; echte Oxygen-Prüfung übersprungen; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/41251579372). |
| #261 | [`1bbd1d0f34d0`](https://github.com/davidnoehmke/Shop-V5.1/commit/1bbd1d0f34d0c537dad397c644eb6ebd002ac4a9) | 5 / 5 | 1 | LEAF und Compact-Audit grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/42362804448). |
| #266 | [`45864e16738b`](https://github.com/davidnoehmke/Shop-V5.1/commit/45864e16738b34638cd0176e0e0c70b3d17c7e98) | 3 / 3 | 1 | LEAF grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/43115756882). |
| #267 | [`e31942000de8`](https://github.com/davidnoehmke/Shop-V5.1/commit/e31942000de8fac9027f679e555a4d1161b9b527) | 5 / 5 | 4 | LEAF und Compact-Audit grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/43363803369). |
| #269 | [`5ce0e6e6fb98`](https://github.com/davidnoehmke/Shop-V5.1/commit/5ce0e6e6fb98e180c950f441aaa9882d1b307e60) | 3 / 3 | 3 | LEAF grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/43347473469). |
| #283 | [`5681ddd3ec6b`](https://github.com/davidnoehmke/Shop-V5.1/commit/5681ddd3ec6b1eed0382f3d4116719aacd59e165) | 7 / 7 | 4 | LEAF und Compact-Audit grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/43714172138). |
| #284 | [`9da8014fe428`](https://github.com/davidnoehmke/Shop-V5.1/commit/9da8014fe42817056a13d663e5354f77c33dcf19) | 9 / 9 | 4 | LEAF und Compact-Audit grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/43714734271). |
| #306 | [`4961ea1588fa`](https://github.com/davidnoehmke/Shop-V5.1/commit/4961ea1588fafed03d28e0b66166b606636c63dd) | 2 / 2 | 12 | LEAF sowie native Theme-/Browserchecks grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/45741895123). |
| #313 | [`ed7197aa97f1`](https://github.com/davidnoehmke/Shop-V5.1/commit/ed7197aa97f1cd4fec5f77d33a2e700bec497855) | 1 / 1 | 0 | Pipeline rot; LEAF-Rest und native/Nuxt-Kalenderchecks grün; [Lauf](https://github.com/davidnoehmke/Shop-V5.1/actions/runs/46345707618). |

## Anhang B: konkrete Konfliktdateien am Audit-Main

Die Liste übernimmt die Konflikte aus den dokumentierten `merge-tree`-Proben. Sie ist kein später ausgeführter Merge und enthält keine Anweisung, pauschal eine der beiden Dateiversionen zu übernehmen.

### #96

- `locales/de.default.json`
- `locales/en.json`
- `sections/header.liquid`
- `templates/page.social-greens.json`

### #190

- `automation/codex/storefront-regressions.test.cjs`
- `locales/de.default.json`
- `locales/en.json`
- `templates/index.json`

### #191

- `sections/main-product.liquid`

### #195

- `assets/leaf-compact-content.css`
- `automation/codex/live-links.cjs`
- `automation/codex/live-links.test.cjs`
- `automation/codex/storefront-regressions.test.cjs`
- `automation/codex/theme-preview.cjs`
- `automation/codex/theme-preview.test.cjs`
- `layout/theme.liquid`
- `locales/de.default.json`
- `locales/en.json`
- `sections/header.liquid`
- `sections/leaf-listening.liquid`
- `sections/leafer-substrate-selector.liquid`
- `snippets/leaf-language-selector.liquid`
- `snippets/leaf-shop-assistant.liquid`
- `supabase/functions/storefront-assistant/index.ts`
- `templates/index.json`
- `templates/product.json`

### #210

- `locales/de.default.json`
- `locales/en.json`
- `supabase/functions/storefront-assistant/index.ts`

### #227

- `headless/app/routes/en.brands.blumat.tsx`
- `headless/app/routes/marken.blumat.tsx`
- `headless/app/styles/app.css`

### #229

- `headless/app/components/ProductImage.tsx`
- `headless/app/components/ProductItem.tsx`
- `headless/app/root.tsx`
- `headless/app/routes/_index.tsx`
- `headless/app/routes/collections.$handle.tsx`
- `headless/app/routes/collections._index.tsx`
- `headless/app/routes/en._index.tsx`
- `headless/app/routes/en.products.$handle.tsx`
- `headless/app/routes/products.$handle.tsx`
- `snippets/leaf-language-selector.liquid`

### #232

- `headless/app/components/ProductImage.tsx`
- `headless/app/components/ProductItem.tsx`
- `headless/app/root.tsx`
- `headless/app/routes/_index.tsx`
- `headless/app/routes/collections.$handle.tsx`
- `headless/app/routes/collections._index.tsx`
- `headless/app/routes/en._index.tsx`
- `headless/app/routes/en.brands.romberg.tsx`
- `headless/app/routes/en.products.$handle.tsx`
- `headless/app/routes/products.$handle.tsx`
- `snippets/leaf-language-selector.liquid`

### #239

- `headless/app/components/Header.tsx`
- `headless/app/routes/_index.tsx`
- `headless/app/routes/collections.$handle.tsx`
- `headless/app/routes/en._index.tsx`
- `headless/app/styles/app.css`
- `sections/main-collection.liquid`
- `supabase/functions/storefront-assistant/index.ts`

### #242

- `headless/app/routes/_index.tsx`
- `headless/app/routes/en._index.tsx`
- `headless/app/styles/app.css`
- `headless/app/styles/enterprise-mobile.css`

### #245

- `headless/app/routes/_index.tsx`
- `headless/app/routes/en._index.tsx`
- `headless/app/styles/app.css`
- `headless/app/styles/enterprise-mobile.css`

### #247

- `headless/app/styles/enterprise-mobile.css`

### #249

- `headless/README.md`
- `headless/app/components/LeafEntryGateway.tsx`
- `headless/app/components/SubstrateConfigurator.tsx`
- `headless/app/lib/entry-gateway.ts`
- `headless/app/routes/_index.tsx`
- `headless/app/routes/en._index.tsx`
- `headless/app/routes/en.pflanzenlicht-vergleich.tsx`
- `headless/app/styles/app.css`
- `headless/app/styles/enterprise-mobile.css`
- `headless/app/styles/entry-gateway.css`
- `headless/storefrontapi.generated.d.ts`
- `headless/tests/entry-gateway.test.mjs`

### #261

- `layout/theme.liquid`

### #266

- `locales/de.default.json`

### #267

- `layout/theme.liquid`
- `locales/de.default.json`
- `locales/en.json`
- `templates/index.json`

### #269

- `config/settings_data.json`
- `locales/de.default.json`
- `locales/en.json`

### #283

- `assets/leaf-conversion-events.js`
- `automation/codex/storefront-regressions.test.cjs`
- `sections/main-cart.liquid`
- `templates/index.json`

### #284

- `assets/leaf-conversion-events.js`
- `automation/codex/storefront-regressions.test.cjs`
- `sections/main-cart.liquid`
- `templates/index.json`

### #306

- `.github/workflows/grow-calendar.yml`
- `apps/grow-calendar/README.md`
- `apps/grow-calendar/native/build.mjs`
- `apps/grow-calendar/native/calendar.spec.ts`
- `apps/grow-calendar/native/calendar.ts`
- `apps/grow-calendar/native/fixture-server.mjs`
- `apps/grow-calendar/native/render.ts`
- `assets/leaf-grow-calendar.css`
- `assets/leaf-grow-calendar.js`
- `layout/theme.liquid`
- `sections/leaf-grow-calendar.liquid`
- `templates/page.grow-calendar.json`

### #313

Keine Konfliktdatei; die Probe endete mit Rückgabecode 0. Der Draft-/CI-/Analytics-Entscheidungsstand bleibt davon unberührt.

## Reproduzierbare Lesekommandos

Die lokalen `audit/pr-*`-Refs wurden vorab zentral bereitgestellt. Mit diesen unveränderten Refs lässt sich ein einzelner Vergleich ohne Checkout oder Änderung des Index nachvollziehen:

```bash
AUDIT_MAIN=fb3f16242c2775b1ba026a893774e05ab25e3b6c
AUDIT_PR=refs/remotes/audit/pr-306
git merge-base "$AUDIT_MAIN" "$AUDIT_PR"
git rev-list --left-right --count "$AUDIT_MAIN...$AUDIT_PR"
git cherry "$AUDIT_MAIN" "$AUDIT_PR"
git diff 4961ea1588fafed03d28e0b66166b606636c63dd 7767ace --
git diff refs/remotes/audit/pr-242 refs/remotes/audit/pr-245 --
```

Bei einer Wiederaufnahme zählen der dann aktuelle Main, der tatsächlich beabsichtigte Funktionsumfang und die Prüfungen des neuen Kandidaten. Diese Notiz dokumentiert den festgehaltenen Prüfstand vom 2. Dezember 2026 und die anschließend bereits bestätigten kleinen Übernahmen.
