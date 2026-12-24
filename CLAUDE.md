# Red Outpost: Einstieg für Claude Code

Lies zuerst `docs/DESIGN.md` (was das Spiel sein soll) und den letzten Eintrag in `docs/BUILD_LOG.md` (Stand).
Markus entwickelt durch Prompten und prüft auf dem Tablet. Antworte auf Deutsch und in einfachen Worten.

## Regeln
- Zielgerät ist nur das Galaxy Tab S10 Ultra (Touch, optional Bluetooth-Controller).
- Alte Spielstände müssen weiter laden (`fresh()` in `js/main.js` ergänzt fehlende Felder).
- Gelände (`terrain.js`) und Streuung (`scatter.js`) nicht leichtfertig ändern: Basen stehen auf berechneten Höhen, abgebaute Steine werden über ihre Nummer gemerkt.
- Neue Datei? Auch in `sw.js` in `FILES` eintragen. Bei Änderungen in `vendor/` den Namen `C` hochzählen.
- Vor jedem Push auf `main`: neuesten Stand holen, zusammenführen, `python3 tools/build.py` (setzt die Build-Nummer), dann den Rauchtest. Er schlägt fehl, wenn die Nummer nicht gestiegen ist.
- Zahlen zum Balancing gehören in `js/config.js`.
- Nach jeder Sitzung `docs/BUILD_LOG.md` ergänzen, alte Einträge nie umschreiben.

## Aufbau
`main.js` Ablauf, Aufträge, Überleben, Speichern · `terrain.js` Gelände · `scatter.js` Steine und Erze · `sky.js` Himmel, Tageszeit, Sturm · `base.js` Bauen und Räume · `cave.js` Bohrturm, Aufzug, Höhle · `station.js` Strom, Wasser, Pflanzen, Vorräte · `models.js` 3D-Modelle · `textures.js` Oberflächen der Bauwerke (Bilder in `tex/`, erzeugt mit `tools/texturen.py`) · `input.js` Steuerung · `audio.js` Klang · `ui.js` Anzeigen · `config.js` Zahlen · `update.js` Neu laden und Installieren · `version.js` Build-Nummer

## Testen
`?debug` legt das Spiel als `window.__ro` offen, `?debug&halt` hält die Bildschleife an.
`python3 tests/rauchtest.py` (braucht Playwright und Chrome) landet, sammelt, baut und prüft den Raum.
`python3 tests/hoehlentest.py` spielt das Höhlen-Kapitel durch, samt altem Spielstand, Ohnmacht und Laden unter der Erde.
`python3 tests/stationstest.py` spielt die ersten Tage durch: Strom, Luft, Eis, Wasser, Beet, Nacht.
