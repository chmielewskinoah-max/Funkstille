// Die Form des Berghangs: Höhe an jeder Stelle, Hindernisse, Sonne und Schatten. Keine Grafik.
// Figur, Kamera und die sichtbare Landschaft benutzen alle dieselben Zahlen von hier.
import { rauschen, schichten, kanten, weich, mische } from './welt/rauschen.js';

// Feinheit des Geländes: nah am Weg fein, weit weg grob
const FEIN = 0.42, WACHSTUM = 1.13;
const RAND = { links: 230, rechts: 230, vorn: 330, hinten: 190 };
const TALBODEN = -135;
// Die Kante zum Abgrund. Wie leicht Mara dort fällt, regelt „Absturzgefahr“ in einstellungen.js.
const KANTE = {
  neigung: [0.32, 0.70],   // ab der ersten Zahl gibt der Schnee nach, ab der zweiten ist kein Halt mehr (1 = 45 Grad)
  tiefe: [2.4, 3.4],       // so viele Meter muss es auf den nächsten 3,5 Metern dafür hinuntergehen
};
const WIND = { x: 0.86, z: 0.51 }; // wohin der Sturm weht (wie in src/welt/wetter.js)

function achse(von, bis, feinVon, feinBis) {
  const a = [];
  for (let v = feinVon; v <= feinBis; v += FEIN) a.push(v);
  for (let v = a[a.length - 1], w = FEIN; v < bis;) { w *= WACHSTUM; v += w; a.push(v); }
  const b = [];
  for (let v = feinVon, w = FEIN; v > von;) { w *= WACHSTUM; v -= w; b.push(v); }
  return Float32Array.from([...b.reverse(), ...a]);
}

/** Wie weit ein Hindernis in Richtung (dx, dz) reicht. Felsen haben dafür einen gemessenen Umriss, alles andere ist rund. */
export function reichweite(h, dx, dz) {
  const u = h.umriss;
  if (!u) return h.r;
  const w = (Math.atan2(dz, dx) / (2 * Math.PI) + 1) * u.length, i = Math.floor(w), t = w - i;
  return u[i % u.length] * (1 - t) + u[(i + 1) % u.length] * t;
}

export class Boden {
  /** ultra = mit den schrofferen Felsen der Grafikstufe „Ultra“. Weg, Kante und Steuerung sind in beiden Ausführungen gleich. */
  constructor(weg, level, sonne, ultra = false) {
    this.weg = weg; this.ultra = ultra;
    const p = {};
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let s = weg.start - 12; s <= weg.ende + 14; s += 1) {
      weg.bei(s, p); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
    }
    this.nah = { x0, x1, z0, z1 };
    this.X = achse(x0 - RAND.links, x1 + RAND.rechts, x0 - 17, x1 + 8);
    this.Z = achse(z0 - RAND.vorn, z1 + RAND.hinten, z0 - 2, z1 + 2);
    this.nx = this.X.length; this.nz = this.Z.length;

    // Linie in 1-Meter-Schritten für die Formel
    this.linie = [];
    for (let s = 0; s <= weg.laenge; s += 1) this.linie.push({ ...weg.bei(s, {}) });

    this.felsen = this.setzeFelsen(level);
    this.H = new Float32Array(this.nx * this.nz);
    for (let j = 0, k = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++, k++) this.H[k] = this.formel(this.X[i], this.Z[j]);
    if (ultra) {
      // Jeder Felsen lehnt sich an den Hang. Wo er trotzdem in der Luft hinge, kommt er weg.
      this.felsen = this.felsen.filter((f) => this.lehneAn(f) < f.groesse * 0.75 || !f.wild);
      this.felsen.push(...this.setzeWandfelsen(level));
      this.felsen.push(...this.setzeGeroell());
    } else {
      // An senkrechten Wänden halten keine losen Brocken
      this.felsen = this.felsen.filter((f) => !f.wild || this.haengt(f) < f.groesse * f.hoch * 0.6);
      for (const f of this.felsen) f.oben = { x: 0, y: 1, z: 0 };
    }
    this.haeufeSchnee();
    if (level.zelt) this.ebneZeltplatz(level.zelt);
    for (const f of this.felsen) f.y = !ultra ? this.hoehe(f.x, f.z) + f.groesse * f.hoch * (f.groesse < 0.45 ? 0.12 : f.wild ? -0.12 : -0.02) - (f.wild ? 0 : Math.max(0, this.haengt(f) - f.groesse * f.hoch * 0.5) * 0.6)
      : this.hoehe(f.x, f.z) + f.groesse * f.hoch * f.oben.y * (f.tief ?? (f.groesse < 0.45 ? 0.12 : f.wild ? -0.12 : 0.12)) - f.schief * f.groesse * (f.wild ? 0.5 : 0.3);
    this.hindernisse = this.felsen.filter((f) => f.groesse > 0.3 && f.abstand < 14).map((f) => ({ x: f.x, z: f.z, r: f.groesse * 0.86, f }));
    this.backeLicht(sonne);
  }

  // ---------- Form ----------
  formel(x, z) {
    // Nächste Stelle der Linie; Werte aus der Umgebung weich gemischt
    let nah = Infinity, n = null, W = 0, y = 0, pl = 0, pr = 0, li = 0, re = 0;
    for (const p of this.linie) {
      const dx = x - p.x, dz = z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < nah) { nah = d2; n = p; }
      let w = 1 / (d2 + 1.5); w *= w; w *= w;
      W += w; y += p.y * w; pl += p.platzL * w; pr += p.platzR * w; li += p.links * w; re += p.rechts * w;
    }
    y /= W; pl /= W; pr /= W; li /= W; re /= W;
    const q = (x - n.x) * n.rx + (z - n.z) * n.rz, weit = Math.sqrt(nah), seite = q < 0 ? -1 : 1;
    const platz = (seite < 0 ? pl : pr) * (0.62 + 0.8 * rauschen(x * 0.13 + 7, z * 0.13 + 3));
    const steil = seite < 0 ? li : re;
    const d = Math.max(0, weit - platz);

    // Direkt neben dem Weg: Wand, Hang oder Abgrund, mit weichem Übergang
    let nahbei;
    if (steil >= 0) {
      const hoch = 7 + 9 * rauschen(x * 0.05 + 21, z * 0.05);
      nahbei = hoch * (1 - Math.exp(-steil * d * d / (d + 1.5) / hoch));
    } else nahbei = steil * d * d / (d + 1.5);

    // Weiter weg: links die große Bergflanke, rechts das Tal
    let fern;
    if (seite < 0) {
      const kamm = 88 + 34 * rauschen(z * 0.012 + 5, 2.5) + Math.max(0, -z - 90) * 0.22;
      const a = weit / kamm;
      fern = 5 + kamm * 0.92 * (a < 1 ? a ** 1.12 : 1 - (a - 1) * 0.9);
    } else fern = -4 - weit * 1.18;
    let h = y + mische(nahbei, fern, weich(9, 36, weit));

    // Fels: große Rippen und Türme, dann kleinere Stufen
    const fels = weich(0.4, 7, d) * (steil >= 0 || seite < 0 ? 1 : 0.55);
    h += (kanten(x * 0.021 + 3, z * 0.021 + 8, 4) - 0.42) * 46 * weich(16, 70, weit);
    h += (kanten(x * 0.062 + 13, z * 0.062, 5) - 0.42) * 13 * weich(4, 24, weit) * fels;
    h += (kanten(x * 0.21, z * 0.21 + 31, 4) - 0.42) * 3.4 * fels;
    // Felsbänke: waagerechte Absätze, auf denen Schnee liegen bleibt
    const bank = 10.5, tb = h / bank + schichten(x * 0.022 + 9, z * 0.022, 2) * 2.2, rb = tb - Math.floor(tb);
    h += (weich(0.42, 1, rb) - rb) * bank * 0.70 * weich(9, 20, weit) * fels * (seite < 0 ? 1 : 0.6);
    const stufe = 3.1, t = h / stufe + schichten(x * 0.05, z * 0.05 + 60, 2) * 1.6, r = t - Math.floor(t);
    h += (weich(0.35, 1, r) - r) * stufe * 0.62 * fels;

    // Schnee: Wehen und Mulden, in der Mitte des Weges etwas ruhiger
    h += (schichten(x * 0.095 + 50, z * 0.095, 3) - 0.5) * 2.7 * weich(0.2, 4.5, weit) * (1 - 0.5 * fels);
    h += (schichten(x * 0.30, z * 0.30 + 80, 2) - 0.5) * 0.42;
    h += (schichten(x * 1.05 + z * 0.4, z * 0.7 - x * 0.3, 2) - 0.5) * 0.10;
    // Zum Rand der Landschaft hin fällt alles ins Tal ab, damit nirgends eine Kante zu sehen ist
    const { X, Z } = this, rand = Math.min(x - X[0], X[this.nx - 1] - x, z - Z[0], Z[this.nz - 1] - z);
    h = mische(TALBODEN, h, weich(0, 150, rand + 50 * (rauschen(x * 0.02, z * 0.02 + 9) - 0.5)));
    return Math.max(h, TALBODEN + h * 0.02);
  }

  setzeFelsen(level) {
    const liste = [], p = {}, start = this.weg.start;
    const dazu = (s, q, groesse, hoch, saat, wild) => {
      this.weg.bei(s, p);
      liste.push({ x: p.x + p.rx * q, z: p.z + p.rz * q, groesse, hoch, dreh: rauschen(saat * 3.1, 4.4) * 6.28, art: Math.floor(rauschen(saat * 7.7, 1.1) * 3.99), abstand: Math.abs(q), wild });
    };
    level.felsen.filter((f) => this.ultra || !f.nurUltra).forEach((f, i) => dazu(start + f.nach, f.seite, f.groesse, f.hoch ?? 1, i + 1, false));
    // Kleinere Brocken: am Fuß der Wände und verstreut am Hang
    const N = 250;
    for (let i = 0; i < N; i++) {
      const z = (k) => rauschen(i * 5.13 + k * 17.7, k * 3.3 + 0.5);
      const s = start - 16 + (i + z(1)) / N * (this.weg.ende - start + 60);
      this.weg.bei(s, p);
      const seite = z(2) < 0.56 ? -1 : 1, platz = seite < 0 ? p.platzL : p.platzR;
      const g = 0.13 + z(3) ** 4 * 2.6;
      dazu(s, seite * (platz * (g < 0.3 ? 0.55 : 1) + 0.6 + g + z(4) ** 1.7 * 11), g, 0.75 + z(5) * 0.6, i + 100, true);
    }
    // Felstürme in der großen Flanke links
    for (let i = 0; i < 34; i++) {
      const z = (k) => rauschen(i * 9.13 + k * 11.7, k * 7.3 + 40.5);
      dazu(start - 30 + z(1) * (this.weg.ende - start + 95), -(12 + z(2) * 48), 3 + z(3) ** 2 * 7, 1.1 + z(4) * 0.9, i + 300, true);
    }
    return liste;
  }

  /** Wie tief es am Rand des Felsens auf der Talseite hinuntergeht */
  haengt(f) {
    const mitte = this.hoehe(f.x, f.z), r = f.groesse * 0.95;
    let tief = 0;
    for (let i = 0; i < 8; i++) tief = Math.max(tief, mitte - this.hoehe(f.x + Math.cos(i * 0.785) * r, f.z + Math.sin(i * 0.785) * r));
    return tief;
  }

  /** Kippt den Felsen so, dass sein Fuß am Hang aufliegt (f.oben = wohin er zeigt). Ergebnis: Lücke, die am Rand noch bleibt, in Metern */
  lehneAn(f) {
    const r = f.groesse * 0.9, mitte = this.hoehe(f.x, f.z), rand = [];
    let gx = 0, gz = 0, luecke = 0;
    for (let i = 0; i < 8; i++) {
      const c = Math.cos(i * 0.785), s = Math.sin(i * 0.785), h = this.hoehe(f.x + c * r, f.z + s * r) - mitte;
      rand.push([c, s, h]); gx += c * h / (4 * r); gz += s * h / (4 * r);
    }
    const steil = Math.hypot(gx, gz) || 1e-6, winkel = Math.atan(steil), kipp = Math.min(winkel * (f.wild ? 0.92 : 0.7), f.wild ? 1.3 : 0.42);
    f.oben = { x: -gx / steil * Math.sin(kipp), y: Math.cos(kipp), z: -gz / steil * Math.sin(kipp) };
    f.schief = Math.min(2.2, Math.tan(winkel - kipp));
    for (const [c, s, h] of rand) luecke = Math.max(luecke, (gx * c + gz * s) * r - h);
    return luecke;
  }

  /** Blöcke und Pfeiler, die aus den Wänden am Weg herausragen. Ohne sie wären die Wände glatt. */
  setzeWandfelsen(level) {
    const liste = [], p = {}, start = this.weg.start, N = 3600, eis = (level.eis ?? []).flatMap((e) => e.punkte);
    const zelt = level.zelt && this.weg.bei(start + level.zelt.nach, {});
    const zx = zelt ? zelt.x + zelt.rx * level.zelt.seite : 1e9, zz = zelt ? zelt.z + zelt.rz * level.zelt.seite : 1e9;
    for (let i = 0; i < N; i++) {
      const z = (k) => rauschen(i * 7.31 + k * 13.7, k * 5.3 + 90.5);
      this.weg.bei(start - 15 + (i * 0.6180339 % 1) * (this.weg.ende - start + 45), p);
      const seite = i % 5 < 3 ? -1 : 1, wand = (seite < 0 ? p.links : p.rechts) > 0, platz = seite < 0 ? p.platzL : p.platzR;
      const q = platz + 1.0 + z(1) ** 1.35 * (wand ? 17 : 9), g = mische(2.3, 0.45, Math.min(1, (i / N) ** 0.5 * 1.15)) * (0.75 + 0.5 * z(2)) * (0.75 + q * 0.05); // erst die großen, dann füllen kleine die Lücken
      const f = { x: p.x + p.rx * q * seite, z: p.z + p.rz * q * seite, groesse: g, hoch: 0.75 + z(3) * 0.65, dreh: z(4) * 6.28, art: Math.floor(z(5) * 11.9), abstand: q, wild: true, wand: true, tief: -0.22 + 0.30 * z(6) };
      if (q - g < platz + 0.7) continue;
      const steil = this.gefaelle(f.x, f.z, {}).steil;
      if (steil < 0.85 || steil > 5) continue;
      if (!wand && this.hoehe(f.x, f.z) > p.y - 2.2 - g) continue;                    // am Abgrund nur weit unter der Kante, dort hält nichts auf
      if (Math.hypot(f.x - zx, f.z - zz) < 1.7 + g) continue; // Platz für das Zelt
      if (eis.some(([ex, ez, halb]) => Math.hypot(f.x - ex, f.z - ez) < halb + g + 1.5)) continue;
      if ([...this.felsen, ...liste].some((a) => a.groesse > 0.3 && Math.hypot(a.x - f.x, a.z - f.z) < (a.groesse + g) * (a.wand ? 0.60 : 0.42))) continue;
      if (this.linie.some((l) => Math.hypot(l.x - f.x, l.z - f.z) < g + 2.0)) continue; // der Weg macht Kurven
      if (this.lehneAn(f) < g * 0.8) liste.push(f);
    }
    return liste;
  }

  /** Kleine Steine, die am Fuß der Felsen im Schnee liegen */
  setzeGeroell() {
    const liste = [];
    this.felsen.forEach((a, n) => {
      if (a.groesse < 0.55 || a.abstand > (a.wand ? 7 : 13)) return;
      const anzahl = 1 + Math.floor(rauschen(n * 2.7, 71.3) * 5);
      for (let i = 0; i < anzahl; i++) {
        const z = (k) => rauschen(n * 3.91 + i * 11.3 + k * 6.7, k * 4.1 + 130.5), w = z(1) * 12.6, r = a.groesse * (0.95 + z(2) * 0.55) + 0.15, g = 0.06 + z(3) ** 3 * 0.38;
        const f = { x: a.x + Math.cos(w) * r, z: a.z + Math.sin(w) * r, groesse: g, hoch: 0.7 + z(4) * 0.5, dreh: z(5) * 6.28, art: Math.floor(z(6) * 11.9), abstand: a.abstand, wild: true, tief: 0.02 + 0.2 * z(7) };
        if (this.gefaelle(f.x, f.z, {}).steil > 1.1 || this.linie.some((l) => Math.hypot(l.x - f.x, l.z - f.z) < 1.1 + g * 2)) continue;
        this.lehneAn(f); liste.push(f);
      }
    });
    return liste;
  }

  haeufeSchnee() {
    // An jedem größeren Felsen sammelt sich etwas Schnee
    for (const f of this.felsen) {
      if (f.groesse < 0.6 || f.abstand > 16 || f.wand) continue;
      const R = f.groesse * 2.1, i0 = this.stelle(this.X, f.x - R), i1 = this.stelle(this.X, f.x + R) + 1, j0 = this.stelle(this.Z, f.z - R), j1 = this.stelle(this.Z, f.z + R) + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const a = Math.hypot(this.X[i] - f.x, this.Z[j] - f.z) / R;
        if (a < 1) this.H[j * this.nx + i] += (1 - a * a) ** 2 * Math.min(0.8, f.groesse * 0.28);
      }
    }
    // Der Wind bläst vor den Felsen eine Mulde aus und legt dahinter eine lange Schneefahne ab
    const { x: wx, z: wz } = WIND;
    for (const f of this.felsen) {
      if (f.groesse < 0.9 || f.abstand > 14 || f.wand) continue;
      const g = Math.min(f.groesse, 3), R = g * 4.5, i0 = this.stelle(this.X, f.x - R), i1 = this.stelle(this.X, f.x + R) + 1, j0 = this.stelle(this.Z, f.z - R), j1 = this.stelle(this.Z, f.z + R) + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = this.X[i], z = this.Z[j], l = ((x - f.x) * wx + (z - f.z) * wz) / g, q = ((z - f.z) * wx - (x - f.x) * wz) / g;
        let weit = 1e9; for (const p of this.linie) weit = Math.min(weit, (x - p.x) ** 2 + (z - p.z) ** 2);
        const breit = 0.75 - 0.10 * Math.max(0, l), fahne = 0.24 * weich(0.2, 1.1, l) * weich(4.2, 1.2, l) * Math.exp(-((q / breit) ** 2));
        const ring = Math.hypot(l, q), mulde = 0.13 * Math.exp(-(((ring - 1.15) / 0.28) ** 2)) * weich(0.1, -0.7, l / Math.max(ring, 0.01));
        this.H[j * this.nx + i] += (fahne - mulde) * g * weich(0.4, 2.2, Math.sqrt(weit)); // der Weg selbst bleibt frei
      }
    }
  }

  ebneZeltplatz({ nach, seite }) {
    const p = this.weg.bei(this.weg.start + nach, {}), x = p.x + p.rx * seite, z = p.z + p.rz * seite;
    const y = this.hoehe(p.x + p.rx * seite * 0.6, p.z + p.rz * seite * 0.6) + 0.08;
    this.zeltplatz = { x, z };
    for (let j = 0, k = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++, k++) {
      const d = Math.hypot(this.X[i] - x, this.Z[j] - z);
      if (d < 3.4) this.H[k] = mische(y, this.H[k], weich(1.5, 3.4, d));
    }
  }

  // ---------- Abfragen ----------
  stelle(A, v) {
    let a = 0, b = A.length - 2;
    while (a < b) { const m = (a + b + 1) >> 1; if (A[m] <= v) a = m; else b = m - 1; }
    return a;
  }

  /** Liest einen Wert zwischen den Gitterpunkten ab – genau so, wie die Dreiecke gezeichnet werden */
  lies(F, x, z) {
    const { X, Z, nx } = this, i = this.stelle(X, x), j = this.stelle(Z, z);
    const u = Math.min(1, Math.max(0, (x - X[i]) / (X[i + 1] - X[i]))), v = Math.min(1, Math.max(0, (z - Z[j]) / (Z[j + 1] - Z[j])));
    const k = j * nx + i, a = F[k], b = F[k + 1], c = F[k + nx], d = F[k + nx + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  hoehe(x, z) { return this.lies(this.H, x, z); }
  /** Oberkante des Schnees: Höhe des Bodens und die Wehe an der Kante darauf (nur „Ultra“, siehe kante.js). Hier stehen Füße und Spuren */
  schnee(x, z) { return this.wehe ? this.hoehe(x, z) + this.lies(this.wehe, x, z) : this.hoehe(x, z); }
  /** 0 = im Schatten der Felsen, 1 = in der Sonne */
  sonneBei(x, z) { return this.lies(this.sonne, x, z); }
  /** wie frei die Stelle liegt: 1 = offen, kleiner = zwischen Felsen und Wänden */
  offenBei(x, z) { return this.lies(this.offen, x, z); }

  /** Wohin und wie steil es bergauf geht */
  gefaelle(x, z, aus = {}) {
    const e = 0.4;
    aus.x = (this.hoehe(x + e, z) - this.hoehe(x - e, z)) / (2 * e);
    aus.z = (this.hoehe(x, z + e) - this.hoehe(x, z - e)) / (2 * e);
    aus.steil = Math.hypot(aus.x, aus.z);
    return aus;
  }

  /** Wie nah ist der Abgrund? 0 = sicher, 1 = kein Halt mehr. g = gefaelle() an dieser Stelle, gefahr = 0 bis 1 (0.5 = normal) */
  abgrund(x, z, g = this.gefaelle(x, z), gefahr = 0.5) {
    const [n0, n1] = KANTE.neigung, [t0, t1] = KANTE.tiefe, mal = 1.4 - 0.8 * gefahr;
    if (g.steil < n0 * mal) return 0;
    const tiefe = this.hoehe(x, z) - this.hoehe(x - g.x / g.steil * 3.5, z - g.z / g.steil * 3.5), stufe = (v) => Math.min(1, Math.max(0, v));
    return stufe((g.steil / mal - n0) / (n1 - n0)) * stufe((tiefe / mal - t0) / (t1 - t0));
  }

  // ---------- Licht einmal vorausberechnen: kostet im Spiel keine Leistung ----------
  backeLicht(sonne) {
    const { X, Z, H, nx, nz } = this, n = nx * nz;
    this.sonne = new Float32Array(n); this.offen = new Float32Array(n);
    const l = Math.hypot(sonne.x, sonne.z), dx = sonne.x / l, dz = sonne.z / l, tan = sonne.y / l;
    const strahl = (x, y, z) => {
      let k = 1;
      for (let t = 0.7; t < 190; t *= 1.27) {
        const px = x + dx * t, pz = z + dz * t;
        if (px < X[0] || px > X[nx - 1] || pz < Z[0] || pz > Z[nz - 1]) break;
        k = Math.min(k, (y + tan * t - this.hoehe(px, pz)) / t);
        if (k < -0.05) return 0;
      }
      return weich(-0.03, 0.09, k);
    };
    const grosse = this.felsen.filter((f) => f.groesse > (f.wand ? 1.1 : 0.5));
    const hinterFels = (x, y, z, selbst) => {
      let k = 1;
      for (const f of grosse) {
        if (f === selbst) continue;
        const ax = f.x - x, az = f.z - z, t = ax * dx + az * dz;
        if (t < 0 || t > 60) continue;
        const quer = Math.abs(ax * dz - az * dx) / f.groesse;
        if (quer > 1.15) continue;
        const oben = f.y + f.groesse * f.hoch * 0.85 * Math.sqrt(Math.max(0, 1.2 - quer * quer));
        const luft = (y + tan * t - oben) / (0.4 + t * 0.08);
        k = Math.min(k, Math.max(weich(-0.4, 0.5, luft), weich(0.85, 1.15, quer)));
      }
      return k;
    };
    /** Sonne an einem beliebigen Ort, z. B. auf dem Eis */
    this.sonneAn = (x, y, z) => { const s = strahl(x, y, z); return s > 0 ? s * hinterFels(x, y, z) : 0; };
    const RICHT = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      const x = X[i], z = Z[j], y = H[k] + 0.12;
      const s = strahl(x, y, z);
      this.sonne[k] = s > 0 ? s * hinterFels(x, y, z) : 0;
      let zu = 0;
      for (const [cx, cz] of RICHT) {
        let m = 0;
        for (const r of [1.4, 5, 14]) m = Math.max(m, (this.hoehe(x + cx * r, z + cz * r) - y) / r);
        zu += Math.min(1, m / 1.6);
      }
      this.offen[k] = 1 - 0.62 * zu / 8;
    }
    // Dicht am Felsen kommt weniger Himmelslicht an
    for (const f of grosse) {
      const R = f.groesse * 1.7, i0 = this.stelle(X, f.x - R), i1 = this.stelle(X, f.x + R) + 1, j0 = this.stelle(Z, f.z - R), j1 = this.stelle(Z, f.z + R) + 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.offen[j * nx + i] *= 0.62 + 0.38 * weich(0.85, 1.7, Math.hypot(X[i] - f.x, Z[j] - f.z) / f.groesse);
    }
    for (const f of this.felsen) {
      const y = f.y + f.groesse * f.hoch * 0.7;
      f.sonne = strahl(f.x, y, f.z) * hinterFels(f.x, y, f.z, f);
    }
  }
}
