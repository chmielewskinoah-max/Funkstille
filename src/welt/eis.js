// Eis: Gletscher, die in Blöcke und Spalten zerbrechen, und gefrorene Wasserfälle.
// Wird für das Eis direkt am Weg (level/level1.js) und für die Gletscher in der Ferne (kulisse.js) benutzt.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { rauschen, schichten, kanten, zellen, weich, mische } from './rauschen.js';

/**
 * Baut einen Eisstrom entlang einer Linie von oben nach unten.
 *   punkte   [x, z, halbe Breite, Dicke] von oben nach unten
 *   grund    (x, z) => Höhe des Bodens, auf dem das Eis liegt
 *   art      'bruch' = zerbrochener Gletscher,  'fall' = gefrorener Wasserfall
 *   zelle    [längs, quer] ungefähre Größe der Eisblöcke in Metern
 *   hoch     wie weit die Blöcke herausragen in Metern
 *   raster   Abstand der Gitterpunkte in Metern (kleiner = feiner, kostet mehr)
 *   sonne    (x, y, z) => 0..1, wie viel Sonne dort ankommt (freiwillig)
 */
export function eisForm({ punkte, grund, art = 'bruch', zelle = [4, 5], hoch = 3, raster = 0.6, sonne = null, saat = 0 }) {
  const kurve = new THREE.CatmullRomCurve3(punkte.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
  const n = punkte.length - 1, N = 260, v = new THREE.Vector3(), roh = [];
  const wert = (t, k) => { const f = Math.min(n - 1e-6, t * n), i = Math.floor(f); return mische(punkte[i][k], punkte[i + 1][k], weich(0, 1, f - i)); };
  for (let i = 0; i <= N; i++) {
    kurve.getPoint(i / N, v);
    roh.push({ x: v.x, z: v.z, halb: wert(i / N, 2), dicke: wert(i / N, 3) });
  }
  // Untergrund glätten, damit das Eis fließt und nicht jede Felskante nachmacht
  roh.forEach((r, i) => {
    const a = roh[Math.max(0, i - 1)], b = roh[Math.min(N, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    r.rx = -(b.z - a.z) / l; r.rz = (b.x - a.x) / l;
    r.g = 0; for (const u of [-0.6, -0.3, 0, 0.3, 0.6]) r.g += grund(r.x + r.rx * u * r.halb, r.z + r.rz * u * r.halb) / 5;
  });
  const G = 7;
  roh.forEach((r, i) => { let s = 0, w = 0; for (let k = -G; k <= G; k++) { const q = roh[i + k]; if (q) { const g = G + 1 - Math.abs(k); s += q.g * g; w += g; } } r.y = s / w; });

  // Zeilen in gleichen Abständen entlang des Gefälles
  const zeilen = []; let weg = 0, naechste = 0;
  for (let i = 0; i < N; i++) {
    const a = roh[i], b = roh[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    while (naechste <= weg + l) {
      const t = l ? (naechste - weg) / l : 0, z = { s: naechste };
      for (const k of ['x', 'y', 'z', 'rx', 'rz', 'halb', 'dicke']) z[k] = mische(a[k], b[k], t);
      zeilen.push(z); naechste += raster;
    }
    weg += l;
  }
  const nz = zeilen.length, nq = Math.max(6, Math.ceil(Math.max(...punkte.map((p) => p[2])) * 2 / raster)) + 1;
  const ort = new Float32Array(nz * nq * 3), licht = new Float32Array(nz * nq * 2), index = [], z1 = {}, z2 = {};
  zeilen.forEach((r, j) => {
    const a = zeilen[Math.max(0, j - 2)], b = zeilen[Math.min(nz - 1, j + 2)], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const tx = (b.x - a.x) / l, ty = (b.y - a.y) / l, tz = (b.z - a.z) / l;
    // Senkrecht vom Untergrund weg
    let nx = r.rz * ty, ny = r.rx * tz - r.rz * tx, nzz = -r.rx * ty;
    if (ny < 0) { nx = -nx; ny = -ny; nzz = -nzz; }
    const steil = weich(0.35, 0.85, -ty), ende = weich(0, 5 * raster, r.s) * weich(0, 5 * raster, weg - r.s);
    for (let i = 0; i < nq; i++) {
      const u = i / (nq - 1) * 2 - 1, e = Math.abs(u), s = r.s + saat;
      const q = u * r.halb * (0.86 + 0.28 * rauschen(r.s * 0.9 / zelle[0], u > 0 ? 3.5 + saat : 8.5 + saat));
      const x = r.x + r.rx * q, z = r.z + r.rz * q;
      let h, spalt;
      if (art === 'fall') {
        // Wulste und Absätze, wie übereinander gefrorenes Wasser
        const wq = q + (schichten(s * 0.16, q * 0.2 + 5, 2) - 0.5) * 3.2;
        const wulst = kanten(wq * 0.42 + saat, s * 0.10, 3), absatz = s / 5.5 + schichten(q * 0.35, s * 0.05 + saat, 2) * 2.4, f = absatz - Math.floor(absatz);
        h = r.dicke * (0.25 + 0.95 * wulst) + (weich(0, 0.75, f) - weich(0.75, 1, f)) * r.dicke * 0.75;
        h -= 1.6 * e ** 4 * (1 + r.dicke);
        spalt = 1 - weich(0.12, 0.55, wulst) * (0.45 + 0.55 * weich(0, 0.6, f));
      } else {
        // Zwei Größen von Blöcken; an ihren Rändern reißen Spalten auf
        const ws = s / zelle[0] + (schichten(s * 0.4 / zelle[0], q * 0.4 / zelle[1] + 3, 2) - 0.5) * 1.3, wq = q / zelle[1] + (schichten(q * 0.4 / zelle[1] + 7, s * 0.4 / zelle[0], 2) - 0.5) * 1.3;
        zellen(ws, wq, z1); zellen(ws * 2.4 + 9, wq * 2.6 + 4, z2);
        const auf = weich(0.28, 0.58, rauschen(s * 0.22 / zelle[0] + 5, q * 0.22 / zelle[1]) + steil * 0.35); // manche Stellen bleiben glatt
        const A = hoch * (0.28 + 0.72 * steil) * auf, treppe = auf * Math.min(1, hoch / zelle[0] * 1.4);
        spalt = (1 - weich(0.02, 0.15, z1.f2 - z1.f1)) * auf;
        const klein = (1 - weich(0.02, 0.16, z2.f2 - z2.f1)) * auf * (0.2 + 0.5 * steil);
        // Jeder Block ist eine Stufe: oben fast eben und verschneit, vorn bricht er senkrecht ab
        h = r.dicke * (1 - e ** 3) + stufe(z1.dx + 0.5, ty) * zelle[0] * 0.62 * treppe * (0.55 + z1.a * 0.9) + stufe(z2.dx + 0.5, ty) * zelle[0] / 2.4 * 0.55 * treppe;
        h += A * ((z1.a - 0.40) * 1.15 + z1.dy * (z1.c - 0.5) * 0.9) + A * 0.26 * (z2.a - 0.5);
        h -= spalt * (0.25 * hoch + 0.65 * A) + klein * 0.22 * hoch + 0.9 * hoch * weich(0.80, 1, e);
        h += (schichten(s * 1.6 / zelle[0], q * 1.6 / zelle[1] + 30, 3) - 0.5) * hoch * 0.30;
        spalt = Math.min(1, spalt * 0.95 + klein * 0.6 + (0.30 - z1.a) * 0.6 * steil);
      }
      h = mische(-0.6 * r.dicke - 0.4 * hoch, h, ende);
      const g = grund(x, z), y = mische(r.y, g, 0.45 + 0.4 * e), k = j * nq + i;
      ort[k * 3] = x + nx * h; ort[k * 3 + 1] = y + ny * h; ort[k * 3 + 2] = z + nzz * h;
      licht[k * 2 + 1] = 1 - 0.80 * Math.max(0, Math.min(1, spalt));
      if (i < nq - 1 && j < nz - 1) index.push(k, k + 1, k + nq, k + 1, k + nq + 1, k + nq);
    }
  });
  // Sonne auf grobem Raster ausrechnen, das reicht und geht schnell
  const T = 3;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nq; i++) {
    const k = (j * nq + i) * 3, m = (j * nq + i) * 2;
    if (!sonne) licht[m] = 1;
    else if ((j % T === 0 || j === nz - 1) && (i % T === 0 || i === nq - 1)) licht[m] = sonne(ort[k], ort[k + 1] + 0.4, ort[k + 2]);
    else licht[m] = NaN;
  }
  if (sonne) weichzeichnen(licht, nq, nz, T);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(ort, 3));
  geo.setAttribute('licht', new THREE.BufferAttribute(licht, 2));
  geo.setIndex(index); geo.computeVertexNormals();
  geo.userData = { nz, nq, zeilen };
  // Zeigen die Flächen nach unten? Dann andersherum aufziehen.
  let hoehe = 0; const no = geo.attributes.normal; for (let i = 0; i < no.count; i += 7) hoehe += no.getY(i);
  if (hoehe < 0) { for (let i = 0; i < index.length; i += 3) { const a = index[i]; index[i] = index[i + 1]; index[i + 1] = a; } geo.setIndex(index); geo.computeVertexNormals(); }
  return geo;
}

/** Querschnitt einer Stufe: t = 0 hinten oben, t = 1 vorn unten. ty = wie steil es hinuntergeht (-1 = senkrecht) */
function stufe(t, ty) {
  const sin = Math.min(0.98, Math.max(0.15, -ty)), cos2 = 1 - sin * sin, lippe = Math.max(0.30, cos2);
  t = Math.min(1, Math.max(0, t));
  return weich(0, 1, Math.min(t / lippe, (1 - t) / (1 - lippe))) * sin * Math.sqrt(cos2 + 0.12);
}

/** Füllt die Sonnenwerte zwischen den ausgerechneten Punkten auf */
function weichzeichnen(licht, nq, nz, T) {
  const w = (i, j) => licht[(Math.min(nz - 1, j) * nq + Math.min(nq - 1, i)) * 2], neu = new Float32Array(nq * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nq; i++) {
    const i0 = Math.floor(i / T) * T, j0 = Math.floor(j / T) * T, u = (i - i0) / T, v = (j - j0) / T;
    neu[j * nq + i] = mische(mische(w(i0, j0), w(i0 + T, j0), u), mische(w(i0, j0 + T), w(i0 + T, j0 + T), u), v);
  }
  for (let k = 0; k < neu.length; k++) licht[k * 2] = neu[k];
}

export const eisMaterial = (mass, nebelMax = 1, koernung = 0.6) =>
  mitAtmosphaere(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { art: 'eis', licht: true, mass, fels: -1, nebelMax, koernung });

/** Alles Eis direkt am Weg, so wie es in level/level1.js steht */
export function erstelleEis(boden, liste) {
  const gruppe = new THREE.Group(), material = eisMaterial(0.13), zapfen = [];
  const grund = (x, z) => boden.hoehe(x, z), sonne = (x, y, z) => boden.sonneAn(x, y, z);
  liste.forEach((e, i) => {
    const netz = new THREE.Mesh(eisForm({ ...e, grund, sonne, saat: i * 37 }), material);
    netz.name = 'eis'; netz.receiveShadow = true;
    gruppe.add(netz);
    if (e.block) {
      const bruch = new THREE.Mesh(bruchForm(netz.geometry, { ...e, sonne, saat: i * 37 + 5 }), material);
      bruch.name = 'eisbruch'; bruch.receiveShadow = true; gruppe.add(bruch);
      if (e.zapfen) zapfen.push(...zapfenStellen(bruch.geometry.userData.lippen, e.zapfen));
    }
  });
  if (zapfen.length) gruppe.add(eiszapfen(zapfen, material));
  return gruppe;
}

/**
 * Ein Eisblock mit glatten Bruchflächen: ein Quader, von dem mit geraden Schnitten Ecken und Kanten fehlen.
 * Liefert die Flächen als Listen von Eckpunkten. z(k) = Zufallszahl 0..1
 */
function blockFlaechen(z) {
  const V = (x, y, w) => new THREE.Vector3(x, y, w), e = [V(-1, -1, -1), V(1, -1, -1), V(1, 1, -1), V(-1, 1, -1), V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), V(-1, 1, 1)];
  let flaechen = [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [7, 6, 2, 3], [0, 1, 5, 4]].map((f) => f.map((i) => e[i]));
  const schnitt = (n, d) => {
    n.normalize();
    const neu = [], rand = [];
    for (const f of flaechen) {
      const p = [];
      f.forEach((A, i) => {
        const B = f[(i + 1) % f.length], da = A.dot(n) - d, db = B.dot(n) - d;
        if (da <= 0) p.push(A);
        if (da * db < 0) { const S = A.clone().lerp(B, da / (da - db)); p.push(S); rand.push(S); }
      });
      if (p.length > 2) neu.push(p);
    }
    if (rand.length > 2) { // die neue Schnittfläche, Ecken im Kreis sortiert
      const m = rand.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(rand.length), a = (Math.abs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)).cross(n).normalize(), b = n.clone().cross(a);
      const w = (p) => Math.atan2((p.x - m.x) * b.x + (p.y - m.y) * b.y + (p.z - m.z) * b.z, (p.x - m.x) * a.x + (p.y - m.y) * a.y + (p.z - m.z) * a.z);
      rand.sort((p, q) => w(p) - w(q));
      neu.push(rand.filter((p, i) => p.distanceToSquared(rand[(i + 1) % rand.length]) > 1e-8));
    }
    flaechen = neu.filter((f) => f.length > 2);
  };
  const m = (k, von, bis) => von + (bis - von) * z(k);
  for (let i = 0; i < 4; i++) if (z(i) > 0.25) { const w = i * 1.571 + m(i + 4, 0.35, 1.22); schnitt(V(Math.cos(w), m(i + 8, -0.25, 0.30), Math.sin(w)), m(i + 12, 0.80, 1.25)); } // senkrechte Kanten
  for (let i = 0; i < 2; i++) { const w = m(i + 16, 0, 6.28); schnitt(V(Math.cos(w), m(i + 18, 0.7, 2.6), Math.sin(w)), m(i + 20, 0.62, 1.0)); }                             // oben schräg
  schnitt(V(m(22, -0.3, 0.3), m(23, -0.55, 0.15), 1), m(24, 0.78, 1.0));                                                                                                        // Front
  schnitt(V(m(25, -0.4, 0.4), -1, m(26, 0.7, 1.5)), m(27, 0.75, 1.05));                                                                                                         // vorn unten abgebrochen
  return flaechen;
}

/**
 * Gletscherbruch: Eisblöcke in allen Größen, die schräg aus dem Eisstrom ragen.
 *   block = [kleinste, größte] Breite in Metern,  dicht = wie viele Blöcke (1 = dicht an dicht)
 *   ab = ab welchem Teil der Strecke es bricht (0 = von ganz oben an, 0.5 = ab der Mitte)
 */
export function bruchForm(eis, { block: [BK, BG], dicht = 1, ab = 0, sonne = null, saat = 0, raster = 0.6 }) {
  const { zeilen, nq } = eis.userData, ort = [], licht = [], lippen = [], da = [], ende = zeilen[zeilen.length - 1].s;
  const mass = new THREE.Vector3(), mitte = new THREE.Vector3(), m = new THREE.Matrix4(), dreh = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  let flaeche = 0; for (const r of zeilen) flaeche += r.halb * 2 * raster;
  const versuche = Math.round(flaeche / (BK * BG) * 5 * dicht), alt = eis.attributes.licht;
  for (let k = 0; k < versuche; k++) {
    const z = (c) => rauschen(k * 7.13 + c * 13.7 + saat, c * 4.31 + k * 0.59 + saat);
    // Erst die großen Blöcke, dann werden die Lücken mit kleinen gefüllt
    const g = mische(BG, BK, Math.min(1, (k / versuche) ** 0.45 * 1.05)) * (0.8 + 0.4 * z(40)) / 2;
    const s = mische(ab, 1, (k * 0.754877) % 1) * (ende - 4 * g) + 2 * g, j = Math.min(zeilen.length - 3, Math.round(s / raster)), r = zeilen[j], r2 = zeilen[j + 2];
    const u = ((k * 0.569840 + 0.3) % 1) * 1.86 - 0.93, q = u * r.halb, l = Math.hypot(r2.x - r.x, r2.y - r.y, r2.z - r.z), gef = (r.y - r2.y) / l;
    const steil = weich(0.22, 0.62, gef);
    if (z(41) > 0.12 + steil) continue;                                                     // auf flachem Eis nur einzelne Blöcke
    const dl = Math.hypot(r2.x - r.x, r2.z - r.z) || 1, dx = (r2.x - r.x) / dl, dz = (r2.z - r.z) / dl;
    if (da.some((d) => Math.hypot((d.s - s) * 0.85, d.q - q) < (d.g + g) * 0.80)) continue;
    da.push({ s, q, g });
    // Ort: Oberfläche des Eisstroms, etwas herausgeschoben (Senkrechte = Gefälle + nach oben)
    const h = r.dicke * (1 - Math.abs(u) ** 3) + g * mische(0.05, 0.45, z(42)) * steil, no = Math.sqrt(1 - gef * gef);
    const hoehe = g * mische(1.15, 1.75, z(43)) * mische(0.7, 1, steil);
    mitte.set(r.x + r.rx * q + dx * gef * h, r.y + no * h + hoehe * 0.10, r.z + r.rz * q + dz * gef * h);
    e.set((z(44) - 0.25) * 0.42 * steil, Math.atan2(dx, dz) + (z(45) - 0.5) * 1.5, (z(46) - 0.5) * 0.44); dreh.setFromEuler(e);
    m.compose(mitte, dreh, mass.set(g * mische(0.85, 1.25, z(47)), hoehe, g * mische(0.8, 1.15, z(48))));
    const so = sonne ? sonne(mitte.x, mitte.y + hoehe * 1.05, mitte.z) : 1, su = sonne ? sonne(mitte.x + dx * g * 1.4, mitte.y, mitte.z + dz * g * 1.4) : 1;
    const eigen = 0.86 + 0.22 * z(49);
    let kante = null;
    for (const f of blockFlaechen(z)) {
      const p = f.map((P) => P.clone().applyMatrix4(m)), c = p.reduce((a, P) => a.add(P), new THREE.Vector3()).divideScalar(p.length);
      const punkt = (P) => {
        ort.push(P.x, P.y, P.z); const t = (P.y - mitte.y) / hoehe;
        licht.push(mische(su, so, weich(-0.7, 0.8, t)), Math.min(1, mische(0.22, 1, weich(-1.0, 0.75, t)) * eigen));
      };
      p.forEach((P, i) => { punkt(c); punkt(P); punkt(p[(i + 1) % p.length]); });
      // Vordere Oberkante für Eiszapfen merken
      p.forEach((A, i) => { const B = p[(i + 1) % p.length], vorn = ((A.x + B.x) / 2 - mitte.x) * dx + ((A.z + B.z) / 2 - mitte.z) * dz, y = (A.y + B.y) / 2 - mitte.y; if (vorn > g * 0.55 && y > -hoehe * 0.75 && y < hoehe * 0.4 && Math.abs(A.y - B.y) < g * 0.4 && (!kante || y < kante.y)) kante = { a: A, b: B, y, sonne: su, nr: k }; });
    }
    if (kante && z(50) > 0.35) lippen.push(kante);
    // Rund um den Block liegt das Eis im Schatten
    const R = g * 2.0;
    for (let jj = Math.max(0, Math.floor((s - R) / raster)); jj <= Math.min(zeilen.length - 1, (s + R) / raster); jj++) for (let i = 0; i < nq; i++) {
      const d = Math.hypot(jj * raster - s, (i / (nq - 1) * 2 - 1) * zeilen[jj].halb - q) / g;
      if (d < 2) alt.setY(jj * nq + i, alt.getY(jj * nq + i) * mische(0.42, 1, weich(0.7, 2.0, d)));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3));
  geo.setAttribute('licht', new THREE.Float32BufferAttribute(licht, 2));
  geo.computeVertexNormals();
  geo.userData = { lippen };
  return geo;
}

/** Eiszapfen an überhängenden Kanten der Eisblöcke */
function zapfenStellen(lippen, dichte) {
  const aus = [];
  for (const { a, b, sonne, nr } of lippen) {
    const n = Math.round(a.distanceTo(b) * dichte);
    for (let k = 0; k < n; k++) {
      const z = (c) => rauschen(nr * 3.7 + k * 5.9, c * 3.1 + k * 0.4), t = (k + z(1)) / n;
      aus.push({ x: mische(a.x, b.x, t), y: mische(a.y, b.y, t) + 0.04, z: mische(a.z, b.z, t), lang: 0.25 + z(2) ** 2 * 1.6 * Math.sin(Math.min(1, t * 1.3) * Math.PI), sonne });
    }
  }
  return aus;
}
function eiszapfen(stellen, material) {
  const ort = [], norm = [], licht = [], index = [], S = 5;
  for (const { x, y, z, lang, sonne } of stellen) {
    const r = 0.03 + lang * 0.05, a = ort.length / 3;
    for (let i = 0; i <= S; i++) { const w = i / S * 6.283; ort.push(x + Math.cos(w) * r, y, z + Math.sin(w) * r); norm.push(Math.cos(w), 0.1, Math.sin(w)); licht.push(sonne, 0.75); }
    ort.push(x, y - lang, z); norm.push(0, -0.3, 1); licht.push(sonne, 0.9);
    for (let i = 0; i < S; i++) index.push(a + i, a + i + 1, a + S + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('licht', new THREE.Float32BufferAttribute(licht, 2)); geo.setIndex(index);
  const netz = new THREE.Mesh(geo, material); netz.name = 'eiszapfen';
  return netz;
}
