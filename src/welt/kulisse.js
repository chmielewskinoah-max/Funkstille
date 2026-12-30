// Die Kulisse in der Ferne: riesiger Gipfel, Nachbarberge, Berghang gegenüber, Gletscher, Wolkenmeer.
// Nichts davon ist begehbar. Jedes Teil ist eine eigene Funktion und lässt sich einzeln austauschen.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere, LUFT, U, WOLKEN_HOEHE } from './atmosphaere.js';
import { eisForm, eisBloecke, eisMaterial } from './eis.js';
import { weich } from './rauschen.js';

/** berge = [Gipfel, Gegenhang, Kettenberg A, Kettenberg B], eis = Eisblöcke; alles aus oberflaeche.js, die Formen entstehen mit werkzeuge/landschaft/ */
export function erstelleKulisse({ berge, eis }) {
  const k = new THREE.Group();
  // Der große Gipfel – das Ziel am Horizont
  const gipfel = bergNetz('gipfel', berge[0], bergMaterial(0.016, 0.68));
  bergAuf(gipfel, berge[0], ...GIPFEL);
  // Der Berghang auf der anderen Talseite, in der Mitte ein Gletscher (die Punkte stehen schon an ihrem Ort)
  const gegenhang = bergNetz('gegenhang', berge[1], bergMaterial(0.040, 0.62));
  k.add(gipfel, gegenhang, bergketten(berge.slice(2)), gletscher(eis), wolkenmeer());
  k.updateMatrixWorld(true); k.add(schneefahnen(k));
  k.traverse((o) => { if (o.isMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  return k;
}

const GIPFEL = [-250, -960, 600, 800, 0]; // x, z, Höhe, Radius, Drehung
const FUSS = WOLKEN_HOEHE - 60, RADIUS = 800; // RADIUS: so groß sind die Berge in der Datei
const bergMaterial = (mass, nebelMax) => mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'berg', mass, nebelMax });
function bergAuf(o, berg, x, z, hoehe, radius, dreh = 0) {
  o.position.set(x, FUSS, z); o.rotation.y = dreh; o.scale.set(radius / RADIUS, (hoehe - FUSS) / berg.hoehe, radius / RADIUS);
}
function bergNetz(name, berg, material, anzahl = 0) {
  const netz = anzahl ? new THREE.InstancedMesh(berg.fein, material, anzahl) : new THREE.Mesh(berg.fein, material);
  netz.name = name; netz.userData = { fein: berg.fein, grob: berg.grob, hoehe: berg.hoehe }; // für die Grafikstufen
  return netz;
}

/** Bergketten rund um das Tal, die aus dem Dunst ragen: [x, z, Höhe, Radius] */
const KETTEN = [
  [330, -560, 40, 330], [640, -760, 130, 460], [170, -1500, 260, 620], [980, -1150, 230, 640], [470, -330, -12, 230],
  [760, -330, 60, 380], [1150, -520, 150, 560], [560, 40, 5, 300], [930, 210, 90, 460], [330, 330, -20, 240],
  [620, 520, 70, 420], [180, 820, 90, 460], [-330, 760, 170, 520], [1500, -1700, 330, 800], [560, -1900, 330, 760],
];
function bergketten(arten) {
  const g = new THREE.Group(), hilfe = new THREE.Object3D(), material = bergMaterial(0.022, 0.82);
  arten.forEach((berg, art) => {
    const liste = KETTEN.filter((_, i) => i % arten.length === art), netz = bergNetz('bergketten', berg, material, liste.length);
    liste.forEach(([x, z, h, r], i) => { bergAuf(hilfe, berg, x, z, h, r, i * 1.9 + art); hilfe.updateMatrix(); netz.setMatrixAt(i, hilfe.matrix); });
    netz.computeBoundingSphere(); g.add(netz);
  });
  return g;
}

// Verlauf des Gletschers gegenüber. Steht auch in werkzeuge/landschaft/hang.mjs, dort wird die Rinne dafür freigehalten.
const RINNE = (x) => -62 - (x - 215) * 0.42 + 34 * Math.sin(x * 0.019 + 0.6); // Mitte (z) an der Stelle x
const rinnenBreite = (x) => 34 + (x - 200) * 0.10;
function gletscher(bloecke) {
  const gruppe = new THREE.Group();
  const dazu = (form, mass) => { const eis = eisForm(form), m = new THREE.Mesh(eis, eisMaterial('eis', mass, 0.66)); m.name = 'gletscher'; gruppe.add(m, eisBloecke(eis, { ...form, bloecke, mass, nebelMax: 0.66, name: 'gletscher' })); };
  // 1. In der Rinne gegenüber: fließt schräg herunter und bricht über dem Tal ab
  const p = []; for (const x of [560, 480, 400, 330, 275, 232, 210, 200]) p.push([x, RINNE(x), rinnenBreite(x) * (x < 240 ? 1.12 : 1), 9]);
  dazu({ punkte: p, grund: (x, z) => -78 + (x - 200) * 0.36 - 34 * weich(222, 200, x), zelle: [13, 34], hoch: 9, raster: 3.6, block: [6, 26], dicht: 1.1, ab: 0.34 }, 0.030);
  // 2. Vom großen Gipfel herunter ins Tal
  const linie = [[-60, -800, 60, 70], [40, -620, 72, 8], [120, -450, 86, -28], [165, -300, 92, -52], [205, -190, 84, -88]];
  const y = (x, z) => { let s = 0, w = 0; for (const [a, b, , c] of linie) { const g = 1 / ((x - a) ** 2 + (z - b) ** 2 + 400) ** 1.5; s += c * g; w += g; } return s / w; };
  dazu({ punkte: linie.map(([x, z, b]) => [x, z, b, 12]), grund: y, zelle: [19, 60], hoch: 11, raster: 5.6, block: [11, 40], dicht: 0.9, ab: 0.2, saat: 70 }, 0.022);
  return gruppe;
}

/** Schneefahnen: der Sturm reißt an den höchsten Graten Schnee los */
function schneefahnen(kulisse) {
  const stellen = [], v = new THREE.Vector3(), m = new THREE.Matrix4();
  // Je Berg die höchsten Punkte suchen, die weit genug auseinander liegen
  const suche = (geo, matrix, anzahl, abstand, lang) => {
    const o = geo.attributes.position, liste = [];
    for (let i = 0; i < o.count; i++) { v.fromBufferAttribute(o, i).applyMatrix4(matrix); liste.push([v.x, v.y, v.z]); }
    liste.sort((a, b) => b[1] - a[1]);
    const da = []; for (const p of liste) { if (da.length === anzahl) break; if (da.every((q) => Math.hypot(p[0] - q[0], p[2] - q[2]) > abstand)) da.push(p); }
    da.forEach((p, i) => stellen.push([...p, lang * (1 - 0.09 * i)]));
  };
  kulisse.traverse((o) => {
    if (o.name === 'gipfel') suche(o.userData.grob, o.matrixWorld, 7, 46, 230);
    else if (o.name === 'gegenhang') suche(o.userData.grob, o.matrixWorld, 6, 60, 190);
    else if (o.name === 'bergketten') for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const breit = Math.hypot(m.elements[0], m.elements[2]) * RADIUS; if (m.elements[13] + m.elements[5] * o.userData.hoehe > 70) suche(o.userData.grob, m, 3, breit * 0.10, breit * 0.36); }
  });
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('ort', new THREE.InstancedBufferAttribute(Float32Array.from(stellen.flat()), 4)); geo.instanceCount = stellen.length;
  const netz = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: /* glsl */`
      attribute vec4 ort;
      uniform vec2 uWindRichtung;
      varying vec2 vE; varying vec3 vOrt; varying float vS;
      void main() {
        float l = ort.w; vE = position.xy; vS = fract(ort.x * 0.137 + ort.z * 0.071);
        vOrt = ort.xyz + vec3(uWindRichtung.x, 0.0, uWindRichtung.y) * position.x * l;
        vOrt.y += position.y * l * 0.20 + position.x * l * 0.06 - l * 0.015;
        gl_Position = projectionMatrix * viewMatrix * vec4(vOrt, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vE; varying vec3 vOrt; varying float vS;
      ${LUFT}
      void main() {
        float x = vE.x, y = vE.y - (texture2D(uRauschen, vec2(x * 0.5 - uZeit * 0.10, vS)).a - 0.5) * 0.55 * x;
        float breit = 0.09 + 0.60 * pow(x, 0.7);
        float form = exp(-y * y / (breit * breit)) * smoothstep(0.0, 0.05, x) * pow(1.0 - x, 1.5);
        float a = texture2D(uRauschen, vec2(x * 0.55 - uZeit * 0.16, y * 0.30 + vS)).a, b = texture2D(uRauschen, vec2(x * 1.6 - uZeit * 0.36, y * 0.8 + vS * 3.0)).a;
        float dicht = form * smoothstep(0.24, 0.72, a * 0.55 + b * 0.45 + 0.30 * (1.0 - x)) * smoothstep(0.10, 0.60, uSturm);
        if (dicht < 0.005) discard;
        vec3 r = vOrt - cameraPosition; float d = length(r); r /= d;
        float s = max(dot(r, uSonne), 0.0);
        dicht *= exp(-d / (uSicht * 9.0)) * (1.0 - schleier(r) * 0.8);
        gl_FragColor = vec4(luftFarbe(r) * 1.34 + 0.12 + uSonnenFarbe * uSonnenKraft * (0.16 + 0.45 * s * s * s), dicht);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  netz.frustumCulled = false; netz.renderOrder = 4.5; netz.name = 'schneefahnen';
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
