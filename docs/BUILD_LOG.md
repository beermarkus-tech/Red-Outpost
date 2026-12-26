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

## Sitzung 4, 2026-12-23
Gebaut: Kapitel 2, erste Fassung (`js/cave.js`). Bohrturm im Krater nördlich der Kapsel, reparierbarer Aufzug, 40 Meter Fahrt ohne Ladebildschirm, Höhle mit Lampenkette, Kristallen, See und Brandts Lager mit zweitem Logbuch. Der frühere Schlussauftrag hat jetzt ein Ziel (großer Tank), danach folgen vier neue Aufträge und das freie Spiel.

Geprüft im simulierten Browser: `tests/hoehlentest.py` (alter Spielstand, Reparatur, Fahrt, Weg zu Fuß, Logbuch, Oxit, Ohnmacht, Rucksack holen, Laden in der Höhle und mitten in der Fahrt, Rückweg) und der Rauchtest.

Entscheidungen: Gelände und Streuung sind unverändert, die Höhle liegt als eigener Raum darunter. Während der Fahrt wird die Oberfläche ausgeblendet, sobald die Kabine zu ist. Es gibt keine zusätzlichen Lichter, die vier der Basis wandern mit. Wer in der Fahrt speichert, steigt beim Laden oben aus. Neue Aufträge nur hinten anfügen, der Spielstand merkt sich die Nummer.

Offen: Helligkeit der Höhle und Bildrate auf dem Tablet, Bauen in der Höhle, Fortsetzung unter dem See.

## Sitzung 5, 2026-12-24
Gebaut: realistische Oberflächen für alles Gebaute (Bauteile, Geräte, Kapsel, Station, Bohrturm, Aufzug, Werkzeug). Acht Sorten: Lack, vernietete Paneele, Stahl, Riffelblech, Beton, Stoff, Solarzellen, Ziegel. Dazu abgestoßene Kanten, Marsstaub und eine einfache Spiegelung von Himmel oder Raumlicht (`js/textures.js`).

Geprüft im simulierten Browser: Bilder vorher und nachher (außen, nah, innen, Kapsel, Station, Bohrturm, Nacht, Höhle, Werkzeug), Rauchtest, Höhlentest, Start ohne Netz.

Entscheidungen: Die Bilder sind selbst erzeugt (`tools/texturen.py`), keine Fotos. Alle Sorten liegen in einem gemeinsamen Stapel, dadurch reicht ein Material für alles Gebaute. Welche Sorte ein Teil bekommt, entscheidet `sorte()` in `js/models.js` nach Farbe und Größe. Fehlen die Bilder, sieht alles glatt aus wie früher und das Spiel läuft weiter.

Offen: Bildrate auf dem Tablet mit den neuen Oberflächen, Geschmack bei Abnutzung und Staub.

## Sitzung 6, 2026-12-24
Gebaut: Lack, Paneele, Riffelblech, Beton, Ziegel und Stoff beruhen jetzt auf Fototexturen von Poly Haven (CC0, Quellen in `tex/QUELLEN.txt`). Stahl und Solarzellen bleiben gerechnet.

Geprüft im simulierten Browser: Vergleichsbilder, Rauchtest, Höhlentest, Start ohne Netz.

Entscheidungen: Die Fotos liefern nur Struktur und Abweichung, die Grundfarbe kommt weiter vom Bauteil. So passen sie zu jeder Farbe. `tools/texturen.py` lädt die Fotos selbst und braucht dafür Netz.

Offen: Bildrate auf dem Tablet, Geschmack bei Abnutzung und Staub.

## Sitzung 7, 2026-12-24
Gebaut: Bauwerke sehen nach Raumfahrt statt nach Industrie aus. Wände und Kapsel aus hellen Verbundplatten mit Dichtungsfugen, Kunststoff statt lackiertem Metall, Noppenbelag, sauberes Aluminium, kein Rost. Einrichtung neu und staubfrei (`b.sauber`), der Schmelzofen hat ein neues Modell mit Hitzeschutzkacheln, die Kiste Rippen. Kanten wirken abgerundet.

Geprüft im simulierten Browser: Vergleichsbilder, Rauchtest, Höhlentest, Start ohne Netz.

Entscheidungen (Wunsch von Markus): Grundmaterial ist Kunststoff, Selbstgebautes sieht neu aus, keine Ziegel. Marsstaub liegt nur leicht unten an den Wänden, auf der Kapsel und auf Verlassenem. Sorten heißen jetzt kunststoff, verbund, alu, noppen, beton, stoff, solar, keramik. Fotos nur noch für Beton und Stoff.

Offen: Bildrate auf dem Tablet, Geschmack.

## Sitzung 8, 2026-12-24
Gebaut: neuer, ruhigerer Spielanfang. Nach dem ersten Raum kommen Solarfeld und Batterie, Luftwandler, Schmelzofen, Eisbohrer auf dem Eisfeld bei der Kapsel, Wasseraufbereiter, Pflanzbeet, erste Ernte und eine Nacht aus eigener Kraft. Erst dann folgen Antenne und Signal. Neue Datei `js/station.js` rechnet Strom, Geräte und Vorräte.

Geprüft im simulierten Browser: `tests/stationstest.py` (alle neuen Aufträge, Stromausfall, Staub, leere Vorräte, Schlafen, Laden), Rauchtest, Höhlentest, Bilder der neuen Geräte.

Entscheidungen (Wunsch von Markus): Wasser und Nahrung sind Vorräte der Station, leer heißt langsamer, nicht tot. Strom gilt ohne Kabel für die ganze Station. Bei Mangel laufen Luft und Pflanzen zuerst weiter. Der Sauerstofferzeuger mit Oxit bleibt als Notreserve. Neue Aufträge stehen jetzt in der Mitte: `umstellen()` in `js/main.js` rechnet alte Nummern um (Feld `qv`). Wer noch nicht beim Signal war, macht beim Strom weiter.

Offen: echte Spieldauer bis zum ersten Ausflug (Ziel etwa eine Stunde), Balance von Strom und Vorräten, Platz im ersten Raum.

## Sitzung 9, 2026-12-25
Gebaut: 20 statt 12 Metallteile rund um die Kapsel. Fehlen beim Bauen, Herstellen oder Reparieren Metallteile, nimmt das Spiel Eisenbarren (1 Barren zählt wie 2 Teile), die Kostenanzeige sagt es dazu.

Geprüft im simulierten Browser: Stationstest (neu: Anzahl der Teile, Ersatz durch Barren), Rauchtest, Höhlentest, Bilder von Bauleiste und Rucksack. Alle älteren Steine und Erze behalten Nummer und Platz.

Entscheidungen (Wunsch von Markus): Die 12 Teile reichten genau bis zum Pflanzbeet, nicht für Bett, zweites Solarfeld und Antenne. Rezepte bleiben gleich. Die neuen Teile stehen in `scatter.js` am Ende der Startliste, damit alte Nummern gleich bleiben. Der Ersatz steht in `ersatz()` in `js/config.js`.

Offen: ob die Menge beim Spielen passt.

## Sitzung 10, 2026-12-26
Aufgeschrieben: Markus' Idee einer Röhrenwelt steht in `docs/DESIGN.md` unter den Ideen für später. Am Spiel wurde nichts geändert, nur die Build-Nummer ist gestiegen.

Offen: ob und wie die Röhrenwelt gebaut wird, die technische Einschätzung ist nicht am Code geprüft.
