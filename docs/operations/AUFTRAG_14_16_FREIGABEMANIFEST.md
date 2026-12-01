# Auftrag 14.16 – Freigabemanifest

Stand: 2026-12-01

## Code

- Commit: wird im finalen Paketmanifest und Übergabebericht mit dem vollständigen finalen SHA geführt.
- Ausgangscommit: `99070b83ab40250bfeceb2a7a04abb95163e9597`
- Arbeitsbaum: nach dem Manifest-Commit sauber erwartet.

## Neue 14.16-Bestandteile

- `pages/website-studio.html`
- `assets/css/website-studio.css`
- `assets/js/website-studio.js`
- `src/website-studio.js`
- `docs/operations/WEBSITE_STUDIO_ADDITIVE_MIGRATION_DRAFT.sql`
- `scripts/test-website-studio.mjs`
- `scripts/test-website-studio-schema-isolated.mjs`
- `pages/shop-admin.html`
- `assets/css/shop-admin.css`
- `assets/js/shop-admin.js`
- `docs/operations/WEBSITE3_SCHEMA_FREIGABE_GESAMTENTWURF.sql`
- `scripts/test-website3-schema-bundle.mjs`
- Website-Studio-, Schema-, Sicherheits-, Bedienungs- und Testdokumentation.

## Nachweise

- `npm.cmd run check`: bestanden.
- `npm.cmd run test:website-studio`: bestanden.
- `npm.cmd run test:website3-schema-bundle`: bestanden; gemeinsamer Entwurf statisch geprüft, nicht registriert.
- `npm.cmd run test:website-studio-schema`: ohne explizite lokale Test-DATABASE_URL sicher übersprungen; keine DB kontaktiert.
- Lokaler DB-loser HTTP-Smoke: Studio-Seite 200, Admin-API unauthenticated 401, `/api/ready` 503 ohne DB, Public-Site-Fallback 200.
- Browser/CDP-Screenshots dieses Entwicklungsstands: nicht aufgenommen, da der zulässige Browserkanal nicht verfügbar war. Vorhandene 14.15-Captures bleiben als älterer Stand gekennzeichnet.

## Schutzgrenzen

Keine regulären Migrationen registriert, keine Produktionsdatenbank, keine OAuth-Zustimmung, keine externen Veröffentlichungen/LIVE-Streams, keine OBS-Schreibaktion, kein Push/Merge/Deployment. Migration 026 bleibt Produktionsfreigabeblocker.
