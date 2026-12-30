// Himmel, Sonne, Nebel und Licht. Bestimmt die Farbstimmung des ganzen Spiels.
// Jede Oberfläche läuft durch mitAtmosphaere(), damit Nebel und Licht überall gleich sind.
import * as THREE from '../../lib/three.module.js';
import { rauschTextur, felsTextur, mische } from './rauschen.js';
import { L, NAH_KOPF, NAH_GLANZ, HANG, BLOCK } from './oberflaeche.js';

// ---------- Farben und Sonnenstand (hier darf man spielen) ----------
const FARBEN = {
  horizont: new THREE.Color(0x9db6bf),   // Dunst in der Ferne
  zenit: new THREE.Color(0x34495a),      // dunkle Sturmwolken oben
  tiefe: new THREE.Color(0x7d99a6),      // Dunst unten im Tal
  sonne: new THREE.Color(0xffd694),
  schneeLicht: new THREE.Color(0xa9cbdc), // Licht im Schatten: kühl
  bodenLicht: new THREE.Color(0x5d7784),
};
const SONNE = { seite: 25, hoehe: 12 }; // Grad: nach rechts vom Weg, über dem Horizont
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
  uFelsmuster: { value: null },
  uDrift: { value: new THREE.Vector2() },
  uWindRichtung: { value: new THREE.Vector2(1, 0) },
  uFeinBis: { value: 1e6 },    // Grafikstufe: so weit weg haben Fels und Eis feine Körnung
  uFigurSonne: { value: 1 },
  uFigurStaub: { value: 1 },   // Schnee auf Maras Kleidung: 0 = keiner
  uHoehen: { value: null }, uHoehenFeld: { value: new THREE.Vector4() }, // Schneehöhe am Weg, für den Fuß der Felsen
};

/** Gemeinsamer Baustein: Farbe der Luft in eine Richtung + Nebel */
export const LUFT = /* glsl */`
  uniform float uFeinBis, uZeit, uSicht, uSonnenKraft, uSturm, uWolkenHoehe;
  uniform vec3 uHorizont, uZenit, uTiefe, uSonnenFarbe, uSonne;
  uniform vec2 uDrift;
  uniform sampler2D uRauschen, uFelsmuster;
  vec3 luftFarbe(vec3 r) {
    vec3 c = mix(uHorizont, uZenit, smoothstep(-0.02, 0.46, r.y));
    c = mix(c, uTiefe, smoothstep(0.02, -0.45, r.y));
    float s = max(dot(r, uSonne), 0.0);
    float s4 = s * s * s * s; float s16 = s4 * s4 * s4 * s4;
    c += uSonnenFarbe * uSonnenKraft * (s4 * s4 * 0.16 + s16 * 0.30 + s16 * s16 * s16 * s16 * 0.65);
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
  float steil = 1.0 - smoothstep(0.55, 0.85, nW.y);
  // Schnee: Muster von oben, vom Wind längs gezogen
  vec2 oW = vec2(dot(vWeltOrt.xz, vec2(0.90, 0.43)) * 0.62, dot(vWeltOrt.xz, vec2(-0.43, 0.90)) * 1.35) * uMass;
  vec4 fein = texture2D(uRauschen, oW);
  vec4 grob = texture2D(uRauschen, (vWeltOrt.xz + vWeltOrt.y * vec2(0.6, 0.45)) * uMass * 0.19 + 0.3);
  // Fels: kantige Bruchflächen, von zwei Seiten aufgelegt, damit an Wänden nichts verschmiert
  float seit = smoothstep(0.42, 0.58, abs(nW.x) / (abs(nW.x) + abs(nW.z) + 0.001));
  vec2 wA = vWeltOrt.xy * uMass * 0.62, wB = vWeltOrt.zy * uMass * 0.62 + 0.37;
  vec2 wAx = dFdx(wA), wAy = dFdy(wA), wBx = dFdx(wB), wBy = dFdy(wB);
  vec4 bruch = vec4(0.5, 0.5, 1.0, 0.5);
  if (steil > 0.0) fein = mix(fein, seit > 0.5 ? textureGrad(uRauschen, wB * 1.6, wBx * 1.6, wBy * 1.6) : textureGrad(uRauschen, wA * 1.6, wAx * 1.6, wAy * 1.6), steil);
  if (steil > 0.0) { // nur am Übergang beider Seiten zweimal nachschlagen, das spart Rechenzeit
    #ifdef EIS
    const float gm = 1.3;
    #else
    const float gm = 1.0;
    #endif
    if (seit < 1.0) bruch = textureGrad(uFelsmuster, wA * gm, wAx * gm, wAy * gm);
    if (seit > 0.0) bruch = mix(bruch, textureGrad(uFelsmuster, wB * gm, wBx * gm, wBy * gm), seit);
  }
  float liegt = nW.y; // wie flach es hier ist: auf flachen Stellen bleibt Schnee liegen
  float fels = smoothstep(uFels, uFels - 0.035, liegt + (grob.b - 0.5) * 0.30 + (0.5 - bruch.a) * 0.42 + (fein.a - 0.5) * 0.16);
  fels *= 1.0 - smoothstep(0.76, 0.86, liegt);
  vec3 schneeF = mix(vec3(0.70, 0.80, 0.88), vec3(0.92, 0.94, 0.95), smoothstep(0.25, 0.95, nW.y));
  schneeF *= 0.93 + 0.11 * fein.a;
  // Schneefahnen, die über den Boden treiben
  vec2 quer = vec2(-uWindRichtung.y, uWindRichtung.x);
  vec2 uvT = vec2(dot(vWeltOrt.xz, uWindRichtung) * 0.045, dot(vWeltOrt.xz, quer) * 0.30) - vec2(dot(uDrift, uWindRichtung) * 0.055, 0.0);
  float treiben = smoothstep(0.62, 0.95, texture2D(uRauschen, uvT).a) * uSturm * smoothstep(60.0, 8.0, vViewPosition.z) * nW.y;
  const vec4 GLATT = vec4(0.5, 0.5, 1.0, 0.5);
  vec4 korn = GLATT; float nahFein = 1.0 - smoothstep(uFeinBis * 0.6, uFeinBis + 0.001, vViewPosition.z);
  if (fels * nahFein > 0.0) korn = mix(GLATT, seit > 0.5 ? textureGrad(uFelsmuster, wB * 4.3, wBx * 4.3, wBy * 4.3) : textureGrad(uFelsmuster, wA * 4.3, wAx * 4.3, wAy * 4.3), nahFein);
  // Warmes Braungrau; vorstehende Stücke heller, Risse dunkel, in Vertiefungen etwas Reif
  float ton = clamp(bruch.a * 0.50 + korn.a * 0.30 + (grob.a - 0.5) * 0.55 + (fein.a - 0.5) * 0.70 + 0.05, 0.0, 1.0);
  vec3 felsF = mix(vec3(0.088, 0.086, 0.087), vec3(0.300, 0.268, 0.234), ton);
  felsF *= (0.70 + 0.30 * bruch.b) * (0.86 + 0.14 * korn.b);
  felsF = mix(felsF, vec3(0.60, 0.66, 0.70), smoothstep(0.52, 0.80, grob.b * 0.6 + (1.0 - korn.a) * 0.35 + nW.y * 0.3) * 0.38 * step(0.001, uFels));
  #ifdef EIS
    // Eis: außen hell und verschneit, in den Spalten tiefblau, dazu schräge Jahresschichten
    float tief = 1.0 - vLicht.y;
    float jahr = texture2D(uRauschen, vec2(vWeltOrt.y * 0.75 + dot(vWeltOrt.xz, vec2(0.16, -0.11)) + grob.a * 0.7, dot(vWeltOrt.xz, vec2(0.05, 0.04))) * uMass * 2.4).a;
    if (steil * nahFein > 0.0) korn = mix(GLATT, seit > 0.5 ? textureGrad(uFelsmuster, wB * 5.1, wBx * 5.1, wBy * 5.1) : textureGrad(uFelsmuster, wA * 5.1, wAx * 5.1, wAy * 5.1), nahFein);
    float reif = smoothstep(0.45, 0.75, grob.b * 0.55 + fein.a * 0.30 + (1.0 - korn.a) * 0.25 + max(nW.y, 0.0) * 0.4); // angewehter Reif
    vec3 eisF = mix(vec3(0.70, 0.82, 0.88), vec3(0.24, 0.50, 0.64), clamp(0.30 + tief * 1.0 + smoothstep(0.40, 0.62, jahr) * 0.40 - 0.2 + (0.5 - bruch.a) * 0.70 + (0.5 - korn.a) * 0.35, 0.0, 1.0));
    eisF = mix(eisF, vec3(0.05, 0.22, 0.36), smoothstep(0.45, 0.92, tief) * 0.85);
    eisF = mix(eisF, vec3(0.74, 0.84, 0.92), vLicht.x * 0.70); // in der Sonne eher weiß als blau
    eisF *= (0.60 + 0.40 * bruch.b) * (0.78 + 0.22 * korn.b);
    eisF = mix(eisF, schneeF, reif * 0.55 * (1.0 - tief));
    vec3 grund = mix(schneeF * 1.04, eisF, smoothstep(0.66, 0.42, nW.y + (fein.a - 0.5) * 0.35 - tief * 0.12));
  #else
    vec3 grund = schneeF;
  #endif
  fels *= 1.0 - treiben;
  diffuseColor.rgb *= mix(grund, felsF, fels);
  float schneeig = 1.0 - fels;
  vec2 k = (fein.rg - 0.5) * uKoernung * (1.0 - fels);
  #ifdef EIS
  vec2 kF = ((bruch.rg - 0.5) * 1.5 + (korn.rg - 0.5) * 0.7) * uKoernung * steil;
  #else
  vec2 kF = ((bruch.rg - 0.5) * 2.6 + (korn.rg - 0.5) * 1.7 + (fein.rg - 0.5) * 1.3) * uKoernung * fels;
  #endif
  vec3 kO = vec3(k.x * 0.90 - k.y * 0.43, 0.0, k.x * 0.43 + k.y * 0.90);
  vec3 kW = mix(vec3(kF.x, kF.y, 0.0), vec3(0.0, kF.y, kF.x), seit);
  nW = normalize(nW + kO + kW);
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
`;

/** Schnee glänzt im Gegenlicht zur Sonne hin */
const GLANZ = /* glsl */`
      vec3 zumAuge = normalize(cameraPosition - vWeltOrt);
      float spiegel = pow(saturate(dot(normalize(uSonne + zumAuge), nW)), 14.0);
      outgoingLight += uSonnenFarbe * uSonnenKraft * spiegel * vLicht.x * schneeig * (0.10 + 0.55 * smoothstep(0.55, 0.95, fein.a));`;

/** Schneestaub auf Jacke und Rucksack + heller Rand im Gegenlicht */
const FIGUR = /* glsl */`
  vec3 nW = inverseTransformDirection(normal, viewMatrix);
  float staub = texture2D(uRauschen, STAUBORT.xy * 0.9 + STAUBORT.z).a;
  staub = smoothstep(0.55, 1.05, nW.y * 0.8 + staub * 0.55) * uStaub * uFigurStaub;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.95), staub);
`;

/**
 * Rüstet ein Material mit Nebel und Oberfläche aus.
 * art: 'hang' | 'block' (Schnee und Fels am Weg, siehe oberflaeche.js) | 'schnee' (ferne Berge) | 'eis' | 'figur' | null
 * stueck: eigene Zusätze eines Materials (siehe src/figur/stoffe.js): { name, saum, staubOrt, uniforms, punktKopf, form, punkt, kopf, oberflaeche, lichtArt, licht, ende }
 */
export function mitAtmosphaere(material, { art = null, nebelMax = 1, mass = 0.1, fels = 0, koernung = 0.6, staub = 0.8, licht = false, blatt = null, festesLicht = null, stueck = null } = {}) {
  const eigene = {
    uNebelMax: { value: nebelMax }, uMass: { value: mass }, uFels: { value: fels },
    uKoernung: { value: koernung }, uStaub: { value: staub },
  };
  const felsLicht = art === 'block', nah = art === 'hang' || felsLicht;
  if (nah) Object.assign(eigene, L);
  if (blatt) Object.assign(eigene, { uBlockRichtung: { value: blatt.richtung }, uBlockTon: { value: blatt.ton }, uBlockKorn: { value: blatt.korn } });
  material.fog = false;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, eigene, stueck?.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWeltOrt; varying vec3 vLicht; ${stueck?.punktKopf ?? ''}
        ${licht ? 'attribute vec2 licht;' : ''}${felsLicht ? 'attribute float felsSonne; varying vec2 vBlockUv; varying mat3 vDreh;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${stueck?.form ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 weltO = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          weltO = instanceMatrix * weltO;
        #endif
        vWeltOrt = (modelMatrix * weltO).xyz;
        ${felsLicht ? `vBlockUv = uv; mat3 dm = mat3(instanceMatrix); // dreht die Richtungen aus dem Bild mit dem Felsen mit
          vDreh = mat3(dm[0] / dot(dm[0], dm[0]), dm[1] / dot(dm[1], dm[1]), dm[2] / dot(dm[2], dm[2])) * length(dm[0]);` : ''}
        vLicht = ${licht ? 'vec3(licht, 0.0)' : felsLicht ? 'vec3(felsSonne, 0.55 + 0.45 * smoothstep(-0.1, 0.5, position.y), position.y)' : 'vec3(1.0)'};
        ${stueck?.punkt ?? ''}`);
    const oberflaeche = (stueck?.oberflaeche ?? '') + (art === 'figur' ? FIGUR : felsLicht ? BLOCK : nah ? HANG : art ? SCHNEE : '');
    const rand = art === 'figur' ? /* glsl */`
      float saum = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += luftFarbe(normalize(vWeltOrt - cameraPosition)) * saum * ${(stueck?.saum ?? 0.28).toFixed(2)};` : '';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${art === 'eis' ? '#define EIS' : ''}
        ${felsLicht ? 'uniform highp sampler2D uHoehen; uniform vec4 uHoehenFeld; varying vec2 vBlockUv; varying mat3 vDreh; uniform sampler2D uBlockRichtung, uBlockTon; uniform float uBlockKorn;' : ''}
        varying vec3 vWeltOrt; varying vec3 vLicht;
        uniform vec2 uWindRichtung; uniform float uFigurSonne, uFigurStaub;
        #define STAUBORT ${stueck?.staubOrt ?? 'vWeltOrt'}
        uniform float uNebelMax, uMass, uFels, uKoernung, uStaub;
        ${LUFT}
        ${nah ? NAH_KOPF : ''}
        ${stueck?.kopf ?? ''}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${stueck?.lichtArt ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${oberflaeche}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float sonneDa = ${art === 'figur' ? (festesLicht ?? 'uFigurSonne') : 'vLicht.x'};
        ${art === 'eis' ? 'reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.52, 0.72, 0.84) * uSonnenKraft * 0.30; // Eis leuchtet in der Sonne von innen' : ''}
        reflectedLight.directDiffuse *= sonneDa;
        ${art && art !== 'figur' ? 'reflectedLight.indirectDiffuse *= 0.80 + 0.55 * max(dot(nW, normalize(vec3(uSonne.x + 0.35, 0.25, uSonne.z))), 0.0);' : ''}
        reflectedLight.indirectDiffuse *= vLicht.y;
        ${nah ? 'reflectedLight.indirectDiffuse *= mulde; reflectedLight.directDiffuse *= smoothstep(0.05, 0.55, mulde);' : ''}
        ${stueck?.licht ?? ''}`)
      .replace('#include <opaque_fragment>', `${rand}${nah ? NAH_GLANZ : art && art !== 'figur' ? GLANZ : ''}${stueck?.ende ?? ''}
        #include <opaque_fragment>
        gl_FragColor.rgb = mitNebel(gl_FragColor.rgb, vWeltOrt, cameraPosition, uNebelMax);`);
  };
  material.customProgramCacheKey = () => `funk-${art}-${licht}-${festesLicht}-${stueck?.name}`;
  return material;
}

export class Atmosphaere {
  constructor(szene) {
    U.uRauschen.value = rauschTextur();
    U.uFelsmuster.value = felsTextur();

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
          // schwere, ziehende Sturmwolken
          vec2 uv = r.xz / (max(r.y, 0.0) + 0.24) * 0.13;
          float a = texture2D(uRauschen, uv + uDrift * 0.004).b;
          float b = texture2D(uRauschen, uv * 2.3 - uDrift * 0.007 + 0.4).a;
          float w = smoothstep(0.30, 0.80, a * 0.65 + b * 0.45);
          float hoch = smoothstep(0.05, 0.30, r.y);
          // Die Sonne ist nur als heller, warmer Schein hinter dem Schneetreiben zu sehen
          float s = max(dot(r, uSonne), 0.0);
          float nah = pow(s, 14.0);
          float scheibe = smoothstep(0.985, 1.0, s) * 0.5 + pow(s, 700.0) * 0.9;
          float dicht = mix(1.0, 0.55, w);
          c = mix(c, uZenit * mix(0.62, 1.5, b * b), w * 0.80 * hoch * (1.0 - 0.75 * nah));
          c += uHorizont * (1.0 - w) * hoch * 0.16;
          c += uSonnenFarbe * uSonnenKraft * scheibe * dicht;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.himmel.renderOrder = 4; // zuletzt zeichnen: nur dort, wo noch nichts ist
    this.himmel.frustumCulled = false;
    szene.add(this.himmel);

    this.sonne = new THREE.DirectionalLight(FARBEN.sonne, 2);
    this.sonne.castShadow = true;
    this.sonne.shadow.mapSize.set(1024, 1024);
    const k = this.sonne.shadow.camera;
    k.left = k.bottom = -7; k.right = k.top = 7; k.near = 1; k.far = 60;
    this.sonne.shadow.bias = -0.0006;
    this.sonne.shadow.normalBias = 0.03;
    this.sonne.shadow.radius = 2;
    this.rundum = new THREE.HemisphereLight(FARBEN.schneeLicht, FARBEN.bodenLicht, 1.25);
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

    this.sonne.intensity = 4.2 * U.uSonnenKraft.value;
    U.uWindRichtung.value.set(wind.richtung.x, wind.richtung.z);
    this.sonne.castShadow = werte.schatten;
    // Schattenlicht wandert in festen Schritten mit, damit Schatten nicht flimmern
    const r = 0.25;
    this.sonne.target.position.set(Math.round(mitte.x / r) * r, Math.round(mitte.y / r) * r, Math.round(mitte.z / r) * r);
    this.sonne.position.copy(this.sonne.target.position).addScaledVector(sonnenRichtung, 30);
    this.himmel.position.copy(kamera.position);
  }
}
