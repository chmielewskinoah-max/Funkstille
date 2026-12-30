// Maras Firstzelt am Start: Stoffbahnen mit Falten, offener Eingang mit Licht, Gestänge, Leinen, Schnee,
// Ausrüstung und ein erloschenes Lagerfeuer. Alles wird hier berechnet, es gibt keine Modelldateien.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { rauschen } from './rauschen.js';

const BREIT = 0.98, LANG = 1.30, HOCH = 1.24;   // halbe Breite, halbe Länge, Höhe in Metern
/** Wie stark das Zelt im Wind wackelt. 0 = steht still, 2 = doppelt so stark */
const WACKELN = 1;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const first = (v) => HOCH * (1 - 0.055 * (1 - v * v));   // der First hängt in der Mitte etwas durch
const NEIGUNG = V(HOCH, BREIT, 0).normalize();           // zeigt vom rechten Dach nach außen

/** Ein Punkt auf dem Dach. s = -1 links / 1 rechts, u = 0 Boden bis 1 First, v = -1 vorn bis 1 hinten */
function dach(s, u, v, mehr = 0) {
  const bauch = Math.sin(Math.PI * Math.min(1, u)), mitte = 1 - v ** 4;
  let aus = -0.085 * bauch * mitte;                                                   // der Stoff hängt durch
  for (const q of [-0.5, 0.5]) aus += 0.085 * Math.exp(-(((u - 0.52) / 0.17) ** 2 + ((v - q) / 0.24) ** 2)); // die Leinen ziehen ihn heraus
  aus += (rauschen(v * 9 + s * 5 + u * 3, u * 7) - 0.5) * 0.045 * bauch * mitte + (rauschen(v * 23, u * 5 + s) - 0.5) * 0.018 * (1 - u) * mitte;
  aus += mehr;
  return V(s * (BREIT * (1 - u) + NEIGUNG.x * aus), first(v) * u + NEIGUNG.y * aus * (u > 0.02 ? 1 : 0), v * LANG * (1 - 0.015 * Math.sin(Math.PI * u)));
}
/** Ein Punkt auf einer Giebelwand. t = -1 bis 1 quer, u = Höhe, ende = -1 vorn / 1 hinten */
function giebel(t, u, ende, mehr = 0) {
  const falte = (rauschen(t * 8 + ende * 3, u * 9) - 0.5) * 0.04 * Math.sin(Math.PI * u) * (1 - t * t);
  return V(t * BREIT * (1 - u), first(ende) * u, ende * (LANG - 0.03 * Math.sin(Math.PI * u) * (1 - t * t) + falte + mehr));
}

/** Fläche aus punkt(a, b) mit a, b = 0 bis 1. "frei" sagt, wo der Stoff flattern darf */
function flaeche(M, N, punkt, uv = (a, b) => [a, b], frei = () => 0) {
  const ort = [], bild = [], los = [], index = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) {
    const a = i / M, b = j / N, p = punkt(a, b);
    ort.push(p.x, p.y, p.z); bild.push(...uv(a, b)); los.push(frei(a, b));
    if (i < M && j < N) { const k = j * (M + 1) + i; index.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(bild, 2));
  geo.setAttribute('frei', new THREE.Float32BufferAttribute(los, 1));
  geo.setIndex(index); geo.computeVertexNormals();
  return geo;
}

// ---------- Stoffmuster ----------
function leinwand(B, H, male) {
  const f = document.createElement('canvas'); f.width = B; f.height = H;
  male(f.getContext('2d'), B, H);
  const t = new THREE.CanvasTexture(f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const strich = (g, punkte, farbe, breite, muster = []) => { g.strokeStyle = farbe; g.lineWidth = breite; g.lineCap = 'round'; g.setLineDash(muster); g.beginPath(); punkte.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const naht = (g, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), o = [-dy / l * 4, dx / l * 4]; strich(g, [a, b], 'rgba(55,16,0,0.55)', 5); strich(g, [[a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]]], 'rgba(255,208,160,0.55)', 1.5, [7, 6]); };
/** Falten, die von einem Zugpunkt aus in den Stoff laufen */
const zug = (g, x, y, richtung, weite, laenge, saat) => {
  for (let i = 0; i < 16; i++) {
    const w = richtung + (rauschen(saat, i * 3.7) - 0.5) * weite, l = laenge * (0.35 + rauschen(i * 1.9, saat) * 0.9), knick = (rauschen(i, saat * 2.3) - 0.5) * 0.3;
    strich(g, [[x, y], [x + Math.cos(w) * l * 0.55, y + Math.sin(w) * l * 0.55], [x + Math.cos(w + knick) * l, y + Math.sin(w + knick) * l]], i % 2 ? 'rgba(255,196,120,0.13)' : 'rgba(60,16,0,0.17)', 2 + rauschen(i, saat) * 8);
  }
};
const grundstoff = (g, B, H, oben, unten) => {
  const verlauf = g.createLinearGradient(0, 0, 0, H); verlauf.addColorStop(0, oben); verlauf.addColorStop(1, unten);
  g.fillStyle = verlauf; g.fillRect(0, 0, B, H);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '70,25,0' : '255,215,170'},0.045)`; g.beginPath(); g.ellipse(rauschen(i * 7.3, 1) * B * 1.2 - B * 0.1, rauschen(i * 3.1, 9) * H * 1.2 - H * 0.1, 6 + rauschen(i, 4) * 30, 4 + rauschen(i, 7) * 14, rauschen(i, 2) * 6, 0, 7); g.fill(); } // ausgeblichen und fleckig
  for (let x = 0; x < B; x += 9) strich(g, [[x, 0], [x, H]], 'rgba(60,20,0,0.09)', 1);   // Gitterfäden
  for (let y = 0; y < H; y += 9) strich(g, [[0, y], [B, y]], 'rgba(255,220,170,0.08)', 1);
};

const dachBild = () => leinwand(1024, 640, (g, B, H) => {
  const y = (u) => (1 - u) * H;
  grundstoff(g, B, H, '#d9771f', '#ad5216');
  for (const [x, yy, r, saat] of [[B * 0.25, y(0.52), 0, 3], [B * 0.75, y(0.52), 0, 11]]) for (let k = 0; k < 4; k++) zug(g, x, yy, r + k * Math.PI / 2 + 0.5, 1.1, 210, saat + k);
  zug(g, 0, y(0.14), -0.6, 1.0, 320, 21); zug(g, B, y(0.14), -2.5, 1.0, 320, 31); zug(g, 0, 0, 0.6, 0.9, 260, 41); zug(g, B, 0, 2.5, 0.9, 260, 51);
  for (const x of [B * 0.25, B * 0.5, B * 0.75]) naht(g, [x, 0], [x, y(0.13)]);
  // Verstärkungen, wo die Leinen ziehen
  for (const x of [B * 0.25, B * 0.75]) { g.fillStyle = '#7c3411'; g.beginPath(); g.moveTo(x, y(0.62)); g.lineTo(x + 40, y(0.49)); g.lineTo(x - 40, y(0.49)); g.fill(); naht(g, [x - 40, y(0.49)], [x + 40, y(0.49)]); g.fillStyle = '#26282c'; g.fillRect(x - 7, y(0.55), 14, 18); }
  // Flicken: das Zelt hat schon einiges mitgemacht
  g.save(); g.translate(B * 0.62, y(0.34)); g.rotate(0.12); g.fillStyle = '#8d5a2c'; g.fillRect(-42, -30, 84, 60); g.strokeStyle = 'rgba(240,220,190,0.8)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.strokeRect(-36, -24, 72, 48); g.restore();
  g.fillStyle = '#8a3a10'; g.fillRect(0, 0, B, H * 0.045); naht(g, [0, H * 0.052], [B, H * 0.052]);     // verstärkter First
  g.fillStyle = '#2a2c30'; g.fillRect(0, y(0.13), B, H); naht(g, [0, y(0.13)], [B, y(0.13)]);           // Wanne unten
  strich(g, [[0, y(0.155)], [B, y(0.155)]], 'rgba(232,234,226,0.85)', 4, [52, 44]);                      // Leuchtstreifen
  for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(225,235,245,0.28)'; g.beginPath(); g.arc(rauschen(i, 13) * B, H - rauschen(i * 5, 3) ** 2 * H * 0.2, 1 + rauschen(i, 6) * 3.5, 0, 7); g.fill(); } // Eiskruste
});

const giebelBild = () => leinwand(768, 640, (g, B, H) => {
  const p = (t, u) => [(t * (1 - u) * 0.5 + 0.5) * B, (1 - u) * H];
  grundstoff(g, B, H, '#c96a1c', '#a44d14');
  zug(g, B / 2, 0, Math.PI / 2, 2.0, 300, 61); zug(g, 0, H, -0.55, 0.9, 260, 71); zug(g, B, H, -2.6, 0.9, 260, 81);
  naht(g, p(-1, 0), p(0, 1)); naht(g, p(1, 0), p(0, 1)); naht(g, p(-0.55, 0), p(-0.2, 0.55)); naht(g, p(0.55, 0), p(0.2, 0.55));
  g.fillStyle = '#7c3411';
  for (const [a, b, c] of [[p(-1, 0), p(-0.72, 0), p(-0.78, 0.22)], [p(1, 0), p(0.72, 0), p(0.78, 0.22)], [p(0, 1), p(-0.22, 0.82), p(0.22, 0.82)]]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.fill(); }
  g.fillStyle = '#2a2c30'; g.fillRect(0, H * 0.87, B, H); naht(g, [0, H * 0.87], [B, H * 0.87]);
});

/** Das Licht der Lampe drinnen, wie es durch den Stoff scheint */
const scheinBild = () => leinwand(256, 128, (g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128);
  const k = g.createRadialGradient(100, 92, 4, 100, 92, 105); k.addColorStop(0, 'rgba(255,150,60,0.9)'); k.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = k; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#000'; g.fillRect(0, 111, 256, 20);
});

export function erstelleZelt(boden, { drehung, lagerfeuer = true }) {
  const { x, z } = boden.zeltplatz, gruppe = new THREE.Group(), boden0 = boden.hoehe(x, z) - 0.05;
  gruppe.position.set(x, boden0, z); gruppe.rotation.y = THREE.MathUtils.degToRad(drehung);
  gruppe.updateMatrixWorld();
  const welt = V();
  /** wie hoch der Schnee an dieser Stelle liegt, in Zelt-Maßen */
  const grund = (lx, lz) => { gruppe.localToWorld(welt.set(lx, 0, lz)); return boden.hoehe(welt.x, welt.z) - boden0; };

  const material = (werte, { staub = 0.12, licht = 0.85, stueck } = {}) => mitAtmosphaere(new THREE.MeshLambertMaterial(werte), { art: 'figur', staub, festesLicht: licht, stueck });
  // Alles am Zelt wackelt gemeinsam: oben am meisten, am Boden gar nicht. Freier Stoff flattert zusätzlich.
  const wind = {
    name: 'zeltwind', punktKopf: 'uniform float uZeit, uSturm; attribute float frei;',
    form: `{ float boe = ${WACKELN.toFixed(2)} * (0.35 + uSturm) * (0.75 + 0.25 * sin(uZeit * 0.9) * sin(uZeit * 0.37 + 2.0));
      float hoch = clamp(position.y / ${HOCH.toFixed(2)}, 0.0, 1.2); hoch *= hoch;
      float schwanken = sin(uZeit * 2.3 + position.z * 0.8) * 0.65 + sin(uZeit * 5.1 + position.z * 1.7) * 0.35;
      transformed.x += schwanken * hoch * boe * 0.055;
      transformed.z += sin(uZeit * 1.7 + 1.0) * hoch * boe * 0.018;
      float welle = sin(uZeit * 9.0 + position.z * 5.0 + position.y * 4.0) * 0.6 + sin(uZeit * 15.0 - position.z * 9.0 + position.x * 7.0) * 0.4;
      transformed += normal * welle * frei * boe * 0.032; }`,
  };
  const tuch = (werte, o = {}) => material(werte, { stueck: wind, ...o });
  /** Netz ins Zelt setzen. Lage und Drehung werden in die Ecken eingerechnet, damit alles gemeinsam wackeln kann. */
  const netz = (geo, mat, { ort, dreh, mass, schatten = true } = {}) => {
    if (ort || dreh || mass) geo.applyMatrix4(new THREE.Matrix4().compose(ort ?? V(), dreh instanceof THREE.Quaternion ? dreh : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(dreh ?? [0, 0, 0]))), mass ?? V(1, 1, 1)));
    const m = new THREE.Mesh(geo, mat); m.castShadow = schatten; m.receiveShadow = true; gruppe.add(m); return m;
  };
  const stab = (a, b, r, mat, schatten = true) => {
    const l = a.distanceTo(b);
    return netz(new THREE.CylinderGeometry(r, r, l, 7, Math.max(1, Math.round(l * 6))), mat, { ort: a.clone().add(b).multiplyScalar(0.5), dreh: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), schatten });
  };
  const bogen = (punkte, r, mat, teile = 24, schatten = true) => netz(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte), teile, r, 6), mat, { schatten });

  // ---------- Stoff ----------
  const tex = dachBild(), schein = scheinBild();
  const aussen = tuch({ map: tex, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: schein, emissiveIntensity: 0.22 });
  const flattert = (a, b) => Math.sin(Math.PI * b) * (1 - (2 * a - 1) ** 4);
  for (const s of [-1, 1]) {
    // a läuft so herum, dass die Vorderseite der Dreiecke nach außen zeigt
    const d = netz(flaeche(48, 28, (a, b) => dach(s, b, s * (1 - 2 * a)), (a, b) => [(s > 0 ? a : 1 - a), b], flattert), aussen);
    if (s > 0) d.name = 'zelt';
    bogen(Array.from({ length: 13 }, (_, i) => dach(s, 0.985, i / 6 - 1, 0.006)), 0.012, tuch({ color: 0x5e2a0e }), 30, false);
    for (const v of [-1, 1]) bogen(Array.from({ length: 9 }, (_, i) => dach(s, i / 8, v, 0.008)), 0.013, tuch({ color: 0x33241c }), 20);
    // Sturmlappen: liegt unten auf dem Schnee, mit Schnee und Steinen beschwert
    netz(flaeche(30, 3, (a, b) => { const p = dach(s, 0, s * (2 * a - 1)); p.x += s * b * 0.24; p.y = Math.max(grund(p.x, p.z), 0) * b + 0.035 - 0.03 * b; return p; }), material({ color: 0x2d2f34, side: THREE.DoubleSide }, { staub: 0.7 }), { schatten: false });
  }

  // Giebel: hinten zu, vorn mit offenem Eingang
  const gbild = giebelBild(), wandMat = tuch({ map: gbild, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: schein, emissiveIntensity: 0.18 });
  const gUv = (t, u) => [t * (1 - u) * 0.5 + 0.5, u];
  const wandFlaeche = (ende, von, bis, M = 16) => netz(flaeche(M, 26,
    (a, b) => { const u = b * 0.999, t = von(u) + (bis(u) - von(u)) * a; return giebel(t, u, ende); },
    (a, b) => { const u = b * 0.999; return gUv(von(u) + (bis(u) - von(u)) * a, u); },
    (a, b) => Math.sin(Math.PI * a) * Math.sin(Math.PI * b) * 0.6), wandMat);
  wandFlaeche(1, () => -1, () => 1, 26);
  const TUER = 0.80, LINKS = 0.56, RECHTS = 0.16;            // Höhe und halbe Breiten des Eingangs
  const rand = (breit) => (u) => (u < TUER ? breit * (1 - (u / TUER) ** 1.6) : 0);  // als Anteil der Wandbreite
  wandFlaeche(-1, () => -1, (u) => -rand(LINKS)(u));
  wandFlaeche(-1, rand(RECHTS), () => 1);
  const saum = (breit, s) => Array.from({ length: 14 }, (_, i) => { const u = i / 13 * TUER; return giebel(s * rand(breit)(u), u, -1, 0.012); });
  const reiss = tuch({ color: 0x8d9096 }), dunkel = tuch({ color: 0x2b2420 });
  for (const [breit, s] of [[LINKS, -1], [RECHTS, 1]]) { bogen(saum(breit, s), 0.012, dunkel); bogen(saum(breit, s).map((p) => p.add(V(s * 0.022, 0, -0.008))), 0.0045, reiss, 40, false); }
  // Die offene Klappe ist aufgerollt und mit zwei Riemen festgebunden
  const klappe = saum(LINKS, -1).slice(0, 13).map((p) => p.add(V(-0.02, 0, -0.045)));
  bogen(klappe, 0.052, tuch({ color: 0xb3581a }), 30);
  for (const k of [3, 9]) netz(new THREE.TorusGeometry(0.057, 0.012, 6, 14), dunkel, { ort: klappe[k], dreh: new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), klappe[k + 1].clone().sub(klappe[k - 1]).normalize()) });
  // Lüftung hinten
  netz(new THREE.ConeGeometry(0.11, 0.16, 12, 1, true), tuch({ color: 0x7a3210, side: THREE.DoubleSide }), { ort: V(0, HOCH * 0.72, LANG + 0.05), dreh: [Math.PI / 2, 0, 0] });

  // ---------- Gestänge und Leinen ----------
  const alu = tuch({ color: 0x777e88 }), holz = tuch({ color: 0x6d737c });
  bogen(Array.from({ length: 9 }, (_, i) => V(0, first(i / 4 - 1) + 0.012, (i / 4 - 1) * (LANG + 0.07))), 0.018, alu, 30);
  const leine = tuch({ color: 0xd8cf9a }, { staub: 0.05 }), spanner = tuch({ color: 0x1f2124 }), hering = material({ color: 0xb3261a }, { staub: 0.25 });
  /** Leine vom Zelt zum Hering im Schnee, mit kleinem Spanner */
  const spanne = (von, lx, lz) => {
    const u = V(lx, grund(lx, lz) + 0.06, lz), weg = V(u.x - von.x, 0, u.z - von.z).normalize();
    stab(von, u, 0.0055, leine, false);
    netz(new THREE.BoxGeometry(0.03, 0.055, 0.016), spanner, { ort: von.clone().lerp(u, 0.72), schatten: false });
    stab(u.clone().addScaledVector(weg, -0.045).add(V(0, 0.11, 0)), u.clone().addScaledVector(weg, 0.04).add(V(0, -0.14, 0)), 0.015, hering, false);
    return u;
  };
  for (const e of [-1, 1]) {
    const spitze = V(0, first(e) + 0.15, e * (LANG + 0.07));
    stab(V(0, -0.05, e * (LANG + 0.07)), spitze, 0.022, holz);
    netz(new THREE.SphereGeometry(0.03, 10, 8), spanner, { ort: spitze });
    const fern = spanne(spitze.clone().add(V(0, -0.05, 0)), 0.02, e * (LANG + 1.25));
    // Ein kleiner roter Wimpel an der vorderen Leine zeigt, wie es weht
    if (e < 0) {
      const a = spitze.clone().lerp(fern, 0.36);
      netz(flaeche(10, 4, (i, j) => V(a.x + i * 0.26, a.y - 0.02 - j * 0.14 * (1 - i) - i * 0.07, a.z), undefined, (i) => i * 2.6), tuch({ color: 0xc22a1c, side: THREE.DoubleSide }, { staub: 0 }), { schatten: false });
    }
    for (const s of [-1, 1]) spanne(dach(s, 0.53, e * 0.5, 0.01), s * (BREIT + 0.95), e * LANG * 0.92);
  }

  // ---------- Drinnen ----------
  netz(new THREE.PlaneGeometry(BREIT * 1.9, LANG * 1.96), material({ color: 0x3f3a36, emissive: 0x241204 }, { staub: 0 }), { ort: V(0, 0.07, 0), dreh: [-Math.PI / 2, 0, 0], schatten: false });
  netz(new THREE.BoxGeometry(0.68, 0.035, 1.9), material({ color: 0xc7a13a, emissive: 0x33250a }, { staub: 0 }), { ort: V(-0.28, 0.095, 0.1), schatten: false });
  const weich = (farbe, leucht = 0.25) => material({ color: farbe, emissive: new THREE.Color(farbe).multiplyScalar(leucht) }, { staub: 0 });
  const sack = new THREE.CapsuleGeometry(0.23, 1.15, 6, 18), o = sack.attributes.position;  // Schlafsack mit Steppnähten
  for (let i = 0; i < o.count; i++) { const k = 1 - 0.09 * Math.abs(Math.sin(o.getY(i) * 17)) ** 8 - 0.16 * glatt(0.1, -0.8, o.getY(i)); o.setXYZ(i, o.getX(i) * k, o.getY(i), o.getZ(i) * k * 0.55); }
  sack.computeVertexNormals();
  netz(sack, weich(0x8e2f24), { ort: V(-0.28, 0.20, 0.02), dreh: [-Math.PI / 2, 0, 0.05], schatten: false });
  netz(new THREE.CapsuleGeometry(0.10, 0.30, 4, 12), weich(0xc9c2b0), { ort: V(-0.28, 0.22, 0.86), dreh: [0, 0, Math.PI / 2], mass: V(0.7, 1, 1), schatten: false });
  netz(new THREE.CapsuleGeometry(0.17, 0.22, 4, 14), weich(0x3b4a3a, 0.2), { ort: V(0.28, 0.20, 0.60), dreh: [1.45, 0, -0.15], mass: V(0.85, 0.85, 0.85), schatten: false });
  netz(new THREE.CylinderGeometry(0.055, 0.065, 0.07, 12), material({ color: 0x2a2d31 }), { ort: V(0.30, 0.11, -0.45), schatten: false });
  netz(new THREE.CylinderGeometry(0.042, 0.042, 0.09, 12), new THREE.MeshBasicMaterial({ color: 0xffd28c }), { ort: V(0.30, 0.19, -0.45), schatten: false });
  netz(new THREE.ConeGeometry(0.065, 0.05, 12), material({ color: 0x2a2d31 }), { ort: V(0.30, 0.26, -0.45), schatten: false });

  // ---------- Schnee ----------
  const schnee = material({ color: 0xc4d6e4, emissive: 0x0a1016, side: THREE.DoubleSide }, { staub: 0, stueck: wind });
  // Auf der Wetterseite und entlang des Firsts hat sich Schnee festgesetzt
  for (const [s, tief] of [[1, 0.27], [-1, 0.10]]) {
    const kante = (v) => 1 - tief * (0.45 + 0.9 * rauschen(v * 4.3 + s, 2.2)) - 0.07 * rauschen(v * 13, 5.1 + s);
    netz(flaeche(48, 10, (a, b) => { const v = s * (1 - 2 * a) * 0.99, u = kante(v) + (1 - kante(v)) * b; return dach(s, u, v, 0.006 + glatt(0, 0.5, b) * (0.02 + 0.06 * rauschen(v * 7, b * 3 + s) + 0.025 * rauschen(v * 23, b * 9))); }), schnee);
  }
  // Schneewehe rundherum: am Eingang flach, hinten und auf der Wetterseite hoch
  const R = 20, U = 120, ort = [], index = [], licht = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= U; i++) {
    const w = (i / U) * Math.PI * 2, q = j / R, c = Math.cos(w), s = Math.sin(w), k = (c ** 4 + s ** 4) ** 0.25;
    const hinten = 0.5 + 0.5 * s, wetter = Math.max(0, c), tuer = 1 - glatt(0.55, 0.95, -s);
    const weit = 0.19 + q * (0.35 + 0.65 * hinten + 0.4 * wetter + 0.35 * rauschen(w * 3.1, 8.8));
    const px = (c / k) * (BREIT + weit), pz = (s / k) * (LANG + weit);
    const berg = (0.04 + 0.18 * hinten * hinten + 0.09 * wetter * wetter + 0.08 * rauschen(w * 5, 1.4)) * tuer * Math.sin(Math.PI * Math.min(1, q * 0.8 + 0.2)) + (rauschen(px * 6, pz * 6) - 0.5) * 0.035;
    ort.push(px, Math.min(grund(px, pz), 0.14 + 0.1 * (1 - q)) + berg * (1 - q ** 3) - 0.01 - 0.06 * q, pz);
    // Sonne und offener Himmel wie am Hang darunter, sonst sieht man den Rand
    gruppe.localToWorld(welt.set(px, 0, pz));
    const g = boden.stelle(boden.Z, welt.z) * boden.nx + boden.stelle(boden.X, welt.x); licht.push(boden.sonne[g], boden.offen[g]);
    if (i < U && j < R) { const n = j * (U + 1) + i; index.push(n, n + 1, n + U + 1, n + 1, n + U + 2, n + U + 1); }
  }
  const wehe = new THREE.BufferGeometry();
  wehe.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); wehe.setIndex(index); wehe.computeVertexNormals();
  // Gleiche Oberfläche wie der Hang: dafür braucht sie dessen Angaben zu Sonne und offenem Himmel
  wehe.setAttribute('licht', new THREE.Float32BufferAttribute(licht, 2));
  netz(wehe, mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'hang', licht: true }), { schatten: false });

  // ---------- Ausrüstung neben dem Eingang ----------
  const stelle = (lx, lz, plus = 0) => V(lx, grund(lx, lz) + plus, lz);
  const metall = material({ color: 0x9aa3ad }, { staub: 0.3 }), griff = material({ color: 0x232528 }, { staub: 0.35 });
  // Eispickel im Schnee
  stab(stelle(1.22, -1.30, -0.12), stelle(1.25, -1.27, 0.56), 0.017, metall);
  netz(new THREE.BoxGeometry(0.30, 0.035, 0.03), griff, { ort: stelle(1.25, -1.27, 0.57), dreh: [0, 0.3, -0.08] });
  // Kiste mit Kocher und Topf
  const k = stelle(-1.18, -1.50, 0.12);
  netz(new THREE.BoxGeometry(0.50, 0.28, 0.34), material({ color: 0x59636f }, { staub: 0.55 }), { ort: k, dreh: [0, 0.5, 0] });
  netz(new THREE.BoxGeometry(0.53, 0.05, 0.37), metall, { ort: k.clone().add(V(0, 0.16, 0)), dreh: [0, 0.5, 0] });
  for (const s of [-1, 1]) netz(new THREE.BoxGeometry(0.05, 0.09, 0.02), griff, { ort: k.clone().add(V(s * 0.13 - 0.085, 0.10, -0.15 + s * 0.07)), dreh: [0, 0.5, 0] });
  stab(k.clone().add(V(0.05, 0.18, 0)), k.clone().add(V(0.05, 0.25, 0)), 0.035, griff);
  netz(new THREE.CylinderGeometry(0.095, 0.085, 0.11, 16), metall, { ort: k.clone().add(V(0.05, 0.31, 0)) });
  netz(new THREE.TorusGeometry(0.07, 0.006, 6, 16, Math.PI), griff, { ort: k.clone().add(V(0.05, 0.36, 0)) });
  // Aufgeschossenes Seil
  for (let i = 0; i < 6; i++) netz(new THREE.TorusGeometry(0.19 - i * 0.008, 0.017, 6, 30), material({ color: i % 2 ? 0x2f6f8f : 0x3c86a8 }, { staub: 0.3 }),
    { ort: stelle(-1.45 + (rauschen(i, 3) - 0.5) * 0.06, -0.85 + (rauschen(i, 9) - 0.5) * 0.06, 0.03 + i * 0.022), dreh: [Math.PI / 2 + (rauschen(i, 5) - 0.5) * 0.25, 0, 0], schatten: false });

  // ---------- Erloschenes Lagerfeuer ----------
  if (lagerfeuer) {
    const FX = -0.78, FZ = -2.30, f = stelle(FX, FZ);
    // Asche und verrußter, angetauter Schnee
    netz(flaeche(32, 6, (a, b) => { const w = -a * Math.PI * 2, r = b * 0.50 * (1 + 0.18 * rauschen(a * 9, 3)); const px = FX + Math.cos(w) * r, pz = FZ + Math.sin(w) * r; return V(px, grund(px, pz) + 0.022 + 0.025 * (1 - b) * rauschen(px * 17, pz * 17), pz); }),
      material({ map: leinwand(128, 128, (g) => {
        for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x += 2) { const q = y / 128, hell = 26 + rauschen(x * 0.3, y * 0.3) * 55 + (rauschen(x * 0.9, y * 0.11) > 0.72 ? 70 : 0) + glatt(0.55, 1, q) * 110; g.fillStyle = `rgb(${hell * 0.98},${hell},${hell * 1.05})`; g.fillRect(x, 127 - y, 2, 1); }
      }) }, { staub: 0 }), { schatten: false });
    const stein = new THREE.DodecahedronGeometry(1, 1), so = stein.attributes.position;
    for (let i = 0; i < so.count; i++) { const g = 0.75 + 0.5 * rauschen(so.getX(i) * 3 + so.getY(i) * 5, so.getZ(i) * 4); so.setXYZ(i, so.getX(i) * g, so.getY(i) * g, so.getZ(i) * g); }
    stein.computeVertexNormals();
    const fels = material({ color: 0x47433f, flatShading: true }, { staub: 0.55 });
    for (let i = 0; i < 11; i++) {
      const w = (i + 0.4 * rauschen(i, 7)) / 11 * Math.PI * 2, px = FX + Math.cos(w) * 0.38, pz = FZ + Math.sin(w) * 0.38, r = 0.055 + 0.035 * rauschen(i * 3, 1);
      netz(stein.clone(), fels, { ort: V(px, grund(px, pz) + r * 0.45, pz), dreh: [i, i * 2.1, 0], mass: V(r * 1.15, r * 0.8, r) });
    }
    // Verkohlte Äste, kreuz und quer zusammengefallen
    const kohle = material({ color: 0x17120f }, { staub: 0.2 }), bruch = material({ color: 0x7b7570 }, { staub: 0.2 });
    for (let i = 0; i < 6; i++) {
      const w = i * 1.13 + 0.4, l = 0.24 + 0.12 * rauschen(i, 11);
      const a = f.clone().add(V(Math.cos(w) * l, 0.05, Math.sin(w) * l)), b = f.clone().add(V(-Math.cos(w) * 0.05, 0.07 + i % 3 * 0.035, -Math.sin(w) * 0.05));
      stab(a, b, 0.030 - (i % 3) * 0.004, kohle);
      netz(new THREE.CylinderGeometry(0.027 - (i % 3) * 0.004, 0.027 - (i % 3) * 0.004, 0.008, 8), bruch, { ort: a, dreh: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize()), schatten: false });
    }
    gruppe.localToWorld(welt.set(FX, 0, FZ));
    boden.hindernisse.push({ x: welt.x, z: welt.z, r: 0.5 });
  }

  boden.hindernisse.push({ x, z, r: 1.4 });
  return gruppe;
}
