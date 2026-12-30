# Klänge

`klaenge.py` baut alle Dateien im Ordner `klang/`. Den Wind gibt es nicht als Datei, den rechnet `src/ton.js` live im Spiel.

    python werkzeuge/klang/klaenge.py        (braucht numpy, scipy und ffmpeg)

**Einen Klang austauschen:** einfach eine MP3-Datei mit dem gleichen Namen in `klang/` legen, danach `node werkzeuge/app-bauen.mjs`.
**Lauter oder leiser:** im Spiel im Menü unter „Ton“, einzelne Klänge oben in `src/ton.js` bei `LAUT`.

| Datei in `klang/` | Woraus |
|---|---|
| `schritt-1` bis `-8` | berechneter Stoß und Knirschen, dazu `footstep_snow_00…` |
| `schrei` | `scream-1`, tiefer gestimmt, mit Zittern und Echo |
| `tod` | ganz berechnet |
| `stoff-…` | `cloth1` bis `cloth4` |
| `ein-…`, `aus-…` | berechnetes Rauschen, Klangfarbe aus `breath-3` |
| `schreck-…` | `gasp-1`, `gasp-2` |
| `eis-…` | `ice-1` bis `ice-4`, tiefer gemacht, mit berechnetem Echo |
| `metall-…`, `rutschen`, `lawine`, `flattern` | ganz berechnet |

## Herkunft der Aufnahmen in `quellen/`

Alle sind gemeinfrei (CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/). Sie stammen aus dem npm-Paket
`game-sound-effects` 0.2.6, das nur CC0-Klänge sammelt. Laut dessen Anleitung kommen sie von:

- `footstep_snow_…`, `cloth…`: Kenney (https://kenney.nl), Sammlungen „Impact Sounds“ und „RPG Audio“
- `ice-…`, `breath-3`, `scream-1`: OpenGameArt (https://opengameart.org)
- `gasp-…`: Freesound (https://freesound.org), aus dem Datensatz FSD50K
