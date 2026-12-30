# Klänge

`klaenge.py` baut alle Dateien im Ordner `klang/`. Den Wind gibt es nicht als Datei, den rechnet `src/ton.js` live im Spiel.

    python werkzeuge/klang/klaenge.py        (braucht numpy, scipy und ffmpeg)

**Einen Klang austauschen:** einfach eine MP3-Datei mit dem gleichen Namen in `klang/` legen, danach `node werkzeuge/app-bauen.mjs`.
**Lauter oder leiser:** im Spiel im Menü unter „Ton“, einzelne Klänge oben in `src/ton.js` bei `LAUT`.

| Datei in `klang/` | Woraus |
|---|---|
| `schritt-1` bis `-8` | `stapfen-1` bis `-8`, tiefer gestimmt, mit leisem Stoß |
| `schrei` | `schrei-a`, mit Zittern und Echo (`schrei-b` und `-c` liegen zum Tauschen bereit) |
| `tod-schnee`, `-eis`, `-stein` | `aufprall-…` (Kenney), `cloth…`, `ice-4`, `stapfen-…`, und berechnete Anteile |
| `stoff-…` | `cloth1` bis `cloth4` |
| `ein-…`, `aus-…` | berechnetes Rauschen, Klangfarbe aus `breath-3` |
| `schreck-…` | `gasp-1`, `gasp-2` |
| `eis-…` | `ice-1` bis `ice-4`, tiefer gemacht, mit berechnetem Echo |
| `metall-…`, `rutschen`, `lawine`, `flattern` | ganz berechnet |

## Herkunft der Aufnahmen in `quellen/`

Alle sind gemeinfrei (CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/).

- `stapfen-…`: Schneeschritte von Corsica_S, geschnitten von Iwan „qubodup“ Gabovitch,
  https://opengameart.org/content/42-snow-and-gravel-footsteps
- `schrei-a`: AuraVoice (Sprecherin), https://opengameart.org/content/female-scream-1, auf doppelte Länge gedehnt
- `schrei-b`: „Girl_Scream“ von tcrocker68 (https://www.freesound.org/people/tcrocker68/sounds/235592/),
  aus der Sammlung https://opengameart.org/content/female-screams
- `schrei-c`: pushkin (https://www.freesound.org/people/pushkin/sounds/241591/), gleiche Sammlung wie `schrei-b`
- `cloth…`: Kenney (https://kenney.nl), „RPG Audio“; `aufprall-…`: Kenney, „Impact Sounds“
- `ice-…`, `breath-3`: OpenGameArt (https://opengameart.org); `gasp-…`: Freesound (https://freesound.org), FSD50K.
  Diese, `cloth…` und `aufprall-…` stammen aus dem npm-Paket `game-sound-effects` 0.2.6, das nur CC0-Klänge sammelt.
