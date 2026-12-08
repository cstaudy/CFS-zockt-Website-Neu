# Verbindliche Statusdefinitionen des Website-Funktionsinventars

Diese Begriffe gelten für `docs/WEBSITE_FUNKTIONSINVENTAR.csv` und den
zugehörigen Validator `scripts/test-website-function-inventory.mjs`.

| Status | Bedeutung |
|---|---|
| `IMPLEMENTIERT` | Die Funktion ist im Website-Code als regulärer, lokaler Produktpfad vorhanden. Das ist kein Beweis für externe Provider-, Geräte- oder Produktionsabnahme. |
| `TECHNISCH IMPLEMENTIERT` | Die Implementierung, Routen und Schutzverträge sind vorhanden; mindestens ein ausdrücklich dokumentierter Nachweis wie Browser-, PG18-, Provider-, Geräte-, Mail-, Storage- oder Produktionsabnahme ist noch offen. Dieser Status ist nicht „vollständig produktiv“. |
| `LOKAL GETESTET` | Der lokale Vertrags- oder Integrationstest für den Inventareintrag wurde ausgeführt. Externe Realabnahmen bleiben davon getrennt. |
| `EXTERNE ABNAHME OFFEN` | Der lokale Implementierungsstand ist beschrieben, aber eine echte Provider-, Mail-, Geräte-, Betreiber- oder manuelle Abnahme fehlt. |
| `UNVOLLSTÄNDIG` | Ein technischer Teilumfang fehlt oder ist bewusst nicht als vollständiger Produktpfad vorhanden. |
| `BEWUSST PAUSIERT` | Der Umfang ist absichtlich deaktiviert oder zurückgestellt, etwa Billing, Multi-Publisher oder optionale Provider. |
| `DEFEKT` | Ein reproduzierter Funktionsfehler liegt vor. |
| `FEHLEND` | Der erforderliche technische Bestandteil ist nicht vorhanden. |
| `ENTFERNT` | Der Bestandteil wurde durch eine verbindliche Scope-Entscheidung aus dem aktiven Produktumfang entfernt; das ist kein fehlender, stillschweigend zu ersetzender Bestandteil. |

Die Statusänderung des Validators erweitert ausschließlich das gültige
Vokabular. Sie wertet keine fehlende Funktion als vollständig aus.
