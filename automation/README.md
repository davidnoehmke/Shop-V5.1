# Automation

## Produktive Pfade

### Daten-/Content-Projektion

`ChatGPT -> Supabase (SSOT) -> Shopify (Storefront / Commerce-Projektion)`

ChatGPT übernimmt kontrollierte Orchestrierung und Vorbereitung. Supabase bleibt
die einzige editierbare fachliche SSOT und Shopify die produktive Commerce-Projektion.

### Theme-/Code-Projektion

`ChatGPT -> GitHub PR -> CI -> Merge -> Shopify`

Theme-, Liquid-, JavaScript-, Template-, CI- und strukturbezogene Änderungen laufen
zwingend über GitHub. Ein erfolgreicher CI-Lauf macht eine Änderung freigabefähig,
veröffentlicht sie aber nicht automatisch.

Dieses Repository enthält keinen produktiven Zeitplaner oder Runtime-Pfad für
Railway, Notion, Google Sheets oder LEAF-OS.

## Verbleibende Komponenten

- `content-agent/`: Verträge, Prompts und Hilfsdateien für kontrollierte Content-Vorbereitung. Keine automatische Veröffentlichung.
- `codex/`: Policy-, Prüf- und Delivery-Helfer, die von CI-Tests verwendet werden. Kein eigenständiger Scheduler.
- `nature-learning/`: Validierung und Shopify-Projektion veröffentlichter Nature-Explorer-Inhalte. Generierte Theme-Dateien nicht von Hand ändern.
- `catalog-sync/`: Verträge für Katalog-Editierflächen und Publikationsgates.
- `db-permissions/`: Regressionstests für Datenbankrechte.
- `encrypted-db-backup.sh`: Hilfsskript für verschlüsselte Backups, kein Runtime-Scheduler.

Supabase-Migrationen und Edge Functions liegen unter `supabase/`, nicht unter
`automation/`. Die Verzeichnisgrenzen stehen in `docs/REPOSITORY_MAP.md`.

Die primäre CI-Action ist `.github/workflows/ci.yml`; zusätzlich prüft
`.github/workflows/live-storefront-verify.yml` den Storefront nach erfolgreicher CI auf `main`.
Die CI validiert Repository, Theme, Migrationen und Pipeline-Code. Sie synchronisiert keine Fremddatenbank und
aktiviert keine externe Legacy-Verbindung.

## Storefront-Freeze

Seit 2026-09-19 sind proaktive Theme-/SEO-UX-Umbauten deaktiviert. Der Content-Agent
bereitet standardmäßig nur Produkt- und Blog-Kandidaten vor. SEO-/UX-Änderungen sind
nur on-demand zulässig, wenn ein verifizierter Fehler, ein belastbares Signal aus
Search Console/Analytics, eine zwingende technische/rechtliche Anforderung oder eine
explizite Owner-Freigabe vorliegt.


## Live-Verifikation

`.github/workflows/live-storefront-verify.yml` läuft nach einem erfolgreichen
`LEAF CI`-Push auf `main`. Der Workflow wartet auf die native Shopify-Synchronisierung
und prüft zentrale Routen, Liquid-Fehler, Berater, eine echte Antwort des globalen
Shop-Assistenten und öffentliche DE-/EN-Links. Der Actions-Lauf dokumentiert das
Ergebnis. Der Workflow erzeugt keine Freeze-Tags oder Beststand-Branches.
