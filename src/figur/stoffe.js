// Wie Maras Haut, Augen, Haare und Stoffe auf Licht reagieren.
// Farben zum Ändern stehen oben in FARBTON.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from '../welt/atmosphaere.js';

export const FARBTON = {
  iris: 0x5e5535, irisInnen: 0x6e5a34,   // haselnussbraun mit grünem Rand
  haar: 0x35271d, haarHell: 0x86643f, haarGlanz: 0xa08560,
  fell: 0x6f665c, fellHell: 0xd6cec2, fellGlanz: 0xa39a8c,   // Pelzrand der Kapuze
  brille: 0x8ba3ba,                                         // Spiegelung im Glas der Skibrille
};
/** 0 = draußen im Spiel, 1 = ruhiges Studiolicht (Ansicht „Mara ansehen“) */
export const uStudio = { value: 0 };

/** Wind an losen Haaren und am Fell, aus Maras Sicht: x/y = Richtung mal Stärke (rechts, vorn), z = Uhr */
export const uWehen = { value: new THREE.Vector3() };

const lader = new THREE.TextureLoader(), bilder = new Map(), offen = [];
/** Lädt ein Bild. Dasselbe Bild wird nur einmal geladen. */
export const bildDatei = (url, farbe = false) => {
  if (bilder.has(url)) return bilder.get(url);
  let t;
  offen.push(new Promise((gut, schlecht) => { t = lader.load(url, gut, undefined, () => schlecht(new Error(`Bild fehlt: ${url}`))); }));
  t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (farbe) t.colorSpace = THREE.SRGBColorSpace;
  bilder.set(url, t);
  return t;
};
/** Wartet, bis alle Bilder da sind */
export const bilderFertig = () => Promise.all(offen.splice(0));

/** Gemeinsame Helfer: Licht aus der Umgebung + feine Oberfläche aus einem Bild (rot/grün = Neigung, blau = Rauheit) */
const HELFER = /* glsl */`
  #define SCHNEELICHT 1.5 // draußen wirft der Schnee rundum Licht auf die Figur
  uniform float uStudio; varying float vHohl; varying vec2 vBild;
  vec3 umgebung(vec3 r) {
    if (uStudio < 0.5) return mix(luftFarbe(r), vec3(0.62, 0.70, 0.76), smoothstep(-0.02, -0.35, r.y) * 0.8); // Himmel, darunter Schnee am Boden
    float s1 = smoothstep(0.80, 0.93, dot(r, normalize(vec3(0.62, 0.62, 0.62)))), s2 = smoothstep(0.86, 0.97, dot(r, normalize(vec3(-0.85, 0.25, 0.45))));
    return mix(vec3(0.05, 0.055, 0.065), vec3(0.30, 0.33, 0.37), smoothstep(-0.6, 0.9, r.y)) + vec3(1.0, 0.95, 0.88) * s1 * 2.4 + vec3(0.75, 0.88, 1.0) * s2 * 0.9;
  }
  mat3 bildAchsen(vec3 n, vec2 uv) {
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
    vec3 a = cross(q1, n), b = cross(n, q0);
    vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
    float d = max(dot(T, T), dot(B, B)), m = d == 0.0 ? 0.0 : inversesqrt(d);
    return mat3(T * m, B * m, n);
  }
  vec3 ausBild(vec3 v) { v.xy = v.xy * 2.0 - 1.0; return vec3(v.xy, sqrt(max(0.0, 1.0 - dot(v.xy, v.xy)))); }
`;
const PUNKT = {
  punktKopf: 'attribute float _hohl; varying float vHohl; varying vec2 vBild;',
  punkt: 'vHohl = _hohl; vBild = uv;',
};

// ---------- Haut ----------
export function haut(ordner, bild = 'haut') {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  return mitAtmosphaere(m, { art: 'figur', staub: 0, stueck: {
    name: 'haut', saum: 0.05, uniforms: { uStudio, uHaut: { value: bildDatei(ordner + bild + '.webp', true) }, uFein: { value: bildDatei(ordner + bild + '-fein.webp') } }, ...PUNKT,
    kopf: `uniform sampler2D uHaut, uFein; vec3 hautGlatt; float keinHaar; ${HELFER}`,
    oberflaeche: /* glsl */`
      hautGlatt = normal;
      vec3 feinH = texture2D(uFein, vBild).rgb;
      mat3 achsen = bildAchsen(normal, vBild);
      normal = normalize(achsen * (ausBild(feinH) * vec3(1.0, 1.0, 1.0)));
      roughnessFactor = feinH.b; keinHaar = 1.0 - smoothstep(0.78, 0.94, feinH.b); // Kopfhaut unter den Haaren glänzt nicht
      diffuseColor.rgb = texture2D(uHaut, vBild).rgb;`,
    // Licht dringt etwas in die Haut ein: Rot läuft weicher in den Schatten als Blau
    lichtArt: /* glsl */`
      void RE_Direct_Haut(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial mt, inout ReflectedLight rl) {
        vec3 breit = vec3(0.20, 0.13, 0.10);
        vec3 nl = vec3(dot(mix(n, hautGlatt, 0.75), l.direction), dot(mix(n, hautGlatt, 0.35), l.direction), dot(n, l.direction));
        vec3 hell = saturate((nl + breit) / (1.0 + breit)); hell *= hell * (0.35 * breit + 0.0) + 1.0 - 0.35 * breit;
        rl.directDiffuse += hell * l.color * BRDF_Lambert(mt.diffuseContribution);
        float a = saturate(dot(n, l.direction));
        PhysicalMaterial weich = mt; weich.roughness = min(1.0, mt.roughness * 1.45);
        rl.directSpecular += a * l.color * (BRDF_GGX(l.direction, v, n, mt) * 0.70 + BRDF_GGX(l.direction, v, n, weich) * 0.60);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Haut`,
    licht: /* glsl */`
      vec3 hoehle = mix(vec3(0.40, 0.27, 0.21), vec3(1.0), vHohl); hoehle = mix(hoehle, vec3(1.0), vHohl);
      reflectedLight.indirectDiffuse *= hoehle; reflectedLight.directDiffuse *= mix(vec3(0.80, 0.70, 0.66), vec3(1.0), vHohl); reflectedLight.directSpecular *= vHohl * keinHaar;`,
    ende: /* glsl */`
      vec3 blickH = normalize(vViewPosition); float streif = pow(1.0 - saturate(dot(normal, blickH)), 5.0);
      vec3 rH = inverseTransformDirection(reflect(-blickH, normal), viewMatrix);
      outgoingLight += umgebung(rH) * (0.020 + 0.20 * streif) * (1.0 - material.roughness * 0.75) * vHohl * vHohl * keinHaar;`,
  } });
}

// ---------- Augen ----------
export function auge(ordner) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.35 });
  return mitAtmosphaere(m, { art: 'figur', staub: 0, stueck: {
    name: 'auge', saum: 0, uniforms: { uStudio, uAuge: { value: bildDatei(ordner + 'auge.webp') }, uIris: { value: new THREE.Color(FARBTON.iris) }, uIrisInnen: { value: new THREE.Color(FARBTON.irisInnen) }, uPupille: { value: 0.45 } }, ...PUNKT,
    kopf: `uniform sampler2D uAuge; uniform vec3 uIris, uIrisInnen; uniform float uPupille; vec3 hornhaut; float irisDa; ${HELFER}`,
    oberflaeche: /* glsl */`
      hornhaut = normal;
      const float R = 0.0978; // Irisrand im Bild
      vec2 m0 = vBild - 0.5; float r0 = length(m0) / R;
      // Blick bricht sich in der Hornhaut: die Iris liegt etwas tiefer
      mat3 achsen = bildAchsen(normal, vBild); vec3 bl = normalize(vViewPosition);
      vec2 schief = vec2(dot(bl, achsen[0]), dot(bl, achsen[1])) / max(0.35, dot(bl, normal));
      vec2 m1 = m0 - schief * R * 0.30 * smoothstep(1.05, 0.55, r0); float r1 = length(m1) / R;
      vec4 b = texture2D(uAuge, m1 / R * 0.25 + 0.5 - 0.0); // Fasern der Iris (Mitte des Bildes = Pupille)
      irisDa = smoothstep(1.04, 0.95, r1);
      vec3 weiss = mix(vec3(0.36, 0.33, 0.31), vec3(0.34, 0.18, 0.15), smoothstep(1.3, 2.8, r0) * 0.60);
      float faser = b.r; vec3 ir = mix(uIris * 0.65, uIris * 2.3, faser);
      ir = mix(ir, uIrisInnen * (0.7 + faser * 1.3), smoothstep(0.72, 0.42, r1 + (b.g - 0.5) * 0.22) * 0.85);
      ir *= mix(0.22, 1.0, smoothstep(1.0, 0.80, r1));              // dunkler Rand
      ir *= smoothstep(uPupille - 0.03, uPupille + 0.05, r1);        // Pupille
      diffuseColor.rgb = mix(weiss, ir, irisDa); roughnessFactor = 0.42;`,
    licht: /* glsl */`
      float zu = vHohl * vHohl; reflectedLight.indirectDiffuse *= zu; reflectedLight.directDiffuse *= 0.12 + 0.70 * zu;
      reflectedLight.directSpecular *= 0.0;`,
    ende: /* glsl */`
      vec3 bA = normalize(vViewPosition), rA = inverseTransformDirection(reflect(-bA, hornhaut), viewMatrix);
      float fA = 0.028 + 0.972 * pow(1.0 - saturate(dot(hornhaut, bA)), 5.0);
      outgoingLight += umgebung(rA) * fA * (1.0 + 1.2 * uStudio) * smoothstep(0.25, 0.8, zu);
      #if NUM_DIR_LIGHTS > 0
        vec3 hA = normalize(bA + directionalLights[0].direction);
        outgoingLight += directionalLights[0].color * sonneDa * pow(saturate(dot(hA, hornhaut)), 1400.0) * 1.6 * zu;
      #endif`,
  } });
}

// ---------- Zähne ----------
export function zaehne() {
  return mitAtmosphaere(new THREE.MeshStandardMaterial({ color: 0xd2c6b6, roughness: 0.30 }), { art: 'figur', staub: 0, stueck: { name: 'zaehne', saum: 0, ...PUNKT, kopf: 'varying float vHohl;', licht: 'float tief = 0.02 + 0.66 * vHohl * vHohl; reflectedLight.indirectDiffuse *= tief; reflectedLight.directDiffuse *= tief; reflectedLight.directSpecular *= tief;' } });
}

// ---------- Wimpern ----------
export function wimpern(ordner) {
  const m = new THREE.MeshLambertMaterial({ color: 0x120c09, alphaMap: bildDatei(ordner + 'wimpern.webp'), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  return mitAtmosphaere(m, { art: 'figur', staub: 0, stueck: { name: 'wimpern', saum: 0, ...PUNKT, kopf: 'varying float vHohl;', ende: 'outgoingLight *= 0.8; diffuseColor.a *= vHohl;' } });
}

// ---------- Haare: Glanz läuft quer zur Strähne ----------
export function haar(ordner, bild, { ton = FARBTON.haar, hell = FARBTON.haarHell, glanz = FARBTON.haarGlanz, staub = 0.25, lose = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, alphaToCoverage: true, vertexColors: true });
  return mitAtmosphaere(m, { art: 'figur', staub, stueck: {
    name: 'haar', saum: 0.04, staubOrt: 'vRuhe', uniforms: { uStudio, uWehen, uLose: { value: lose }, uHaar: { value: bildDatei(ordner + bild) }, uTon: { value: new THREE.Color(ton) }, uGlanz: { value: new THREE.Color(glanz) }, uHellTon: { value: new THREE.Color(hell) } }, ...PUNKT, punktKopf: PUNKT.punktKopf + 'varying vec3 vRuhe; uniform vec3 uWehen; uniform float uLose;', punkt: PUNKT.punkt + 'vRuhe = position;',
    // color.g = Weg von der Wurzel (0) zur Spitze (1)
    form: /* glsl */`
      float spitze = color.g * color.g * uLose, takt = uWehen.z * 7.0 + position.x * 60.0 + position.y * 24.0;
      transformed.xz += (uWehen.xy * (0.65 + 0.45 * sin(takt)) + length(uWehen.xy) * 0.35 * vec2(sin(takt * 1.7 + 1.0), cos(takt * 1.3))) * spitze;
      transformed.y += length(uWehen.xy) * 0.4 * (0.6 + sin(takt * 1.2)) * spitze;`,
    kopf: `uniform sampler2D uHaar; uniform vec3 uTon, uGlanz, uHellTon; varying vec3 vRuhe; vec3 straehne; float haarHell; ${HELFER}
      float glanzband(vec3 t, vec3 h, float e) { float d = dot(t, h); return smoothstep(-1.0, 0.0, d) * pow(sqrt(max(0.0, 1.0 - d * d)), e); }`,
    oberflaeche: /* glsl */`
      vec4 hB = texture2D(uHaar, vBild); haarHell = hB.r;
      // Kanten der Strähnen scharf halten, egal wie weit weg
      diffuseColor.a = saturate((hB.a - 0.42) / max(fwidth(hB.a), 0.0001) + 0.5);
      if (diffuseColor.a < 0.02) discard;
      mat3 achsen = bildAchsen(normal, vBild); straehne = normalize(achsen[1] + achsen[0] * (haarHell - 0.5) * 0.5);
      // einzelne helle Strähnen, zu den Spitzen hin mehr
      float hellAn = smoothstep(0.62, 0.95, haarHell + (vColor.r - 0.5) * 0.7);
      diffuseColor.rgb = mix(uTon * (0.25 + 1.5 * haarHell), uHellTon * haarHell, hellAn * 0.75) * vColor.r * 2.0;`,
    lichtArt: /* glsl */`
      void RE_Direct_Haar(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cc, const in PhysicalMaterial mt, inout ReflectedLight rl) {
        float nl = dot(n, l.direction), hell = saturate((nl + 0.35) / 1.35);
        rl.directDiffuse += hell * l.color * BRDF_Lambert(mt.diffuseContribution);
        vec3 h = normalize(l.direction + v); float an = saturate(nl * 2.5 + 0.35);
        vec3 t1 = normalize(straehne + n * (0.06 + (haarHell - 0.5) * 0.25)), t2 = normalize(straehne - n * (0.12 - (haarHell - 0.5) * 0.35));
        rl.directSpecular += l.color * an * (glanzband(t1, h, 130.0) * vec3(0.022) + glanzband(t2, h, 28.0) * uGlanz * 0.075) * (0.3 + haarHell);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Haar`,
    licht: 'reflectedLight.indirectDiffuse *= 0.25 + 0.75 * vHohl; reflectedLight.directDiffuse *= 0.4 + 0.6 * vHohl; reflectedLight.directSpecular *= vHohl;',
    ende: /* glsl */`
      vec3 bH = normalize(vViewPosition); vec3 rHaar = inverseTransformDirection(reflect(-bH, normalize(cross(cross(straehne, bH), straehne) + normal * 0.5)), viewMatrix);
      outgoingLight += umgebung(rHaar) * mix(uTon * 0.12, uGlanz * 0.085, haarHell) * vHohl;`,
  } });
}

// ---------- Stoffe: Farbe, Falten und Nähte kommen aus zwei Bildern (…-farbe.webp, …-fein.webp) ----------
export function stoff(ordner, { bild, staub = 0.7, flaum = 0.4, glanz = 0.1, rippen = 0, rau = 0.85, seiten = THREE.FrontSide }) {
  const m = new THREE.MeshStandardMaterial({ roughness: rau, side: seiten });
  return mitAtmosphaere(m, { art: 'figur', staub, stueck: {
    name: 'stoff', saum: 0.16, staubOrt: 'vRuhe', uniforms: { uStudio, uFarbe: { value: bildDatei(`${ordner}${bild}-farbe.webp`, true) }, uFein: { value: bildDatei(`${ordner}${bild}-fein.webp`) }, uFlaum: { value: flaum }, uGlanz: { value: glanz }, uRippen: { value: rippen } }, ...PUNKT, punktKopf: PUNKT.punktKopf + 'varying vec3 vRuhe;', punkt: PUNKT.punkt + 'vRuhe = position;',
    kopf: `uniform sampler2D uFarbe, uFein; uniform float uFlaum, uGlanz, uRippen; varying vec3 vRuhe; float falte; ${HELFER}`,
    oberflaeche: /* glsl */`
      vec3 fS = texture2D(uFein, vBild).rgb;  // rot/grün = Neigung, blau = Schatten in Falten
      vec3 glattN = normal;
      normal = normalize(bildAchsen(normal, vBild) * ausBild(fS)); falte = fS.b;
      diffuseColor.rgb = texture2D(uFarbe, vBild).rgb;
      // feines Gewebe, nur aus der Nähe
      vec2 fad = vec2(atan(vRuhe.x, vRuhe.z) * 95.0, vRuhe.y * 420.0); float nah = 1.0 - smoothstep(0.15, 0.45, length(fwidth(vRuhe)) * 420.0);
      float faden = 0.5 + 0.5 * sin(fad.x * 6.2832) * mix(sin(fad.y * 6.2832), 1.0, uRippen);
      diffuseColor.rgb *= 1.0 - nah * 0.22 * faden;`,
    licht: 'reflectedLight.indirectDiffuse *= (0.20 + 0.80 * vHohl) * falte * mix(SCHNEELICHT, 1.0, uStudio); reflectedLight.directDiffuse *= (0.45 + 0.55 * vHohl) * (0.4 + 0.6 * falte); reflectedLight.directSpecular *= falte * (0.06 + uGlanz);',
    ende: /* glsl */`
      vec3 bS = normalize(vViewPosition); float strS = 1.0 - saturate(dot(normal, bS));
      outgoingLight += umgebung(inverseTransformDirection(normal, viewMatrix)) * diffuseColor.rgb * pow(strS, 2.5) * uFlaum * vHohl;
      outgoingLight += umgebung(inverseTransformDirection(reflect(-bS, normal), viewMatrix)) * uGlanz * (0.03 + 0.4 * pow(strS, 5.0)) * vHohl * falte;`,
  } });
}

// ---------- Glas der Skibrille: dunkel, spiegelt Himmel und Schnee ----------
export function glas() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.12 });
  return mitAtmosphaere(m, { art: 'figur', staub: 0.12, stueck: {
    name: 'glas', saum: 0, uniforms: { uStudio, uSpiegel: { value: new THREE.Color(FARBTON.brille) } },
    punktKopf: PUNKT.punktKopf + 'varying vec3 vRuhe;', punkt: PUNKT.punkt + 'vRuhe = position;',
    kopf: `uniform vec3 uSpiegel; varying vec3 vRuhe; ${HELFER}
      float korn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 a = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453); return mix(mix(a.x, a.y, f.x), mix(a.z, a.w, f.x), f.y); }`,
    ende: /* glsl */`
      vec3 bG = normalize(vViewPosition); float strG = pow(1.0 - saturate(dot(normal, bG)), 4.0);
      vec3 spG = umgebung(inverseTransformDirection(reflect(-bG, normal), viewMatrix));
      outgoingLight += spG * mix(uSpiegel * 0.26, vec3(0.55, 0.60, 0.75), strG);
      // Reif am Rand und einzelne Flocken auf dem Glas
      float reifG = korn2(vRuhe.xy * 260.0) * 0.6 + korn2(vRuhe.xy * 900.0) * 0.4;
      reifG = smoothstep(0.55, 0.95, reifG + 0.55 * (1.0 - smoothstep(0.0, 0.16, vHohl)) - 0.20) * 0.55 + smoothstep(0.80, 0.86, korn2(vRuhe.xy * 420.0 + 31.0) * korn2(vRuhe.xy * 90.0)) * 0.6;
      outgoingLight = mix(outgoingLight, vec3(0.55, 0.59, 0.64) * (0.35 + 0.65 * max(0.0, normal.y * 0.4 + 0.6)), reifG);`,
  } });
}

// ---------- Leder, Gummi, Metall, Gurte: Farbe je Punkt, Deckkraft-Wert = Glanz (0 matt … 0.95 Metall, 1 = blanker Stahl) ----------
export function teile({ staub = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  return mitAtmosphaere(m, { art: 'figur', staub, stueck: {
    name: 'teile', saum: 0.08, staubOrt: 'vRuhe', uniforms: { uStudio }, ...PUNKT,
    punktKopf: PUNKT.punktKopf + 'varying float vGlanz; varying vec3 vRuhe;', punkt: PUNKT.punkt + 'vGlanz = color.a; vRuhe = position;',
    kopf: `varying float vGlanz; varying vec3 vRuhe; ${HELFER}
      float korn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 a = vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec3(1.0, 57.0, 113.0));
        vec4 u = fract(sin(a) * 43758.5453), o = fract(sin(a + 113.0) * 43758.5453); u = mix(u, o, f.z); vec2 v = mix(u.xy, u.zw, f.y); return mix(v.x, v.y, f.x); }`,
    oberflaeche: /* glsl */`
      diffuseColor.rgb = vColor.rgb; diffuseColor.a = 1.0;
      float kT = korn3(vRuhe * 900.0), kG = korn3(vRuhe * 140.0); float nahT = 1.0 - smoothstep(0.3, 1.2, length(fwidth(vRuhe)) * 900.0);
      float blank = smoothstep(0.965, 0.995, vGlanz); kG = mix(kG, 0.70 + 0.10 * (korn3(vRuhe * vec3(60.0, 1400.0, 60.0)) - 0.5), blank); kT = mix(kT, 0.5, blank); // blanker Stahl: nur feine Schleifspuren
      diffuseColor.rgb *= 0.82 + 0.26 * kG + (kT - 0.5) * 0.25 * nahT;
      roughnessFactor = clamp(mix(0.92, 0.22, vGlanz) + (kG - 0.5) * 0.25, 0.12, 1.0); roughnessFactor = mix(roughnessFactor, 0.17, blank); metalnessFactor = smoothstep(0.75, 0.95, vGlanz);`,
    licht: 'reflectedLight.indirectDiffuse *= (0.15 + 0.85 * vHohl) * mix(SCHNEELICHT, 1.0, uStudio); reflectedLight.directDiffuse *= 0.35 + 0.65 * vHohl; reflectedLight.directSpecular *= vHohl;',
    ende: /* glsl */`
      vec3 bT = normalize(vViewPosition); float strT = pow(1.0 - saturate(dot(normal, bT)), 5.0);
      vec3 rT = inverseTransformDirection(reflect(-bT, normal), viewMatrix);
      vec3 umT = umgebung(rT);
      if (blank > 0.0) { // harte Helligkeitskanten machen Metall erst glänzend: heller Streifen am Horizont, dunkel darüber und darunter
        float streif = smoothstep(-0.10, 0.02, rT.y) * smoothstep(0.42, 0.24, rT.y);
        umT = mix(umT, mix(umT * 0.45, vec3(1.35, 1.38, 1.42) * mix(0.8, 1.0, uStudio), streif), blank * 0.85);
      }
      outgoingLight += umT * mix(vec3(0.04 + 0.5 * strT) * vGlanz, diffuseColor.rgb, metalnessFactor) * vHohl;`,
  } });
}
