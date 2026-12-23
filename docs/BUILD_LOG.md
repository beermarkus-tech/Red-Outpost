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

## Sitzung 3, 2026-12-23
Gebaut: neues App-Icon (Vorlage `tools/icon.svg`), Knopf „Installieren“ im Startbild, Build-Nummer unten links, Knopf „Neu laden“ im Startbild und im Menü.

Geprüft im simulierten Browser: App ist installierbar, „Neu laden“ holt eine neue Version samt Offline-Speicher, meldet „neueste Version“ und fehlende Verbindung, Spielstand bleibt, Start ohne Netz, Rauchtest.

Entscheidungen: Gearbeitet wird direkt auf `main`. Die Build-Nummer setzt `tools/build.py` vor jedem Push, der Rauchtest prüft sie. Neue Icons bekommen neue Dateinamen, sonst behält das Tablet das alte.

Offen: Installation und Icon auf dem echten Tablet.
