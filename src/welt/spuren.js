// Fußspuren im Schnee: echte Vertiefungen mit Rand, Profil und Schatten. Die ältesten verschwinden zuerst.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { L, NAH_KOPF, NAH_GLANZ } from './oberflaeche.js';
import { rauschen, schichten, weich } from './rauschen.js';

const ANZAHL = 90;
const BREIT = 0.36, LANG = 0.60;   // Meter: Fläche, auf der ein Abdruck mit seinem Rand Platz hat
const TIEFE = 0.075;               // Meter: so tief sinkt der Stiefel ein

/** Form des Abdrucks. R = Tiefe, G, B = Neigung, A = wie stark er den Schnee verändert */
function abdruck() {
  const n = 96, m = 160, h = new Float32Array(n * m), d = new Uint8Array(n * m * 4);
  for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k++) {
    const x = ((i + 0.5) / n - 0.5) * BREIT, y = ((j + 0.5) / m - 0.5) * LANG; // y = nach vorn
    // Sohle: Ballen, Mittelstück und Ferse
    const oval = (mx, my, a, b) => (Math.hypot((x - mx) / a, (y - my) / b) - 1) * Math.min(a, b);
    let r = Math.min(oval(0.004, 0.060, 0.054, 0.098), oval(-0.003, -0.095, 0.041, 0.062), oval(0, -0.02, 0.036, 0.09));
    r += (schichten(x * 42 + 9, y * 42 + 5, 3) - 0.5) * 0.016;
    const innen = weich(0.007, -0.009, r), rippe = weich(0.35, 0.65, Math.abs(((y + Math.abs(x) * 0.35) * 42) % 1)) * weich(-0.004, -0.014, r);
    // Vorn hinausgeschleifter Schnee und bröckeliger Rand
    const schleif = weich(0.045, 0, Math.abs(x) - 0.01) * weich(0.26, 0.15, y) * weich(0.12, 0.16, y) * 0.35;
    const rand = Math.exp(-(((r - 0.020) / 0.014) ** 2)) * (0.45 + 0.6 * rauschen(x * 34 + 3, y * 34 + 8));
    h[k] = Math.max(innen * (1 - 0.17 * rippe), schleif * (1 - innen)) - rand * 0.17 + (schichten(x * 120, y * 120, 2) - 0.5) * 0.06 * weich(0.06, 0.02, r);
    d[k * 4 + 3] = 255 * weich(0.064, 0.018, r + (rauschen(x * 22, y * 22 + 4) - 0.5) * 0.012);
  }
  for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k++) {
    const a = (q, w) => h[Math.min(m - 1, Math.max(0, w)) * n + Math.min(n - 1, Math.max(0, q))];
    const gx = (a(i + 1, j) - a(i - 1, j)) * TIEFE / (2 * BREIT / n), gy = (a(i, j + 1) - a(i, j - 1)) * TIEFE / (2 * LANG / m); // Tiefe wächst nach unten: Richtung = (+gx, 1, +gy)
    const l = 1 / Math.hypot(gx, 1, gy);
    d[k * 4] = 255 * Math.min(1, Math.max(0, h[k])); d[k * 4 + 1] = 127.5 + 127 * gx * l; d[k * 4 + 2] = 127.5 + 127 * gy * l;
  }
  const t = new THREE.DataTexture(d, n, m, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const f = (z) => z.toFixed(4);
const SPUR = {
  name: 'spur',
  punktKopf: 'attribute vec4 spur; varying vec2 vSpurOrt; varying vec3 vSpurAuge, vSpurSonne; varying float vSpurTiefe; uniform vec3 uSonne;',
  // Alles in den Achsen des Abdrucks: x = zur Seite, y = nach oben, z = nach vorn
  punkt: /* glsl */`
    mat3 sm = mat3(instanceMatrix);
    vSpurOrt = vec2(position.x, -position.z);
    vec3 zumA = (cameraPosition - vWeltOrt) * sm; vSpurAuge = vec3(zumA.xy, -zumA.z);
    vec3 zurS = uSonne * sm; vSpurSonne = vec3(zurS.xy, -zurS.z);
    vLicht = vec3(spur.xy, 0.0); vSpurTiefe = spur.z;`,
  kopf: `varying vec2 vSpurOrt; varying vec3 vSpurAuge, vSpurSonne; varying float vSpurTiefe; uniform sampler2D uSpur;
    ${NAH_KOPF}
    vec4 spurBei(vec2 o) { return textureLod(uSpur, o * vec2(${f(1 / BREIT)}, ${f(1 / LANG)}) + 0.5, 0.0); }`,
  oberflaeche: /* glsl */`
    // Blick in die Vertiefung hinein verfolgen
    float ganz = ${f(TIEFE)} * vSpurTiefe;
    vec3 a = normalize(vSpurAuge); vec2 weiter = -a.xz / max(a.y, 0.12) * ganz;
    float t = 0.0, war = 0.0, tWar = 0.0, ist = spurBei(vSpurOrt).r;
    for (int i = 0; i < 10; i++) { if (t >= ist) break; war = ist; tWar = t; t += 0.1; ist = spurBei(vSpurOrt + weiter * t).r; }
    if (t > 0.0) { float u = (war - tWar) / max((war - tWar) + (t - ist), 0.001); t = mix(tWar, t, clamp(u, 0.0, 1.0)); }
    vec2 ort = vSpurOrt + weiter * t;
    vec4 s = texture2D(uSpur, ort * vec2(${f(1 / BREIT)}, ${f(1 / LANG)}) + 0.5);
    // Reicht die Sonne bis hierher?
    vec3 so = normalize(vSpurSonne); vec2 hin = so.xz / max(so.y, 0.10) * ganz; float hell = 1.0;
    for (int i = 1; i <= 7; i++) { float hoch = t * (1.0 - float(i) / 7.0); hell = min(hell, 1.0 - smoothstep(0.02, 0.16, hoch - spurBei(ort + hin * (t - hoch)).r)); }
    vec3 nW = inverseTransformDirection(normal, viewMatrix);
    vec2 oW = vec2(dot(vWeltOrt.xz, WIND_U), dot(vWeltOrt.xz, WIND_V));
    vec4 s1 = texture2D(uSchnee, oW * 0.37);
    vec3 nS = vec3((s.g * 2.0 - 1.0) * vSpurTiefe, 1.0, (s.b * 2.0 - 1.0) * vSpurTiefe);
    vec2 k = (s1.rg - 0.5) * 0.5;
    nW = normalize(vSpurQuer * nS.x + nW + vSpurVor * nS.z + vec3(k.x * WIND_U.x + k.y * WIND_V.x, 0.0, k.x * WIND_U.y + k.y * WIND_V.y));
    normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
    diffuseColor.rgb = schneeFarbe(s1.a * 0.6 + 0.2, nW.y) * mix(vec3(1.0), vec3(0.74, 0.88, 1.0), t); // unten im Schnee wird es blau
    diffuseColor.a = max(spurBei(vSpurOrt).a, s.a * step(0.001, t)) * smoothstep(0.0, 0.25, vSpurTiefe);
    float schneeig = 1.0; glitzern = s1.b; mulde = 1.0 - 0.42 * t;`,
  licht: 'reflectedLight.directDiffuse *= vLicht.x * hell; reflectedLight.indirectDiffuse *= mulde;',
  ende: NAH_GLANZ.replace('schneeig *', 'schneeig * hell *'),
};
SPUR.punktKopf += ' varying vec3 vSpurQuer, vSpurVor;'; SPUR.kopf = 'varying vec3 vSpurQuer, vSpurVor;' + SPUR.kopf;
SPUR.punkt += ' vSpurQuer = sm[0]; vSpurVor = -sm[2];';

export class Spuren {
  constructor(szene) {
    const mat = mitAtmosphaere(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      { stueck: { ...SPUR, uniforms: { uSpur: { value: abdruck() }, ...L } } });
    const geo = new THREE.PlaneGeometry(BREIT, LANG).rotateX(-Math.PI / 2);
    this.werte = new THREE.InstancedBufferAttribute(new Float32Array(ANZAHL * 4), 4); // Sonne, Helligkeit, Tiefe
    geo.setAttribute('spur', this.werte);
    this.netz = new THREE.InstancedMesh(geo, mat, ANZAHL);
    this.netz.frustumCulled = false;
    this.netz.receiveShadow = true;
    this.netz.name = 'spuren';
    this.naechste = 0;
    this.leeren();
    szene.add(this.netz);
    this._m = new THREE.Matrix4(); this._x = new THREE.Vector3(); this._y = new THREE.Vector3(); this._z = new THREE.Vector3();
  }

  leeren() {
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < ANZAHL; i++) this.netz.setMatrixAt(i, m);
    this.netz.instanceMatrix.needsUpdate = true;
  }

  /** boden = Form des Hangs, tiefe: 1 = frisch, kleiner = schon wieder zugeweht */
  setze(x, z, blick, boden, tiefe = 1) {
    const e = 0.15, sx = Math.sin(blick), sz = Math.cos(blick), hoch = (a, b) => boden.schnee(a, b);
    const h = hoch(x, z);
    this._z.set(2 * sx * e, hoch(x + sx * e, z + sz * e) - hoch(x - sx * e, z - sz * e), 2 * sz * e).normalize().negate();
    this._x.set(-2 * sz * e, hoch(x - sz * e, z + sx * e) - hoch(x + sz * e, z - sx * e), 2 * sx * e).normalize();
    this._y.crossVectors(this._z, this._x).normalize();
    this._x.crossVectors(this._y, this._z);
    this._m.makeBasis(this._x, this._y, this._z).setPosition(x, h + 0.02, z);
    this.netz.setMatrixAt(this.naechste, this._m);
    this.werte.setXYZW(this.naechste, boden.sonneBei(x, z), boden.lies(boden.offen, x, z), tiefe, 0);
    this.netz.instanceMatrix.needsUpdate = this.werte.needsUpdate = true;
    this.naechste = (this.naechste + 1) % ANZAHL;
  }
}
