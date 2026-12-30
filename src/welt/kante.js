// Die Kante zum Abgrund: der Wind hat den Schnee dort zu einer Lippe geformt, und Schnee, der dort wegbricht.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { rauschen, weich, mische } from './rauschen.js';

const SCHRITT = 0.2;       // Meter: so fein wird die Kante entlang des Weges gesucht
const AB = 0.45;           // hier liegt sie: so nah am Abgrund (0 = sicher, 1 = kein Halt)
const FEINER = 3;          // so viel feiner als der übrige Hang ist das Gitter an der Kante
const INNEN = 1.9, AUSSEN = 1.3; // so weit reicht die Lippe auf den Weg und den Hang hinunter, in Metern
const glocke = (x) => Math.exp(-x * x);

/** Sucht auf beiden Seiten des Weges die Kante. Ergebnis je Seite: Abstand q zum Weg und Stärke a der Lippe (0 = keine) alle SCHRITT Meter */
function sucheKante(boden, weg) {
  const p = {}, g = {}, von = weg.start - 4, bis = weg.ende + 3, seiten = {};
  for (const seite of [-1, 1]) {
    const roh = [];
    for (let s = von; s <= bis; s += SCHRITT) {
      weg.bei(s, p);
      let q = null;
      if ((seite < 0 ? p.links : p.rechts) < 0) for (let t = 0.5; t < 6.5 && q === null; t += 0.08) { const x = p.x + p.rx * t * seite, z = p.z + p.rz * t * seite; if (boden.abgrund(x, z, boden.gefaelle(x, z, g)) > AB) q = t; }
      roh.push(q);
    }
    // Glätten. Wo die Kante springt oder ein Felsen steht, gibt es keine Lippe
    const linie = roh.map((q, i) => {
      if (q === null) return null;
      let a = 0, w = 0;
      for (let k = -9; k <= 9; k++) { const n = roh[i + k]; if (n != null && Math.abs(n - q) < 1.2) { const v = 10 - Math.abs(k); a += n * v; w += v; } }
      const s = von + i * SCHRITT, m = a / w; weg.bei(s, p);
      const x = p.x + p.rx * m * seite, z = p.z + p.rz * m * seite, frei = Math.min(...boden.hindernisse.map((h) => Math.hypot(h.x - x, h.z - z) - h.r));
      return Math.abs(m - q) > 0.6 ? null : { q: m, a: weich(0, 0.7, frei) };
    });
    for (let i = 0; i < linie.length; i++) {
      if (!linie[i]) continue;
      let j = i; while (linie[j + 1] && Math.abs(linie[j + 1].q - linie[j].q) < 0.3) j++;
      // An beiden Enden läuft die Lippe weich aus, dazwischen ist sie mal kräftiger, mal kaum da
      for (let n = i; n <= j; n++) { const s = von + n * SCHRITT; linie[n].a *= weich(0, 9, n - i) * weich(0, 9, j - n) * mische(0.30, 1.45, weich(0.2, 0.8, rauschen(s * 0.31, seite * 7 + 20))) * (0.8 + 0.4 * rauschen(s * 1.7, seite * 3 + 9)); }
      i = j;
    }
    seiten[seite] = linie;
  }
  return (s, seite) => {
    const f = (s - von) / SCHRITT, i = Math.floor(f), t = f - i, l = seiten[seite], a = l[i], b = l[i + 1];
    return a && b && Math.abs(a.q - b.q) < 0.3 ? { q: mische(a.q, b.q, t), a: mische(a.a, b.a, t) } : null;
  };
}

/**
 * Formt die Kante aus der Schneedecke selbst: dort wird das Gitter des Hangs feiner und wölbt sich zu einer überwehten Lippe.
 * Es ist dieselbe Fläche wie der übrige Schnee, darum gibt es keine Naht.
 * normale = Richtungen an den Gitterpunkten des Hangs. Ergebnis: { zellen, geo }; zellen = Kästchen, die der Hang selbst nicht mehr zeichnet
 */
export function formeKante(boden, weg, normale) {
  const { X, Z, H, nx, nz } = boden, kante = sucheKante(boden, weg), N = FEINER, p = {};
  /** Lage zur Kante: d = Meter über sie hinaus (innen negativ), a = Stärke der Lippe */
  const lage = (x, z, sNah) => {
    weg.finde(x, z, sNah, p);
    const seite = p.q < 0 ? -1 : 1, k = kante(p.s, seite);
    if (!k) return null;
    const zack = (rauschen(p.s * 0.9, seite + 90) - 0.5) * 0.55 + (rauschen(p.s * 2.6, seite + 95) - 0.5) * 0.16;
    return { d: p.q * seite - k.q + zack, a: k.a, s: p.s, ax: p.rx * seite, az: p.rz * seite };
  };

  // 1. Welche Kästchen des Hangs liegen an der Kante?
  const zellen = new Map(), { x0, x1, z0, z1 } = boden.nah;
  for (let j = boden.stelle(Z, z0 - 1); Z[j] < z1 + 1; j++) for (let i = boden.stelle(X, x0 - 9); X[i] < x1 + 7.5; i++) {
    const x = (X[i] + X[i + 1]) / 2, z = (Z[j] + Z[j + 1]) / 2;
    let nah = 81, sNah = -1; boden.linie.forEach((l, n) => { const d = (l.x - x) ** 2 + (l.z - z) ** 2; if (d < nah) { nah = d; sNah = n; } });
    if (sNah < 0) continue;
    const l = lage(x, z, sNah);
    if (l && l.d > -INNEN - 0.4 && l.d < AUSSEN + 0.4) zellen.set(j * nx + i, sNah);
  }

  const wehe = boden.wehe = new Float32Array(H.length), g = {}; // wie viel höher der Schnee dadurch liegt, für Füße und Spuren

  // 2. Feine Punkte darin. Höhen dazwischen kommen aus einer runden Kurve durch die Gitterpunkte, nicht aus flachen Dreiecken
  const rund = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const hoehe = (i, j, u, v) => { const r = [-1, 0, 1, 2].map((n) => { const k = (j + n) * nx + i; return rund(H[k - 1], H[k], H[k + 1], H[k + 2], u); }); return rund(...r, v); };
  const ort = [], licht = [], hangN = [], eigen = [], nummer = new Map(), index = [], teile = [];
  const punkt = (i, j, a, b, sNah) => {
    const schluessel = (j * N + b) * nx * N + i * N + a;
    let nr = nummer.get(schluessel); if (nr !== undefined) return nr;
    nr = ort.length / 3; nummer.set(schluessel, nr);
    if (a === N) { i++; a = 0; } if (b === N) { j++; b = 0; }
    const u = a / N, v = b / N, x = mische(X[i], X[i + 1], u), z = mische(Z[j], Z[j + 1], v), k = j * nx + i;
    const rand = !a && !b && !(zellen.has(k) && zellen.has(k - 1) && zellen.has(k - nx) && zellen.has(k - nx - 1)); // gehört auch zum groben Hang: darf sich nicht bewegen
    const l = rand ? null : lage(x, z, sNah);
    let y = a || b ? hoehe(i, j, u, v) : H[k], dx = 0, dz = 0, schnee = 0, w = 0, offen = boden.offenBei(x, z);
    if (l && l.a > 0 && l.d > -INNEN && l.d < AUSSEN) {
      const { d, a: stark } = l, da = Math.min(1, stark * 2.5);
      const aus = 0.17 * stark * glocke((d - 0.10) / 0.42); dx = l.ax * aus; dz = l.az * aus;                          // nach außen geweht
      const auf = stark * (0.13 * weich(-INNEN, -0.05, d) ** 1.7 * (1 - weich(0.0, 1.0, d)) - 0.03 * glocke((d - 0.75) / 0.30)); // oben etwas höher, darunter eine ganz flache Kehle
      y += auf; if (!a && !b) { boden.gefaelle(x, z, g); wehe[k] = auf - Math.min(0, g.x * dx + g.z * dz); }
      offen *= 1 - 0.14 * Math.min(1, stark) * glocke((d - 0.55) / 0.35);
      schnee = da * weich(-INNEN, -1.2, d) * (1 - weich(0.45, 1.1, d));
      w = da * weich(-INNEN, -1.1, d) * (1 - weich(0.8, AUSSEN, d));
    }
    ort.push(x + dx, y, z + dz); licht.push(boden.sonneBei(x, z), offen, schnee); eigen.push(w);
    for (let c = 0; c < 3; c++) { const n = (q) => normale[q * 3 + c]; hangN.push(mische(mische(n(k), n(k + 1), u), mische(n(k + nx), n(k + nx + 1), u), v)); }
    return nr;
  };

  // 3. Dreiecke. Zum groben Hang hin fallen die Zwischenpunkte auf die Ecken: so passt es genau aneinander
  let teil = null;
  for (const [k, sNah] of [...zellen].sort((a, b) => a[0] - b[0])) {
    const i = k % nx, j = (k - i) / nx, links = zellen.has(k - 1), rechts = zellen.has(k + 1), vor = zellen.has(k - nx), nach = zellen.has(k + nx), ecke = (n) => (n < N / 2 ? 0 : N);
    const nr = (a, b) => punkt(i, j, (b === 0 && !vor) || (b === N && !nach) ? ecke(a) : a, (a === 0 && !links) || (a === N && !rechts) ? ecke(b) : b, sNah);
    const streifen = Math.floor(Z[j] / 34); // in Streifen, damit nicht gezeichnet wird, was hinter der Kamera liegt
    if (teil?.streifen !== streifen) teile.push(teil = { streifen, von: index.length, anzahl: 0 });
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const e = nr(a, b), f = nr(a + 1, b), g = nr(a, b + 1), h = nr(a + 1, b + 1);
      if (e !== f && f !== g && e !== g) index.push(e, g, f);
      if (f !== g && g !== h && f !== h) index.push(f, g, h);
    }
    teil.anzahl = index.length - teil.von;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); geo.setAttribute('licht', new THREE.Float32BufferAttribute(licht, 3)); geo.setIndex(index); geo.computeVertexNormals();
  // Wo die Lippe in den Hang ausläuft, gilt immer mehr die Lichtrichtung des Hangs
  const n = geo.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  eigen.forEach((e, i) => { v.fromBufferAttribute(n, i).lerp(w.fromArray(hangN, i * 3), 1 - e).normalize(); n.setXYZ(i, v.x, v.y, v.z); });
  return { zellen, geos: teile.map(({ von, anzahl }) => {
    const t = new THREE.BufferGeometry(), kiste = new THREE.Box3(); for (const k in geo.attributes) t.setAttribute(k, geo.attributes[k]);
    t.setIndex(index.slice(von, von + anzahl)); for (const e of t.index.array) kiste.expandByPoint(v.fromBufferAttribute(geo.attributes.position, e)); t.boundingSphere = kiste.getBoundingSphere(new THREE.Sphere());
    return t;
  }) };
}

/** Schneebrocken, die an der Kante abbrechen und hinunterrollen */
export class Brocken {
  constructor(szene, anzahl = 110) {
    const geo = new THREE.IcosahedronGeometry(1, 2), o = geo.attributes.position;
    for (let i = 0; i < o.count; i++) { const x = o.getX(i), y = o.getY(i), z = o.getZ(i), r = 0.62 + 0.55 * rauschen(x * 1.4 + 5, y * 1.4 + z * 1.9 + 9) + 0.30 * rauschen(x * 4.1 + z * 2, y * 4.3 + 3); o.setXYZ(i, x * r, y * r * 0.8, z * r); }
    geo.computeVertexNormals();
    this.netz = new THREE.InstancedMesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial({ color: 0xdfe9f0 }), { art: 'figur', staub: 1 }), anzahl);
    this.netz.frustumCulled = false; this.netz.castShadow = this.netz.receiveShadow = true; this.netz.name = 'brocken'; this.netz.count = 0;
    this.liste = Array.from({ length: anzahl }, () => ({ da: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, w: 0 })); this.nr = 0; this.rest = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
    szene.add(this.netz);
  }

  /** wirft Brocken ab: ort = Maras Füße, x/z = Richtung hinunter, gross = bis zu dieser Größe in Metern */
  wirf(ort, x, z, wieviele, gross, tempo) {
    for (let i = 0; i < wieviele; i++) {
      const b = this.liste[this.nr = (this.nr + 1) % this.liste.length], z1 = Math.random(), quer = (Math.random() - 0.5) * (0.5 + gross * 6), vor = Math.random() * 0.5;
      Object.assign(b, { da: 1.6 + z1 * 1.4, x: ort.x + x * vor - z * quer, y: ort.y + 0.05, z: ort.z + z * vor + x * quer, g: gross * (0.14 + 0.86 * z1 ** 5), w: Math.random() * 6,
        vx: x * tempo * (0.5 + Math.random()) + (Math.random() - 0.5) * 0.5, vy: 0.2 + Math.random() * 0.9, vz: z * tempo * (0.5 + Math.random()) + (Math.random() - 0.5) * 0.5 });
    }
  }

  /** Solange Mara an der Kante steht, bröckelt es unter ihr */
  aktualisiere(dt, steuerung, boden) {
    const r = steuerung.modus === 'geht' ? steuerung.rutscht : 0;
    if (r > 0.02) {
      this.rest += dt * (4 + 26 * r);
      if (this.rest >= 1) { const g = steuerung.g, n = Math.floor(this.rest); this.rest -= n; this.wirf(steuerung.ort, -g.x / g.steil, -g.z / g.steil, n, 0.035 + 0.05 * r, 1.1); }
    }
    let n = 0;
    for (const b of this.liste) {
      if (b.da <= 0) continue;
      b.da -= dt; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.w += dt * Math.hypot(b.vx, b.vz) / (b.g + 0.05) * 0.6;
      const h = boden.schnee(b.x, b.z) + b.g * 0.4;
      if (b.y < h) { // rollt am Hang weiter
        const g = boden.gefaelle(b.x, b.z, this.neigung ??= {}); b.y = h; b.vy = Math.max(b.vy * -0.25, -g.steil * Math.hypot(b.vx, b.vz));
        b.vx += (-g.x * 7 - b.vx * 1.6) * dt; b.vz += (-g.z * 7 - b.vz * 1.6) * dt;
      }
      const s = b.g * Math.min(1, b.da * 3);
      this.netz.setMatrixAt(n++, this.m.compose(this.a.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(b.w, b.w * 0.37, b.w * 0.71)), this.b.set(s, s, s)));
    }
    this.netz.count = n; this.netz.visible = n > 0; if (n) this.netz.instanceMatrix.needsUpdate = true;
  }
}
