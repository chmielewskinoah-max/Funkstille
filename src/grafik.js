// Was die Grafikstufen aus dem Menü bewirken. Reihenfolge überall: [Niedrig, Mittel, Hoch], bei der Landschaft dazu Ultra.
// Maras Gesicht, der Weg und die Steuerung sind auf jeder Stufe gleich.

export const GRAFIK_MARA = {
  haare: [0.55, 0.78, 1],            // Anteil der gezeichneten Haarsträhnen
  pelz: [0.50, 0.75, 1],             // Anteil der Strähnen am Pelzrand
  haarSchatten: [false, true, true], // fallen Schatten auf Haare und Pelz?
  kleinteile: [false, false, true],  // werfen Schuhe, Pickel und Handschuhe eigene Schatten?
  studioSchatten: [1024, 1024, 2048], // Schärfe der Schatten in „Mara ansehen“
};
export const GRAFIK_LANDSCHAFT = {
  flocken: [0.45, 0.70, 1, 1],          // Anteil der Schneeflocken
  schwaden: [4, 7, 11, 11],              // Anzahl der großen Schneeschwaden
  schatten: [512, 1024, 1024, 1024],       // Schärfe der Schatten draußen
  ultra: [false, false, false, true], // schroffere Felsen, Geröll, Eiszapfen und überwehte Schneekanten
  steineBis: [1e6, 1e6, 1e6, 48],         // bis zu dieser Entfernung (Meter) sind kleine Steine zu sehen
  grobeBerge: [['gipfel', 'bergketten', 'gegenhang'], ['bergketten'], [], []], // diese fernen Berge bekommen nur ein Viertel der Dreiecke
  feinBis: [0, 14, 1e6, 1e6],             // bis zu dieser Entfernung (Meter) haben Fels und Eis feine Körnung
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

/** Zeichnet die genannten fernen Berge mit gröberem Gitter, alle anderen fein */
export function bergeGrob(kulisse, namen) {
  kulisse.traverse((o) => { if (o.userData.grob) o.geometry = namen.includes(o.name) ? o.userData.grob : o.userData.fein; });
}
