// Die Kulisse in der Ferne: riesiger Gipfel, Nachbarberge, Wolkenmeer, Gletscher, Eiswände.
// Nichts davon ist begehbar. Jedes Teil ist eine eigene Funktion und lässt sich einzeln austauschen.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere, LUFT, U, WOLKEN_HOEHE } from './atmosphaere.js';
import { rauschen, schichten, kanten, weich, mische } from './rauschen.js';

export function erstelleKulisse() {
  const k = new THREE.Group();
  // Der große Gipfel – das Ziel am Horizont
  k.add(berg({ x: -130, z: -1180, hoehe: 640, radius: 900, saat: 3, drehung: 0.5, felder: 230, fels: 0.70, nebelMax: 0.80, name: 'gipfel' }));
  // Schulter, in die unser Grat hineinläuft
  k.add(berg({ x: 14, z: -345, hoehe: 125, radius: 200, saat: 11, drehung: 0.9, felder: 130, fels: 0.66, nebelMax: 0.93, name: 'schulter' }));
  // Nachbarberge, die aus den Wolken ragen
  k.add(berg({ x: -900, z: -1250, hoehe: 330, radius: 620, saat: 23, drehung: 0.2, felder: 100, fels: 0.70, nebelMax: 0.86, name: 'nachbar1' }));
  k.add(berg({ x: 860, z: -1500, hoehe: 380, radius: 700, saat: 37, drehung: 1.1, felder: 100, fels: 0.70, nebelMax: 0.86, name: 'nachbar2' }));
  k.add(berg({ x: -620, z: 350, hoehe: 240, radius: 420, saat: 51, drehung: 0.7, felder: 80, fels: 0.70, nebelMax: 0.9, name: 'nachbar3' }));
  k.add(gletscher(), eiswand(), wolkenmeer());
  k.traverse((o) => { if (o.isMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  return k;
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

function berg({ x, z, hoehe, radius, saat, drehung, felder, fels, nebelMax, name }) {
  // Pyramide mit unregelmäßigen Kanten; die Kanten werden zu Graten
  const seiten = [];
  const N = 5;
  for (let i = 0; i < N; i++) {
    const w = drehung + (i + (rauschen(saat, i * 3.7) - 0.5) * 0.7) / N * Math.PI * 2;
    seiten.push([Math.cos(w), Math.sin(w), 0.82 + 0.4 * rauschen(saat + 9, i * 5.3)]);
  }
  const fuss = WOLKEN_HOEHE - 40, gesamt = hoehe - fuss, f = 3.2 / radius;
  const geo = gitter(felder, felder, (u, v, o) => {
    let px = (u * 2 - 1) * radius * 1.15, pz = (v * 2 - 1) * radius * 1.15;
    const wx = (schichten(px * f + saat, pz * f, 3) - 0.5) * radius * 0.34;
    const wz = (schichten(px * f + 40, pz * f + saat, 3) - 0.5) * radius * 0.34;
    let d = 0;
    for (const [a, b, c] of seiten) d = Math.max(d, ((px + wx) * a + (pz + wz) * b) * c);
    d = Math.min(1.4, d / radius);
    const h = Math.max(0, 1 - d) ** 1.28;
    const rau = (kanten(px * f * 1.6 + saat, pz * f * 1.6, 6) - 0.45) * 0.30 * weich(0, 0.35, d) * (0.35 + h);
    o[0] = px; o[1] = fuss + gesamt * (h + rau * 0.8) - weich(0.9, 1.3, d) * 60; o[2] = pz;
  });
  const netz = new THREE.Mesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial(), {
    art: 'schnee', mass: 9 / radius, fels, nebelMax, koernung: 0.9 }));
  netz.position.set(x, 0, z);
  netz.name = name;
  return netz;
}

function gletscher() {
  // Eisstrom, der links vom Gipfel herunter ins Wolkenmeer fließt, mit Querspalten
  const linie = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-150, 130, -760), new THREE.Vector3(-175, 45, -560), new THREE.Vector3(-150, -8, -390),
    new THREE.Vector3(-175, -34, -250), new THREE.Vector3(-260, -74, -90)]);
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  const geo = gitter(70, 260, (u, v, o) => {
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
  // Abbruchkante aus blauem Eis rechts vom Grat, oben Schneeplateau
  const linie = new THREE.CatmullRomCurve3([
    new THREE.Vector3(150, 0, 90), new THREE.Vector3(92, 0, -20), new THREE.Vector3(84, 0, -130),
    new THREE.Vector3(118, 0, -240), new THREE.Vector3(105, 0, -360)]);
  const L = linie.getLength(), p = new THREE.Vector3(), t = new THREE.Vector3();
  const geo = gitter(300, 46, (u, v, o) => {
    linie.getPointAt(u, p); linie.getTangentAt(u, t);
    const l = Math.hypot(t.x, t.z), rx = -t.z / l, rz = t.x / l, m = u * L; // zeigt vom Grat weg (rechts)
    const oben = 4 + 30 * schichten(m * 0.017 + 2, 1.5, 3) + 7 * rauschen(m * 0.12, 8.5) + u * 16;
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
