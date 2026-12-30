// Himmel, Sonne, Nebel und Licht. Bestimmt die Farbstimmung des ganzen Spiels.
// Jede Oberfläche läuft durch mitAtmosphaere(), damit Nebel und Licht überall gleich sind.
import * as THREE from '../../lib/three.module.js';
import { rauschTextur, mische } from './rauschen.js';
import { L, NAH_KOPF, NAH_GLANZ, HANG, BLOCK, BERG, EIS, EISBLOCK } from './oberflaeche.js';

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
  uDrift: { value: new THREE.Vector2() },
  uWindRichtung: { value: new THREE.Vector2(1, 0) },
  uFeinBis: { value: 1e6 },    // Grafikstufe: so weit weg haben Fels und Eis feine Körnung
  uFigurSonne: { value: 1 },
  uFigurStaub: { value: 1 },   // Schnee auf Maras Kleidung: 0 = keiner
  uHoehen: { value: null }, uHoehenFeld: { value: new THREE.Vector4() }, uUltra: { value: 0 }, // Schneehöhe am Weg, für den Fuß der Felsen
};

/** Gemeinsamer Baustein: Farbe der Luft in eine Richtung + Nebel */
export const LUFT = /* glsl */`
  uniform float uFeinBis, uZeit, uSicht, uSonnenKraft, uSturm, uWolkenHoehe;
  uniform vec3 uHorizont, uZenit, uTiefe, uSonnenFarbe, uSonne;
  uniform vec2 uDrift;
  uniform sampler2D uRauschen;
  vec3 luftFarbe(vec3 r) {
    vec3 c = mix(uHorizont, uZenit, smoothstep(-0.02, 0.46, r.y));
    c = mix(c, uTiefe, smoothstep(0.02, -0.45, r.y));
    float s = max(dot(r, uSonne), 0.0);
    float s4 = s * s * s * s; float s16 = s4 * s4 * s4 * s4;
    c += uSonnenFarbe * uSonnenKraft * (s4 * s4 * 0.16 + s16 * 0.30 + s16 * s16 * s16 * s16 * 0.65);
    return c;
  }
  // Schneeschleier, die weit draußen durchs Tal ziehen: 0 = frei, 1 = dicht
  float schleier(vec3 r) {
    if (r.y > 0.42) return 0.0;
    vec2 uv = vec2(atan(r.x, -r.z) * 0.15915494, r.y * 0.85);
    float a = textureLod(uRauschen, uv * vec2(3.0, 1.0) + vec2(-uZeit * 0.011, uZeit * 0.004), 0.0).b;
    float b = textureLod(uRauschen, uv * vec2(9.0, 1.7) + vec2(-uZeit * 0.040, uZeit * 0.012 + 0.4) + r.y * vec2(0.9, 0.0), 0.0).a;
    return smoothstep(0.40, 0.90, a * 0.70 + b * 0.42) * uSturm * (1.0 - smoothstep(0.10, 0.42, r.y));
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
    farbe = mix(farbe, luftFarbe(r / d), 1.0 - exp(-pow(d / (uSicht * 3.0), 1.2)));
    return mix(farbe, luftFarbe(r / d) * 1.05, schleier(r / d) * smoothstep(80.0, 400.0, d) * 0.6);
  }
  vec3 mitNebel(vec3 farbe, vec3 ort, vec3 auge, float hoechstens) {
    vec3 r = ort - auge; float d = length(r); r /= d;
    float n = min(1.0 - exp(-pow(d / uSicht, 1.25)), hoechstens);
    if (d > 70.0) n += (1.0 - n) * schleier(r) * smoothstep(70.0, 420.0, d) * 0.62;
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

/** Schneestaub auf Jacke und Rucksack + heller Rand im Gegenlicht */
const FIGUR = /* glsl */`
  vec3 nW = inverseTransformDirection(normal, viewMatrix);
  float staub = texture2D(uRauschen, STAUBORT.xy * 0.9 + STAUBORT.z).a;
  staub = smoothstep(0.55, 1.05, nW.y * 0.8 + staub * 0.55) * uStaub * uFigurStaub;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.95), staub);
`;

/**
 * Rüstet ein Material mit Nebel und Oberfläche aus.
 * art: 'hang' | 'block' (Schnee und Fels am Weg) | 'berg' (ferne Berge) | 'eis' | 'eisfall' | 'eisblock' | 'figur' | null; siehe oberflaeche.js
 * ultra: die aufwendigere Oberfläche der Grafikstufe „Ultra“ (in oberflaeche.js mit #ifdef ULTRA)
 * stueck: eigene Zusätze eines Materials (siehe src/figur/stoffe.js): { name, saum, staubOrt, uniforms, punktKopf, form, punkt, kopf, oberflaeche, lichtArt, licht, ende }
 */
export function mitAtmosphaere(material, { art = null, nebelMax = 1, mass = 0.1, staub = 0.8, licht = false, blatt = null, festesLicht = null, stueck = null, ultra = false } = {}) {
  const eigene = {
    uNebelMax: { value: nebelMax }, uMass: { value: mass }, uStaub: { value: staub },
  };
  const felsLicht = art === 'block', berg = art === 'berg', eisblock = art === 'eisblock', eis = eisblock || art === 'eis' || art === 'eisfall', bilder = felsLicht || eisblock, nah = art === 'hang' || bilder || berg || eis;
  if (nah) Object.assign(eigene, L);
  if (blatt) Object.assign(eigene, { uBlockRichtung: { value: blatt.richtung }, uBlockTon: { value: blatt.ton }, uBlockKorn: { value: blatt.korn } });
  material.fog = false;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, eigene, stueck?.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWeltOrt; varying vec3 vLicht; ${stueck?.punktKopf ?? ''}
        ${licht ? 'attribute vec3 licht;' : ''}${felsLicht ? 'attribute float felsSonne; uniform highp sampler2D uHoehen; uniform vec4 uHoehenFeld;' : ''}${eisblock ? 'attribute vec4 eisLicht; varying float vBlockTon, vBlockTonHell;' : ''}${bilder || berg || eis ? 'varying vec2 vBlockUv; varying mat3 vDreh;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${stueck?.form ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 weltO = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          weltO = instanceMatrix * weltO;
        #endif
        vWeltOrt = (modelMatrix * weltO).xyz;
        ${felsLicht && ultra ? `if (position.y < -1.3) { // unterster Rand: reicht am Hang bis in den Schnee hinunter
          vec2 hu = (vWeltOrt.xz - uHoehenFeld.xy) * uHoehenFeld.zw;
          float unten = textureLod(uHoehen, hu, 0.0).r - 0.3;
          if (abs(hu.x - 0.5) < 0.5 && abs(hu.y - 0.5) < 0.5 && vWeltOrt.y > unten) {
            vWeltOrt.y = max(unten, vWeltOrt.y - length(instanceMatrix[0].xyz) * 1.3);
            mvPosition = viewMatrix * vec4(vWeltOrt, 1.0); gl_Position = projectionMatrix * mvPosition;
          }
        }` : ''}
        ${art === 'eisfall' ? 'vBlockUv = uv;' : ''}${bilder ? `vBlockUv = uv; mat3 dm = mat3(instanceMatrix); // dreht die Richtungen aus dem Bild mit dem Felsen mit
          vDreh = mat3(dm[0] / dot(dm[0], dm[0]), dm[1] / dot(dm[1], dm[1]), dm[2] / dot(dm[2], dm[2])) * length(dm[0]);` : ''}
        ${berg ? `vBlockUv = uv; mat3 dm = mat3(modelMatrix);
          #ifdef USE_INSTANCING
            dm = dm * mat3(instanceMatrix);
          #endif
          vDreh = mat3(dm[0] / dot(dm[0], dm[0]), dm[1] / dot(dm[1], dm[1]), dm[2] / dot(dm[2], dm[2])) * length(dm[0]);` : ''}
        ${eisblock ? 'vBlockTon = eisLicht.w; vBlockTonHell = eisLicht.z;' : ''}
        vLicht = ${eisblock ? 'vec3(mix(eisLicht.y, eisLicht.x, smoothstep(-0.6, 0.8, position.y)), mix(0.30, 1.0, smoothstep(-0.9, 0.65, position.y)), position.y)' : licht ? 'licht' : felsLicht ? 'vec3(felsSonne, 0.55 + 0.45 * smoothstep(-0.1, 0.5, position.y), position.y)' : 'vec3(1.0)'};
        ${stueck?.punkt ?? ''}`);
    const oberflaeche = (stueck?.oberflaeche ?? '') + (art === 'figur' ? FIGUR : felsLicht ? BLOCK : eisblock ? EISBLOCK : eis ? EIS : berg ? BERG : nah ? HANG : '');
    const rand = art === 'figur' ? /* glsl */`
      float saum = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += luftFarbe(normalize(vWeltOrt - cameraPosition)) * saum * ${(stueck?.saum ?? 0.28).toFixed(2)};` : '';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${eis ? '#define EIS' : ''}${ultra ? '#define ULTRA' : ''}
        ${art === 'hang' ? '#define TREIBEN' : ''}
        ${art === 'eisfall' ? '#define FALL' : ''}
        ${felsLicht ? 'uniform highp sampler2D uHoehen; uniform vec4 uHoehenFeld;' : ''}${eisblock ? 'varying float vBlockTon, vBlockTonHell;' : art === 'eisfall' ? 'varying vec2 vBlockUv;' : ''}
        ${bilder ? 'varying vec2 vBlockUv; varying mat3 vDreh; uniform sampler2D uBlockRichtung, uBlockTon; uniform float uBlockKorn;' : ''}
        ${berg ? 'varying vec2 vBlockUv; varying mat3 vDreh; uniform sampler2D uBerge;' : ''}
        varying vec3 vWeltOrt; varying vec3 vLicht;
        uniform vec2 uWindRichtung; uniform float uFigurSonne, uFigurStaub;
        #define STAUBORT ${stueck?.staubOrt ?? 'vWeltOrt'}
        uniform float uNebelMax, uMass, uStaub;
        ${LUFT}
        ${nah ? NAH_KOPF : ''}
        ${stueck?.kopf ?? ''}`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${stueck?.lichtArt ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${oberflaeche}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float sonneDa = ${art === 'figur' ? (festesLicht ?? 'uFigurSonne') : 'vLicht.x'};
        ${eis ? 'reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.52, 0.72, 0.84) * uSonnenKraft * 0.45 * eisig; // Eis leuchtet in der Sonne von innen' : ''}
        reflectedLight.directDiffuse *= sonneDa;
        ${art && art !== 'figur' ? 'reflectedLight.indirectDiffuse *= 0.80 + 0.55 * max(dot(nW, normalize(vec3(uSonne.x + 0.35, 0.25, uSonne.z))), 0.0);' : ''}
        reflectedLight.indirectDiffuse *= vLicht.y;
        ${nah ? 'reflectedLight.indirectDiffuse *= mulde * (1.0 + 0.45 * blank); reflectedLight.directDiffuse *= smoothstep(0.05, 0.55, mulde);' : ''}
        ${stueck?.licht ?? ''}`)
      .replace('#include <opaque_fragment>', `${rand}${nah ? NAH_GLANZ : ''}${stueck?.ende ?? ''}
        #include <opaque_fragment>
        gl_FragColor.rgb = mitNebel(gl_FragColor.rgb, vWeltOrt, cameraPosition, uNebelMax);`);
  };
  material.customProgramCacheKey = () => `funk-${art}-${licht}-${festesLicht}-${stueck?.name}-${ultra}`;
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
          // Schwere, ziehende Sturmwolken in zwei Schichten; zur Sonne hin mit hellen Rändern
          vec2 uv = r.xz / (max(r.y, 0.0) + 0.24) * 0.13, zurSonne = normalize(uSonne.xz) * 0.05;
          vec4 g1 = texture2D(uRauschen, uv + uDrift * 0.0035); uv += (g1.rg - 0.5) * 0.02;
          float a = g1.b, a2 = texture2D(uRauschen, uv + zurSonne + uDrift * 0.0035).b;
          float b = texture2D(uRauschen, uv * 1.6 + uDrift * 0.0062 + 0.4).b, f = texture2D(uRauschen, uv * vec2(5.1, 6.3) + uDrift * 0.011).a;
          float dichte = a * 0.60 + b * 0.40 + (f - 0.5) * 0.14;
          float w = smoothstep(0.28, 0.78, dichte);
          float saum = clamp((a - a2) * 1.7 + 0.45 + (f - 0.5) * 0.25, 0.0, 1.0);
          float hoch = smoothstep(0.04, 0.26, r.y);
          // Die Sonne ist nur als heller, warmer Schein hinter dem Schneetreiben zu sehen
          float s = max(dot(r, uSonne), 0.0);
          float nah = pow(s, 14.0);
          float scheibe = smoothstep(0.985, 1.0, s) * 0.5 + pow(s, 700.0) * 0.9;
          float dicht = mix(1.0, 0.55, w);
          vec3 wolke = uZenit * mix(0.50, 1.35, saum * 0.6 + b * b * 0.5) + uSonnenFarbe * uSonnenKraft * pow(s, 4.0) * saum * (1.0 - w * 0.6) * 0.22;
          c = mix(c, wolke, w * 0.86 * hoch * (1.0 - 0.75 * nah));
          c += uHorizont * (1.0 - w) * hoch * 0.16;
          c += uSonnenFarbe * uSonnenKraft * scheibe * dicht;
          c = mix(c, luftFarbe(r) * 1.04, schleier(r) * 0.75);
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
