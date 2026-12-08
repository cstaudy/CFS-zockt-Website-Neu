# CFS Zockt Website 3 – Freigabepaket Auftrag 14.11

Stand: 01.12.2026. Dieses Paket ist lokal und enthält keine Provider-Tokens, Zugangsdaten, Produktionsdaten oder Schreibnachweise bei externen Diensten.

## Freigabestatus

- Lokaler Quellstand: wird im finalen Git-Handoff als vollständiger SHA angegeben.
- PostgreSQL: isolierte PostgreSQL-18.6-Testinstanz auf `127.0.0.1:64549`, ausschließlich synthetische Konten.
- Website: lokale Readiness und Creator-End-to-End-Prüfung bestanden.
- Multi-Publisher: Preview, Queue, Idempotenz, Persistenz und Mock-/lokale Vorbereitung bestanden; externes Publishing deaktiviert.
- Multistream: isolierter Loopback-Transfer mit drei Testzielen, Hash und Fehlerisolation bestanden; externe Live-Ziele und OBS-Schreibzugriff deaktiviert.
- Launcher: Quell- und Native-Renderer-Verträge bestanden; native Übergabe bleibt lokal vorbereitet.
- FFmpeg/FFprobe: vorhandenes portables Paket 9.0.1 wurde gefunden und reale Cut- sowie Publisher-Renderläufe mit FFprobe-Validierung bestanden.
- OBS: echter Smoke-Test offen, weil kein lokales `CFS_OBS_TEST_PASSWORD` gesetzt war und OBS nicht aktiv war.
- Browser: vorhandenes redigiertes Screenshotpaket referenziert; frische Edge-CDP-Aufnahme blieb wegen `CDP timeout: Page.enable` blockiert.
- Shop: technische Karten- und Detailgalerie für freigegebene lokale `preview_url`/`gallery_urls` vorbereitet; der lokale `shop_products`-Katalog bleibt leer, daher keine erfundenen Produkte, Preise oder Bestände und keine entfernten Streamdesignpakete.

## Ausgeführte Nachweise

```text
npm.cmd run check
npm.cmd run test:publisher-pipeline
npm.cmd run test:native-render-e2e
npm.cmd run test:technical-shop-catalog
npm.cmd run test:local-multistream
npm.cmd run test:publisher-routes
npm.cmd run test:creator-studios
npm.cmd --prefix launcher run check
node --test launcher/test/native-renderer.test.mjs
node scripts/test-account-creator-flow.mjs
```

Der Creator-End-to-End-Lauf wurde mit explizitem lokalem CI-Opt-in und einem synthetischen Test-`SESSION_SECRET` ausgeführt. Der lokale Datenbankwert wurde nicht ausgegeben.

## Screenshotnachweis

Das vollständige vorhandene Paket liegt unter [`browser-captures/20261201-authenticated`](browser-captures/20261201-authenticated). Es enthält 51 Dateien mit Desktop-/Mobile-Aufnahmen für synthetische Creator- und Admin-Konten sowie den redigierten Ergebnisindex. Die sechs Referenzbereiche bleiben die alleinige visuelle Freigabe.

## SHA-256 der Nachweise

Die folgenden Hashes beziehen sich auf die sechs Kern-Dokumente und auf alle 51 Dateien des Screenshotpakets. Das Manifest selbst ist nicht Bestandteil seiner eigenen Hashliste.

```text
674C172000C29B0B28CC201523FA0554A5115A63D7A6D0AAA2A4B9AA770BAF82  docs/operations/AUFTRAG_14_11_GESAMTFERTIGSTELLUNG.md
2615E58074B4294CD047DCDC85DC28C770BAD3CCACC0EF581A1A6E86B30651B4  docs/operations/WEBSITE3_LOKALE_TESTANLEITUNG.md
78DACDB2E565C481302231B21610BB8028561D2DEAF946C602AFAE38AECF38DD  docs/WEBSITE3_GESAMT_FUNKTIONSMATRIX.csv
EA8A0DD873C509C7B1C74E808A695D3FDCDA614B221179BAA78FE9639FFF7C5D  docs/WEBSITE3_INTEGRATIONSMATRIX.csv
58197FA0AFDB4EF96921E4C6538D81FA15249D6F184F1208FE4438AD8BD8114D  anonymous-login-desktop.png
9BCEBC73B315297BE6C644BE6B00B1C411F371054D39C03229381D34F41FDE64  anonymous-login-mobile.png
DFB45CCA32870A2E07761BD71144EBDBDF837CA2FE9A60A5D0794402C3AC395A  authenticated-browser-results.json
555D4D99E917FA840180A0641DA66675C2CE50DEEA9D8803A9AF55F43D367A4F  synthetic-admin-account-desktop.png
9264268F9A6D51F9D8F645A2456CC0F4B7F9CF66586978C71C7FB8CB2AFB8364  synthetic-admin-account-mobile.png
916B149FCC7ACF2A0A2F88599DE4FCA5E0DC83C350319BC7140D89A8BDBFDD9A  synthetic-admin-admin-creators-desktop.png
2192851870CE5BAF843FCBEDDB8477BDE6AD44EB871D836385CE201912671978  synthetic-admin-admin-creators-mobile.png
EF91725B63752AC914132EA178795AAF1F30C7F628B64FCD0DDDCDC435234CBD  synthetic-admin-admin-desktop.png
42330725449C87C2B137B4BC59257ACBA0D5735EF65D34C71FE494729C0F8900  synthetic-admin-admin-mobile.png
F0C9DF40927F54433A253CEEC3283FC48306B5EB40BC8FB8F2B622D9760782BF  synthetic-admin-audio-studio-desktop.png
87A57E092076EA1DA3EC613E3A96700AE1988AE8AF34234F028A63BB53F4E357  synthetic-admin-audio-studio-mobile.png
440439BD8710D1AF529B85CDC7962291C33C9C8C39B032FE599E59AD25F75713  synthetic-admin-creator-suite-desktop.png
5A27A3BCC169A271FC2821CA652AE58E93030416FFB43E5F75B3EEAC7B5F1990  synthetic-admin-creator-suite-mobile.png
98065A1B346D9CDD7A04F4273F28E5CC9B7AD2A1E8A269FF688C7AEF841E44E2  synthetic-admin-cut-studio-desktop.png
9753E612EA7B200AA7693C1F6DA2BFBE31B77A6DC722335C3C44B6D6CD5D6FBC  synthetic-admin-cut-studio-mobile.png
2A3B981B6C725982CE6F3E9FB21720331F428C8F1FE20AAA09B8B292E73E8EA0  synthetic-admin-dashboard-desktop.png
EDF87A7232DC81F38EBFDC76F7440B69CBC731399F76F7FDBE72E5814EA05624  synthetic-admin-dashboard-mobile.png
2EE17F3D9C825F3A5877CCBC16BF9BCFDDDDBAB75517386F4294FA8ACC01ED89  synthetic-admin-home-desktop.png
F1636C18E823740992F046D20A1781CC776B25FB083DF9F4373772AC87B11B1F  synthetic-admin-home-mobile.png
C10834392B479D8072DBD6B5B45F3A41DDB27595B3763A4FEAF5653C993C953F  synthetic-admin-playstation-desktop.png
C2BD6913FC8D804E67DBF497EB7902B3BAE44EA47C685DA95D2A187C59917963  synthetic-admin-playstation-mobile.png
61A4EC0DE7A50EA683235C761ECCBE642DB6CCC516EE1E2DD7B9055C9A91618A  synthetic-admin-shop-desktop.png
593CA49A368328A169ABBB83B1965EE598D6ED612FA66DE9A32F0CCF7EDC04C9  synthetic-admin-shop-mobile.png
ADE9CA38A8D7B16A809450FC18C92A7723A487485B1449F3C53D9CAE753D9C02  synthetic-admin-stream-maker-desktop.png
4D13E7AF87401A0A027202884431D9BB4CCF2593169899CC2C423A8CFC0CAADF  synthetic-admin-stream-maker-mobile.png
CCCE13A7394C6E90E0E76A156A835710D9EB4B9C54AC92A0C8548D230B1EAB11  synthetic-admin-universal-builder-desktop.png
72A6D9009573E7A150955403D8CE1A81EEDAB7E7A9B1B8C1D3B72FA9F58537D8  synthetic-admin-universal-builder-mobile.png
124C508E9D683EF64DD4498654F8640CBAE882FAB19EB5667D9A36524817E968  synthetic-creator-account-desktop.png
4E36AACA3F18BD0F1BBA69B3C2BBA1A401894F1D6DBFDB79A744C03665FB9960  synthetic-creator-account-mobile.png
3FAF7BE43F6CBF9CD5CB1358BB0283BEFBFBC69CF2DE0250DE492D673ED650D8  synthetic-creator-admin-creators-desktop.png
C238A0F3469449DA8F4000F9005CA4B72E8F9ED26F00C6791F5165B58E0DEB94  synthetic-creator-admin-creators-mobile.png
3FAF7BE43F6CBF9CD5CB1358BB0283BEFBFBC69CF2DE0250DE492D673ED650D8  synthetic-creator-admin-desktop.png
C238A0F3469449DA8F4000F9005CA4B72E8F9ED26F00C6791F5165B58E0DEB94  synthetic-creator-admin-mobile.png
F0C9DF40927F54433A253CEEC3283FC48306B5EB40BC8FB8F2B622D9760782BF  synthetic-creator-audio-studio-desktop.png
87A57E092076EA1DA3EC613E3A96700AE1988AE8AF34234F028A63BB53F4E357  synthetic-creator-audio-studio-mobile.png
440439BD8710D1AF529B85CDC7962291C33C9C8C39B032FE599E59AD25F75713  synthetic-creator-creator-suite-desktop.png
5A27A3BCC169A271FC2821CA652AE58E93030416FFB43E5F75B3EEAC7B5F1990  synthetic-creator-creator-suite-mobile.png
98065A1B346D9CDD7A04F4273F28E5CC9B7AD2A1E8A269FF688C7AEF841E44E2  synthetic-creator-cut-studio-desktop.png
9753E612EA7B200AA7693C1F6DA2BFBE31B77A6DC722335C3C44B6D6CD5D6FBC  synthetic-creator-cut-studio-mobile.png
3FAF7BE43F6CBF9CD5CB1358BB0283BEFBFBC69CF2DE0250DE492D673ED650D8  synthetic-creator-dashboard-desktop.png
C238A0F3469449DA8F4000F9005CA4B72E8F9ED26F00C6791F5165B58E0DEB94  synthetic-creator-dashboard-mobile.png
2EE17F3D9C825F3A5877CCBC16BF9BCFDDDDBAB75517386F4294FA8ACC01ED89  synthetic-creator-home-desktop.png
F1636C18E823740992F046D20A1781CC776B25FB083DF9F4373772AC87B11B1F  synthetic-creator-home-mobile.png
B6C419BEDFEEFCC8C8FC692218E8749FBB109BE66E9AEACFE48FCF5AF122B91C  synthetic-creator-playstation-desktop.png
C2BD6913FC8D804E67DBF497EB7902B3BAE44EA47C685DA95D2A187C59917963  synthetic-creator-playstation-mobile.png
43FC3CF0E3ED2F246CEE1131288F4FF7707447D5FCB00CD303359E9D79A3866B  synthetic-creator-shop-desktop.png
FCC74CAB45DFEB7E975101553C6AFD569BA0247635450C7BA89EF54D4BC16058  synthetic-creator-shop-mobile.png
8678A8610E77F7DD955C3F50BB730E97108C0AA420C4BA7CA17A3B6BB63F1CDD  synthetic-creator-stream-maker-desktop.png
4D13E7AF87401A0A027202884431D9BB4CCF2593169899CC2C423A8CFC0CAADF  synthetic-creator-stream-maker-mobile.png
CCCE13A7394C6E90E0E76A156A835710D9EB4B9C54AC92A0C8548D230B1EAB11  synthetic-creator-universal-builder-desktop.png
72A6D9009573E7A150955403D8CE1A81EEDAB7E7A9B1B8C1D3B72FA9F58537D8  synthetic-creator-universal-builder-mobile.png
```

## Externe bzw. persönliche Restschritte

Provider-OAuth-Consent, reale Kontoverbindungen, App-Review/Quotas, Launcher-Übergabe, OBS-Handshake und eine spätere separate Freigabe für echte Veröffentlichung bleiben Auftraggeber- bzw. umgebungsabhängig. FFmpeg/FFprobe sind lokal vorhanden und wurden real verwendet. Keine externe Schreibaktion wurde durch dieses Paket ausgelöst.
