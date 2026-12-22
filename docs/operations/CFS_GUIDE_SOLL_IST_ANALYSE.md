# CFS Guide – SOLL/IST-Analyse (Auftrag 14.7.3)

Stand: 30.11.2026 · geprüfter Ausgangsstand: `808fa03c774a975f2877f510fc22bbcdc8f7e3ba`

## Ergebnis in einem Satz

CFS Guide ist eine tatsächlich laufende, lokale und deterministische Hilfeschicht aus Kontexttexten, FAQ-Antworten, Hilfe-Drawer, vier geführten Journeys und Dashboard-Onboarding. Sie ist keine KI, besitzt keine eigenen Backend-Routen und speichert keinen serverseitigen Lern- oder Fortschrittsstand.

## SOLL und Rekonstruktionsgrundlage

Ein separates historisches CFS-Guide-Pflichtenheft ist im aktuellen Checkout nicht vorhanden. Das SOLL wurde nachvollziehbar aus Auftrag 14.7.3, den vorhandenen Guide-Dateien, den Seiteneinbindungen und den Creator-/Designvorgaben rekonstruiert. Nicht belegte historische Detailwünsche werden nicht als ursprünglich zugesagt ausgegeben.

Der belegte Sollkern ist:

- neue Nutzer durch Account, E-Mail, Sicherheit, Setup und erstes Widget führen;
- Hilfestellung kontextbezogen auf Seiten, Felder, Fehler und Creator-Werkzeuge anbieten;
- wiederholbare Schrittfolgen für Maker, Shop, Cut und allgemeine Hilfe anbieten;
- statische Hilfe und tatsächliche Account-/Statusdaten sauber unterscheiden;
- mobile, zugängliche und visuell einheitliche Integration in die Website liefern;
- keine sensiblen Aktionen, Provideraktionen, OBS-Schreibaktionen oder Adminaktionen selbständig ausführen.

## Komponenten und tatsächliche Funktion

| Komponente | Dateien | IST |
|---|---|---|
| Guide v5 | `assets/js/cfs-guide-v5.js`, `assets/css/cfs-guide-v5.css` | Dynamischer Launcher/Dialog, Kontextkarten, keywordbasierte FAQ, sichere Links, `textContent`/Escaping, `aria-live`, Escape-Schließen und lokale Begrenzung auf 20 Nachrichten. Antworten sind fest im Client hinterlegt. |
| Help Center v6 | `assets/js/cfs-help-v6.js`, `assets/css/cfs-help-v6.css` | Statischer Hilfe-Drawer mit Topics, Seiten-/Feldhilfe und Fehlerhinweisen; Dialog-/Label-/Keyboard-Grundlagen vorhanden; keine API- oder KI-Abfrage. |
| Journeys v1 | `assets/js/cfs-guide-journeys.js` | Vier Journeys: `maker`, `shop`, `cut`, `help`; Highlights und sichere Links; Fortschritt nur in `sessionStorage`; „Selbst geprüft · weiter“ ist eine Nutzerbestätigung, keine technische Funktionsprüfung. |
| Onboarding v4 | `assets/js/cfs-onboarding-v4.js`, `assets/css/cfs-onboarding-v4.css` | Login-/E-Mail-Startpfad und Dashboard-Check mit vier Schritten. Liest `CFS.me()`, Passkey-/MFA-, Setup- und Widgetstatus; vollständiger Zustand kann lokal ausgeblendet werden. |
| Smart Guides R58 | `assets/js/cfs-r58-smart-guides.js`, `assets/css/cfs-r58-smart-guides.css` | Deterministisches Pixel-/Raster-Snapping im Widget Studio. Das ist eine Editorfunktion, kein erklärender Guide und keine KI. |

### Verwendete Status-/Accountdaten

Der Guide selbst besitzt keine Route. Das Dashboard-Onboarding liest:

- `/api/account/passkeys`
- `/api/account/mfa`
- `/api/creator/modules/launcher/state`
- `/api/creator/widget-studio/widgets`

Diese Abfragen liefern Account-/Creatorstatus für den nächsten Hinweis. Sie speichern keinen Guide-Fortschritt und sind keine Guide-API.

## Seiteninventar

Die folgende Liste wurde aus allen 48 `pages/*.html` plus `index.html` im geprüften Checkout erzeugt. „Guide/Help/Journey“ bedeutet, dass alle drei Dateien eingebunden sind; „Onboarding“ ist zusätzlich bzw. allein der Startpfad.

| Seitenumfang | Seiten |
|---|---|
| Guide/Help/Journey, zusätzlich `dashboard.html` mit Onboarding | `account.html`, `audio-studio.html`, `cfs-ai.html`, `cut-studio.html`, `dashboard.html`, `editor.html`, `games.html`, `integrations.html`, `launcher.html`, `launcher-connect.html`, `scene-studio.html`, `settings.html`, `setup.html`, `shop.html`, `shop-product.html`, `stream-maker.html`, `stream-studio.html`, `technical-status.html`, `tiktok.html`, `universal-builder.html`, `widget-studio.html` |
| Onboarding ohne Guide/Help/Journey | `login.html`, `verify-email.html` |
| Editor-Erweiterung zusätzlich | `widget-studio.html` mit Smart Guides R58 |
| Keine Guide-Komponente | `index.html`, `admin.html`, `admin-creators.html`, `beta-acceptance.html`, `beta-feedback.html`, `branding-test.html`, `cfson-lab.html`, `creator-suite.html`, `datenschutz.html`, `error.html`, `forgot-password.html`, `impressum.html`, `launcher-download.html`, `launcher-provider-connect.html`, `merch.html`, `not-found.html`, `nutzungsbedingungen.html`, `obs-setup.html`, `plans.html`, `playstation.html`, `reset-password.html`, `roadmap.html`, `security.html`, `support.html`, `system-check.html`, `website-abnahme.html` |

Admin-Seiten werden durch `data-cfsGuide`-/Pfadschutz nicht als normale Nutzerhilfe behandelt. `admin-creators.html` hat eine separate CFS-AI-Design-Adminfläche, aber keine CFS-Guide-Einbindung.

## Funktionsabgleich

### Tatsächlich vorhanden

- Kontexttexte und sichere Zielseiten für Account, Dashboard, Creator Studios, Shop, Launcher, TikTok, OBS, CFS AI und weitere bekannte Pfade.
- Statische Antworten zu Fehlern, Export/Cut, Audio, Games, CFS AI/Ollama, Shop/Maker, OBS, Start, Passkey, MFA, Widgets, TikTok, Launcher, Stream, Plan, E-Mail, Passwort und Support.
- Accountbezogener Hinweis aus real gelesenen Passkey-/MFA-Daten, sofern ein authentifizierter Account vorliegt.
- Hilfe für Seiten, einzelne Felder und erkannte Status-/Fehlermeldungen.
- Vier lokale Journeys mit Zurücksetzen, Highlights und Links.
- Dashboard-Onboarding mit realem Account-/Creatorstatus und lokalem Ausblenden nach vollständigem Check.
- Dialog-/Live-Region-/Escape-Grundlagen und gemeinsame Marineblau/Cyan/Weiß-CSS-Schichten.

### Nicht vorhanden oder unvollständig

- Keine freie semantische Suche und keine generative Antwort; unbekannte Fragen fallen auf statischen Text zurück.
- Kein serverseitiger Fortschritt, kein belastbares Resume über Geräte/Tabs und keine Fortschrittsmigration.
- Journey-Schritte werden nicht technisch verifiziert; die Bestätigung ist nur ein Klick.
- Kein eigener Backend-Speicher, keine Guide-Analytics und kein serverseitiges Redaktionssystem.
- Kein vollständiger Tour-/Tooltip-Mechanismus für jede Website-Funktion. Hilfe ist auf vorhandene Seiten-/Feldkarten begrenzt.
- Kein separater Skip-/Disable-Schalter für einzelne Journeys. `data-cfsGuide="off"` bzw. `data-cfsHelp="off"` ist ein Entwickler-/Seitenflag, kein Nutzerprofilfeature.
- Manuelle Screenreader- und geschützte Browserabnahme sind offen; der aktuelle Edge-CDP-Blocker lag bei `Page.enable`/GPU-Prozess und wurde nicht umgangen.

## Aktualität und entfernte Streamdesignpakete

Ein gezielter Text-/Referenzscan der Guide-, Help- und Onboarding-Dateien findet keine IDs oder direkten Links auf den entfernten 31er-/16er-/496er-Katalog, `design-vorschau.html`, `original-design.html` oder ein aktives Streamdesignpaket. Die Journey-Links `#makerShopTemplates`, `#title`, `#save` und `#controls` existieren im aktuellen HTML.

Die allgemeinen Begriffe „Vorlage“, „Shop“ und „integrierte Looks“ können bei einer späteren redaktionellen Prüfung trotzdem mit den entfernten Paketangeboten verwechselt werden. Der Stream Maker weist an mehreren Stellen ausdrücklich auf eigene Designs hin; diese Formulierungen sollten vor einer endgültigen Nutzerfreigabe gegen die Scope-Entscheidung 14.6.2 gelesen werden. Eine Funktion wurde hier nicht geändert.

## Design, Mobile und Accessibility

Die gemeinsame CSS-Integration ist technisch vorhanden und die statische Responsive-Prüfung deckt 58 Seiten bei 980/760/520 px ab. HTML-Integrität prüfte 55 Seiten sowie 2.339 IDs und 87 lokale Anker. Das belegt keine vollständige visuelle oder manuelle Screenreader-Abnahme. Eine aktuelle authentifizierte Screenshot-Matrix konnte wegen des bekannten Edge-CDP-`Page.enable`-Timeouts nicht neu erzeugt werden; vorhandene redigierte 14.7.2-Nachweise bleiben unverändert gültig für den UI-Stand.

## Nutzen

CFS Guide reduziert Einstiegsfriktion und verweist deterministisch auf vorhandene Werkzeuge. Sein Nutzen liegt in lokaler Orientierung und sicherer Navigation, nicht in automatischer Problemlösung oder KI. Für eine Gesamtabnahme ist die Komponente als technisch vorhandene, aber teilweise unvollständige Hilfeschicht auszuweisen.

## Konkrete offene technische Arbeiten

1. Guide-Text-/Linkinventar redaktionell gegen alle aktuellen Seiten und die Entfernung der Streamdesignpakete prüfen.
2. Dedizierte Vertragstests für Dialog, Journey-Links, Deaktivierung, Statusabfragen und Escape-/ARIA-Verhalten ergänzen.
3. Entscheidung treffen, ob dauerhafter, accountgebundener Fortschritt benötigt wird; erst danach Datenmodell/API entwerfen.
4. Manuelle Mobile-, Keyboard- und Screenreader-Abnahme durchführen.
5. Nicht behaupten, dass Journeys fachlich verifiziert werden, solange es nur Klickbestätigungen sind.

## Nachweise

- `assets/js/cfs-guide-v5.js`
- `assets/js/cfs-help-v6.js`
- `assets/js/cfs-guide-journeys.js`
- `assets/js/cfs-onboarding-v4.js`
- `assets/js/cfs-r58-smart-guides.js`
- `docs/WEBSITE_FUNKTIONSINVENTAR.csv`
- `docs/WEBSITE_FUNKTIONSINVENTAR_STATUS.md`
- `scripts/test-html-integrity.mjs`
- `scripts/test-responsive-contract.mjs`
