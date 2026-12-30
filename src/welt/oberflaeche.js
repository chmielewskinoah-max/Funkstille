// Schnee und Fels am Weg aus der Nähe: Bilder laden und das Aussehen beschreiben.
// Die Bilder und die Form der Felsen entstehen mit werkzeuge/landschaft/ (selbst gemacht, keine fremden Vorlagen).
import * as THREE from '../../lib/three.module.js';

const ORDNER = 'landschaft/';

export const L = {
  uSchnee: { value: null },        // R, G = Neigung, B = Körner (Glitzern), A = Höhe
  uFelswand: { value: null },      // R, G = Neigung, B = Vertiefungen (dunkel), A = Höhe
  uEisfall: { value: null },       // gefrorener Wasserfall, aufgebaut wie uFelswand
  uBerge: { value: null },         // ferne Berge, je Berg ein Viertel: R, G = Richtung, B = Schnee, A = Vertiefungen (dunkel)
};

const ladeBild = async (name) => { const b = new Image(); b.src = ORDNER + name; await b.decode(); return b; };
const einstellen = (t, kachel) => {
  t.wrapS = t.wrapT = kachel ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.generateMipmaps = true; t.flipY = false; t.needsUpdate = true;
  return t;
};
/** Bild mit vier Werten: oben stehen drei davon, darunter der vierte */
async function kachel(name, wiederholen = true) {
  const b = await ladeBild(name), n = b.width, flaeche = document.createElement('canvas');
  flaeche.width = n; flaeche.height = 2 * n;
  const stift = flaeche.getContext('2d', { willReadFrequently: true });
  stift.drawImage(b, 0, 0);
  const oben = stift.getImageData(0, 0, n, n).data, unten = stift.getImageData(0, n, n, n).data;
  for (let i = 0; i < oben.length; i += 4) oben[i + 3] = unten[i];
  return einstellen(new THREE.DataTexture(new Uint8Array(oben.buffer), n, n, THREE.RGBAFormat), wiederholen);
}

/** Die fernen Berge: je Berg ein feines und ein grobes Gitter in Metern, hoehe = so hoch ist er */
async function ladeBerge() {
  const [daten, bild] = await Promise.all([fetch(ORDNER + 'berge.bin').then((a) => a.arrayBuffer()), kachel('berge.webp', false)]);
  L.uBerge.value = bild;
  const anzahl = new Uint32Array(daten, 0, 1)[0]; let ort = 4 + anzahl * 36;
  return Array.from({ length: anzahl }, (_, i) => {
    const zahl = new Uint32Array(daten, 4 + i * 36, 4), [x, z, breite, tiefe, hoehe] = new Float32Array(daten, 20 + i * 36, 5);
    const netz = (punkte, dreiecke) => {
      const roh = new Uint16Array(daten, ort, punkte * 4), o = new Float32Array(punkte * 3), uv = new Float32Array(punkte * 2), geo = new THREE.BufferGeometry(); ort += punkte * 8;
      const ecken = new Uint16Array(daten, ort, dreiecke * 3); ort += (dreiecke * 6 + 3) & ~3;
      for (let k = 0; k < punkte; k++) {
        const px = roh[k * 4] / 65535 * (breite + 100) - 50, pz = roh[k * 4 + 2] / 65535 * (tiefe + 100) - 50;
        o[k * 3] = x + px; o[k * 3 + 1] = roh[k * 4 + 1] / 65535 * 1200 - 400; o[k * 3 + 2] = z + pz;
        const rand = 2 / 1024; uv[k * 2] = (i % 2 + Math.min(1 - rand, Math.max(rand, px / breite))) / 2; uv[k * 2 + 1] = (Math.floor(i / 2) + Math.min(1 - rand, Math.max(rand, pz / tiefe))) / 2;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(o, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(ecken, 1));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(punkte * 4).map((_, k) => (k % 4 === 1 ? 127 : 0)), 4, true)); // die richtige Richtung steckt im Bild
      return geo;
    };
    const fein = netz(zahl[0], zahl[1]), grob = netz(zahl[2], zahl[3]);
    return { fein, grob, hoehe };
  });
}

/** Felsen oder Eisblöcke: Formen aus <name>.bin, ihre Oberfläche in zwei Blättern (große und kleine) */
async function ladeFormen(name, korn) {
  const blatt = async (groesse, k) => { const [r, t] = await Promise.all([ladeBild(`${name}-${groesse}-richtung.webp`), ladeBild(`${name}-${groesse}-ton.webp`)]); return { richtung: einstellen(new THREE.Texture(r)), ton: einstellen(new THREE.Texture(t)), korn: k }; };
  const [daten, ...blaetter] = await Promise.all([fetch(`${ORDNER}${name}.bin`).then((a) => a.arrayBuffer()), blatt('gross', korn[0]), blatt('klein', korn[1])]);
  const anzahl = new Uint32Array(daten, 0, 1)[0], kopf = new Uint32Array(daten, 4, anzahl * 3), auf4 = (n) => (n + 3) & ~3;
  let ort = 4 + anzahl * 12;
  const formen = Array.from({ length: anzahl }, (_, i) => {
    const [punkte, dreiecke, nr] = kopf.subarray(i * 3), geo = new THREE.BufferGeometry();
    const nimm = (Art, n) => { const a = new Art(daten, ort, n); ort += auf4(a.byteLength); return a; };
    const o = nimm(Int16Array, punkte * 4), r = nimm(Int8Array, punkte * 4), uv = nimm(Uint16Array, punkte * 2), ecken = nimm(Uint16Array, dreiecke * 3);
    // Der unterste Rand reicht tief in den Schnee, damit am steilen Hang keine Lücke bleibt
    geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: punkte * 3 }, (_, k) => { const w = o[Math.floor(k / 3) * 4 + k % 3] / 16000; return k % 3 === 1 && w < -0.86 ? -1.4 : w; }), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(r, 4, true));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    geo.setIndex(new THREE.BufferAttribute(ecken, 1));
    return { geo, blatt: nr };
  });
  return { formen, blaetter };
}

/** Lädt alles für die Landschaft: { felsen, eis: je { formen: [{ geo, blatt }], blaetter }, berge } */
export async function ladeLandschaft() {
  const [berge, felsen, eis, schnee, wand, eisfall] = await Promise.all([ladeBerge(), ladeFormen('felsen', [0.24, 0.55]), ladeFormen('eis', [0.2, 0.2]), kachel('schnee.webp'), kachel('fels.webp'), kachel('eisfall.webp')]);
  L.uSchnee.value = schnee; L.uFelswand.value = wand; L.uEisfall.value = eisfall;
  return { berge, felsen, eis };
}

// ---------- Gemeinsame Bausteine ----------
export const NAH_KOPF = /* glsl */`
  uniform sampler2D uSchnee, uFelswand, uEisfall;
  const vec2 WIND_U = vec2(0.90, 0.436), WIND_V = vec2(-0.436, 0.90); // Rippeln laufen mit dem Wind
  vec3 schneeFarbe(float hoch, float oben) { return mix(vec3(0.68, 0.81, 0.92), vec3(0.86, 0.94, 1.0), smoothstep(0.25, 0.95, oben)) * (0.91 + 0.13 * hoch); }
  uniform float uUltra; // 1 = Grafikstufe „Ultra“
  // Warmer, dunkler Fels: helle Bruchkanten, dunkle Fugen, rostige und graue Stellen
  vec3 felsFarbe(float ton, float rost, float tief) {
    vec3 c = mix(mix(vec3(0.085, 0.080, 0.078), vec3(0.112, 0.106, 0.103), uUltra), mix(vec3(0.405, 0.385, 0.362), vec3(0.430, 0.408, 0.384), uUltra), ton);
    c = mix(c, c * vec3(1.15, 0.99, 0.80), smoothstep(0.52, 0.80, rost) * 0.6);
    c = mix(c, vec3(dot(c, vec3(0.4))) * vec3(0.95, 1.0, 1.06), smoothstep(0.50, 0.25, rost) * 0.7);
    return c * (0.28 + 0.72 * tief);
  }
  // Eis: außen fast weiß, nach innen und in Spalten immer blauer
  vec3 eisFarbe(float tief) {
    vec3 c = mix(vec3(0.66, 0.78, 0.84), vec3(0.27, 0.49, 0.61), smoothstep(0.0, 0.55, tief));
    return mix(c, vec3(0.045, 0.19, 0.31), smoothstep(0.45, 1.0, tief));
  }
  float glitzern = 0.0, mulde = 1.0, eisig = 0.0, blank = 0.0;
  // Dicke einer Schicht (Schnee auf Fels): biegt das Licht an ihrer Kante, als wäre sie wirklich so hoch
  vec3 mitKante(vec3 n, float hoehe) {
    vec3 px = dFdx(vWeltOrt), py = dFdy(vWeltOrt), a = cross(py, n), b = cross(n, px); float d = dot(px, a);
    vec3 g = sign(d) * (dFdx(hoehe) * a + dFdy(hoehe) * b); float l = length(g), m = max(abs(d), 1e-9);
    return normalize(n - g / m * min(1.0, 0.8 * m / max(l, 1e-9)));
  }
`;
const NAH_ANFANG = /* glsl */`
  vec3 nW = inverseTransformDirection(normal, viewMatrix);
  vec2 oW = vec2(dot(vWeltOrt.xz, WIND_U), dot(vWeltOrt.xz, WIND_V));
  vec4 grob = texture2D(uRauschen, (vWeltOrt.xz + vWeltOrt.y * vec2(0.6, 0.45)) * 0.0245 + 0.3);
  vec4 fleck = texture2D(uRauschen, (vWeltOrt.xz + vWeltOrt.y * vec2(0.35, 0.8)) * 0.21);
  // Bodentreiben: Schnee zieht in schmalen, sich windenden Bahnen über den Boden
  float treiben = 0.0;
  if (vViewPosition.z < 90.0) {
    vec2 quer = vec2(-uWindRichtung.y, uWindRichtung.x), mitWind = vec2(dot(vWeltOrt.xz, uWindRichtung), dot(vWeltOrt.xz, quer));
    float lauf = dot(uDrift, uWindRichtung); mitWind.y += (grob.a - 0.5) * 2.0;
    float b1 = texture2D(uRauschen, mitWind * vec2(0.030, 0.17) - vec2(lauf * 0.021, 0.0)).a, b2 = texture2D(uRauschen, mitWind * vec2(0.085, 0.62) - vec2(lauf * 0.066, 0.3)).a;
    treiben = smoothstep(0.42, 1.0, b1 * 0.70 + b2 * 0.36) * smoothstep(0.10, 0.80, uSturm) * smoothstep(90.0, 25.0, vViewPosition.z) * smoothstep(0.62, 0.90, nW.y);
  }
`;
const NAH_ENDE = /* glsl */`
  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
`;

/** Der Hang: Schnee, wo es flach ist, Felswand, wo es steil wird */
export const HANG = NAH_ANFANG + /* glsl */`
  float seit = smoothstep(0.42, 0.58, abs(nW.x) / (abs(nW.x) + abs(nW.z) + 0.001));
  vec4 wand = vec4(0.5, 0.5, 1.0, 0.5), bau = wand;
  float steil = 1.0 - smoothstep(0.72, 0.88, nW.y);
  if (steil > 0.0) {
    vec2 wA = vWeltOrt.xy, wB = vWeltOrt.zy + 3.7;
    vec2 wAx = dFdx(wA), wAy = dFdy(wA), wBx = dFdx(wB), wBy = dFdy(wB);
    const float f1 = 0.082, f2 = 0.31;
    if (seit < 1.0) { bau = textureGrad(uFelswand, wA * f1, wAx * f1, wAy * f1); wand = textureGrad(uFelswand, wA * f2, wAx * f2, wAy * f2); }
    if (seit > 0.0) { bau = mix(bau, textureGrad(uFelswand, wB * f1, wBx * f1, wBy * f1), seit); wand = mix(wand, textureGrad(uFelswand, wB * f2, wBx * f2, wBy * f2), seit); }
  }
  // An schrägen Stellen kommt das Muster von oben, sonst würde es in die Länge gezogen
  float schraeg = smoothstep(0.64, 0.78, nW.y); vec2 kS = vec2(0.0);
  if (schraeg > 0.0 && steil > 0.0) {
    vec4 b2 = texture2D(uFelswand, vWeltOrt.xz * 0.082 + 0.4), w2 = texture2D(uFelswand, vWeltOrt.xz * 0.31 + 0.4);
    kS = ((b2.rg - 0.5) * 2.0 + (w2.rg - 0.5) * 1.7) * schraeg;
    bau = mix(bau, vec4(0.5, 0.5, b2.ba), schraeg); wand = mix(wand, vec4(0.5, 0.5, w2.ba), schraeg);
  }
  vec2 kF = (bau.rg - 0.5) * 2.0 + (wand.rg - 0.5) * 1.7;
  vec4 korn = vec4(0.5, 0.5, 1.0, 0.5);
  #ifdef ULTRA
  // Aus der Nähe noch eine Stufe feiner: Risse, Körner, Bruchkanten
  float ganzNah = steil * (1.0 - smoothstep(min(10.0, uFeinBis * 0.6), min(20.0, uFeinBis + 0.001), vViewPosition.z));
  if (ganzNah > 0.0) {
    vec2 wO = schraeg > 0.5 ? vWeltOrt.xz : seit > 0.5 ? vWeltOrt.zy + 3.7 : vWeltOrt.xy, gX = dFdx(vWeltOrt.xz), gY = dFdy(vWeltOrt.xz), hh = vec2(dFdx(vWeltOrt.y), dFdy(vWeltOrt.y));
    vec2 kx = schraeg > 0.5 ? gX : seit > 0.5 ? vec2(gX.y, hh.x) : vec2(gX.x, hh.x), ky = schraeg > 0.5 ? gY : seit > 0.5 ? vec2(gY.y, hh.y) : vec2(gY.x, hh.y);
    const float f3 = 1.13; korn = mix(korn, textureGrad(uFelswand, wO * f3, kx * f3, ky * f3), ganzNah);
    kF += (korn.rg - 0.5) * 1.6;
  }
  #endif
  float oben = nW.y + (bau.g - 0.5) * 0.25;
  float kahl = oben + (grob.b - 0.5) * 0.34 + (0.5 - bau.a) * 0.26 + (0.5 - wand.a) * 0.12 + (fleck.a - 0.5) * 0.16;
  #ifdef ULTRA
    kahl += vLicht.z * 0.9; // an der Kante liegt immer Schnee (siehe kante.js)
  #endif
  float fels = smoothstep(0.67, 0.60, kahl);
  fels *= 1.0 - smoothstep(0.78, 0.88, nW.y);
  fels *= 1.0 - treiben;
  vec4 s1 = texture2D(uSchnee, oW * 0.37), s2 = texture2D(uSchnee, oW * 0.083 + 0.21);
  #ifdef ULTRA
  // Steiler Schnee: das Muster kommt von der Seite, sonst zieht es lange Streifen
  float hangSchnee = smoothstep(0.80, 0.66, nW.y);
  if (hangSchnee > 0.0) { vec2 sO = (seit > 0.5 ? vWeltOrt.zy : vWeltOrt.xy) * vec2(0.37, 0.30); s1 = mix(s1, texture2D(uSchnee, sO), hangSchnee); s2 = mix(s2, texture2D(uSchnee, sO * 0.23 + 0.21), hangSchnee); }
  #endif
  float hoch = s1.a * 0.6 + s2.a * 0.4;
  #ifdef ULTRA
  vec3 felsF = felsFarbe(clamp(bau.a * 0.40 + wand.a * 0.45 + (korn.a - 0.5) * 0.45 + (fleck.a - 0.5) * 0.5 + (grob.a - 0.5) * 0.4, 0.0, 1.0), grob.b * 0.6 + fleck.b * 0.4, bau.b * wand.b * mix(1.0, korn.b, 0.8));
  #else
  vec3 felsF = felsFarbe(clamp(bau.a * 0.40 + wand.a * 0.45 + (fleck.a - 0.5) * 0.5 + (grob.a - 0.5) * 0.4, 0.0, 1.0), grob.b * 0.6 + fleck.b * 0.4, bau.b * wand.b);
  #endif
  // Reif und feiner Flugschnee auf dem Fels
  float reif = smoothstep(0.50, 0.85, fleck.a * 0.55 + wand.a * 0.25 + kF.y * 0.55 + grob.a * 0.25) * 0.45;
  felsF = mix(felsF, vec3(0.66, 0.72, 0.77), reif);
  diffuseColor.rgb *= mix(schneeFarbe(hoch, nW.y), felsF, fels);
  float schneeig = 1.0 - fels; glitzern = s1.b * schneeig; mulde = mix(0.80 + 0.32 * hoch, 0.35 + 0.65 * bau.b * wand.b * korn.b, fels);
  #ifdef ULTRA
  blank = fels * (1.0 - reif * 2.0) * smoothstep(0.35, 0.70, grob.a + (korn.a - 0.5) * 0.4);
  float kanteNah = (1.0 - smoothstep(9.0, 22.0, vViewPosition.z)) * smoothstep(0.0, 0.2, steil);
  if (kanteNah > 0.0) nW = normalize(mix(nW, mitKante(nW, smoothstep(0.54, 0.76, kahl) * 0.06), kanteNah));
  #endif
  vec2 k = ((s1.rg - 0.5) * mix(0.35, 1.05, smoothstep(0.30, 0.70, grob.a)) + (s2.rg - 0.5) * 0.55) * schneeig * (1.0 - treiben * 0.7);
  kF *= fels * 0.85; kS *= fels * 0.85;
  nW = normalize(nW + vec3(k.x * WIND_U.x + k.y * WIND_V.x, 0.0, k.x * WIND_U.y + k.y * WIND_V.y) + mix(vec3(kF.x, kF.y, 0.0), vec3(0.0, kF.y, kF.x), seit) + vec3(kS.x, 0.0, kS.y));
` + NAH_ENDE;

/** Einzelne Felsen: die Form der Oberfläche steckt in Bildern, die genau auf den Felsen passen */
export const BLOCK = NAH_ANFANG + /* glsl */`
  vec3 nGrob = nW;
  vec4 ton = texture2D(uBlockTon, vBlockUv);
  nW = normalize(vDreh * (texture2D(uBlockRichtung, vBlockUv).xyz * 2.0 - 1.0));
  float flach = normalize(vDreh * (texture2D(uBlockRichtung, vBlockUv, 1.6).xyz * 2.0 - 1.0)).y; // etwas gröber: Schnee liegt nicht auf jedem Krümel
  // Der unterste Rand wird in den Schnee hinein verlängert, dort passt das Bild nicht mehr genau
  float rand = smoothstep(-0.70, -0.88, vLicht.z);
  ton.g = max(ton.g, mix(0.22, 0.75, rand)); ton.r = mix(ton.r, 0.5, rand); nW = normalize(mix(nW, nGrob, rand));
  // Feine Körnung aus der Nähe
  float seit = step(0.5, abs(nGrob.x) / (abs(nGrob.x) + abs(nGrob.z) + 0.001));
  vec2 wA = vWeltOrt.xy, wB = vWeltOrt.zy + 3.7;
  float f = uBlockKorn;
  vec4 wand = vec4(0.5, 0.5, 1.0, 0.5); float nahFein = 1.0 - smoothstep(min(14.0, uFeinBis * 0.6), min(24.0, uFeinBis + 0.001), vViewPosition.z);
  if (nahFein > 0.0) wand = mix(wand, seit > 0.5 ? textureGrad(uFelswand, wB * f, dFdx(wB) * f, dFdy(wB) * f) : textureGrad(uFelswand, wA * f, dFdx(wA) * f, dFdy(wA) * f), nahFein);
  // Ganz nah noch eine Stufe feiner
  vec4 korn = vec4(0.5, 0.5, 1.0, 0.5); float ganzNah = nahFein * (1.0 - smoothstep(9.0, 15.0, vViewPosition.z)); vec2 wF = (seit > 0.5 ? wB : wA) * f * 3.7; vec2 wFx = dFdx(seit > 0.5 ? wB : wA) * f * 3.7, wFy = dFdy(seit > 0.5 ? wB : wA) * f * 3.7;
  if (ganzNah > 0.0) korn = mix(korn, textureGrad(uFelswand, wF, wFx, wFy), ganzNah);
  // Schnee liegt auf allem, was nach oben zeigt, und klebt dünn an der Windseite
  float wind = -dot(nGrob.xz, uWindRichtung);
  float oben = flach * 0.62 + nGrob.y * 0.38 + (fleck.a - 0.5) * 0.42 + (grob.b - 0.5) * 0.22 + (0.5 - wand.a) * 0.12 + (0.62 - ton.g) * 0.10;
  float liegt = smoothstep(0.40, 0.47, oben);
  float klebt = smoothstep(0.36, 0.98, wind * 0.45 + fleck.a * 0.60 + (1.0 - ton.g) * 0.30 + flach * 0.25 - ton.r * 0.12) * 0.55;
  float weiss = max(liegt, klebt), dicke = smoothstep(0.34, 0.56, oben);
  // Am Fuß der Felsen ist Schnee angeweht
  vec2 hu = (vWeltOrt.xz - uHoehenFeld.xy) * uHoehenFeld.zw;
  float ueberBoden = abs(hu.x - 0.5) < 0.5 && abs(hu.y - 0.5) < 0.5 ? vWeltOrt.y - textureLod(uHoehen, hu, 0.0).r : 9.0;
  float bodenEben = 1.0;
  #ifdef ULTRA
  // An Wänden bleibt am Fuß kein Schnee liegen: dort gibt es keinen Saum
  vec2 hx = vec2(0.6 * uHoehenFeld.z, 0.0), hz = vec2(0.0, 0.6 * uHoehenFeld.w);
  if (ueberBoden < 0.7) bodenEben = 1.2 / length(vec3(textureLod(uHoehen, hu + hx, 0.0).r - textureLod(uHoehen, hu - hx, 0.0).r, 1.2, textureLod(uHoehen, hu + hz, 0.0).r - textureLod(uHoehen, hu - hz, 0.0).r));
  ueberBoden *= bodenEben;
  #endif
  float fuss = 0.04 + 0.30 * clamp(fleck.a * 0.7 + grob.b * 0.4 + nW.y * 0.3 - 0.25, 0.0, 1.0); fuss *= 0.35 + 0.65 * smoothstep(0.0, 0.4, nGrob.y); fuss = (1.0 - smoothstep(fuss * 0.55, fuss, ueberBoden)) * smoothstep(0.66, 0.82, bodenEben); // an senkrechtem Stein nur ein schmaler Saum
  weiss = max(weiss, fuss);
  #ifdef ULTRA
  vec3 felsF = felsFarbe(clamp(0.12 + ton.r * 0.66 + (wand.a - 0.5) * 0.18 + (korn.a - 0.5) * 0.55 + (fleck.a - 0.5) * 0.35 + (grob.a - 0.5) * 0.3, 0.0, 1.0), grob.b * 0.45 + fleck.b * 0.55, wand.b * mix(1.0, korn.b, 0.85));
  #else
  vec3 felsF = felsFarbe(clamp(0.12 + ton.r * 0.66 + (wand.a - 0.5) * 0.18 + (korn.a - 0.5) * 0.35 + (fleck.a - 0.5) * 0.45 + (grob.a - 0.5) * 0.3, 0.0, 1.0), grob.b * 0.45 + fleck.b * 0.55, wand.b);
  #endif
  vec4 s1 = texture2D(uSchnee, oW * 0.37);
  s1 = mix(vec4(0.5, 0.5, 0.3, 0.6), s1, smoothstep(0.35, 0.75, nGrob.y)); // an steilen Stellen würde das Muster Streifen ziehen
  diffuseColor.rgb *= mix(felsF, schneeFarbe(s1.a, max(nW.y, 0.35)), weiss);
  float schneeig = weiss; glitzern = s1.b * liegt;
  #ifdef ULTRA
  mulde = mix(ton.g * mix(1.0, korn.b, 0.4), 0.55 + 0.45 * ton.g, max(liegt, fuss));
  mulde *= 1.0 - 0.45 * smoothstep(0.30, 0.385, oben) * (1.0 - liegt); // unter der Schneekante ist es dunkler
  blank = (1.0 - min(1.0, weiss * 1.5)) * smoothstep(0.35, 0.70, grob.a + (korn.a - 0.5) * 0.4);
  vec2 kF = ((wand.rg - 0.5) * 1.3 + (korn.rg - 0.5) * 2.1) * (1.0 - weiss);
  #else
  mulde = mix(ton.g, 0.55 + 0.45 * ton.g, max(liegt, fuss));
  vec2 kF = ((wand.rg - 0.5) * 1.2 + (korn.rg - 0.5) * 1.3) * (1.0 - weiss);
  #endif
  vec2 k = (s1.rg - 0.5) * 0.9 * liegt;
  nW = mix(nW, nGrob, liegt * 0.45); nW = mix(nW, vec3(0.0, 1.0, 0.0), fuss * 0.75);
  nW = normalize(nW + vec3(k.x * WIND_U.x + k.y * WIND_V.x, 0.0, k.x * WIND_U.y + k.y * WIND_V.y) + mix(vec3(kF.x, kF.y, 0.0), vec3(0.0, kF.y, kF.x), seit));
  #ifdef ULTRA
  float kanteNah = 1.0 - smoothstep(9.0, 22.0, vViewPosition.z);
  if (kanteNah > 0.0) nW = normalize(mix(nW, mitKante(nW, dicke * 0.05), kanteNah * (1.0 - rand) * (1.0 - fuss)));
  #endif
` + NAH_ENDE;

/** Ferne Berge: Grate, Rinnen und Schnee stecken im Bild, dazu feiner Fels aus der Kachel. uMass = Wiederholungen je Meter */
export const BERG = /* glsl */`
  vec4 bild = texture2D(uBerge, vBlockUv);
  vec2 nk = bild.rg * 2.0 - 1.0;
  vec3 nW = normalize(vDreh * vec3(nk.x, sqrt(max(0.01, 1.0 - dot(nk, nk))), nk.y));
  vec4 grob = texture2D(uRauschen, (vWeltOrt.xz + vWeltOrt.y * vec2(0.6, 0.45)) * uMass * 0.21 + 0.3);
  float seit = step(0.5, abs(nW.x) / (abs(nW.x) + abs(nW.z) + 0.001));
  vec2 wA = vWeltOrt.xy * uMass, wB = vWeltOrt.zy * uMass + 0.37, wO = seit > 0.5 ? wB : wA;
  vec2 wX = seit > 0.5 ? dFdx(wB) : dFdx(wA), wY = seit > 0.5 ? dFdy(wB) : dFdy(wA);
  vec4 wand = textureGrad(uFelswand, wO, wX, wY), korn = vec4(0.5, 0.5, 1.0, 0.5);
  float nahFein = 1.0 - smoothstep(uFeinBis * 20.0, uFeinBis * 30.0 + 0.001, vViewPosition.z);
  if (nahFein > 0.0) korn = mix(korn, textureGrad(uFelswand, wO * 4.1 + 0.2, wX * 4.1, wY * 4.1), nahFein);
  float weiss = bild.b + (0.5 - wand.a) * 0.55 + (0.5 - korn.a) * 0.45 + (grob.b - 0.5) * 0.45 + (wand.g - 0.5) * 0.35;
  weiss = smoothstep(0.36, 0.56, weiss);
  vec3 felsF = felsFarbe(clamp(0.06 + wand.a * 0.45 + korn.a * 0.35 + (grob.a - 0.5) * 0.7, 0.0, 1.0), grob.b, wand.b * korn.b);
  felsF = mix(felsF, vec3(0.62, 0.68, 0.73), smoothstep(0.45, 0.80, nW.y * 0.5 + grob.a * 0.5 + (0.5 - korn.a) * 0.4) * 0.35); // Reif
  diffuseColor.rgb *= mix(felsF, schneeFarbe(0.4 + 0.6 * grob.a, nW.y), weiss);
  float schneeig = weiss; mulde = mix(bild.a, 1.0, 0.12);
  vec2 kF = ((wand.rg - 0.5) * 1.8 + (korn.rg - 0.5) * 1.3) * mix(1.0, 0.16, weiss);
  nW = normalize(nW + mix(vec3(kF.x, kF.y, 0.0), vec3(0.0, kF.y, kF.x), seit));
` + NAH_ENDE;

/** Eisblöcke: Form und Schneehaube stecken in Bildern (wie bei den Felsen), dazu Jahresschichten und angewehter Reif */
export const EISBLOCK = /* glsl */`
  vec3 nGrob = inverseTransformDirection(normal, viewMatrix);
  vec4 ton = texture2D(uBlockTon, vBlockUv);
  vec3 nW = normalize(vDreh * (texture2D(uBlockRichtung, vBlockUv).xyz * 2.0 - 1.0));
  float rand = smoothstep(-0.70, -0.88, vLicht.z);
  ton.rg = mix(ton.rg, vec2(0.5, 0.45), rand); nW = normalize(mix(nW, nGrob, rand));
  vec4 fleck = texture2D(uRauschen, (vWeltOrt.xz + vWeltOrt.y * vec2(0.35, 0.8)) * uMass);
  vec4 grob = texture2D(uRauschen, (vWeltOrt.xz * vec2(1.0, 0.9) + vWeltOrt.y * vec2(0.6, 0.45)) * uMass * 0.23 + 0.3);
  float schicht = texture2D(uRauschen, vec2(vLicht.z * 0.62 + (fleck.a - 0.5) * 0.05 + vBlockTon * 3.7, grob.a * 0.12 + vBlockTon)).a;
  float weiss = max(ton.b, smoothstep(0.40, 0.85, nW.y * 0.75 + (fleck.a - 0.5) * 0.5 + ton.r * 0.25));
  float reif = smoothstep(0.42, 0.80, -dot(nGrob.xz, uWindRichtung) * 0.30 + fleck.a * 0.45 + grob.b * 0.35 + ton.r * 0.20 + nW.y * 0.25 - (1.0 - ton.g) * 0.35);
  float tief = clamp(0.30 + (1.0 - ton.g) * 0.95 + (schicht - 0.5) * 0.75 + (0.5 - ton.r) * 0.55 + (grob.a - 0.5) * 0.5 - vLicht.x * 0.22, 0.0, 1.0);
  vec3 eisF = eisFarbe(tief) * vBlockTonHell;
  eisF = mix(eisF, vec3(0.70, 0.79, 0.85), reif * 0.62);
  diffuseColor.rgb *= mix(eisF, schneeFarbe(0.35 + 0.65 * fleck.a, max(nW.y, 0.4)), weiss);
  float schneeig = max(weiss, reif * 0.5); eisig = 1.0 - max(weiss, reif * 0.7); mulde = mix(ton.g, 1.0, 0.15 + 0.3 * weiss);
  nW = normalize(nW + vec3(fleck.r - 0.5, 0.0, fleck.g - 0.5) * 0.35 * weiss);
` + NAH_ENDE;

/** Eisstrom unter den Blöcken, gefrorene Wasserfälle und Zapfen. #define FALL = Wasserfall */
export const EIS = NAH_ANFANG + /* glsl */`
  float seit = step(0.5, abs(nW.x) / (abs(nW.x) + abs(nW.z) + 0.001));
  #ifdef FALL
    vec4 wand = texture2D(uEisfall, vBlockUv), korn = texture2D(uEisfall, vBlockUv * 3.1 + 0.37);
    vec2 kF = (wand.rg - 0.5) * 2.6 + (korn.rg - 0.5) * 1.3;
    float steil = 1.0 - smoothstep(0.62, 0.90, nW.y);
  #else
    vec2 wA = vWeltOrt.xy * uMass, wB = vWeltOrt.zy * uMass + 0.37;
    vec2 wO = seit > 0.5 ? wB : wA, wX = seit > 0.5 ? dFdx(wB) : dFdx(wA), wY = seit > 0.5 ? dFdy(wB) : dFdy(wA);
    vec4 wand = textureGrad(uFelswand, wO, wX, wY), korn = textureGrad(uFelswand, wO * 3.7, wX * 3.7, wY * 3.7);
    vec2 kF = (wand.rg - 0.5) * 1.5 + (korn.rg - 0.5) * 0.8;
    float steil = 1.0 - smoothstep(0.55, 0.80, nW.y);
  #endif
  float innen = 1.0 - vLicht.y; // Spalten
  vec4 s1 = texture2D(uSchnee, oW * uMass * 1.2);
  float weiss = 1.0 - steil; weiss = smoothstep(0.35, 0.65, weiss + (fleck.a - 0.5) * 0.5 + (0.5 - wand.a) * 0.3 - innen * 0.25);
  float reif = smoothstep(0.45, 0.80, -dot(nW.xz, uWindRichtung) * 0.25 + fleck.a * 0.35 + grob.b * 0.30 + wand.a * 0.30 + nW.y * 0.25 - innen * 0.4);
  float tief = clamp(0.28 + innen * 0.85 + (0.55 - wand.a) * 0.75 + (0.5 - korn.a) * 0.30 + (1.0 - wand.b) * 0.55 + (grob.a - 0.5) * 0.45 - vLicht.x * 0.22, 0.0, 1.0);
  vec3 eisF = mix(eisFarbe(tief), vec3(0.70, 0.79, 0.85), reif * 0.60);
  diffuseColor.rgb *= mix(eisF, schneeFarbe(s1.a, max(nW.y, 0.35)), weiss);
  float schneeig = max(weiss, reif * 0.5); eisig = 1.0 - max(weiss, reif * 0.7); glitzern = s1.b * weiss;
  mulde = mix(wand.b * (0.7 + 0.3 * korn.b), 1.0, weiss);
  kF *= 1.0 - weiss;
  nW = normalize(nW + vec3(s1.r - 0.5, 0.0, s1.g - 0.5) * weiss * 0.8 + mix(vec3(kF.x, kF.y, 0.0), vec3(0.0, kF.y, kF.x), seit));
` + NAH_ENDE;

/** Schnee glänzt im Gegenlicht, einzelne Körner blitzen auf */
export const NAH_GLANZ = /* glsl */`
      vec3 zumAuge = normalize(cameraPosition - vWeltOrt);
      float treffer = saturate(dot(normalize(uSonne + zumAuge), nW));
      outgoingLight += uSonnenFarbe * uSonnenKraft * vLicht.x * schneeig * (pow(treffer, 14.0) * 0.20 + pow(treffer, 5.0) * smoothstep(0.70, 0.92, glitzern) * 1.6 * smoothstep(14.0, 3.0, vViewPosition.z));
      // Vereister Fels glänzt: Himmel bei flachem Blick, Sonne auf den Bruchkanten
      if (blank > 0.0) {
        float rand4 = pow(1.0 - saturate(dot(zumAuge, nW)), 4.0);
        outgoingLight += blank * mulde * (luftFarbe(reflect(-zumAuge, nW)) * vLicht.y * (0.02 + 0.22 * rand4) + uSonnenFarbe * uSonnenKraft * vLicht.x * (pow(treffer, 22.0) * 0.30 + pow(treffer, 90.0) * 0.7));
      }
      #ifdef TREIBEN
        outgoingLight = mix(outgoingLight, luftFarbe(-zumAuge) * 0.95 + uSonnenFarbe * uSonnenKraft * (0.05 + 0.22 * vLicht.x), treiben * 0.72);
      #endif
      #ifdef EIS
        // Blankes Eis spiegelt den Himmel, am stärksten bei flachem Blick
        float flach = pow(1.0 - saturate(dot(zumAuge, nW)), 4.0);
        outgoingLight += eisig * vLicht.y * (luftFarbe(reflect(-zumAuge, nW)) * (0.04 + 0.40 * flach) * mulde + uSonnenFarbe * uSonnenKraft * vLicht.x * pow(treffer, 60.0) * 1.2);
      #endif`;
