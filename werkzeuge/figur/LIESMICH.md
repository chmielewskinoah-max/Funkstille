# Mara neu bauen

Diese Programme (Python) erzeugen die Dateien im Ordner `figur/`. Zum Spielen und für normale Änderungen braucht man sie nicht.
Man braucht sie nur, wenn sich Maras **Form** ändern soll: Gesicht, Körper, Schnitt der Kleidung, neue Kleidung.

| Datei | Baut |
|---|---|
| `kopf.py` | Kopf, Gesicht mit Mimik, Augen, Haare → `mara.glb` |
| `schlicht.py` | Top, Hose, Schuhe, Schmuck, sichtbare Haut → `schlicht.glb` |
| `pack.py` (nutzt `berg.py`) | Berganzug, Kapuze, Rucksack, Gurt, Steigeisen → `berg.glb`, Abstände für den Schal → `berg-abstand.bin` |
| `haare.py` | offenes Haar und die Strähnen unter der Mütze |
| `lider.py` | Augenform, Lidrand und einzelne Wimpern |
| `lippen.py` | Mundöffnung, runde Unterlippe und die sichtbaren Schneidezähne |
| `foto.py` | malt Haut, Lippen und Brauen nach den Referenzbildern → `haut.webp` |
| `gesicht_form.npz`, `auge_ziel.npz` | gemessene Gesichts- und Augenform aus den Referenzbildern |
| `iris.py` | Bild der Iris → `auge.webp` |
| `gesicht.json`, `hand.json` | Regler für das Gesicht (zum Beispiel Kinn, Lippen, Nase) |

## Vorbereiten

    cd werkzeuge/figur
    python3 -m venv venv && venv/bin/pip install numpy scipy pillow scikit-image bpy
    mkdir vorlage && cd vorlage && npm pack ara3d-data@1.4.0 && tar xzf ara3d-data-1.4.0.tgz && cd ..

Die Vorlage ist der freie Grundkörper von MakeHuman (CC0, siehe `figur/LIZENZ-MakeHuman.txt`).

## Referenzbilder

Die beiden Referenzbilder liegen **nicht** im Projekt. Ohne sie baut `kopf.py` die Form neu und lässt `haut.webp` unverändert.
Die Gesichtsform wurde einmal daraus gemessen (`passform.py`, `passform2.py`, `bias.py`, `lidform.py`) und steckt fertig in den `.npz`-Dateien.

Schnell geändert sind in `foto.py` die Brauen (`BRAUE`: Form in Millimetern, `BRAUE_TIEFER` und `BRAUE_NEIGUNG`: Höhe und Tilt) und die Lippenfarbe (`LIPPEN`), in `lider.py` die Wimpern (`WIMPERN`),
in `pack.py` die Weite des Schlauchschals (`SCHAL_WEITE`) und die Form der Skibrille (`BRILLE`). In `hueftform.py` steht, wie rund die Hose hinten ist (`WUELSTE`).

## Bauen

Die Zahl ist die Bildgröße. Mit 0 entsteht nur die Form, das geht am schnellsten.

    venv/bin/python kopf.py ../../figur 2048
    venv/bin/python schlicht.py ../../figur 2048
    venv/bin/python pack.py ../../figur 2048 2048

Danach wie immer `node werkzeuge/app-bauen.mjs` und `node werkzeuge/test.mjs`.
