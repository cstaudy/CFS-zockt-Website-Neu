# CFS Website Studio – Architektur

## Laufzeit

`pages/website-studio.html` ist die Admin-Oberfläche. `assets/js/website-studio.js` rendert nur aus validierten Dokumentdaten. `src/website-studio.js` kapselt Authentifizierung, Allowlist, CAS-Revisionen, Versionen, Publish und Audit. `server.js` stellt Admin-Routen und den öffentlichen Read-only-Projektionspfad bereit.

## Entwurfsschema

Der additive Entwurf enthält `website_studio_pages`, `website_studio_page_versions`, `website_studio_designs`, `website_studio_navigation`, `website_studio_media` und `website_studio_audit`. Alle Objekte sind accountgebunden oder referenzieren einen accountgebundenen Owner. Cascade-/Set-null-Regeln und Indizes sind im SQL dokumentiert.

## Freigabegrenze

Der Entwurf ist nicht Teil der regulären Migrationen 001–036. Ein Schema-Review, Backup/Restore-Test und die ausdrückliche Freigabe sind vor Registrierung erforderlich.
