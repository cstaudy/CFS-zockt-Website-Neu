# Website 3 – Inventarabgleich 59 gegen 49

Stand: 01.12.2026. Der vermeintliche Unterschied ist eine Zählgrenze, keine unbeabsichtigte Entfernung.

| Zählung | Umfang | Ergebnis |
|---|---|---:|
| Vollständiges Repository-Inventar | alle HTML-Dateien außerhalb von `.git`, `node_modules` und `_codex_sources` | 59 |
| Reguläre Website | `index.html` plus `pages/*.html` | 49 |
| Technische Endpunkte | Callback-, Runtime-, Widget-, OBS- und Designprobe-Seiten | 10 |

## Die zehn technischen Dateien

| Datei | Zweck |
|---|---|
| `auth/tiktok/callback.html` | TikTok-Callback-Ausgabe |
| `games/runtime.html` | geschützte Games-Runtime |
| `launcher/renderer/index.html` | Windows-Launcher-Renderer |
| `assets/cfson/obs-probequelle.html` | lokale OBS-Probequelle |
| `docs/design/ORIGINALDESIGN_FONT_PROBEN.html` | lokale Font-/Designprobe |
| `widgets/follower-goal.html` | Widget-Runtime |
| `widgets/output.html` | Universal-Output |
| `widgets/scene.html` | Scene-Runtime |
| `widgets/stream-maker.html` | Stream-Maker-OBS-Ausgabe |
| `widgets/studio.html` | Widget-Runtime |

Alle 59 Dateien bleiben im Funktionsinventar erfasst. Die 49 regulären Seiten bleiben über Sitemap, Navigation und HTML-/Responsive-Verträge abgedeckt. Es wurde keine reguläre Seite, kein Creator-Werkzeug und kein API-Einstieg aufgrund dieser Zählkorrektur entfernt.

Reproduktion: `npm.cmd run test:inventory-reconciliation`.
