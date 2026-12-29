// Die Kulisse in der Ferne: riesiger Gipfel, Nachbarberge, Wolkenmeer, Gletscher, Eiswände.
// Nichts davon ist begehbar. Jedes Teil ist eine eigene Funktion und lässt sich einzeln austauschen.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere, LUFT, U, WOLKEN_HOEHE } from './atmosphaere.js';
import { rauschen, schichten, kanten, weich, mische } from './rauschen.js';

export function erstelleKulisse() {
  const k = new THREE.Group();
  // Der große Gipfel – das Ziel am Horizont
  const gipfel = new THREE.Mesh(bergForm({ saat: 3, drehung: 0.5, felder: 170 }), bergMaterial(0.011, 0.76));
  bergAuf(gipfel, -250, -960, 600, 800); gipfel.name = 'gipfel';
  k.add(gipfel, bergketten(), gletscher(), eiswand(), wolkenmeer());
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

function gletscher() {
  // Eisstrom, der vom Gipfel herunter ins Tal fließt, mit Querspalten
  const linie = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-60, 70, -800), new THREE.Vector3(40, 8, -620), new THREE.Vector3(120, -28, -450),
    new THREE.Vector3(150, -50, -300), new THREE.Vector3(235, -84, -170)]);
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  const geo = gitter(50, 200, (u, v, o) => {
    linie.getPoint(v, p); linie.getTangent(v, t);
    const l = Math.hypot(t.x, t.z), rx = -t.z / l, rz = t.x / l;
    const q = (u * 2 - 1) * mische(60, 125, v);
    const rand = Math.abs(u * 2 - 1);
    // Spalten: gebogene Querstreifen, durch Zufall unterbrochen
    const phase = v * 62 + (u * 2 - 1) ** 2 * -2.2 + schichten(u * 5, v * 16, 3) * 2.6;
    const spalte = weich(0.80, 0.97, Math.abs(Math.sin(phase * Math.PI / 2))) * weich(0.42, 0.62, rauschen(u * 6 + 3, v * 24));
    o[0] = p.x + rx * q; o[2] = p.z + rz * q;
    o[1] = p.y + (1 - rand * rand) * 9 + (schichten(u * 7, v * 26, 4) - 0.5) * 14 - spalte * 11 - weich(0.8, 1, rand) * 26;
  });
  const netz = new THREE.Mesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    art: 'eis', mass: 0.022, fels: 0.1, nebelMax: 0.92, koernung: 0.7 }));
  netz.name = 'gletscher';
  return netz;
}

function eiswand() {
  // Eisbruch auf der anderen Talseite: blaue Abbruchkante, oben Schneeplateau
  const linie = new THREE.CatmullRomCurve3([
    new THREE.Vector3(330, 0, 170), new THREE.Vector3(262, 0, 40), new THREE.Vector3(246, 0, -90),
    new THREE.Vector3(292, 0, -210), new THREE.Vector3(380, 0, -300)]);
  const L = linie.getLength(), p = new THREE.Vector3(), t = new THREE.Vector3();
  const geo = gitter(220, 34, (u, v, o) => {
    linie.getPointAt(u, p); linie.getTangentAt(u, t);
    const l = Math.hypot(t.x, t.z), rx = -t.z / l, rz = t.x / l, m = u * L; // zeigt vom Grat weg (rechts)
    const oben = -40 + 34 * schichten(m * 0.017 + 2, 1.5, 3) + 7 * rauschen(m * 0.12, 8.5);
    let zurueck, y;
    if (v < 0.76) {
      const a = v / 0.76;
      y = mische(WOLKEN_HOEHE - 30, oben, a);
      const saeulen = Math.abs(rauschen(m * 0.075, y * 0.006 + 2) * 2 - 1) * 15 + kanten(m * 0.11, y * 0.022, 4) * 9;
      zurueck = a * a * 16 - saeulen + rauschen(m * 0.05, y * 0.07) * 6;
    } else {
      const a = (v - 0.76) / 0.24;
      zurueck = 16 + a * a * 170;
      y = oben + a * 46 + (schichten(m * 0.03, a * 4, 3) - 0.5) * 20 * a;
    }
    o[0] = p.x + rx * zurueck; o[1] = y; o[2] = p.z + rz * zurueck;
  });
  const netz = new THREE.Mesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    art: 'eis', mass: 0.05, fels: -0.12, nebelMax: 0.94, koernung: 0.7 }));
  netz.name = 'eiswand';
  return netz;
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
