// Zeichnet den Berghang, die Felsen und das Zelt. Die Form selbst kommt aus src/boden.js.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere, U } from './atmosphaere.js';
import { rauschen } from './rauschen.js';
import { erstelleEis, eiszapfenAnFelsen } from './eis.js';
import { erstelleZelt } from './zelt.js';
import { formeKante } from './kante.js';

const ABSCHNITT = 34; // Meter

export function erstelleGelaende(boden, weg, level, landschaft) {
  const gruppe = new THREE.Group();
  gruppe.name = 'gelaende'; gruppe.userData.schnee = schneehoehen(boden);
  const steine = felsen(boden, landschaft.felsen);
  gruppe.add(hang(boden, weg), steine);
  if (boden.ultra) gruppe.add(eiszapfenAnFelsen(steine, boden));
  if (level.eis) gruppe.add(erstelleEis(boden, weg, level.eis, landschaft.eis));
  if (level.zelt) gruppe.add(erstelleZelt(boden, level.zelt, landschaft.felsen));
  return gruppe;
}

function hang(boden, weg) {
  const { X, Z, H, nx, nz } = boden, n = nx * nz;
  const ort = new Float32Array(n * 3), normale = new Float32Array(n * 3), licht = new Float32Array(n * 2);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
    ort.set([X[i], H[k], Z[j]], k * 3);
    licht.set([boden.sonne[k], boden.offen[k]], k * 2);
    const l = Math.max(0, i - 1), r = Math.min(nx - 1, i + 1), o = Math.max(0, j - 1), u = Math.min(nz - 1, j + 1);
    const gx = (H[j * nx + r] - H[j * nx + l]) / (X[r] - X[l]), gz = (H[u * nx + i] - H[o * nx + i]) / (Z[u] - Z[o]);
    const b = 1 / Math.hypot(gx, 1, gz);
    normale.set([-gx * b, b, -gz * b], k * 3);
  }
  const attribute = { position: new THREE.BufferAttribute(ort, 3), normal: new THREE.BufferAttribute(normale, 3), licht: new THREE.BufferAttribute(licht, 2) };
  const material = mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'hang', licht: true, ultra: boden.ultra });
  const kante = boden.ultra ? formeKante(boden, weg, normale) : null;

  // In Streifen teilen: was hinter der Kamera liegt, wird nicht gezeichnet
  const gruppe = new THREE.Group(), STREIFEN = 56;
  for (let j0 = 0; j0 < nz - 1; j0 += STREIFEN) {
    const j1 = Math.min(nz - 1, j0 + STREIFEN), index = [], kiste = new THREE.Box3(), v = new THREE.Vector3();
    for (let j = j0; j < j1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (kante?.zellen.has(a)) continue; // hier ist das Gitter feiner, siehe kante.js
      index.push(a, c, b, b, c, d);
    }
    for (let j = j0; j <= j1; j++) for (let i = 0; i < nx; i += 4) kiste.expandByPoint(v.fromArray(ort, (j * nx + i) * 3));
    const geo = new THREE.BufferGeometry();
    for (const k in attribute) geo.setAttribute(k, attribute[k]);
    geo.setIndex(index);
    geo.boundingSphere = kiste.getBoundingSphere(new THREE.Sphere());
    const netz = new THREE.Mesh(geo, material);
    netz.receiveShadow = true; netz.name = 'hang';
    gruppe.add(netz);
  }
  for (const geo of kante?.geos ?? []) { const netz = new THREE.Mesh(geo, material); netz.receiveShadow = true; netz.name = 'kante'; gruppe.add(netz); }
  return gruppe;
}

/** Karte der Schneehöhe am Weg: damit weiß jeder Felsen, wo sein Fuß im Schnee steckt */
function schneehoehen(boden) {
  const { x0, x1, z0, z1 } = boden.nah, R = boden.ultra ? 22 : 16, zelle = boden.ultra ? 0.3 : 0.5;
  const b = Math.ceil((x1 - x0 + 2 * R) / zelle), h = Math.ceil((z1 - z0 + 2 * R) / zelle), daten = new Uint16Array(b * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < b; i++) daten[j * b + i] = THREE.DataUtils.toHalfFloat(boden.hoehe(x0 - R + (i + 0.5) * zelle, z0 - R + (j + 0.5) * zelle));
  const karte = new THREE.DataTexture(daten, b, h, THREE.RedFormat, THREE.HalfFloatType);
  karte.magFilter = karte.minFilter = THREE.LinearFilter; karte.needsUpdate = true;
  return { karte, feld: new THREE.Vector4(x0 - R, z0 - R, 1 / (b * zelle), 1 / (h * zelle)) };
}

/** Misst, wie weit ein Felsen auf Körperhöhe in jede Richtung reicht: dort hält er Mara auf */
function umriss(geo, m, h, boden) {
  let hoechster = 0; const N = 24, r = new Float32Array(N), o = geo.attributes.position, ecken = geo.index.array, p = [0, 1, 2].map(() => new THREE.Vector3());
  const punkt = (x, y, z) => {
    const hoch = y - boden.hoehe(x, z); hoechster = Math.max(hoechster, hoch);
    if (hoch < 0.15 || hoch > 1.7) return;
    const i = Math.round((Math.atan2(z - h.z, x - h.x) / (2 * Math.PI) + 1) * N) % N;
    r[i] = Math.max(r[i], Math.hypot(x - h.x, z - h.z));
  };
  for (let k = 0; k < ecken.length; k += 3) {
    p.forEach((v, i) => v.fromBufferAttribute(o, ecken[k + i]).applyMatrix4(m));
    for (const [a, b, c] of [[1, 0, 0], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33]]) punkt(p[0].x * a + p[1].x * b + p[2].x * c, p[0].y * a + p[1].y * b + p[2].y * c, p[0].z * a + p[1].z * b + p[2].z * c);
  }
  if (boden.ultra && hoechster < 0.35) return null; // fast ganz im Schnee: dann lassen wir ihn weg
  // Lücken füllen und Zacken glätten, damit Mara nirgends hängen bleibt
  const g = r.map((v, i) => Math.max(v, 0.9 * r[(i + 1) % N], 0.9 * r[(i + N - 1) % N], h.r * 0.5));
  return g.map((v, i) => Math.max(v, (g[(i + 1) % N] + g[(i + N - 1) % N]) / 2));
}

/** Setzt die fertigen Felsformen (aus landschaft/felsen.bin) an ihre Plätze */
function felsen(boden, { formen, blaetter }) {
  const gruppe = new THREE.Group(), { ultra } = boden;
  const material = blaetter.map((blatt) => mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'block', blatt, ultra }));
  const m = new THREE.Matrix4(), lage = new THREE.Vector3(), lage2 = new THREE.Vector3(), dreh = new THREE.Quaternion(), mass = new THREE.Vector3(), e = new THREE.Euler();
  // Welche Form für welche Größe: große Felsen haben viele Dreiecke und ein scharfes Bild, Steine wenige
  const FORMEN = { gross: [0, 1, 2, 3], mittel: [4, 5, 6], klein: [7, 8, 9, 10] }, OBEN = new THREE.Vector3(0, 1, 0), lehne = new THREE.Quaternion();
  const form = (f) => { const l = FORMEN[!ultra ? (f.groesse <= 0.45 ? 'klein' : f.groesse <= 1.4 ? 'mittel' : 'gross') : f.groesse <= (f.wand && f.abstand > 8.5 ? 1.15 : f.abstand < 7 ? 0.24 : 0.45) ? 'klein' : f.groesse <= (f.wand ? (f.abstand < 6.5 ? 1.3 : 9) : 1.4) ? 'mittel' : 'gross']; return l[f.art % l.length]; };
  // In Abschnitte teilen: was hinter der Kamera liegt, wird nicht gezeichnet
  const abschnitt = (f) => Math.floor(f.z / ABSCHNITT), abschnitte = [...new Set(boden.felsen.map(abschnitt))];
  formen.forEach(({ geo: vorlage, blatt }, art) => {
   const alle = boden.felsen.filter((f) => form(f) === art);
   for (const teil of abschnitte) {
    const liste = alle.filter((f) => abschnitt(f) === teil);
    if (!liste.length) continue;
    const geo = new THREE.BufferGeometry().copy(vorlage); for (const k in vorlage.attributes) geo.setAttribute(k, vorlage.attributes[k]); geo.setIndex(vorlage.index); // gleiche Daten, nur einmal im Speicher
    const licht = new Float32Array(liste.length), netz = new THREE.InstancedMesh(geo, material[blatt], liste.length);
    liste.forEach((f, i) => {
      const nr = ultra ? i : alle.indexOf(f); e.set((rauschen(nr * 3.3, art) - 0.5) * 0.35, f.dreh, (rauschen(nr * 5.1, art + 4) - 0.5) * 0.35);
      lage.set(f.x, f.y, f.z);
      netz.setMatrixAt(i, m.compose(lage, dreh.setFromEuler(e).premultiply(lehne.setFromUnitVectors(OBEN, lage2.copy(f.oben))), mass.set(f.groesse, f.groesse * f.hoch, f.groesse)));
      licht[i] = f.sonne;
      const h = boden.hindernisse.find((q) => q.f === f);
      if (h && !(h.umriss = umriss(geo, m, h, boden))) {
        boden.hindernisse.splice(boden.hindernisse.indexOf(h), 1);
        netz.setMatrixAt(i, m.scale(mass.set(1e-4, 1e-4, 1e-4)));
      }
    });
    geo.setAttribute('felsSonne', new THREE.InstancedBufferAttribute(licht, 1));
    netz.computeBoundingSphere();
    netz.receiveShadow = true; netz.name = 'felsen'; netz.userData.kleinteil = FORMEN.klein.includes(art);
    gruppe.add(netz);
   }
  });
  return gruppe;
}

/** Kleine Steine weit weg sieht man im Sturm nicht: dann werden sie auch nicht gezeichnet. bis = Entfernung in Metern */
export function zeigeSteine(gelaende, auge, bis) {
  const steine = gelaende.userData.steine ??= (() => { const a = []; gelaende.traverse((o) => { if (o.userData.kleinteil) a.push(o); }); return a; })();
  for (const s of steine) s.visible = s.boundingSphere.distanceToPoint(auge) < bis;
}
