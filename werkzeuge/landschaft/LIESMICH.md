# Schnee und Felsen

Hier entstehen die Dateien im Ordner `landschaft/`. Alles ist ausgerechnet, es gibt keine fremden Bilder oder Modelle.

Gebraucht wird Python mit `numpy scipy pillow numba scikit-image xatlas fast-simplification`.

| Befehl | Ergebnis |
|---|---|
| `python felsen.py ../../landschaft` | elf Felsformen (`felsen.bin`) und ihre Oberflächen (`felsen-gross-…`, `felsen-klein-…`), etwa 40 Sekunden |
| `python kacheln.py <Ordner>` | `schnee.webp` und `fels.webp`: Oberflächen, die sich nahtlos wiederholen (dazu zwei Vorschaubilder im aktuellen Ordner, die nicht zur App gehören) |

- **Andere Felsen:** in `felsen.py` steht oben die Liste `SORTEN`. Die erste Zahl ist die Würfelzahl: andere Zahl, anderer Felsen.
- **Form der Felsen:** `felsform.py` (Blöcke, Schichten, Risse).
- **Farben, wie viel Schnee auf den Felsen liegt, Glitzern:** `src/welt/oberflaeche.js`.
- **Wo welcher Felsen steht:** `level/level1.js`.
- **Fußspuren:** `src/welt/spuren.js` (`TIEFE` ganz oben).

Danach wie immer `node werkzeuge/app-bauen.mjs` und `node werkzeuge/test.mjs`.
