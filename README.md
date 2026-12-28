# LEAFerservice Shop V5.1

Kanonische, versionierbare Grundlage für LEAFerservice.

## Verbindliche Produktionsroute

```text
Content / Daten:
ChatGPT -> Supabase (SSOT) -> Shopify (Storefront / Commerce-Projektion)

Code / Theme / Migrationen:
ChatGPT -> GitHub PR -> CI -> Merge -> Shopify
                       └────────────> Supabase-Migrationen
```

ChatGPT ist die kontrollierte Orchestrierungs- und Arbeitsebene. Supabase ist die
einzige editierbare SSOT für fachliche Daten. GitHub versioniert Code, Theme,
Migrationen, Prüfregeln und Dokumentation und ist der verpflichtende Release-Gate
für Codeänderungen. Shopify ist Storefront und Commerce-Projektion.

Railway, Notion, Google Sheets, LEAF-OS und frühere Parallel-Syncs gehören nicht
zum produktiven Datenpfad.

## Struktur

| Pfad | Inhalt |
| --- | --- |
| `assets/`, `blocks/`, `config/`, `layout/`, `locales/`, `sections/`, `snippets/`, `templates/` | Shopify Online Store 2.0 Theme im Repository-Stamm |
| `headless/` | Hydrogen-/Vercel-Pilot neben dem Live-Shopify-Theme |
| `supabase/migrations/` | versionierte Supabase-Schema-/Policy-Änderungen |
| `supabase/functions/` | Edge Functions für Assistent, Advisor, Fotoanalyse und Control Plane |
| `automation/content-agent/` | Verträge und Vorlagen für kontrollierte Content-Vorbereitung |
| `automation/codex/` | Policy-/Delivery-Helfer und Tests für CI, kein Scheduler |
| `automation/nature-learning/` | Nature-Explorer-Validierung und Shopify-Projektion |
| `automation/catalog-sync/` | Katalog- und Publikationsverträge |
| `apps/grow-calendar/` | native Kalenderquelle, in das Theme projiziert |
| `tests/` | Theme-Regressionstests, die CI über feste Pfade aufruft |
| `.github/workflows/ci.yml` | Validierung/Tests bei PR und Push |
| `docs/` | Architektur, SEO, Deployment und QA |
| `AGENTS.md` | Einstieg für Coding-Agents; Control Plane bleibt verbindlich |
| `docs/README.md` | Dokumentationsindex |
| `docs/REPOSITORY_MAP.md` | Verzeichnisgrenzen, generierte Dateien und Testorte |

Die verbindliche Produktionsroute und Freeze-Regeln stehen unverändert in den
Abschnitten unten sowie in `docs/SOURCE_OF_TRUTH.md`. Theme-Verzeichnisse,
`headless/`, `supabase/` und `automation/` bleiben an ihren bestehenden Pfaden.

## Betriebsregeln

- Supabase ist die einzige editierbare SSOT für Produkt-, Content-, SEO- und Konfiguratordaten.
- Shopify ist Storefront, Commerce-Ziel und Verifikations-/Rücklesequelle.
- GitHub ist für Theme-/Codeänderungen Pflichtpfad: Branch -> PR -> CI -> Merge -> Shopify.
- Supabase-Schema- und Policy-Änderungen werden in GitHub versioniert.
- Automatisches Zurückstufen aktiver Produkte auf Draft/Archived ist verboten.
- Bestandsverfolgung bleibt deaktiviert; Varianten dürfen weiterverkauft werden.
- Daten-/Contentprojektion erfolgt Supabase -> Shopify.
- Theme-/Codeprojektion erfolgt ausschließlich aus einem gemergten GitHub-Stand.
- Railway, Notion, Google Sheets und LEAF-OS sind vollständig außerhalb der produktiven Runtime.
- Veröffentlichungen und schreibende Änderungen bleiben über die vorgesehenen Freigaben kontrolliert.
- Secrets und Runtime-Zugangsdaten werden nicht in Git versioniert.
- Konfiguratoren bleiben performance-first und browserlokal für hochfrequente Interaktionen; Shopify-spezifische Commerce-Funktionen bleiben austauschbare Randintegration.
- Produktions-Storefronts enthalten keine TypeScript-Quelldateien oder Source Maps; die Portabilitätsregeln stehen in `docs/STOREFRONT_PORTABILITY.md`.

## Storefront-Freeze ab 2026-09-19

Der aktuelle Shopify-Storefront-Stand gilt als stabile Produktionsbasis.

Standardmäßiges Wachstum erfolgt ab jetzt nur noch über:
- neue bzw. verbesserte Produkte inklusive Metafeldern, Medien und interner Verlinkung
- neue bzw. verbesserte Blog-/Ratgeberinhalte inklusive FAQ/HowTo, Quellen und interner Verlinkung

Theme-Struktur, Startseite, Navigation, URL-/Handle-Struktur, Canonicals, Robots-Regeln und grundlegende SEO-Architektur werden nicht mehr proaktiv umgebaut.

Ausnahmen sind nur zulässig, wenn mindestens einer dieser Punkte erfüllt ist:
- ein reproduzierbarer technischer Fehler liegt vor
- Search Console oder Analytics zeigen einen belastbaren negativen Effekt
- eine zwingende technische/gesetzliche Anforderung erfordert die Änderung
- der Owner gibt die Änderung ausdrücklich frei

Jede Ausnahme folgt weiterhin: Ist-Zustand prüfen -> kleinste sichere Änderung -> CI/QA -> Live-Verifikation.

Nach einem erfolgreichen `LEAF CI`-Push auf `main` prüft
`.github/workflows/live-storefront-verify.yml` die reale Storefront nach der nativen
Shopify-GitHub-Synchronisierung. Die Prüfung umfasst zentrale Routen, Liquid-Fehler,
Berater und Shop-Assistent sowie öffentliche DE-/EN-Links. Das Ergebnis steht im
zugehörigen Actions-Lauf; automatische Freeze-Tags oder Beststand-Branches werden
nicht erzeugt.

## Entwicklung

```bash
shopify theme check --path .
shopify theme push --unpublished --store="$SHOPIFY_STORE" --path .
```

Vor einer Veröffentlichung die Checkliste in `docs/DEPLOYMENT.md` ausführen.
