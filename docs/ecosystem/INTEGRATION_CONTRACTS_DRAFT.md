# cfs_zockt Ecosystem – Schnittstellenentwurf v0.1

**Status: ENTWURF – keine der unten vorgeschlagenen Cross-Product-Routen ist als implementiert oder freigegeben belegt.**

Dieser Vertrag legt Sicherheits- und Datenformen für spätere lokale Integrationsspikes fest. Er öffnet keine Produktionsschnittstelle und ändert weder Datenbanken noch bestehende Authentifizierung.

## Gemeinsame Regeln

- Jede Anwendung behält zunächst ihre eigene Laufzeit, Datenbank, Session und Release-Pipeline.
- Keine Anwendung liest direkt in die Datenbank einer anderen Anwendung.
- Keine Passwörter, Refresh-Tokens, Session-Secrets oder Provider-Geheimnisse zwischen Anwendungen kopieren.
- E-Mail-Gleichheit ist keine Kontoverknüpfung. Eine Verknüpfung erfordert eine ausdrückliche, authentifizierte Zustimmung beider Seiten.
- Jede Objektabfrage und -änderung bindet `tenant_id`, `product_id` und Eigentümer/ACL serverseitig ein.
- Nicht verfügbare, unbekannte oder nicht genehmigte Daten werden nicht als Nullwert oder Erfolg ausgegeben.
- Integrationsantworten tragen `contract_version`, `request_id`, Zeitstempel und einen begrenzten Fehlercode. Keine Tokens oder URLs mit Geheimnissen im Log.
- Neue Routen unter `/api/ecosystem/v1/` sind nur ein Vorschlag. Vorhandene Routen bleiben maßgeblich, bis ein isolierter Prototyp samt Tests freigegeben ist.

## 1. Identität und Produktberechtigungen – vorgeschlagen, nicht implementiert

Austausch über einen standardisierten, kurzlebigen, produktgebundenen Authorization-Code-/PKCE-Fluss. Die bestehende Website-Identität ist nur ein möglicher Identity-Provider; sie ist noch nicht als Ökosystem-SSO bestätigt. Authorization-Codes müssen einmalig, kurzlebig, an registrierte Redirect-URI, Client und Produkt-Audience gebunden sein und den passenden PKCE-Verifier verlangen. Das Zielprodukt erstellt nach erfolgreichem Austausch eine eigene lokale Sitzung; es übernimmt kein Session-Cookie eines anderen Produkts.

Minimale Claim-/Antwortform:

```json
{
  "contract_version": "0.1",
  "issuer": "<approved issuer>",
  "subject_id": "<opaque stable id>",
  "product_id": "<audience-bound product>",
  "permissions": ["<scoped permission>"],
  "issued_at": "<RFC3339>",
  "expires_at": "<RFC3339>",
  "grant_id": "<opaque one-time grant id>",
  "request_id": "<opaque id>"
}
```

Der Vertrag hat ein ausführbares Vorschlagsschema und synthetische Form-/Grenzwerttests in `docs/ecosystem/contracts/identity-grant-v0.1.schema.json` und `docs/ecosystem/contracts/test-identity-grant-contract.mjs`; ausführen mit `node --test docs/ecosystem/contracts/test-identity-grant-contract.mjs`. Getestet werden Form, Produktbindung und eine maximale Lebensdauer von fünf Minuten. Die Tests verifizieren keine Signaturen, stellen keine Codes aus oder lösen sie ein, belegen keine Kontozustimmung und implementieren keine API.

Der Claim enthält keine E-Mail als Primärschlüssel, kein Provider-Token und kein Passwort. Service-zu-Service-Zugriff erfordert eine verifizierte Signatur, exakte Audience, minimale Berechtigungen, Ablauf, Widerruf und Audit. Jede Anwendung behält lokale Rollen und prüft sie weiterhin serverseitig.

## 2. Medienobjekte – vorgeschlagen, Website-Bibliothek bleibt derzeit lokal

```json
{
  "asset_id": "<opaque id>",
  "owner_product": "<product id>",
  "owner_subject_id": "<opaque id>",
  "visibility": "private|explicit_share",
  "media_type": "image|audio|video|font|template|project-export",
  "content_type": "<validated MIME>",
  "size_bytes": 0,
  "sha256": "<content digest>",
  "revision": 1,
  "created_at": "<RFC3339>"
}
```

Speicherorte bleiben privat. Downloads erfolgen ausschließlich nach erneuter ACL-Prüfung mit kurzlebiger, auf ein Asset begrenzter Berechtigung. Der Hash dient Integrität, nicht Autorisierung. Quoten werden serverseitig vor Upload und Export durchgesetzt. Einmaliges Speichern und Wiederverwenden in anderen Produkten benötigt eine explizite Freigabe und getestete Löschungskaskaden.

## 3. Projekte und Vorlagen – vorgeschlagen

Ein Projekt ist veränderbarer Arbeitsstand; eine Vorlage ist eine benannte, wiederverwendbare Revision. Beide benötigen Eigentümer, Produkt, Schema-Version, Asset-Referenzen und Zugriffspolitik. Asset-IDs sind Referenzen, keine öffentlichen URLs. Import muss Schema, Dateigrößen, Typen und Rechte validieren; Export muss offline auflösbare Ressourcen enthalten oder sichtbar angeben, welche Ressourcen fehlen.

## 4. Provider-Integrationen – bestehende Website-Integration bleibt maßgeblich

Eine Statusprojektion darf nur nicht geheime Daten enthalten:

```json
{
  "provider": "<official provider id>",
  "connection_state": "connected|needs_auth|error|unknown",
  "granted_scopes": ["<scope>"],
  "last_successful_sync": "<RFC3339 or null>",
  "token_expires_at": "<RFC3339 or null>",
  "error_code": "<sanitized code or null>"
}
```

Access-/Refresh-Tokens verbleiben verschlüsselt in ihrem Besitzerprodukt und werden nie an UI oder ein anderes Produkt weitergereicht. Provideraktualisierung und Trennung bleiben beim besitzenden Backend. Öffentliche Datenprojektionen erfordern eine separate Freigabe und ausdrückliche Kontoeinstellung.

## 5. KI- und Compute-Aufträge – lokale Prototypgrenze

Auftrag, Eingaben und Resultate referenzieren freigegebene Asset-/Projekt-IDs statt beliebige Dateipfade. Jeder Auftrag hat Besitzer, deklarierte Datenklasse, Zeit-/Ressourcenlimit, Abbruchstatus und `request_id`. Lokale CFS-Compute-Endpunkte bleiben loopback-gebunden und token-geschützt; keine automatischen Downloads, keine Cloud-Fallbacks und keine autonomen Veröffentlichungen, Zahlungen oder Rechteänderungen.

```json
{
  "contract_version": "0.1",
  "request_id": "<opaque id>",
  "owner_subject_id": "<opaque id>",
  "job_type": "<allowlisted operation>",
  "input_asset_ids": [],
  "limits": {"timeout_ms": 0, "max_output_bytes": 0},
  "consent": "<explicit scoped consent reference>"
}
```

## 6. Fehlerform und Idempotenz

```json
{
  "contract_version": "0.1",
  "request_id": "<opaque id>",
  "error": {"code": "permission_denied|not_found|quota_exceeded|provider_unavailable|conflict|invalid_input", "retryable": false}
}
```

Ändernde Requests erhalten einen serverseitig begrenzten Idempotency-Key. Fehlertexte enthalten keine SQL, Dateisystempfade, Zugangsdaten, Provider-Antwortkörper oder internen Stacktraces.

## Vorhandene Schnittstellen, die zuerst wiederverwendet werden

- Website: vorhandene Auth-/Session-, Creator-Projekt-, Medienbibliotheks- und Provider-Adapter im Website-Backend.
- CFS AI: getrennte lokale Planungs-/Vorschaukomponenten sowie Website-Arbeit aus PR #197; keine nachgewiesene produktive Cross-Product-API.
- CFS Compute: bestehende lokale, token-geschützte Runtime/API; Version und reale Modell-/Hardwareleistung separat abnehmen.
- CFScord: eigene Anwendung und Datenhaltung; kein bestätigtes Website-SSO.
- CFS Launcher: Website-Teil unter `launcher/`; Gerätekopplung bleibt separat praktisch nachzuweisen.

Der nächste Integrationsspike soll mit zwei synthetischen Konten, einer Testdatei, einem einzelnen Asset-Read und explizitem Widerruf lokal stattfinden. Erst danach wird aus diesem Entwurf ein versionierter ausführbarer Vertrag.
