// Schnee und Fels am Weg aus der Nähe: Bilder laden und das Aussehen beschreiben.
// Die Bilder und die Form der Felsen entstehen mit werkzeuge/landschaft/ (selbst gemacht, keine fremden Vorlagen).
import * as THREE from '../../lib/three.module.js';

const ORDNER = 'landschaft/';

export const L = {
  uSchnee: { value: null },        // R, G = Neigung, B = Körner (Glitzern), A = Höhe
  uFelswand: { value: null },      // R, G = Neigung, B = Vertiefungen (dunkel), A = Höhe
};

const ladeBild = async (name) => { const b = new Image(); b.src = ORDNER + name; await b.decode(); return b; };
const einstellen = (t, kachel) => {
  t.wrapS = t.wrapT = kachel ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.generateMipmaps = true; t.flipY = false; t.needsUpdate = true;
  return t;
};
/** Kachel mit vier Werten: im Bild stehen oben drei davon, darunter der vierte */
async function kachel(name) {
  const b = await ladeBild(name), n = b.width, flaeche = document.createElement('canvas');
  flaeche.width = n; flaeche.height = 2 * n;
  const stift = flaeche.getContext('2d', { willReadFrequently: true });
  stift.drawImage(b, 0, 0);
  const oben = stift.getImageData(0, 0, n, n).data, unten = stift.getImageData(0, n, n, n).data;
  for (let i = 0; i < oben.length; i += 4) oben[i + 3] = unten[i];
  return einstellen(new THREE.DataTexture(new Uint8Array(oben.buffer), n, n, THREE.RGBAFormat), true);
}

/** Lädt alles für die Landschaft und liefert die Felsen: [{ geo, blatt }], dazu die Bilder je Blatt */
export async function ladeLandschaft() {
  const blatt = async (name) => { const [r, t] = await Promise.all([ladeBild(`felsen-${name}-richtung.webp`), ladeBild(`felsen-${name}-ton.webp`)]); return { richtung: einstellen(new THREE.Texture(r)), ton: einstellen(new THREE.Texture(t)) }; };
  const [daten, gross, klein, schnee, wand] = await Promise.all([fetch(ORDNER + 'felsen.bin').then((a) => a.arrayBuffer()), blatt('gross'), blatt('klein'), kachel('schnee.webp'), kachel('fels.webp')]);
  L.uSchnee.value = schnee; L.uFelswand.value = wand;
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
  return { formen, blaetter: [{ ...gross, korn: 0.24 }, { ...klein, korn: 0.55 }] };
}

// ---------- Gemeinsame Bausteine ----------
export const NAH_KOPF = /* glsl */`
  uniform sampler2D uSchnee, uFelswand;
  const vec2 WIND_U = vec2(0.90, 0.436), WIND_V = vec2(-0.436, 0.90); // Rippeln laufen mit dem Wind
  vec3 schneeFarbe(float hoch, float oben) { return mix(vec3(0.68, 0.81, 0.92), vec3(0.86, 0.94, 1.0), smoothstep(0.25, 0.95, oben)) * (0.91 + 0.13 * hoch); }
  // Warmer, dunkler Fels: helle Bruchkanten, dunkle Fugen, rostige und graue Stellen
  vec3 felsFarbe(float ton, float rost, float tief) {
    vec3 c = mix(vec3(0.085, 0.080, 0.078), vec3(0.405, 0.385, 0.362), ton);
    c = mix(c, c * vec3(1.15, 0.99, 0.80), smoothstep(0.52, 0.80, rost) * 0.6);
    c = mix(c, vec3(dot(c, vec3(0.4))) * vec3(0.95, 1.0, 1.06), smoothstep(0.50, 0.25, rost) * 0.7);
    return c * (0.28 + 0.72 * tief);
  }
  float glitzern = 0.0, mulde = 1.0;
`;
const NAH_ANFANG = /* glsl */`
  vec3 nW = inverseTransformDirection(normal, viewMatrix);
  vec2 oW = vec2(dot(vWeltOrt.xz, WIND_U), dot(vWeltOrt.xz, WIND_V));
  vec4 grob = texture2D(uRauschen, (vWeltOrt.xz + vWeltOrt.y * vec2(0.6, 0.45)) * 0.0245 + 0.3);
  vec4 fleck = texture2D(uRauschen, (vWeltOrt.xz + vWeltOrt.y * vec2(0.35, 0.8)) * 0.21);
  // Schneefahnen, die über den Boden treiben
  vec2 quer = vec2(-uWindRichtung.y, uWindRichtung.x);
  vec2 uvT = vec2(dot(vWeltOrt.xz, uWindRichtung) * 0.045, dot(vWeltOrt.xz, quer) * 0.30) - vec2(dot(uDrift, uWindRichtung) * 0.055, 0.0);
  float treiben = smoothstep(0.62, 0.95, texture2D(uRauschen, uvT).a) * uSturm * smoothstep(60.0, 8.0, vViewPosition.z) * max(nW.y, 0.0);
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
  float oben = nW.y + (bau.g - 0.5) * 0.25;
  float fels = smoothstep(0.67, 0.60, oben + (grob.b - 0.5) * 0.34 + (0.5 - bau.a) * 0.26 + (0.5 - wand.a) * 0.12 + (fleck.a - 0.5) * 0.16);
  fels *= 1.0 - smoothstep(0.78, 0.88, nW.y);
  fels *= 1.0 - treiben;
  vec4 s1 = texture2D(uSchnee, oW * 0.37), s2 = texture2D(uSchnee, oW * 0.083 + 0.21);
  float hoch = s1.a * 0.6 + s2.a * 0.4;
  vec3 felsF = felsFarbe(clamp(bau.a * 0.40 + wand.a * 0.45 + (fleck.a - 0.5) * 0.5 + (grob.a - 0.5) * 0.4, 0.0, 1.0), grob.b * 0.6 + fleck.b * 0.4, bau.b * wand.b);
  // Reif und feiner Flugschnee auf dem Fels
  float reif = smoothstep(0.50, 0.85, fleck.a * 0.55 + wand.a * 0.25 + kF.y * 0.55 + grob.a * 0.25) * 0.45;
  felsF = mix(felsF, vec3(0.66, 0.72, 0.77), reif);
  diffuseColor.rgb *= mix(schneeFarbe(hoch, nW.y), felsF, fels);
  float schneeig = 1.0 - fels; glitzern = s1.b * schneeig; mulde = mix(0.80 + 0.32 * hoch, 0.35 + 0.65 * bau.b * wand.b, fels);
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
  float weiss = max(liegt, klebt);
  // Am Fuß der Felsen ist Schnee angeweht
  vec2 hu = (vWeltOrt.xz - uHoehenFeld.xy) * uHoehenFeld.zw;
  float ueberBoden = abs(hu.x - 0.5) < 0.5 && abs(hu.y - 0.5) < 0.5 ? vWeltOrt.y - textureLod(uHoehen, hu, 0.0).r : 9.0;
  float fuss = 0.04 + 0.30 * clamp(fleck.a * 0.7 + grob.b * 0.4 + nW.y * 0.3 - 0.25, 0.0, 1.0); fuss *= 0.35 + 0.65 * smoothstep(0.0, 0.4, nGrob.y); fuss = 1.0 - smoothstep(fuss * 0.55, fuss, ueberBoden); // an senkrechtem Stein nur ein schmaler Saum
  weiss = max(weiss, fuss);
  vec3 felsF = felsFarbe(clamp(0.12 + ton.r * 0.66 + (wand.a - 0.5) * 0.18 + (korn.a - 0.5) * 0.35 + (fleck.a - 0.5) * 0.45 + (grob.a - 0.5) * 0.3, 0.0, 1.0), grob.b * 0.45 + fleck.b * 0.55, wand.b);
  vec4 s1 = texture2D(uSchnee, oW * 0.37);
  s1 = mix(vec4(0.5, 0.5, 0.3, 0.6), s1, smoothstep(0.35, 0.75, nGrob.y)); // an steilen Stellen würde das Muster Streifen ziehen
  diffuseColor.rgb *= mix(felsF, schneeFarbe(s1.a, max(nW.y, 0.35)), weiss);
  float schneeig = weiss; glitzern = s1.b * liegt;
  mulde = mix(ton.g, 0.55 + 0.45 * ton.g, max(liegt, fuss));
  vec2 kF = ((wand.rg - 0.5) * 1.2 + (korn.rg - 0.5) * 1.3) * (1.0 - weiss);
  vec2 k = (s1.rg - 0.5) * 0.9 * liegt;
  nW = mix(nW, nGrob, liegt * 0.45); nW = mix(nW, vec3(0.0, 1.0, 0.0), fuss * 0.75);
  nW = normalize(nW + vec3(k.x * WIND_U.x + k.y * WIND_V.x, 0.0, k.x * WIND_U.y + k.y * WIND_V.y) + mix(vec3(kF.x, kF.y, 0.0), vec3(0.0, kF.y, kF.x), seit));
` + NAH_ENDE;

/** Schnee glänzt im Gegenlicht, einzelne Körner blitzen auf */
export const NAH_GLANZ = /* glsl */`
      vec3 zumAuge = normalize(cameraPosition - vWeltOrt);
      float treffer = saturate(dot(normalize(uSonne + zumAuge), nW));
      outgoingLight += uSonnenFarbe * uSonnenKraft * vLicht.x * schneeig * (pow(treffer, 14.0) * 0.20 + pow(treffer, 5.0) * smoothstep(0.70, 0.92, glitzern) * 1.6 * smoothstep(14.0, 3.0, vViewPosition.z));`;
