// Die unsichtbare Linie, der das Level folgt (Punkte aus level/level1.js). Keine Grafik.
//   s = Meter entlang der Linie,  q = Meter links (-) oder rechts (+) daneben
import { CatmullRomCurve3, Vector3 } from '../lib/three.module.js';

const TEILUNG = 0.25; // alle 25 cm ein Messpunkt
const FELDER = ['x', 'y', 'z', 'tx', 'tz', 'platzL', 'platzR', 'links', 'rechts', 'kAbstand', 'kHoehe', 'kSeite'];

export class Weg {
  constructor(level) {
    const pkt = level.punkte;
    const kurve = new CatmullRomCurve3(pkt.map((p) => new Vector3(p.x, p.y, p.z)), false, 'centripetal');
    const w = pkt.map((p) => {
      const k = { abstand: 1, hoehe: 1, seite: 0, ...p.kamera };
      return { platzL: p.platz[0], platzR: p.platz[1], links: p.links, rechts: p.rechts, kAbstand: k.abstand, kHoehe: k.hoehe, kSeite: k.seite };
    });

    // 1. Linie fein abtasten
    const JE = 60, roh = [], v = new Vector3();
    let laenge = 0;
    for (let i = 0; i <= (pkt.length - 1) * JE; i++) {
      const g = Math.min(Math.floor(i / JE), pkt.length - 2), f = i / JE - g, t = f * f * (3 - 2 * f);
      kurve.getPoint(i / ((pkt.length - 1) * JE), v);
      if (i) { const l = roh[i - 1]; laenge += Math.hypot(v.x - l.x, v.z - l.z); }
      const r = { s: laenge, x: v.x, y: v.y, z: v.z };
      for (const k in w[g]) r[k] = w[g][k] + (w[g + 1][k] - w[g][k]) * t;
      roh.push(r);
    }

    // 2. In gleichmäßige Abstände umrechnen
    this.laenge = laenge;
    const n = this.n = Math.floor(laenge / TEILUNG) + 1;
    this.d = {};
    for (const f of FELDER) this.d[f] = new Float32Array(n);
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

  /** Alle Angaben zu einer Stelle der Linie (rechts = rx, rz) */
  bei(s, aus = {}) {
    const f = Math.min(this.n - 1.001, Math.max(0, s / TEILUNG)), i = Math.floor(f), t = f - i;
    for (const k of FELDER) { const a = this.d[k]; aus[k] = a[i] + (a[i + 1] - a[i]) * t; }
    aus.rx = -aus.tz; aus.rz = aus.tx;
    return aus;
  }

  /** Findet s und q zu einem Ort in der Welt. sAlt = wo man eben noch war. */
  finde(x, z, sAlt, aus = {}) {
    const { x: X, z: Z } = this.d;
    const von = Math.max(0, Math.floor((sAlt - 12) / TEILUNG)), bis = Math.min(this.n - 1, Math.ceil((sAlt + 12) / TEILUNG));
    let best = von, naehe = Infinity;
    for (let i = von; i <= bis; i += 2) {
      const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2;
      if (d < naehe) { naehe = d; best = i; }
    }
    this.bei(best * TEILUNG, aus);
    const s = Math.min(this.laenge, Math.max(0, best * TEILUNG + (x - aus.x) * aus.tx + (z - aus.z) * aus.tz));
    this.bei(s, aus);
    aus.s = s;
    aus.q = (x - aus.x) * aus.rx + (z - aus.z) * aus.rz;
    return aus;
  }
}
