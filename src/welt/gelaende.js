// Zeichnet den Berghang, die Felsen und das Zelt. Die Form selbst kommt aus src/boden.js.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere, U } from './atmosphaere.js';
import { rauschen } from './rauschen.js';
import { erstelleEis } from './eis.js';

export function erstelleGelaende(boden, weg, level, landschaft) {
  const gruppe = new THREE.Group();
  gruppe.add(hang(boden), felsen(boden, landschaft.felsen));
  if (level.eis) gruppe.add(erstelleEis(boden, weg, level.eis, landschaft.eis));
  if (level.zelt) gruppe.add(zelt(boden, weg, level.zelt));
  return gruppe;
}

function hang(boden) {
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
  const material = mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'hang', licht: true });

  // In Streifen teilen: was hinter der Kamera liegt, wird nicht gezeichnet
  const gruppe = new THREE.Group(), STREIFEN = 56;
  for (let j0 = 0; j0 < nz - 1; j0 += STREIFEN) {
    const j1 = Math.min(nz - 1, j0 + STREIFEN), index = [], kiste = new THREE.Box3(), v = new THREE.Vector3();
    for (let j = j0; j < j1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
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
  return gruppe;
}

/** Karte der Schneehöhe am Weg: damit weiß jeder Felsen, wo sein Fuß im Schnee steckt */
function schneehoehen(boden) {
  const { x0, x1, z0, z1 } = boden.nah, R = 16, zelle = 0.5;
  const b = Math.ceil((x1 - x0 + 2 * R) / zelle), h = Math.ceil((z1 - z0 + 2 * R) / zelle), daten = new Uint16Array(b * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < b; i++) daten[j * b + i] = THREE.DataUtils.toHalfFloat(boden.hoehe(x0 - R + (i + 0.5) * zelle, z0 - R + (j + 0.5) * zelle));
  const karte = new THREE.DataTexture(daten, b, h, THREE.RedFormat, THREE.HalfFloatType);
  karte.magFilter = karte.minFilter = THREE.LinearFilter; karte.needsUpdate = true;
  U.uHoehen.value = karte;
  U.uHoehenFeld.value.set(x0 - R, z0 - R, 1 / (b * zelle), 1 / (h * zelle));
}

/** Misst, wie weit ein Felsen auf Körperhöhe in jede Richtung reicht: dort hält er Mara auf */
function umriss(geo, m, h, boden) {
  const N = 24, r = new Float32Array(N), o = geo.attributes.position, ecken = geo.index.array, p = [0, 1, 2].map(() => new THREE.Vector3());
  const punkt = (x, y, z) => {
    const hoch = y - boden.hoehe(x, z);
    if (hoch < 0.15 || hoch > 1.7) return;
    const i = Math.round((Math.atan2(z - h.z, x - h.x) / (2 * Math.PI) + 1) * N) % N;
    r[i] = Math.max(r[i], Math.hypot(x - h.x, z - h.z));
  };
  for (let k = 0; k < ecken.length; k += 3) {
    p.forEach((v, i) => v.fromBufferAttribute(o, ecken[k + i]).applyMatrix4(m));
    for (const [a, b, c] of [[1, 0, 0], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33]]) punkt(p[0].x * a + p[1].x * b + p[2].x * c, p[0].y * a + p[1].y * b + p[2].y * c, p[0].z * a + p[1].z * b + p[2].z * c);
  }
  // Lücken füllen und Zacken glätten, damit Mara nirgends hängen bleibt
  const g = r.map((v, i) => Math.max(v, 0.9 * r[(i + 1) % N], 0.9 * r[(i + N - 1) % N], h.r * 0.5));
  return g.map((v, i) => Math.max(v, (g[(i + 1) % N] + g[(i + N - 1) % N]) / 2));
}

/** Setzt die fertigen Felsformen (aus landschaft/felsen.bin) an ihre Plätze */
function felsen(boden, { formen, blaetter }) {
  const gruppe = new THREE.Group();
  const material = blaetter.map((blatt) => mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'block', blatt }));
  const m = new THREE.Matrix4(), lage = new THREE.Vector3(), dreh = new THREE.Quaternion(), mass = new THREE.Vector3(), e = new THREE.Euler();
  schneehoehen(boden);
  // Welche Form für welche Größe: große Felsen haben viele Dreiecke und ein scharfes Bild, Steine wenige
  const FORMEN = { gross: [0, 1, 2, 3], mittel: [4, 5, 6], klein: [7, 8, 9, 10] };
  const form = (f) => { const l = FORMEN[f.groesse <= 0.45 ? 'klein' : f.groesse <= 1.4 ? 'mittel' : 'gross']; return l[f.art % l.length]; };
  formen.forEach(({ geo, blatt }, art) => {
    const liste = boden.felsen.filter((f) => form(f) === art);
    if (!liste.length) return;
    const licht = new Float32Array(liste.length), netz = new THREE.InstancedMesh(geo, material[blatt], liste.length);
    liste.forEach((f, i) => {
      e.set((rauschen(i * 3.3, art) - 0.5) * 0.35, f.dreh, (rauschen(i * 5.1, art + 4) - 0.5) * 0.35);
      lage.set(f.x, f.y, f.z);
      netz.setMatrixAt(i, m.compose(lage, dreh.setFromEuler(e), mass.set(f.groesse, f.groesse * f.hoch, f.groesse)));
      licht[i] = f.sonne;
      const h = boden.hindernisse.find((q) => q.f === f);
      if (h) h.umriss = umriss(geo, m, h, boden);
    });
    geo.setAttribute('felsSonne', new THREE.InstancedBufferAttribute(licht, 1));
    netz.computeBoundingSphere();
    netz.receiveShadow = true; netz.name = 'felsen';
    gruppe.add(netz);
  });
  return gruppe;
}

/** Kleines Firstzelt im Windschatten, halb eingeschneit */
function zelt(boden, weg, { drehung }) {
  const { x, z } = boden.zeltplatz, L = 1.15, B = 0.86, H = 1.12, gruppe = new THREE.Group();
  const stoff = (farbe, staub) => mitAtmosphaere(new THREE.MeshLambertMaterial({ color: farbe, side: THREE.DoubleSide }), { art: 'figur', staub, festesLicht: 0.5 });
  // Dach: u = von links unten über den First nach rechts unten, v = von vorn nach hinten
  const M = 24, N = 16, ort = [], index = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) {
    const u = i / M * 2 - 1, v = j / N * 2 - 1, a = Math.abs(u);
    const durch = Math.sin(a * Math.PI) * Math.cos(v * Math.PI / 2);          // Stoff hängt zwischen den Stangen durch
    const first = 1 - 0.09 * (1 - v * v) - 0.02 * Math.sin(v * 7);
    ort.push(u * B * (1 + 0.10 * a) - Math.sign(u) * durch * 0.10, (1 - a) * H * first - durch * 0.09, v * L * (1 - 0.10 * a));
    if (i < M && j < N) { const k = j * (M + 1) + i; index.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); }
  }
  const dach = new THREE.BufferGeometry();
  dach.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); dach.setIndex(index); dach.computeVertexNormals();
  const plane = new THREE.Mesh(dach, stoff(0x96571f, 0.85)); plane.castShadow = true; plane.name = 'zelt';
  gruppe.add(plane);
  // Vorder- und Rückwand; vorn steht der Eingang einen Spalt offen
  const wand = new THREE.Shape([new THREE.Vector2(-B, 0), new THREE.Vector2(B, 0), new THREE.Vector2(0, H * 0.97)]);
  const spalt = new THREE.Shape([new THREE.Vector2(-0.30, 0), new THREE.Vector2(0.10, 0), new THREE.Vector2(0.02, H * 0.80)]);
  const form = (s, farbe, tief, staub) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(s), stoff(farbe, staub)); m.position.z = tief; gruppe.add(m); };
  form(wand, 0x74441c, L * 0.93, 0.4); form(wand, 0x74441c, -L * 0.93, 0.4); form(spalt, 0x120e0c, -L * 0.94, 0);
  // Stangen und Abspannleinen
  const stab = (a, b, r) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 5), stoff(0x2a2d31, 0.2)), v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    m.scale.y = v.length(); m.position.set(...a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); gruppe.add(m);
  };
  for (const v of [-1, 1]) { stab([0, 0, v * L * 0.97], [0, H * 1.10, v * L * 0.97], 0.018); stab([0, H * 1.06, v * L * 0.97], [0, 0.02, v * (L + 1.15)], 0.006); }
  gruppe.position.set(x, boden.hoehe(x, z) - 0.13, z);
  gruppe.rotation.y = THREE.MathUtils.degToRad(drehung);
  boden.hindernisse.push({ x, z, r: 1.15 });
  return gruppe;
}
