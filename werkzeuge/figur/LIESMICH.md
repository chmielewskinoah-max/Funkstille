# Mara neu bauen

Diese Programme (Python) erzeugen die Dateien im Ordner `figur/`. Zum Spielen und für normale Änderungen braucht man sie nicht.
Man braucht sie nur, wenn sich Maras **Form** ändern soll: Gesicht, Körper, Schnitt der Kleidung, neue Kleidung.

| Datei | Baut |
|---|---|
| `kopf.py` | Kopf, Gesicht mit Mimik, Augen, Haare → `mara.glb` |
| `schlicht.py` | Top, Hose, Schuhe, Schmuck, sichtbare Haut → `schlicht.glb` |
| `pack.py` (nutzt `berg.py`) | Berganzug, Kapuze, Rucksack, Gurt, Steigeisen → `berg.glb` |
| `iris.py` | Bild der Iris → `auge.webp` |
| `gesicht.json`, `hand.json` | Regler für das Gesicht (zum Beispiel Kinn, Lippen, Nase) |

## Vorbereiten

    cd werkzeuge/figur
    python3 -m venv venv && venv/bin/pip install numpy scipy pillow scikit-image bpy
    mkdir vorlage && cd vorlage && npm pack ara3d-data@1.4.0 && tar xzf ara3d-data-1.4.0.tgz && cd ..

Die Vorlage ist der freie Grundkörper von MakeHuman (CC0, siehe `figur/LIZENZ-MakeHuman.txt`).

## Bauen

Die Zahl ist die Bildgröße. Mit 0 entsteht nur die Form, das geht am schnellsten.

    venv/bin/python kopf.py ../../figur 2048
    venv/bin/python schlicht.py ../../figur 2048
    venv/bin/python pack.py ../../figur 2048 2048

Danach wie immer `node werkzeuge/app-bauen.mjs` und `node werkzeuge/test.mjs`.
