# Build-Log (nur ergänzen, nie umschreiben)

## Sitzung 1, 2026-12-23
Gebaut: erster Prototyp von der Landung bis zum Logbuch, Touch, Controller und Tastatur, PWA mit Offline-Betrieb.

Geprüft im simulierten Browser ohne Grafikkarte: Landung, Sammeln, Spitzhacke, Felsabbau, zwei Raumzellen mit Tür und Fenster, Atemluft, Schmelzofen, Antenne, Signal, Ohnmacht, Speichern und Laden, Touch-Steuerung, Offline-Start.

Entscheidungen: Der Sauerstofferzeuger verbraucht nur Oxit, wenn der Spieler im Raum ist. Fenster pausieren das Spiel. Nach einer Ohnmacht liegt der Rucksack am Unglücksort, Basis und Werkzeuge bleiben.

Offen: Bildrate und Wärme auf dem Tablet, Spielgefühl der Steuerung, Balance der Luftvorräte, echter Controller.

## Sitzung 2, 2026-12-23
Gebaut: Beim Laden werden fehlende Felder jetzt auch innerhalb von `tools`, `st` und `storm` ergänzt (`fill()` in `js/main.js`). Vorhandener Fortschritt bleibt unverändert.

Geprüft im simulierten Browser: sieben Test-Spielstände, davon sechs mit fehlenden oder leeren Unterfeldern, dazu der Rauchtest.

Entscheidungen: Neue Unterfelder nur in `fresh()` eintragen, dann bekommen alte Spielstände sie automatisch.

Offen: Neue Felder an schon gebauten Teilen (`objs`, `bases`) werden nicht automatisch ergänzt und brauchen beim Einführen eine eigene Behandlung.
