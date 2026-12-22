# Auftrag 14.16 – Shop-Verwaltung

Die Creator- und Merch-Verwaltung verwendet denselben technischen Katalog. Es werden nur eigene, ausdrücklich freigegebene Inhalte angelegt. Die neun historischen Merch-Konzepte bleiben unveröffentlicht.

## Einstieg

1. Zentrale Einrichtung starten und die Website lokal öffnen.
2. Mit dem persönlichen Admin-Konto anmelden und den erforderlichen Step-up bestätigen.
3. `http://127.0.0.1:10001/pages/shop-admin.html` öffnen.

## Produktentwurf

1. `Creator Shop` oder `CFS Merch Shop` auswählen.
2. Eindeutigen Produkt-Key, Produkttyp, Titel und Beschreibung eintragen.
3. Kategorien kommasepariert anlegen.
4. Varianten mit stabilem Key und sichtbarer Bezeichnung hinzufügen.
5. Produktbilder über `BILD HOCHLADEN` aus der lokalen Medienbibliothek übernehmen oder bereits vorhandene lokale Bildpfade eintragen.
6. Einen Preisentwurf ausschließlich als interne Notiz hinterlegen. Das Feld ist kein Preis, kein Angebot und kein Checkout.
7. `ENTWURF SPEICHERN` wählen, danach den Entwurf neu laden und über die Detailseite prüfen.

## Freigabegrenzen

Nur eigene, tatsächlich vorhandene Produkte veröffentlichen. Die technische Produktfreigabe bleibt lokal; Commerce, Billing, Bestand, Checkout und Käufe sind deaktiviert. Payload-Felder `price`, `stock`, `billing` und `checkout` werden weiterhin abgelehnt. Der optionale `price_draft`-Wert wird nicht in den öffentlichen Katalog projiziert.

## Abnahme

- Creator- und Merch-Entwurf mit derselben Verwaltung anlegen.
- Beschreibung und Kategorien nach Neustart erneut prüfen.
- Varianten und Galerie auf der Detailseite kontrollieren.
- Bild ersetzen und alten Pfad entfernen.
- Sichtbarkeit nur für einen eigenen, geprüften Entwurf lokal freigeben.
- Keine erfundenen Produkte, Preise oder externen Veröffentlichungen dokumentieren.
