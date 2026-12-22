# CFS AI – SOLL/IST-Analyse (Auftrag 14.7.3)

Stand: 30.11.2026 · geprüfter Ausgangsstand: `808fa03c774a975f2877f510fc22bbcdc8f7e3ba`

## Ergebnis in einem Satz

CFS AI ist aktuell eine geschützte Admin-UI und ein bewusst pausierter Integrationsentwurf. Im aktuellen Repository existiert keine funktionsfähige KI-Anbindung, kein Provider-/Modelladapter und keine echte Antwortgenerierung.

## Rekonstruiertes SOLL

Die ursprüngliche Zielvorstellung ist aus `pages/cfs-ai.html`, `assets/js/page-cfs-ai.js`, den CFS-AI-Konfigurationshinweisen und dem Creator-Modulkatalog rekonstruiert. Belegt sind: ein Admin-Project-Chat mit Websitewissen/Skills/Plattformmatrix, Template-/Preview-Vault, Vorschläge/Proposals mit Vorschau und expliziter Freigabe, Roadmap sowie eine ausgehende Bridge zu einem lokalen Dienst/Ollama. Nicht belegt sind konkrete historische Provider, ein bestimmtes Modell, automatische Contentveröffentlichung oder eine verbindliche Nutzer-KI für jedes Creator-Konto.

Vorgesehene, aber im Checkout nicht als produktiv belegte Anwendungsfälle sind damit Hilfen bei Website-/Plattformfragen, Content-/Streamideen und vorbereiteten Creator-Proposals. Eine automatische sensible Aktion sollte nach dem dokumentierten UI-SOLL gerade nicht erfolgen.

## Komponenten und API-Abgleich

| Bereich | Frontend-SOLL/IST | Server-IST |
|---|---|---|
| Private Seite | `pages/cfs-ai.html`, `page-cfs-ai.js`; `CFS.requireAuth()` und clientseitige `me.admin`-Prüfung; `noindex/nofollow/noarchive` | Seite ist erreichbar, aber die Rollenprüfung der UI ist kein Ersatz für eine API-Autorisierung. |
| Status | UI erwartet `data.gateway`, Worker-/Service-/Ollama-Metadaten und `chat_model` | `/api/creator/cfs-ai/status` liefert nur `enabled`, `configured`, `provider:null`, `status` und eine Meldung. Das erwartete `gateway`-Objekt fehlt; selbst bei gesetzten Umgebungsvariablen kann die UI deshalb den Status falsch als deaktiviert behandeln. |
| Bridge | UI erklärt Outbound-HTTPS, Heartbeat und lokale Ollama-Prüfung | `/bridge` liefert `connected:false`, `provider:null` und eine statische Meldung; kein Worker-/Heartbeat-/RPC-Nachweis. |
| Knowledge/Roadmap/Proposals | UI kann Listen, Detail, Preview und Aktionen darstellen | `/knowledge`, `/roadmap`, `/proposals` liefern leere Listen. Detail-, Preview- und Aktionspfade fallen in den generischen 501/503-Pfad. |
| Chat | Eingabe mit Modus und lokalem Verlauf der aktuellen Seite; POST `/chat` | `/chat` ist nicht implementiert: bei deaktivierter Konfiguration 503, bei aktiv gesetztem Flag 501. Es wird keine Antwort generiert. |
| Templates | Laden, Filter, Harvest, Status und Proposal-Aktionen im Client | `/templates` und die Unterpfade sind nicht implementiert. `assets/data/cfs-ai-designs-v32068.json` enthält eine leere Designliste. |
| Admin-Creator-Designfactory | `admin-creators.html` und `admin-cfs-ai-design-v32070.js` rufen `/api/admin/cfs-ai/design-factory/*` auf | Im aktuellen `server.js` ist kein passender `design-factory`-Routeblock vorhanden. Diese UI ist damit ein vorbereiteter bzw. derzeit nicht nachweisbarer Pfad. |

Der generische Serverblock akzeptiert GET/POST, prüft aber nur `currentAccount(req)`. Ein `requireAdmin()`/Rollencheck fehlt dort. Es gibt keine AI-spezifischen Datenbankabfragen, keine Account-gebundene AI-History und keine persistente Proposal-/Knowledge-Struktur in diesem Pfad. Das ist ein technischer Sicherheits- und Vollständigkeitsblocker für jede Aktivierung, keine aktivierte Schwachstelle, solange der Bereich deaktiviert bleibt.

## Anbieter, Modelle, Schlüssel und Kosten

- Im Repository sind keine Aufrufe zu OpenAI, Anthropic, Gemini oder einem anderen externen Modellanbieter vorhanden.
- Ollama wird in UI-/Setup-Texten als möglicher lokaler Dienst genannt, aber nicht aus dem aktuellen Server heraus aufgerufen.
- Konfigurationsnamen sind `CFS_AI_ENABLED`, `CFS_AI_TRANSPORT`, `CFS_AI_BRIDGE_TOKEN` und `CFS_AI_BASE_URL`. Ein funktionsfähiger Provider-/Modellvertrag ist daraus nicht ableitbar.
- Es ist kein echter Anbieter-API-Key vorhanden oder erforderlich, weil keine KI-Anfrage ausgeführt wird. Der Bridge-Token wäre ein Integrationsgeheimnis und darf nur außerhalb des Repositories gesetzt werden.
- Aktuelle KI-Kosten entstehen nicht, da keine KI-Anfragen stattfinden. Bei späterer Aktivierung entstünden mindestens lokale Rechen-/Betriebskosten für Ollama oder Provider-/Netzwerk-/Worker-Kosten. Konkrete Preise sind mangels festgelegtem Anbieter nicht seriös bestimmbar.

## Sicherheit, Datenschutz und Isolation

### Nachweisbar

- Keine Secrets im Repository; die UI weist auf externe Secret-Konfiguration hin.
- Chat- und UI-Ausgaben werden escaped; Proposal-Preview ist als leeres Sandbox-`iframe` vorgesehen.
- Die Seite fordert Authentifizierung und leitet Nicht-Admins in der UI um.
- Es gibt keine aktive autonome Code-, Shop-, Provider-, OBS- oder Accountaktion.

### Nicht nachweisbar bzw. fehlend

- Serverseitige Admin-Autorisierung für `/api/creator/cfs-ai/*`.
- Account-Isolation, da es im Routeblock keine AI-Daten gibt, die isoliert werden könnten.
- Gesprächsspeicherung, Löschung, Aufbewahrung, Export und Datenschutz-Consent.
- Prompt-Injection-Abwehr, Werkzeug-Allowlist, Kontext-/Datei-Allowlist, Quoten, Kostenbudget, Audit und Missbrauchsschutz.
- Echtes Proposal-Review, Rollback und sichere Ausführung; die UI beschreibt diese Ziele, die Routen sind nicht implementiert.
- Beweis, dass Websitewissen, Plattformmatrix oder Creator-Projekte tatsächlich als Retrieval-Kontext an ein Modell übergeben werden.

## Tatsächliche Funktionseinstufung

| Einstufung | Bestand |
|---|---|
| Funktionsfähig lokal | Authentifizierte Admin-Seitenstruktur, Statusdarstellung, leere Listen-/Fehlerzustände und clientseitige Escaping-/UI-Logik. |
| Vorbereitet | Chatformular, Template-Vault, Harvest, Proposal-Queue, Roadmap, Bridge-Setup, Admin-Designfactory-UI. |
| Nicht implementiert | Inference/Antwortgenerierung, Provider-/Modelladapter, Bridge-RPC/Heartbeat, persistente Historie/Knowledge/Roadmap/Proposals, sichere Proposal-Übernahme, Designfactory-Backend. |
| Externe Realabnahme | Erst nach einer gesonderten Architektur- und Sicherheitsfreigabe: lokaler Dienst/Worker, Ollama oder ein ausdrücklich gewählter Provider, Rate-/Kostenkontrolle und manuelle Adminabnahme. |

Es wurden keine KI-API-Aufrufe, keine Providerkonten und keine echten Schlüssel verwendet. Synthetische oder leere Serverantworten werden nicht als KI-Nachweis ausgegeben.

## Zusammenspiel mit CFS Guide

CFS Guide enthält statische Hinweise zu „CFS AI“, Ollama und Bridge und verlinkt auf die CFS-AI-Seite. Eine gemeinsame Wissensquelle, ein Kontextvertrag oder ein geteilter Retrieval-/Versionsstand existiert nicht. Dadurch besteht ein Widerspruchsrisiko: Guide-Texte können einen möglichen Service beschreiben, während die aktuelle API nur deaktiviert/leer antwortet. Die Systeme sind funktional nicht gekoppelt; sie teilen nur Website-Shell und Navigationskontext.

## Konkrete fehlende technische Implementierungen

1. Serverseitige Admin-Rollenprüfung vor jedem AI-Endpunkt.
2. Versionierter Provider-/Modelladapter mit einem ausdrücklich genehmigten lokalen oder externen Ziel.
3. Sichere Outbound-Bridge mit authentifiziertem Heartbeat, Replay-/Nonce-Schutz, Timeout und Audit.
4. Persistenzmodell für History, Knowledge, Roadmap und Proposals mit Account-/Admin-Isolation und Löschkonzept.
5. Chat-/Context-Pipeline mit Allowlist, Prompt-Injection-Regeln, Größenlimit, Redaction und Fehler-/Quota-Verhalten.
6. Proposal-Preview als unveränderliche Vorschau, menschliche Freigabe, Audit, Rollback und keine automatische Veröffentlichung.
7. Kostenbudget, Limits und Monitoring sowie Datenschutz-/Nutzungsinformation.
8. Contract-/Integrationstests für alle UI-Routen und der fehlenden `design-factory`-Pfade.

## Nachweise

- `pages/cfs-ai.html`
- `assets/js/page-cfs-ai.js`
- `assets/js/admin-cfs-ai-design-v32070.js`
- `assets/data/cfs-ai-designs-v32068.json`
- `server.js` (CFS-AI-Routeblock)
- `src/creator-module-catalog.js`
- `docs/operations/CREATOR_MODULE_CATALOG.md`
- `docs/operations/TECHNISCHE_ABSCHLUSSMATRIX_WEBSITE3.md`
- `docs/WEBSITE_FUNKTIONSINVENTAR.csv`
