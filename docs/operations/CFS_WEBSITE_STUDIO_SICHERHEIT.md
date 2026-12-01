# CFS Website Studio – Sicherheitsmodell

- Admin-Lesezugriff: `requireAdmin`.
- Schreibzugriff: `requireAdminMutation`, Same-Origin-Prüfung und zeitlich begrenztes Admin-Step-up.
- CSRF: Origin oder gleich-origin Referer wird serverseitig verlangt.
- XSS: keine Roh-HTML-Ausführung; Text wird serverseitig begrenzt und im Client escaped.
- Komponenten: feste Allowlist, begrenzte Tiefe/Anzahl und 256-KiB-Dokumentlimit.
- URLs: relative interne Pfade oder HTTPS zu einer festen Provider-Allowlist; keine `javascript:`-URLs und keine HTML-Attribute.
- Account-Isolation: jede Abfrage bindet an die Admin-Account-ID.
- CAS: erwartete Revision ist Pflicht; Konflikte werden als 409 zurückgegeben.
- Audit: Create, Draft-Save und Publish werden ohne Request-Body protokolliert.
- Schemafehler: `503 WEBSITE_STUDIO_SCHEMA_REQUIRED`; Sicherheits- und Readiness-Prüfungen werden nicht abgeschaltet.
- Medienauslieferung: Uploads bleiben privat, bis ein Asset in einer tatsächlich veröffentlichten Website-Studio-Version exakt referenziert ist.
