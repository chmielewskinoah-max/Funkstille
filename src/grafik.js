// Was die Grafikstufen aus dem Menü bewirken. Reihenfolge überall: [Niedrig, Mittel, Hoch].
// Maras Gesicht, der Weg und die Steuerung sind auf jeder Stufe gleich.

export const GRAFIK_MARA = {
  haare: [0.55, 0.78, 1],            // Anteil der gezeichneten Haarsträhnen
  pelz: [0.50, 0.75, 1],             // Anteil der Strähnen am Pelzrand
  haarSchatten: [false, true, true], // fallen Schatten auf Haare und Pelz?
  kleinteile: [false, false, true],  // werfen Schuhe, Pickel und Handschuhe eigene Schatten?
  studioSchatten: [1024, 1024, 2048], // Schärfe der Schatten in „Mara ansehen“
};
export const GRAFIK_LANDSCHAFT = {
  flocken: [0.45, 0.70, 1],          // Anteil der Schneeflocken
  schwaden: [4, 7, 11],              // Anzahl der großen Schneeschwaden
  schatten: [512, 1024, 1024],       // Schärfe der Schatten draußen
  grobeBerge: [['gipfel', 'bergketten', 'gegenhang'], ['bergketten'], []], // diese fernen Berge bekommen nur ein Viertel der Dreiecke
  feinBis: [0, 14, 1e6],             // bis zu dieser Entfernung (Meter) haben Fels und Eis feine Körnung
};

/** Ändert die Größe eines Schattenbildes, auch während das Spiel läuft */
export function schattenGroesse(licht, groesse) {
  const s = licht.shadow;
  if (s.mapSize.x === groesse) return;
  s.mapSize.set(groesse, groesse);
  s.map?.dispose(); s.map = null; s.needsUpdate = true;
}

/** Sortiert die Strähnen eines Netzes gleichmäßig durcheinander. Danach lässt sich mit zeigeAnteil() ein Teil davon zeichnen. */
export function mischeStraehnen(geo) {
  const alt = geo.index.array, eltern = new Uint32Array(geo.attributes.position.count).map((_, i) => i);
  // Dreiecke, die Ecken teilen, gehören zur selben Strähne
  const wurzel = (i) => { while (eltern[i] !== i) i = eltern[i] = eltern[eltern[i]]; return i; };
  for (let i = 0; i < alt.length; i += 3) { const a = wurzel(alt[i]); eltern[wurzel(alt[i + 1])] = a; eltern[wurzel(alt[i + 2])] = a; }
  const gruppen = new Map();
  for (let i = 0; i < alt.length; i += 3) { const w = wurzel(alt[i]); if (!gruppen.has(w)) gruppen.set(w, []); gruppen.get(w).push(alt[i], alt[i + 1], alt[i + 2]); }
  const stuecke = [...gruppen.values()];
  const rang = (n) => (n * 0.61803398875) % 1; // verteilt die Lücken gleichmäßig statt klumpig
  const folge = stuecke.map((s, n) => [rang(n), s]).sort((a, b) => a[0] - b[0]);
  const neu = new alt.constructor(alt.length); let ort = 0;
  geo.userData.enden = folge.map(([, s]) => { neu.set(s, ort); return (ort += s.length); });
  geo.index.array.set(neu); geo.index.needsUpdate = true;
}
export function zeigeAnteil(geo, anteil) {
  const { enden } = geo.userData;
  geo.setDrawRange(0, enden[Math.max(1, Math.round(enden.length * anteil)) - 1]);
}

/** Zeichnet die genannten fernen Berge mit gröberem Gitter (jeder zweite Punkt), alle anderen fein */
export function bergeGrob(kulisse, namen) {
  kulisse.traverse((o) => {
    const geo = o.geometry, g = geo?.userData.gitter;
    if (!g) return;
    if (!g.grob && namen.includes(o.name)) {
      const zeile = g.nx + 1, index = [];
      for (let j = 0; j < g.ny; j += 2) for (let i = 0; i < g.nx; i += 2) {
        const a = j * zeile + i, b = a + 2, c = a + 2 * zeile, d = c + 2;
        index.push(a, c, b, b, c, d);
      }
      g.fein = geo.index; geo.setIndex(index); g.grob = geo.index; geo.setIndex(g.fein);
    }
    if (g.grob) geo.setIndex(namen.includes(o.name) ? g.grob : g.fein);
  });
}
