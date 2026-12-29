# Funkstille

Ein lineares 3D-Kletterspiel für den Browser, gemacht für das iPad Pro im Querformat.
**Spielen:** https://chmielewskinoah-max.github.io/Funkstille/

Story: [STORY.md](STORY.md) · Plan und Stand: [PLAN.md](PLAN.md)

## Als App auf dem iPad

1. Den Link oben in **Safari** öffnen.
2. Auf **Teilen** tippen, dann **Zum Home-Bildschirm**.
3. Das Spiel über das neue Symbol starten. Nach dem ersten Laden läuft es auch ohne Internet.

Updates kommen von selbst: Das Spiel lädt neue Versionen im Hintergrund und wechselt nur auf dem Titelbild,
nie mitten im Spiel. Welche Version läuft, steht oben im Einstellungsmenü.

## Was möchtest du ändern?

| Das willst du ändern | Diese Datei |
|---|---|
| Sturm, Licht, Kameraabstand, Lauftempo | `einstellungen.js` (oder im Spiel über den Knopf oben rechts) |
| Alle Texte im Spiel | `texte.js` |
| Verlauf des Weges, Wände und Abgründe daneben, große Felsen, Eis an den Wänden, Zelt, Speicherpunkte, Kamerafahrten | `level/level1.js` |
| Maras Aussehen und Animation | `src/figur/mara-modell.js` |
| Wie sich Mara bewegt und abstürzt | `src/figur/steuerung.js` |
| Kamera | `src/kamera.js` |
| Himmel, Sonne, Nebel, Farbstimmung | `src/welt/atmosphaere.js` |
| Wind und Schneeflocken | `src/welt/wetter.js` |
| Gipfel, Bergketten, Berghang gegenüber, Gletscher in der Ferne, Wolkenmeer | `src/welt/kulisse.js` |
| Form von Gletscherbruch, gefrorenen Wasserfällen und Eiszapfen | `src/welt/eis.js` |
| Form des Berghangs (Schneewehen, Felsstufen, kleine Brocken) | `src/boden.js` |
| Aussehen von Hang, Felsen und Zelt | `src/welt/gelaende.js` |

Jeder Teil steht für sich. Man kann zum Beispiel Mara gegen ein richtiges 3D-Modell tauschen,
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

1. `node werkzeuge/app-bauen.mjs` ausführen. Ohne diesen Befehl bekommen installierte Apps die Änderung nicht.
2. `node werkzeuge/test.mjs` ausführen.
3. In den Zweig `main` hochladen. GitHub Pages stellt die Version danach online.

## Lizenzen

- **Three.js** (3D-Technik): MIT-Lizenz, siehe `lib/THREE-LIZENZ.txt`
- **Barlow** und **Barlow Condensed** (Schrift): SIL Open Font License, siehe `lib/schrift/LIZENZ.txt`
- Landschaft, Figur, Schnee und Muster berechnet das Spiel selbst, das App-Symbol ist selbst gezeichnet. Es sind keine fremden Bilder oder Modelle enthalten.
