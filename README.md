# Funkstille

Ein lineares 3D-Kletterspiel für den Browser, gemacht für das iPad Pro im Querformat.
**Spielen:** https://chmielewskinoah-max.github.io/Funkstille/

Story: [STORY.md](STORY.md) · Plan und Stand: [PLAN.md](PLAN.md)

## Als App auf dem iPad

1. Den Link oben in **Safari** öffnen.
2. Auf **Teilen** tippen, dann **Zum Home-Bildschirm**.
3. Das Spiel über das neue Symbol starten. Nach dem ersten Laden läuft es auch ohne Internet.

Auf dem Titelbild stehen Version und letzte Änderung. Neue Versionen lädt das Spiel im Hintergrund. Dann wird der
Knopf daneben gelb: **Jetzt aktualisieren**. Ohne Antippen wechselt es beim nächsten Öffnen, nie mitten im Spiel.

## Was möchtest du ändern?

| Das willst du ändern | Diese Datei |
|---|---|
| Lautstärke, Sturm, Licht, Kameraabstand, Lauftempo | `einstellungen.js` (oder im Spiel über den Knopf oben rechts) |
| Alle Texte im Spiel | `texte.js` |
| Verlauf des Weges, Wände und Abgründe daneben, große Felsen, Eis an den Wänden, Zelt, Speicherpunkte, Kamerafahrten | `level/level1.js` |
| Welche Kleidung Mara im Level trägt | `level/level1.js`, Zeile `kleidung` |
| Liste der Kleidungsstücke, Haare unter der Mütze, Schal | `src/figur/kleidung.js` |
| Wie Mara geht, steht, atmet und sich gegen den Wind lehnt | `src/figur/bewegung.js` (Zahlen ganz oben) |
| Farben von Augen, Haaren und Fell, Glanz von Haut und Stoff | `src/figur/stoffe.js` |
| Der rote Schal | `src/figur/schal.js` |
| Maras Form: Gesicht, Körper, Schnitt der Kleidung | `werkzeuge/figur/`, siehe `LIESMICH.md` dort |
| Ansicht „Mara ansehen“ | `src/anzeige/betrachter.js` |
| Aussehen von Schnee und Fels am Weg | `src/welt/oberflaeche.js` |
| Fußspuren | `src/welt/spuren.js` |
| Formen der Felsen, Eisblöcke und Berge | `werkzeuge/landschaft/`, siehe `LIESMICH.md` dort |
| Lauftempo, Kanten, Absturz und Neustart | `src/figur/steuerung.js` |
| Kamera | `src/kamera.js` |
| Himmel, Sonne, Nebel, Farbstimmung | `src/welt/atmosphaere.js` |
| Wind und Schneeflocken | `src/welt/wetter.js` |
| Ton: Wind, Schritte, Atem, fernes Eis und wie laut alles ist | `src/ton.js` (Zahlen ganz oben) |
| Die Klangdateien selbst | `klang/`, siehe `werkzeuge/klang/LIESMICH.md` |
| Gipfel, Bergketten, Berghang gegenüber, Gletscher in der Ferne, Wolkenmeer | `src/welt/kulisse.js` |
| Form von Gletscherbruch, gefrorenen Wasserfällen und Eiszapfen | `src/welt/eis.js` |
| Form des Berghangs (Schneewehen, Felsstufen, kleine Brocken) | `src/boden.js` |
| Aussehen von Hang, Felsen und Zelt | `src/welt/gelaende.js` |

Jeder Teil steht für sich. Man kann Mara zum Beispiel neue Kleidung geben,
ohne Steuerung, Kamera oder Weg anzufassen.

## Steuerung

| | Gehen | Umschauen | Menü |
|---|---|---|---|
| iPad | links wischen | rechts wischen | Knopf oben rechts |
| Controller | linker Stick | rechter Stick | Menü-Taste |
| Computer | WASD oder Pfeile | Maus ziehen | Esc |

## Am Computer starten

`node werkzeuge/server.mjs`, dann http://localhost:8080 öffnen.
Automatischer Test: `node werkzeuge/test.mjs` (braucht Playwright).

## Neue Version hochladen

1. In `neuigkeiten.js` oben eine neue Zeile mit Nummer und kurzer Beschreibung einfügen.
2. `node werkzeuge/app-bauen.mjs` ausführen. Ohne diesen Befehl bekommen installierte Apps die Änderung nicht.
3. `node werkzeuge/test.mjs` ausführen.
4. In den Zweig `main` hochladen. GitHub Pages stellt die Version danach online.

## Lizenzen

- **Three.js** (3D-Technik, auch der `GLTFLoader`): MIT-Lizenz, siehe `lib/THREE-LIZENZ.txt`
- **Barlow** und **Barlow Condensed** (Schrift): SIL Open Font License, siehe `lib/schrift/LIZENZ.txt`
- **Schnee, Felsen, Eis und Berge**: für dieses Spiel ausgerechnet (`werkzeuge/landschaft/`), ohne fremde Bilder oder Modelle.
- **Mara**: Der Grundkörper kommt von **MakeHuman** und ist gemeinfrei (CC0), siehe `figur/LIZENZ-MakeHuman.txt`. Haare, Kleidung und Ausrüstung sind für dieses Spiel gebaut. Gesichtsform und Gesichtshaut sind nach zwei eigenen, mit ChatGPT erstellten Bildern einer erfundenen Person gemacht.
- **Klänge**: teils für dieses Spiel berechnet, teils aus gemeinfreien Aufnahmen (CC0) von Kenney, OpenGameArt und Freesound, siehe `werkzeuge/klang/LIESMICH.md`.
- Landschaft, Schnee und Muster berechnet das Spiel selbst, das App-Symbol ist selbst gezeichnet.
