// Baut aus dem Weg (src/weg.js) den sichtbaren Schneegrat mit Flanken und Felsen.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { rauschen, weich, mische } from './rauschen.js';

export function erstelleGelaende(weg) {
  const gruppe = new THREE.Group();
  gruppe.add(grat(weg), felsen(weg));
  return gruppe;
}

function grat(weg) {
  // Querschnitt: in der Mitte fein, nach außen gröber
  const quer = [];
  for (let q = 0; q < 2.2; q += 0.16) quer.push(q);
  for (let q = 2.2, w = 0.25; q < 130; q += w, w *= 1.17) quer.push(q);
  const qs = [...quer.slice(1).reverse().map((q) => -q), ...quer];
  const SCHRITT = 0.4, n = Math.floor(weg.laenge / SCHRITT), m = qs.length;

  const ort = new Float32Array((n + 1) * m * 3), p = {}, mitte = {};
  for (let i = 0; i <= n; i++) {
    const s = i * SCHRITT;
    weg.bei(s, p);
    // Weit draußen die Richtung glätten, sonst faltet sich das Gelände in Kurven
    let gx = 0, gz = 0;
    for (let k = -4; k <= 4; k++) { weg.bei(s + k * 12, mitte); gx += mitte.rx; gz += mitte.rz; }
    const l = Math.hypot(gx, gz); gx /= l; gz /= l;
    for (let j = 0; j < m; j++) {
      const q = qs[j], a = weich(4, 40, Math.abs(q));
      const o = (i * m + j) * 3;
      ort[o] = p.x + mische(p.rx, gx, a) * q;
      ort[o + 1] = weg.hoehe(s, q, p);
      ort[o + 2] = p.z + mische(p.rz, gz, a) * q;
    }
  }
  const index = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
    index.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(ort, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const netz = new THREE.Mesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'schnee', mass: 0.16, fels: 0.42, koernung: 0.55 }));
  netz.receiveShadow = true;
  netz.name = 'grat';
  return netz;
}

function felsen(weg) {
  // Ein paar Felsbrocken stoßen an den Flanken durch den Schnee
  const geo = new THREE.IcosahedronGeometry(1, 3), o = geo.attributes.position;
  for (let i = 0; i < o.count; i++) {
    const x = o.getX(i), y = o.getY(i), z = o.getZ(i);
    const r = 0.72 + 0.55 * rauschen(x * 1.7 + 5, y * 1.7 + z * 1.3 + 9) + 0.16 * rauschen(x * 5 + 3, y * 5 + z * 4);
    o.setXYZ(i, x * r, y * r * 0.85, z * r);
  }
  geo.computeVertexNormals();
  const ANZAHL = 90;
  const netz = new THREE.InstancedMesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'schnee', mass: 0.45, fels: 0.86, koernung: 1.1 }), ANZAHL);
  const matrix = new THREE.Matrix4(), lage = new THREE.Vector3(), dreh = new THREE.Quaternion(), mass = new THREE.Vector3(), e = new THREE.Euler(), p = {};
  for (let i = 0; i < ANZAHL; i++) {
    const z = (k) => rauschen(i * 7.31 + k * 13.7, k * 5.1 + 0.5);
    const s = (i + z(1)) / ANZAHL * weg.laenge, seite = z(2) > 0.5 ? 1 : -1;
    weg.bei(s, p);
    const gross = 0.35 + z(3) ** 3 * 3.2;
    const q = seite * (p.breite / 2 + 0.7 + gross * 0.9 + z(4) ** 2 * 16);
    lage.set(p.x + p.rx * q, weg.hoehe(s, q, p) - gross * 0.25, p.z + p.rz * q);
    e.set(z(5) * 6, z(6) * 6, z(7) * 6);
    netz.setMatrixAt(i, matrix.compose(lage, dreh.setFromEuler(e), mass.setScalar(gross)));
  }
  netz.computeBoundingSphere();
  netz.receiveShadow = true;
  netz.name = 'felsen';
  return netz;
}
