// Himmel, Sonne, Nebel und Licht. Bestimmt die Farbstimmung des ganzen Spiels.
// Jede Oberfläche läuft durch mitAtmosphaere(), damit Nebel und Licht überall gleich sind.
import * as THREE from '../../lib/three.module.js';
import { rauschTextur, mische } from './rauschen.js';

// ---------- Farben und Sonnenstand (hier darf man spielen) ----------
const FARBEN = {
  horizont: new THREE.Color(0x9fb0c1),
  zenit: new THREE.Color(0x4b5b6d),
  tiefe: new THREE.Color(0x8497ab),
  sonne: new THREE.Color(0xffd3a1),
  schneeLicht: new THREE.Color(0xc3d6ea),
  bodenLicht: new THREE.Color(0x6d7f95),
};
const SONNE = { seite: 13, hoehe: 15 }; // Grad: nach rechts vom Gipfel, über dem Horizont
export const WOLKEN_HOEHE = -62;

const g = THREE.MathUtils.degToRad;
export const sonnenRichtung = new THREE.Vector3(
  Math.sin(g(SONNE.seite)) * Math.cos(g(SONNE.hoehe)), Math.sin(g(SONNE.hoehe)), -Math.cos(g(SONNE.seite)) * Math.cos(g(SONNE.hoehe)));

export const U = {
  uZeit: { value: 0 },
  uSicht: { value: 250 },
  uSonnenKraft: { value: 1 },
  uSturm: { value: 0.5 },
  uHorizont: { value: FARBEN.horizont },
  uZenit: { value: FARBEN.zenit },
  uTiefe: { value: FARBEN.tiefe },
  uSonnenFarbe: { value: FARBEN.sonne },
  uSonne: { value: sonnenRichtung },
  uWolkenHoehe: { value: WOLKEN_HOEHE },
  uRauschen: { value: null },
  uDrift: { value: new THREE.Vector2() },
};

/** Gemeinsamer Baustein: Farbe der Luft in eine Richtung + Nebel */
export const LUFT = /* glsl */`
  uniform float uZeit, uSicht, uSonnenKraft, uSturm, uWolkenHoehe;
  uniform vec3 uHorizont, uZenit, uTiefe, uSonnenFarbe, uSonne;
  uniform vec2 uDrift;
  uniform sampler2D uRauschen;
  vec3 luftFarbe(vec3 r) {
    vec3 c = mix(uHorizont, uZenit, smoothstep(0.0, 0.62, r.y));
    c = mix(c, uTiefe, smoothstep(0.02, -0.45, r.y));
    float s = max(dot(r, uSonne), 0.0);
    float s4 = s * s * s * s; float s16 = s4 * s4 * s4 * s4;
    c += uSonnenFarbe * uSonnenKraft * (s4 * 0.10 + s16 * 0.20 + s16 * s16 * s16 * s16 * 0.30);
    return c;
  }
  // Oberfläche des Wolkenmeers: x = Höhe (0..1), yz = Neigung
  vec3 wolkenForm(vec2 xz) {
    vec4 a = texture2D(uRauschen, xz * 0.0009 + uDrift * 0.00012);
    vec4 b = texture2D(uRauschen, xz * 0.0037 + uDrift * 0.0003);
    float bausch = b.b * 2.0 - 1.0;
    return vec3(a.b * 0.62 + abs(bausch) * 0.38, (a.rg - 0.5) * 0.8 + (b.rg - 0.5) * 1.5 * clamp(bausch * 4.0, -1.0, 1.0));
  }
  float wolkenOben(vec3 form) { return uWolkenHoehe + (form.x - 0.45) * 46.0; }
  vec3 wolkenFarbe(vec3 form, vec3 ort, vec3 auge) {
    vec4 c = texture2D(uRauschen, ort.xz * 0.012 + uDrift * 0.0009);
    vec2 k = form.yz + (c.rg - 0.5) * 0.35;
    float licht = smoothstep(-0.2, 0.8, dot(normalize(vec3(k.x, 1.0, k.y)), uSonne));
    float hoch = smoothstep(0.15, 0.75, form.x + (c.a - 0.5) * 0.25);
    vec3 farbe = mix(mix(uTiefe, uHorizont, 0.25), uHorizont * 1.22, hoch);
    farbe += uSonnenFarbe * uSonnenKraft * licht * (0.35 + 0.65 * hoch) * 0.26;
    vec3 r = ort - auge; float d = length(r);
    return mix(farbe, luftFarbe(r / d), 1.0 - exp(-pow(d / (uSicht * 3.0), 1.2)));
  }
  vec3 mitNebel(vec3 farbe, vec3 ort, vec3 auge, float hoechstens) {
    vec3 r = ort - auge; float d = length(r); r /= d;
    float n = min(1.0 - exp(-pow(d / uSicht, 1.25)), hoechstens);
    farbe = mix(farbe, luftFarbe(r), n);
    // Nah am Wolkenmeer weich darin verschwinden
    if (ort.y < uWolkenHoehe + 60.0) {
      vec3 form = wolkenForm(ort.xz);
      float unten = 1.0 - smoothstep(0.0, 34.0, ort.y - wolkenOben(form));
      farbe = mix(farbe, wolkenFarbe(form, ort, auge), unten * unten);
    }
    return farbe;
  }
`;

/** Aussehen von Schnee, Fels und Eis – nur nach Steilheit und Zufallsmuster, ohne Bilder */
const SCHNEE = /* glsl */`
  vec3 nW = inverseTransformDirection(normal, viewMatrix);
  float steil = 1.0 - smoothstep(0.5, 0.8, nW.y);
  vec2 uvO = vWeltOrt.xz * uMass;
  vec2 uvS = vec2(vWeltOrt.x + vWeltOrt.z, vWeltOrt.y * 0.7) * uMass;
  vec4 fein = mix(texture2D(uRauschen, uvO), texture2D(uRauschen, uvS), steil);
  vec4 grob = texture2D(uRauschen, uvS * 0.17 + 0.3);
  float fels = smoothstep(uFels, uFels - 0.10, nW.y + (grob.b - 0.5) * 0.55 + (fein.a - 0.5) * 0.35);
  vec3 schneeF = mix(vec3(0.66, 0.77, 0.90), vec3(0.90, 0.93, 0.96), smoothstep(0.25, 0.95, nW.y));
  schneeF *= 0.93 + 0.12 * fein.a;
  vec3 felsF = mix(vec3(0.075, 0.08, 0.095), vec3(0.20, 0.195, 0.19), fein.a * grob.a * 1.6);
  #ifdef EIS
    vec2 uvE = vec2(vWeltOrt.x + vWeltOrt.z, vWeltOrt.y * 0.16) * uMass;
    float riefe = texture2D(uRauschen, uvE).a;
    vec3 eisF = mix(vec3(0.17, 0.37, 0.52), vec3(0.62, 0.78, 0.88), riefe * 0.75 + fein.b * 0.35);
    vec3 grund = mix(schneeF, eisF, smoothstep(0.82, 0.55, nW.y + (fein.a - 0.5) * 0.3));
  #else
    vec3 grund = schneeF;
  #endif
  diffuseColor.rgb *= mix(grund, felsF, fels);
  vec2 k = (fein.rg - 0.5) * uKoernung * mix(1.0, 1.8, fels);
  nW = normalize(nW + mix(vec3(k.x, 0.0, k.y), vec3(k.x * 0.7, k.y, k.x * 0.7), steil));
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
`;

/** Schneestaub auf Jacke und Rucksack + heller Rand im Gegenlicht */
const FIGUR = /* glsl */`
  vec3 nW = inverseTransformDirection(normal, viewMatrix);
  float staub = texture2D(uRauschen, vWeltOrt.xy * 0.9 + vWeltOrt.z).a;
  staub = smoothstep(0.55, 1.05, nW.y * 0.8 + staub * 0.55) * uStaub;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.95), staub);
`;

/**
 * Rüstet ein Material mit Nebel und Oberfläche aus.
 * art: 'schnee' | 'eis' | 'figur' | null
 */
export function mitAtmosphaere(material, { art = null, nebelMax = 1, mass = 0.1, fels = 0, koernung = 0.6, staub = 0.8 } = {}) {
  const eigene = {
    uNebelMax: { value: nebelMax }, uMass: { value: mass }, uFels: { value: fels },
    uKoernung: { value: koernung }, uStaub: { value: staub },
  };
  material.fog = false;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, eigene);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWeltOrt;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 weltO = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          weltO = instanceMatrix * weltO;
        #endif
        vWeltOrt = (modelMatrix * weltO).xyz;`);
    const oberflaeche = art === 'figur' ? FIGUR : art ? SCHNEE : '';
    const rand = art === 'figur' ? /* glsl */`
      float saum = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += luftFarbe(normalize(vWeltOrt - cameraPosition)) * saum * 0.28;` : '';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${art === 'eis' ? '#define EIS' : ''}
        varying vec3 vWeltOrt;
        uniform float uNebelMax, uMass, uFels, uKoernung, uStaub;
        ${LUFT}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${oberflaeche}`)
      .replace('#include <opaque_fragment>', `${rand}
        #include <opaque_fragment>
        gl_FragColor.rgb = mitNebel(gl_FragColor.rgb, vWeltOrt, cameraPosition, uNebelMax);`);
  };
  material.customProgramCacheKey = () => `funk-${art}`;
  return material;
}

export class Atmosphaere {
  constructor(szene) {
    U.uRauschen.value = rauschTextur();

    this.himmel = new THREE.Mesh(new THREE.SphereGeometry(3400, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: U,
      vertexShader: /* glsl */`
        varying vec3 vR;
        void main() { vR = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        varying vec3 vR;
        ${LUFT}
        void main() {
          vec3 r = normalize(vR);
          vec3 c = luftFarbe(r);
          // ziehende Wolkenschleier
          vec2 uv = r.xz / (max(r.y, 0.0) + 0.32) * 0.16;
          float a = texture2D(uRauschen, uv + uDrift * 0.004).b;
          float b = texture2D(uRauschen, uv * 2.3 - uDrift * 0.007 + 0.4).a;
          float w = smoothstep(0.35, 0.95, a * 0.65 + b * 0.45);
          float hoch = smoothstep(0.02, 0.25, r.y);
          // Sonnenscheibe, die durch die Schleier schimmert
          float s = dot(r, uSonne);
          float scheibe = smoothstep(0.99955, 0.99985, s) * 0.9 + smoothstep(0.996, 1.0, s) * 0.35;
          float dicht = mix(1.0, 0.25, w) * mix(1.1, 0.6, uSturm);
          c = mix(c, c * 0.72 + uZenit * 0.06, w * 0.75 * hoch);
          c += uSonnenFarbe * uSonnenKraft * scheibe * dicht;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.himmel.renderOrder = -10;
    this.himmel.frustumCulled = false;
    szene.add(this.himmel);

    this.sonne = new THREE.DirectionalLight(FARBEN.sonne, 2);
    this.sonne.castShadow = true;
    this.sonne.shadow.mapSize.set(1024, 1024);
    const k = this.sonne.shadow.camera;
    k.left = k.bottom = -7; k.right = k.top = 7; k.near = 1; k.far = 60;
    this.sonne.shadow.bias = -0.0006;
    this.sonne.shadow.normalBias = 0.03;
    this.sonne.shadow.radius = 5;
    this.rundum = new THREE.HemisphereLight(FARBEN.schneeLicht, FARBEN.bodenLicht, 1.6);
    szene.add(this.sonne, this.sonne.target, this.rundum);
  }

  aktualisiere(dt, werte, wind, mitte, kamera) {
    U.uZeit.value += dt;
    const t = U.uZeit.value;
    // Die Sicht atmet: mal reißt es auf, mal macht es zu
    const welle = 1 + 0.22 * Math.sin(t * 0.21) + 0.13 * Math.sin(t * 0.53 + 1.7);
    U.uSicht.value = werte.sichtweite * mische(1.45, 0.55, wind.staerke) * welle;
    U.uSonnenKraft.value = werte.sonne * mische(1.15, 0.75, wind.staerke) * (0.9 + 0.12 * Math.sin(t * 0.33 + 0.6));
    U.uSturm.value = wind.staerke;
    U.uDrift.value.x += wind.richtung.x * wind.tempo * dt;
    U.uDrift.value.y += wind.richtung.z * wind.tempo * dt;

    this.sonne.intensity = 2.3 * U.uSonnenKraft.value;
    this.sonne.castShadow = werte.schatten;
    // Schattenlicht wandert in festen Schritten mit, damit Schatten nicht flimmern
    const r = 0.25;
    this.sonne.target.position.set(Math.round(mitte.x / r) * r, Math.round(mitte.y / r) * r, Math.round(mitte.z / r) * r);
    this.sonne.position.copy(this.sonne.target.position).addScaledVector(sonnenRichtung, 30);
    this.himmel.position.copy(kamera.position);
  }
}
