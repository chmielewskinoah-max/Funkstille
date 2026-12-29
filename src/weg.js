// Rechnet aus den Punkten in level/level1.js den begehbaren Grat aus.
// Hier gibt es KEINE Grafik. Figur, Kamera und Gelände fragen alle hier nach:
//   "Wie hoch ist der Boden an dieser Stelle?" und "Wo ist die Kante?"
//
// Zwei Maße beschreiben jede Stelle:
//   s = Meter entlang des Weges,  q = Meter nach links (-) oder rechts (+) von der Mitte
import { CatmullRomCurve3, Vector3 } from '../lib/three.module.js';
import { rauschen, schichten } from './welt/rauschen.js';

const TEILUNG = 0.25; // alle 25 cm ein Messpunkt
const FELDER = ['x', 'y', 'z', 'tx', 'tz', 'breite', 'kAbstand', 'kHoehe', 'kSeite'];

export class Weg {
  constructor(level) {
    const pkt = level.punkte;
    const kurve = new CatmullRomCurve3(pkt.map((p) => new Vector3(p.x, p.y, p.z)), false, 'centripetal');
    const kam = pkt.map((p) => ({ abstand: 1, hoehe: 1, seite: 0, ...p.kamera }));

    // 1. Linie fein abtasten
    const JE = 60, roh = [], v = new Vector3();
    let laenge = 0;
    for (let i = 0; i <= (pkt.length - 1) * JE; i++) {
      const g = Math.min(Math.floor(i / JE), pkt.length - 2), f = i / JE - g;
      const w = f * f * (3 - 2 * f), m = (a, b) => a + (b - a) * w;
      kurve.getPoint(i / ((pkt.length - 1) * JE), v);
      if (i) { const l = roh[i - 1]; laenge += Math.hypot(v.x - l.x, v.z - l.z); }
      roh.push({
        s: laenge, x: v.x, y: v.y, z: v.z,
        breite: m(pkt[g].breite, pkt[g + 1].breite),
        kAbstand: m(kam[g].abstand, kam[g + 1].abstand),
        kHoehe: m(kam[g].hoehe, kam[g + 1].hoehe),
        kSeite: m(kam[g].seite, kam[g + 1].seite),
      });
    }

    // 2. In gleichmäßige Abstände umrechnen
    this.laenge = laenge;
    const n = Math.floor(laenge / TEILUNG) + 1;
    this.d = {};
    for (const f of FELDER) this.d[f] = new Float32Array(n);
    this.n = n;
    for (let i = 0, j = 0; i < n; i++) {
      const s = i * TEILUNG;
      while (j < roh.length - 2 && roh[j + 1].s < s) j++;
      const a = roh[j], b = roh[j + 1], t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
      for (const f of FELDER) if (f !== 'tx' && f !== 'tz') this.d[f][i] = a[f] + (b[f] - a[f]) * t;
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const dx = this.d.x[b] - this.d.x[a], dz = this.d.z[b] - this.d.z[a], l = Math.hypot(dx, dz) || 1;
      this.d.tx[i] = dx / l; this.d.tz[i] = dz / l;
    }

    // 3. Besondere Stellen merken
    const sVon = (i) => roh[i * JE].s;
    this.start = 0; this.ende = laenge; this.speicherpunkte = [];
    pkt.forEach((p, i) => {
      if (p.start) this.start = sVon(i);
      if (p.ende) this.ende = sVon(i);
      if (p.speicherpunkt) this.speicherpunkte.push(sVon(i));
    });
    if (!this.speicherpunkte.length) this.speicherpunkte.push(this.start);
  }

  /** Alle Angaben zu einer Stelle des Weges (rechts = rx, rz) */
  bei(s, aus = {}) {
    const f = Math.min(this.n - 1.001, Math.max(0, s / TEILUNG)), i = Math.floor(f), t = f - i;
    for (const k of FELDER) { const a = this.d[k]; aus[k] = a[i] + (a[i + 1] - a[i]) * t; }
    aus.rx = -aus.tz; aus.rz = aus.tx;
    return aus;
  }

  /** Findet s und q zu einem Ort in der Welt. sAlt = wo man eben noch war. */
  finde(x, z, sAlt, aus = {}) {
    let s = sAlt;
    for (let i = 0; i < 4; i++) {
      this.bei(s, aus);
      s += (x - aus.x) * aus.tx + (z - aus.z) * aus.tz;
      s = Math.min(this.laenge, Math.max(0, s));
    }
    this.bei(s, aus);
    aus.s = s;
    aus.q = (x - aus.x) * aus.rx + (z - aus.z) * aus.rz;
    return aus;
  }

  /** Höhe des Bodens */
  hoehe(s, q, p = this.bei(s, this._p ??= {})) {
    const halb = p.breite / 2, a = Math.abs(q), d = a - halb;
    const wellen = (schichten(s * 0.7, q * 0.9 + 40, 3) - 0.5) * 0.16;
    if (d <= 0) return p.y - 0.09 * (a / halb) ** 2 + wellen;
    // Neben dem Grat: links steile Schneeflanke, rechts noch steiler
    const rippen = rauschen(s * 0.09, q < 0 ? 3.5 : 91.5) + rauschen(s * 0.31, q < 0 ? 7.5 : 61.5) * 0.5;
    const steil = (q < 0 ? 1.35 : 2.1) * (0.7 + 0.45 * rippen);
    const buckel = (schichten(s * 0.13, q * 0.13 + 9, 4) - 0.5) * Math.min(d, 14) * 0.7;
    return p.y - 0.09 - steil * d * d / (d + 0.2) + wellen + buckel;
  }
}
