// Die Kulisse in der Ferne: riesiger Gipfel, Nachbarberge, Berghang gegenüber, Gletscher, Wolkenmeer.
// Nichts davon ist begehbar. Jedes Teil ist eine eigene Funktion und lässt sich einzeln austauschen.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere, LUFT, U, WOLKEN_HOEHE } from './atmosphaere.js';
import { eisForm, bruchForm, eisMaterial } from './eis.js';
import { rauschen, schichten, kanten, weich, mische } from './rauschen.js';

export function erstelleKulisse() {
  const k = new THREE.Group();
  // Der große Gipfel – das Ziel am Horizont
  const gipfel = new THREE.Mesh(bergForm({ saat: 3, drehung: 0.5, felder: 170 }), bergMaterial(0.011, 0.76));
  bergAuf(gipfel, -250, -960, 600, 800); gipfel.name = 'gipfel';
  k.add(gipfel, bergketten(), gegenhang(), gletscher(), wolkenmeer());
  k.traverse((o) => { if (o.isMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  return k;
}

const FUSS = WOLKEN_HOEHE - 60;
const bergMaterial = (mass, nebelMax) => mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'schnee', mass, fels: 0.72, nebelMax, koernung: 0.9 });
function bergAuf(o, x, z, hoehe, radius, dreh = 0) {
  o.position.set(x, FUSS, z); o.rotation.y = dreh; o.scale.set(radius, hoehe - FUSS, radius);
}

/** Bergketten rund um das Tal, die aus dem Dunst ragen: [x, z, Höhe, Radius] */
const KETTEN = [
  [330, -560, 40, 330], [640, -760, 130, 460], [170, -1500, 260, 620], [980, -1150, 230, 640], [470, -330, -12, 230],
  [760, -330, 60, 380], [1150, -520, 150, 560], [560, 40, 5, 300], [930, 210, 90, 460], [330, 330, -20, 240],
  [620, 520, 70, 420], [180, 820, 90, 460], [-330, 760, 170, 520], [1500, -1700, 330, 800], [560, -1900, 330, 760],
];
function bergketten() {
  const g = new THREE.Group(), hilfe = new THREE.Object3D(), material = bergMaterial(0.017, 0.84);
  for (let art = 0; art < 3; art++) {
    const liste = KETTEN.filter((_, i) => i % 3 === art);
    const netz = new THREE.InstancedMesh(bergForm({ saat: 11 + art * 13, drehung: art, felder: 62 }), material, liste.length);
    liste.forEach(([x, z, h, r], i) => { bergAuf(hilfe, x, z, h, r, i * 1.9 + art); hilfe.updateMatrix(); netz.setMatrixAt(i, hilfe.matrix); });
    netz.computeBoundingSphere(); netz.name = 'bergketten';
    g.add(netz);
  }
  return g;
}

function gitter(nx, ny, f) {
  const ort = new Float32Array((nx + 1) * (ny + 1) * 3), index = [], v = [0, 0, 0];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    f(i / nx, j / ny, v);
    ort.set(v, (j * (nx + 1) + i) * 3);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(ort, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.userData.gitter = { nx, ny }; // für die Grafikstufen (gerade Anzahl an Feldern)
  return geo;
}

/** Ein Berg mit Radius 1 und Höhe 1, wird passend vergrößert */
function bergForm({ saat, drehung, felder }) {
  // Pyramide mit unregelmäßigen Kanten; die Kanten werden zu Graten
  const seiten = [], N = 5, f = 3.2;
  for (let i = 0; i < N; i++) {
    const w = drehung + (i + (rauschen(saat, i * 3.7) - 0.5) * 0.7) / N * Math.PI * 2;
    seiten.push([Math.cos(w), Math.sin(w), 0.82 + 0.4 * rauschen(saat + 9, i * 5.3)]);
  }
  return gitter(felder, felder, (u, v, o) => {
    const px = (u * 2 - 1) * 1.15, pz = (v * 2 - 1) * 1.15;
    const wx = (schichten(px * f + saat, pz * f, 3) - 0.5) * 0.40, wz = (schichten(px * f + 40, pz * f + saat, 3) - 0.5) * 0.40;
    let d = 0;
    for (const [a, b, c] of seiten) d = Math.max(d, ((px + wx) * a + (pz + wz) * b) * c);
    d = Math.min(1.4, d);
    const h = Math.max(0, 1 - d) ** 1.22;
    const rau = (kanten(px * f * 1.6 + saat, pz * f * 1.6, 6) - 0.45) * 0.34 * weich(0, 0.35, d) * (0.35 + h);
    o[0] = px; o[1] = h + rau * 0.8 - weich(0.9, 1.3, d) * 0.1; o[2] = pz;
  });
}

/**
 * Der Berghang auf der anderen Talseite: schräge Felsrippen, dazwischen Schneerinnen,
 * und in der Mitte ein Gletscher, der zerbrochen ins Tal hinunterfließt.
 */
const RINNE = (x) => -62 - (x - 215) * 0.42 + 34 * Math.sin(x * 0.019 + 0.6); // Mitte des Gletschers (z) an der Stelle x
const rinnenBreite = (x) => 34 + (x - 200) * 0.10;
function hangHoehe(x, z) {
  // Verbogenes Muster: so laufen die Rippen in verschiedene Richtungen
  const wx = x + (schichten(x * 0.007 + 3, z * 0.007, 3) - 0.5) * 130, wz = z + (schichten(x * 0.007 + 40, z * 0.007 + 9, 3) - 0.5) * 130;
  const d = wx - 196 - 46 * rauschen(z * 0.009 + 2, 4.5) - 16 * rauschen(z * 0.031, 8.5);
  const auf = weich(-20, 90, d);
  let h = -112 + 205 * (1 - Math.exp(-Math.max(0, d) / 175)) + 44 * (rauschen(z * 0.006 + 11, 2.5) - 0.4) * auf;
  h += (kanten((wz + wx * 0.75) * 0.0105, (wx - wz * 0.3) * 0.0065 + 5, 4) - 0.40) * 105 * auf;       // große, schräge Rippen
  h += (kanten((wx - wz * 0.6) * 0.026 + 8, (wz + wx * 0.2) * 0.022, 2) - 0.42) * 24 * auf;             // kleinere quer dazu
  const bank = 17, t = h / bank + schichten(x * 0.013, z * 0.013 + 60, 2) * 2.4, r = t - Math.floor(t);
  h += (weich(0.4, 1, r) - r) * bank * 0.62 * auf;                                                      // Absätze mit Schnee
  // Rinne für den Gletscher
  const w = Math.abs(z - RINNE(x)) / rinnenBreite(x);
  return mische(h, Math.min(h, -78 + (x - 200) * 0.36), weich(1.45, 0.85, w));
}
function gegenhang() {
  const geo = gitter(120, 190, (u, v, o) => {
    const x = 165 + 40 * u + 420 * u ** 1.5, z = 290 - v * 760;
    o[0] = x; o[2] = z; o[1] = hangHoehe(x, z) - 240 * weich(0.86, 1, Math.abs(v * 2 - 1)) - 160 * weich(0.88, 1, u);
  });
  const netz = new THREE.Mesh(geo, bergMaterial(0.030, 0.66)); netz.name = 'gegenhang';
  return netz;
}

function gletscher() {
  const gruppe = new THREE.Group();
  const dazu = (form, mass) => { const eis = eisForm(form), material = eisMaterial(mass, 0.66); for (const g of [eis, bruchForm(eis, form)]) { const m = new THREE.Mesh(g, material); m.name = 'gletscher'; gruppe.add(m); } };
  // 1. In der Rinne gegenüber: fließt schräg herunter und bricht über dem Tal ab
  const p = []; for (const x of [560, 480, 400, 330, 275, 232, 210, 200]) p.push([x, RINNE(x), rinnenBreite(x) * (x < 240 ? 1.12 : 1), 9]);
  dazu({ punkte: p, grund: (x, z) => -78 + (x - 200) * 0.36 - 34 * weich(222, 200, x), zelle: [13, 34], hoch: 9, raster: 3.6, block: [6, 26], dicht: 1.1, ab: 0.34 }, 0.030);
  // 2. Vom großen Gipfel herunter ins Tal
  const linie = [[-60, -800, 60, 70], [40, -620, 72, 8], [120, -450, 86, -28], [165, -300, 92, -52], [205, -190, 84, -88]];
  const y = (x, z) => { let s = 0, w = 0; for (const [a, b, , c] of linie) { const g = 1 / ((x - a) ** 2 + (z - b) ** 2 + 400) ** 1.5; s += c * g; w += g; } return s / w; };
  dazu({ punkte: linie.map(([x, z, b]) => [x, z, b, 12]), grund: y, zelle: [19, 60], hoch: 11, raster: 5.6, block: [11, 40], dicht: 0.9, ab: 0.2, saat: 70 }, 0.022);
  return gruppe;
}

function wolkenmeer() {
  const geo = new THREE.RingGeometry(1, 3300, 72, 60);
  // Ringe nach außen immer größer werden lassen: nah fein, fern grob
  const o = geo.attributes.position;
  for (let i = 0; i < o.count; i++) {
    const x = o.getX(i), y = o.getY(i), r = Math.hypot(x, y), n = (r / 3300) ** 2.2 * 3300 + 1;
    o.setXYZ(i, x / r * n, 0, -y / r * n);
  }
  const netz = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */`
      varying vec3 vOrt;
      ${LUFT}
      void main() {
        vOrt = (modelMatrix * vec4(position, 1.0)).xyz;
        vOrt.y = wolkenOben(wolkenForm(vOrt.xz));
        gl_Position = projectionMatrix * viewMatrix * vec4(vOrt, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vOrt;
      ${LUFT}
      void main() {
        gl_FragColor = vec4(wolkenFarbe(wolkenForm(vOrt.xz), vOrt, cameraPosition), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  netz.position.set(0, WOLKEN_HOEHE, -60);
  netz.frustumCulled = false;
  netz.name = 'wolkenmeer';
  return netz;
}
