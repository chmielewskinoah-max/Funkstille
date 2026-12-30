# Schnee, Felsen, Eis und Berge

Hier entstehen die Dateien im Ordner `landschaft/`. Alles ist ausgerechnet, es gibt keine fremden Bilder oder Modelle.

Gebraucht wird Python mit `numpy scipy pillow numba scikit-image xatlas fast-simplification`.

| Befehl | Ergebnis |
|---|---|
| `python felsen.py ../../landschaft` | elf Felsformen (`felsen.bin`) und ihre Oberflächen (`felsen-gross-…`, `felsen-klein-…`), etwa 40 Sekunden |
| `python felsen.py ../../landschaft eis` | acht Eisblöcke (`eis.bin`, `eis-gross-…`, `eis-klein-…`), etwa 40 Sekunden |
| `python berge.py ../../landschaft` | die fernen Berge (`berge.bin`, `berge.webp`), etwa 10 Sekunden |
| `python kacheln.py <Ordner>` | `schnee.webp`, `fels.webp` und `eisfall.webp`: Oberflächen, die sich nahtlos wiederholen (dazu Vorschaubilder im aktuellen Ordner, die nicht zur App gehören) |

- **Andere Felsen:** in `felsen.py` steht oben die Liste `SORTEN`. Die erste Zahl ist die Würfelzahl: andere Zahl, anderer Felsen.
- **Form der Felsen:** `felsform.py` (Blöcke, Schichten, Risse).
- **Andere Berge:** in `berge.py` die Liste `AUFTRAEGE`, die zweite Zahl ist die Würfelzahl. `erosion.py` lässt Wasser und Lawinen Rinnen graben, `hang.mjs` ist die grobe Form des Hangs gegenüber.
- **Wo welcher Berg steht:** `src/welt/kulisse.js` (`GIPFEL`, `KETTEN`).
- **Form der Eisblöcke:** `eisform.py` (Abbrüche, Jahresschichten, Spalten, Schneehaube). Wo das Eis liegt: `level/level1.js` und `src/welt/kulisse.js`.
- **Sturm, Böen, Bodentreiben:** `src/welt/wetter.js`.
- **Farben, wie viel Schnee auf den Felsen liegt, Glitzern:** `src/welt/oberflaeche.js`.
- **Wo welcher Felsen steht:** `level/level1.js`.
- **Zwei Ausführungen:** Bis „Hoch“ (Menü → Grafik → Landschaft) gilt die schlichtere Landschaft. „Ultra“ hat viel mehr Felsen, feinere Oberflächen und eine geformte Schneekante. Welche Stufe was bekommt, steht in `src/grafik.js` (`ultra`). In den Oberflächen (`src/welt/oberflaeche.js`) steht das Zusätzliche zwischen `#ifdef ULTRA` und `#endif`.
- **Blöcke in den Wänden und Geröll (nur Ultra):** entstehen von selbst in `src/boden.js` (`setzeWandfelsen`, `setzeGeroell`).
- **Kante zum Abgrund:** wie früh der Schnee nachgibt, steht in `src/boden.js` (`KANTE`), im Menü heißt der Regler „Absturzgefahr“. Die überwehte Schneelippe (nur Ultra) und die wegbrechenden Brocken: `src/welt/kante.js`. Die Lippe ist Teil der Schneedecke, kein eigenes Teil obendrauf. Darum gibt es keine Naht.
- **Fußspuren:** `src/welt/spuren.js` (`TIEFE` ganz oben).

Danach wie immer `node werkzeuge/app-bauen.mjs` und `node werkzeuge/test.mjs`.
