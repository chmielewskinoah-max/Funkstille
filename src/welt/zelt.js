// Maras Lager am Start: Firstzelt mit offenem Eingang, Gestänge und Leinen, Schnee darauf und daran,
// Packtasche, Seil, Eispickel und ein erloschenes Lagerfeuer. Alles wird hier berechnet, es gibt keine Modelldateien.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { rauschen } from './rauschen.js';

const BREIT = 0.98, LANG = 1.30, HOCH = 1.24;   // halbe Breite, halbe Länge, Höhe in Metern
/** Wie stark das Zelt im Wind wackelt. 0 = steht still, 2 = doppelt so stark */
const WACKELN = 1;
const FARBE = { oben: '#d07a3f', unten: '#ad5c2a', verstaerkt: '#7d4120', wanne: '#2a2b2d' };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const OBEN = V(0, 1, 0);
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const glocke = (x, breit) => Math.exp(-((x / breit) ** 2));
const SCHRAEG = Math.hypot(BREIT, HOCH);                 // Länge der Dachschräge
const first = (v) => HOCH * (1 - 0.055 * (1 - v * v));   // der First hängt in der Mitte etwas durch
const NEIGUNG = V(HOCH, BREIT, 0).normalize();           // zeigt vom rechten Dach nach außen

// ---------- Form ----------
/** Ein Punkt auf dem Dach. s = -1 links / 1 rechts, u = 0 Boden bis 1 First, v = -1 vorn bis 1 hinten */
function dach(s, u, v, mehr = 0) {
  const bauch = Math.sin(Math.PI * Math.min(1, u)), mitte = 1 - v ** 4;
  let aus = -0.085 * bauch * mitte;                                                   // der Stoff hängt durch
  for (const q of [-0.5, 0.5]) aus += 0.085 * Math.exp(-(((u - 0.52) / 0.17) ** 2 + ((v - q) / 0.24) ** 2)); // die Leinen ziehen ihn heraus
  aus += (rauschen(v * 5 + s * 5 + u * 2, u * 4) - 0.5) * 0.05 * bauch * mitte;
  aus += mehr;
  return V(s * (BREIT * (1 - u) + NEIGUNG.x * aus), first(v) * u + NEIGUNG.y * aus * (u > 0.02 ? 1 : 0), v * LANG * (1 - 0.015 * Math.sin(Math.PI * u)));
}
/** Ein Punkt auf einer Giebelwand. t = -1 bis 1 quer, u = Höhe, ende = -1 vorn / 1 hinten */
const giebel = (t, u, ende, mehr = 0) => V(t * BREIT * (1 - u), first(ende) * u, ende * (LANG - 0.03 * Math.sin(Math.PI * u) * (1 - t * t) + mehr));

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
/** Rohr entlang einer Kurve, dessen Dicke sich ändert: dicke(0 bis 1) */
function rohr(punkte, dicke, teile = 24, rund = 7, zu = false) {
  const kurve = new THREE.CatmullRomCurve3(punkte, zu), geo = new THREE.TubeGeometry(kurve, teile, 1, rund, zu), o = geo.attributes.position, m = V();
  for (let j = 0; j <= teile; j++) {
    kurve.getPointAt(zu ? (j % teile) / teile : j / teile, m);
    for (let i = 0; i <= rund; i++) { const n = j * (rund + 1) + i, r = typeof dicke === 'number' ? dicke : dicke(j / teile, i % rund / rund); o.setXYZ(n, m.x + (o.getX(n) - m.x) * r, m.y + (o.getY(n) - m.y) * r, m.z + (o.getZ(n) - m.z) * r); }
  }
  if (typeof dicke !== 'number') geo.computeVertexNormals();
  return geo;
}

// ---------- Oberflächen ----------
const strich = (g, punkte, farbe, breite, muster = []) => { g.strokeStyle = farbe; g.lineWidth = breite; g.lineCap = 'round'; g.setLineDash(muster); g.beginPath(); punkte.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const flaecheFuellen = (g, punkte, farbe) => { g.fillStyle = farbe; g.beginPath(); punkte.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
/** Doppelte Naht: zwei feine Stichreihen auf einem dunkleren Streifen */
const naht = (g, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = [-dy / l, dx / l], neben = (w) => [a, b].map(([x, y]) => [x + n[0] * w, y + n[1] * w]);
  strich(g, neben(0), 'rgba(45,18,6,0.30)', 9); strich(g, neben(-3), 'rgba(35,14,4,0.55)', 1.4, [5, 4]); strich(g, neben(3), 'rgba(35,14,4,0.55)', 1.4, [5, 4]); strich(g, neben(4.6), 'rgba(255,215,175,0.16)', 1.2);
};
/**
 * Baut Farbe und Falten einer Oberfläche. meter = echte Größe [breit, hoch]; hoehe(x, y) = Falten in Metern (y von unten);
 * male(g, B, H) zeichnet die Farbe. Die Falten dunkeln die Farbe ab und geben dem Licht die Richtung.
 */
function oberflaeche(B, H, meter, hoehe, male, tiefe = 26) {
  const b = B / 2, h = H / 2, f = new Float32Array(b * h), richtung = new Uint8Array(b * h * 4), px = meter[0] / b, py = meter[1] / h;
  for (let j = 0; j < h; j++) for (let i = 0; i < b; i++) f[j * b + i] = hoehe((i + 0.5) * px, (j + 0.5) * py);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < b; i++, k++) {
    const l = Math.max(0, i - 1), r = Math.min(b - 1, i + 1), u = Math.max(0, j - 1), o = Math.min(h - 1, j + 1);
    const gx = (f[j * b + l] - f[j * b + r]) / ((r - l) * px), gy = (f[u * b + i] - f[o * b + i]) / ((o - u) * py), n = 1 / Math.hypot(gx, gy, 1);
    richtung.set([127.5 + gx * n * 127, 127.5 + gy * n * 127, 127.5 + n * 127, 255], k * 4);
  }
  const falten = new THREE.DataTexture(richtung, b, h, THREE.RGBAFormat);
  falten.minFilter = THREE.LinearMipmapLinearFilter; falten.magFilter = THREE.LinearFilter; falten.generateMipmaps = true; falten.anisotropy = 4; falten.needsUpdate = true;
  const leinwand = document.createElement('canvas'); leinwand.width = B; leinwand.height = H;
  const g = leinwand.getContext('2d', { willReadFrequently: true }); male(g, B, H);
  const bild = g.getImageData(0, 0, B, H), d = bild.data;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < B; x++, k += 4) {
    const hell = Math.min(1.16, Math.max(0.62, 1 + f[(h - 1 - (y >> 1)) * b + (x >> 1)] * tiefe));
    d[k] *= hell; d[k + 1] *= hell; d[k + 2] *= hell;
  }
  g.putImageData(bild, 0, 0);
  const map = new THREE.CanvasTexture(leinwand); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map, normalMap: falten };
}
/** Falten, die sternförmig von einem Zugpunkt in den Stoff laufen */
const zug = (x, y, px, py, laenge, saat) => {
  const dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1e-4; if (d > laenge * 2.4) return 0;
  const c = dx / d, s = dy / d;
  return ((rauschen(c * 4.2 + saat, s * 4.2 + d * 0.5) - 0.5) + (rauschen(c * 9 + saat * 2, s * 9 + d) - 0.5) * 0.45) * Math.exp(-((d / laenge) ** 1.3)) * glatt(0, 0.12, d);
};
/** Sonne und Wetter haben den Stoff ausgeblichen, unten ist er feucht, schmutzig und voll Reif */
const altern = (g, B, H, saat) => {
  for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(40,16,4,0.030)' : 'rgba(255,220,185,0.026)'; g.beginPath(); g.ellipse(rauschen(i * 7.3, saat) * B * 1.3 - B * 0.15, rauschen(i * 3.1, saat + 9) * H * 1.3 - H * 0.15, 20 + rauschen(i, 4) * 90, 12 + rauschen(i, 7) * 50, rauschen(i, 2) * 6, 0, 7); g.fill(); }
  const nass = g.createLinearGradient(0, H, 0, H * 0.45); nass.addColorStop(0, 'rgba(30,14,8,0.26)'); nass.addColorStop(1, 'rgba(30,14,8,0)'); g.fillStyle = nass; g.fillRect(0, 0, B, H);
};
const reif = (g, B, H, saat) => {
  for (let i = 0; i < 9000; i++) {
    const x = rauschen(i * 1.37, saat + 13) * B * 1.3 - B * 0.15, hoch = 0.05 + 0.20 * rauschen(x * 0.012, saat), y = (i * 0.61803 % 1) ** 1.6;
    g.fillStyle = `rgba(222,232,240,${(1 - y) * 0.22 * rauschen(x * 0.03, y * 5 + saat)})`; g.beginPath(); g.ellipse(x, H * (1.01 - y * hoch - 0.02), 1.5 + rauschen(i, 6) * 5, 0.6 + rauschen(i, 9) * 1.4, 0, 0, 7); g.fill();
  }
};
const verlauf = (g, B, H) => { const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, FARBE.oben); f.addColorStop(1, FARBE.unten); g.fillStyle = f; g.fillRect(0, 0, B, H); };

function dachStoff() {
  const L = LANG * 2, h = SCHRAEG, naehte = [L * 0.25, L * 0.5, L * 0.75];
  return oberflaeche(1024, 640, [L, h], (x, y) => {
    let f = (rauschen(x * 3.1, y * 2.3 + 7) - 0.5) * 0.016;                                         // weiche Wellen
    f += 0.030 * (zug(x, y, L * 0.25, h * 0.52, 0.34, 3) + zug(x, y, L * 0.75, h * 0.52, 0.34, 11));  // Leinen
    f += 0.030 * (zug(x, y, 0, 0, 0.45, 21) + zug(x, y, L, 0, 0.45, 31) + zug(x, y, 0, h, 0.40, 41) + zug(x, y, L, h, 0.40, 51));
    for (const n of naehte) f += 0.0016 * glocke(x - n, 0.012) + (rauschen(y * 26, n * 9) - 0.5) * 0.0045 * Math.exp(-Math.abs(x - n) / 0.05); // der Faden zieht den Stoff kraus
    f += (rauschen(x * 24, 5) - 0.5) * 0.006 * Math.exp(-Math.abs(y - h * 0.13) / 0.06) + (rauschen(x * 21, 8) - 0.5) * 0.006 * Math.exp(-(h - y) / 0.07);
    return f;
  }, (g, B, H) => {
    const y = (u) => (1 - u) * H;
    verlauf(g, B, H); altern(g, B, H, 1);
    for (const n of naehte) naht(g, [n / L * B, 0], [n / L * B, y(0.13)]);
    // Verstärkungen, wo die Leinen ziehen
    for (const x of [B * 0.25, B * 0.75]) { flaecheFuellen(g, [[x, y(0.60)], [x + 34, y(0.52)], [x, y(0.44)], [x - 34, y(0.52)]], FARBE.verstaerkt); naht(g, [x - 26, y(0.52)], [x + 26, y(0.52)]); }
    // Flicken: das Zelt hat schon einiges mitgemacht
    g.save(); g.translate(B * 0.61, y(0.33)); g.rotate(0.09); g.fillStyle = '#94643a'; g.fillRect(-36, -26, 72, 52); g.strokeStyle = 'rgba(40,18,8,0.7)'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.strokeRect(-32, -22, 64, 44); g.restore();
    g.fillStyle = FARBE.verstaerkt; g.fillRect(0, 0, B, H * 0.04); naht(g, [0, H * 0.044], [B, H * 0.044]);
    g.fillStyle = FARBE.wanne; g.fillRect(0, y(0.12), B, H); naht(g, [0, y(0.12)], [B, y(0.12)]);
    reif(g, B, H, 2);
  });
}
function giebelStoff() {
  const b = BREIT * 2, h = HOCH;
  return oberflaeche(768, 512, [b, h], (x, y) => {
    let f = (rauschen(x * 3.7 + 20, y * 2.6) - 0.5) * 0.014;
    f += 0.030 * (zug(x, y, 0, 0, 0.42, 61) + zug(x, y, b, 0, 0.42, 71) + zug(x, y, b / 2, h, 0.50, 81));
    f += (rauschen(x * 6 + y * 9, 3) - 0.5) * 0.010 * glatt(0.9, 0.2, y / h);
    return f;
  }, (g, B, H) => {
    const p = (t, u) => [(t * (1 - u) * 0.5 + 0.5) * B, (1 - u) * H];
    verlauf(g, B, H); altern(g, B, H, 5);
    flaecheFuellen(g, [p(-1, 0), p(-0.74, 0), p(-0.86, 0.20)], FARBE.verstaerkt); flaecheFuellen(g, [p(1, 0), p(0.74, 0), p(0.86, 0.20)], FARBE.verstaerkt); flaecheFuellen(g, [p(0, 1), p(-1, 0.86), p(1, 0.86)], FARBE.verstaerkt);
    naht(g, p(-0.62, 0), p(-0.30, 0.62)); naht(g, p(0.62, 0), p(0.30, 0.62)); naht(g, p(-1, 0.86), p(1, 0.86));
    g.fillStyle = FARBE.wanne; g.fillRect(0, H * 0.89, B, H); naht(g, [0, H * 0.89], [B, H * 0.89]);
    reif(g, B, H, 8);
  });
}
/** Einfaches Bild ohne Falten, zum Beispiel für Seil und Asche */
const bild = (B, H, male) => { const f = document.createElement('canvas'); f.width = B; f.height = H; male(f.getContext('2d'), B, H); const t = new THREE.CanvasTexture(f); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
/** Das Licht der Lampe drinnen, wie es durch den Stoff scheint */
const scheinBild = () => bild(128, 64, (g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 64);
  const k = g.createRadialGradient(50, 46, 2, 50, 46, 52); k.addColorStop(0, 'rgba(255,150,60,0.9)'); k.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = k; g.fillRect(0, 0, 128, 56);
});

export function erstelleZelt(boden, { drehung, lagerfeuer = true }, felsen) {
  const { x, z } = boden.zeltplatz, gruppe = new THREE.Group(), boden0 = boden.hoehe(x, z) - 0.05;
  gruppe.name = 'lager'; gruppe.position.set(x, boden0, z); gruppe.rotation.y = THREE.MathUtils.degToRad(drehung);
  gruppe.updateMatrixWorld();
  const welt = V();
  /** wie hoch der Schnee an dieser Stelle liegt, in Zelt-Maßen */
  const grund = (lx, lz) => { gruppe.localToWorld(welt.set(lx, 0, lz)); return boden.hoehe(welt.x, welt.z) - boden0; };
  const stelle = (lx, lz, plus = 0) => V(lx, grund(lx, lz) + plus, lz);

  const material = (werte, { staub = 0.1, stueck, glanz } = {}) => mitAtmosphaere(glanz ? new THREE.MeshPhongMaterial({ shininess: 45, specular: glanz, ...werte }) : new THREE.MeshLambertMaterial(werte), { art: 'figur', staub, festesLicht: 0.85, stueck });
  // Alles am Zelt wackelt gemeinsam: oben am meisten, am Boden gar nicht. Freier Stoff flattert zusätzlich.
  const wind = {
    name: 'zeltwind', saum: 0.10, punktKopf: 'uniform float uZeit, uSturm; attribute float frei;',
    form: `{ float boe = ${WACKELN.toFixed(2)} * (0.35 + uSturm) * (0.75 + 0.25 * sin(uZeit * 0.9) * sin(uZeit * 0.37 + 2.0));
      float hoch = clamp(position.y / ${HOCH.toFixed(2)}, 0.0, 1.2); hoch *= hoch;
      float schwanken = sin(uZeit * 2.3 + position.z * 0.8) * 0.65 + sin(uZeit * 5.1 + position.z * 1.7) * 0.35;
      transformed.x += schwanken * hoch * boe * 0.055;
      transformed.z += sin(uZeit * 1.7 + 1.0) * hoch * boe * 0.018;
      float welle = sin(uZeit * 9.0 + position.z * 5.0 + position.y * 4.0) * 0.6 + sin(uZeit * 15.0 - position.z * 9.0 + position.x * 7.0) * 0.4;
      transformed += normal * welle * frei * boe * 0.032; }`,
  };
  const tuch = (werte, o = {}) => material(werte, { stueck: wind, staub: 0.03, ...o });

  // Teile mit gleichem Material werden am Ende zu einem Netz zusammengefasst: das zeichnet sich viel schneller
  const stapel = new Map();
  const netz = (geo, mat, { ort, dreh, mass, schatten = true } = {}) => {
    if (geo.attributes.normal.array.constructor !== Float32Array) { const n = geo.attributes.normal; geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n.count }, (_, i) => [n.getX(i), n.getY(i), n.getZ(i)]).flat(), 3)); }
    if (ort || dreh || mass) geo.applyMatrix4(new THREE.Matrix4().compose(ort ?? V(), dreh instanceof THREE.Quaternion ? dreh : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(dreh ?? [0, 0, 0]))), mass ?? V(1, 1, 1)));
    const nr = `${mat.id}-${schatten}`; if (!stapel.has(nr)) stapel.set(nr, { mat, schatten, liste: [] });
    stapel.get(nr).liste.push(geo);
  };
  const fertig = () => {
    for (const { mat, schatten, liste } of stapel.values()) {
      const n = liste.reduce((s, g) => s + g.attributes.position.count, 0), aus = { position: [n, 3], normal: [n, 3], uv: [n, 2], frei: [n, 1] }, index = [], geo = new THREE.BufferGeometry();
      for (const k in aus) {
        const [, je] = aus[k], feld = new Float32Array(n * je); let ab = 0;
        for (const g of liste) { const a = g.attributes[k]; if (a) for (let i = 0; i < a.count; i++) for (let c = 0; c < je; c++) feld[(ab + i) * je + c] = a.getComponent(i, c); ab += g.attributes.position.count; }
        geo.setAttribute(k, new THREE.BufferAttribute(feld, je));
      }
      let ab = 0; for (const g of liste) { const c = g.attributes.position.count; if (g.index) for (const i of g.index.array) index.push(i + ab); else for (let i = 0; i < c; i++) index.push(i + ab); ab += c; }
      geo.setIndex(index);
      const m = new THREE.Mesh(geo, mat); m.name = 'zelt'; m.castShadow = schatten; m.receiveShadow = true; gruppe.add(m);
    }
  };
  const stab = (a, b, r, mat, schatten = true, r2 = r) => {
    const l = a.distanceTo(b);
    netz(new THREE.CylinderGeometry(r2, r, l, 8, Math.max(1, Math.round(l * 6))), mat, { ort: a.clone().add(b).multiplyScalar(0.5), dreh: new THREE.Quaternion().setFromUnitVectors(OBEN, b.clone().sub(a).normalize()), schatten });
  };
  const reihe = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i));

  // ---------- Stoff ----------
  const schein = scheinBild(), leuchtet = { emissive: 0xffffff, emissiveMap: schein };
  const aussen = tuch({ ...dachStoff(), ...leuchtet, emissiveIntensity: 0.12, side: THREE.DoubleSide }), wandMat = tuch({ ...giebelStoff(), ...leuchtet, emissiveIntensity: 0.10, side: THREE.DoubleSide });
  const borte = tuch({ color: 0x3a2115 }), dunkel = tuch({ color: 0x1f1c1b });
  const flattert = (a, b) => Math.sin(Math.PI * b) * (1 - (2 * a - 1) ** 4);
  for (const s of [-1, 1]) {
    // a läuft so herum, dass die Vorderseite der Dreiecke nach außen zeigt
    netz(flaeche(56, 30, (a, b) => dach(s, b, s * (1 - 2 * a)), (a, b) => [(s > 0 ? a : 1 - a), b], flattert), aussen, { schatten: false });
    for (const v of [-1, 1]) netz(rohr(reihe(9, (i) => dach(s, i, v, 0.003)), 0.0075, 20, 6), borte, { schatten: false });
  }
  netz(rohr(reihe(13, (i) => V(0, first(i * 2 - 1) + 0.004, (i * 2 - 1) * LANG)), 0.012, 30, 7), borte, { schatten: false });
  // Den Schatten wirft eine unsichtbare Hülle knapp unter dem Stoff. Sonst wirft der Stoff fleckige Schatten auf sich selbst.
  const huelle = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { netz(flaeche(12, 8, (a, b) => dach(s, b * 0.97, (2 * a - 1) * 0.95, -0.05)), huelle); }
  netz(flaeche(6, 6, (a, b) => giebel((2 * a - 1) * 0.95, b * 0.95, 1, -0.07)), huelle);

  // Giebel: hinten zu, vorn mit offenem Eingang
  const wandFlaeche = (ende, von, bis, M = 16) => netz(flaeche(M, 26,
    (a, b) => { const u = b * 0.999, t = von(u) + (bis(u) - von(u)) * a; return giebel(t, u, ende); },
    (a, b) => { const u = b * 0.999, t = von(u) + (bis(u) - von(u)) * a; return [t * (1 - u) * 0.5 + 0.5, u]; },
    (a, b) => Math.sin(Math.PI * a) * Math.sin(Math.PI * b) * 0.6), wandMat, { schatten: false });
  wandFlaeche(1, () => -1, () => 1, 26);
  const TUER = 0.80, LINKS = 0.58, RECHTS = 0.20;            // Höhe und halbe Breiten des Eingangs
  const rand = (breit) => (u) => (u < TUER ? breit * (1 - (u / TUER) ** 1.6) : 0);  // als Anteil der Wandbreite
  wandFlaeche(-1, () => -1, (u) => -rand(LINKS)(u));
  wandFlaeche(-1, rand(RECHTS), () => 1);
  const saum = (breit, s, mehr = 0.006) => reihe(16, (i) => { const u = i * TUER; return giebel(s * rand(breit)(u), u, -1, mehr); });
  for (const [breit, s] of [[LINKS, -1], [RECHTS, 1]]) netz(rohr(saum(breit, s), 0.007, 40, 6), borte, { schatten: false });
  netz(rohr(saum(RECHTS, 1, 0.011).map((p) => p.add(V(-0.008, 0, 0))), 0.003, 40, 5), tuch({ color: 0x85868a }, { glanz: 0x555555 }), { schatten: false });
  // Die offene Türhälfte ist zur Seite gerafft und festgebunden, darunter fällt der Stoff in Falten
  const RAFF = 0.36, raffen = (u) => { const auf = u / TUER; return 0.035 + 0.17 * glatt(RAFF, 0, auf) + 0.055 * glocke(auf - 0.72, 0.22); };
  netz(flaeche(44, 40, (a, b) => {
    const u = TUER * (0.015 + 0.975 * b), w = raffen(u), p = giebel(-rand(LINKS)(u), u, -1), eng = glocke(b - RAFF, 0.07);
    const falte = Math.sin(a * Math.PI * 7 + rauschen(b * 5, 3) * 2.2) * (0.021 - 0.010 * eng) * glatt(1.02, 0.8, b);
    return V(p.x + 0.02 - a * w - 0.05 * eng, p.y, p.z - 0.020 - Math.sin(a * Math.PI) * (0.030 + 0.018 * glatt(0.3, 0, b)) - falte * Math.sin(a * Math.PI) ** 0.5);
  }, (a, b) => [0.30 + a * 0.10, 0.16 + b * 0.62], (a, b) => 0.7 * glatt(RAFF, 0, b) * a), wandMat);
  { const u = TUER * RAFF, p = giebel(-rand(LINKS)(u), u, -1); netz(new THREE.TorusGeometry(0.030, 0.007, 6, 18), dunkel, { ort: V(p.x - 0.047, p.y, p.z - 0.036), dreh: [Math.PI / 2 - 0.12, 0.25, 0], mass: V(1.0, 0.95, 1.5), schatten: false }); }
  // Lüftung hinten
  netz(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 14, 1, true), tuch({ color: 0x54290f, side: THREE.DoubleSide }), { ort: V(0, HOCH * 0.70, LANG + 0.05), dreh: [Math.PI / 2 + 0.5, 0, 0] });

  // ---------- Gestänge und Leinen ----------
  const alu = tuch({ color: 0x6f757c }, { glanz: 0x8a9098 }), leine = tuch({ color: 0xb9ad84 }), hering = material({ color: 0x777c82 }, { glanz: 0x90969c });
  stab(V(0, first(-1) + 0.012, -LANG - 0.05), V(0, first(1) + 0.012, LANG + 0.05), 0.010, alu);
  /** Leine zu einem Hering im Schnee. Er kommt nur dorthin, wo der Boden flach genug ist, nie in die Felswand. */
  const spanne = (von, rx, rz, laenge) => {
    const l = Math.hypot(rx, rz); rx /= l; rz /= l;
    let weit = laenge; while (weit > 0.5 && grund(von.x + rx * weit, von.z + rz * weit) > 0.26) weit -= 0.08;
    if (weit <= 0.5) return;
    const u = stelle(von.x + rx * weit, von.z + rz * weit, 0.045), zurueck = V(-rx, 0, -rz);
    netz(rohr(reihe(7, (i) => von.clone().lerp(u, i).add(V(0, -0.03 * Math.sin(Math.PI * i), 0))), 0.0032, 14, 5), leine, { schatten: false });
    const m = von.clone().lerp(u, 0.74); m.y -= 0.022;
    netz(new THREE.BoxGeometry(0.012, 0.045, 0.02), dunkel, { ort: m, dreh: [0, Math.atan2(rx, rz), 0], schatten: false });
    stab(u.clone().addScaledVector(zurueck, 0.05).add(V(0, -0.16, 0)), u.clone().addScaledVector(zurueck, -0.02).add(V(0, 0.035, 0)), 0.0065, hering);
    netz(new THREE.TorusGeometry(0.010, 0.0035, 5, 12), leine, { ort: u, dreh: [Math.PI / 2, 0, 0], schatten: false });
  };
  for (const e of [-1, 1]) {
    const zs = e * (LANG + 0.045), spitze = V(0, first(e) + 0.085, zs);
    stab(V(0, -0.05, zs), V(0, first(e) * 0.52, zs), 0.0125, alu); stab(V(0, first(e) * 0.50, zs), spitze, 0.0105, alu);
    stab(V(0, first(e) * 0.50, zs), V(0, first(e) * 0.545, zs), 0.0155, dunkel);
    netz(new THREE.SphereGeometry(0.015, 10, 8), dunkel, { ort: spitze });
    for (const s of [-1, 1]) { spanne(V(0, first(e) + 0.05, zs), s * 0.62, e, 1.35); spanne(dach(s, 0.53, e * 0.5, 0.006), s, e * 0.32, 1.15); }
    // Knoten, an denen die Leinen festgemacht sind
    netz(new THREE.TorusGeometry(0.014, 0.0055, 6, 12), leine, { ort: V(0, first(e) + 0.05, zs), dreh: [Math.PI / 2, 0, 0], schatten: false });
  }
  // Ein schmales, ausgefranstes Band an der vorderen Stange zeigt, wie es weht (Windrichtung wie im Schnee)
  {
    const r = V(0.90, 0, 0.436).applyAxisAngle(OBEN, -gruppe.rotation.y), a = V(0, first(-1) + 0.065, -LANG - 0.045), q = V(-r.z, 0, r.x);
    netz(flaeche(22, 2, (i, j) => a.clone().addScaledVector(r, i * 0.40).addScaledVector(q, 0.030 * Math.sin(i * 9) * i).add(V(0, -i * i * 0.13 - (j - 0.5) * 0.030 * (1 - 0.35 * i * rauschen(i * 9, j)), 0)), undefined, (i) => i * 1.5), tuch({ color: 0x8e2f22, side: THREE.DoubleSide }), { schatten: false });
  }

  // ---------- Drinnen ----------
  const drin = (color, hell = 0.10, mehr = {}) => material({ color, emissive: new THREE.Color(color).lerp(new THREE.Color(0xff8a3a), 0.25).multiplyScalar(hell), ...mehr }, { staub: 0 });
  netz(new THREE.PlaneGeometry(BREIT * 1.9, LANG * 1.96), drin(0x35312e), { ort: V(0, 0.07, 0), dreh: [-Math.PI / 2, 0, 0], schatten: false });
  const matte = flaeche(4, 70, (a, b) => V(-0.62 + a * 0.62, 0.095 + 0.008 * Math.sin(b * 220), 0.98 - b * 1.95));  // Isomatte mit Rillen
  netz(matte, drin(0x8c7a3c, 0.10, { side: THREE.DoubleSide }), { schatten: false });
  const sack = new THREE.CapsuleGeometry(0.24, 1.15, 10, 26, 46), o = sack.attributes.position;             // Schlafsack mit Steppkammern
  for (let i = 0; i < o.count; i++) {
    const y = o.getY(i), kammer = Math.abs(Math.sin(y * 19)) ** 0.5, k = 0.86 + 0.12 * kammer - 0.16 * glatt(0.1, -0.8, y) + (rauschen(y * 5, o.getX(i) * 9) - 0.5) * 0.07;
    o.setXYZ(i, o.getX(i) * k, y, o.getZ(i) * k * 0.55);
  }
  sack.computeVertexNormals();
  netz(sack, drin(0x34444c, 0.05), { ort: V(-0.30, 0.20, 0.02), dreh: [-Math.PI / 2, 0, 0.05], schatten: false });
  netz(new THREE.CapsuleGeometry(0.10, 0.26, 6, 14), drin(0x8d877a), { ort: V(-0.30, 0.22, 0.84), dreh: [0, 0, Math.PI / 2], mass: V(0.7, 1, 1), schatten: false });
  netz(new THREE.CylinderGeometry(0.045, 0.055, 0.06, 14), dunkel, { ort: V(0.26, 0.10, -0.35), schatten: false });
  netz(new THREE.CylinderGeometry(0.032, 0.032, 0.075, 14), new THREE.MeshBasicMaterial({ color: 0xffc880 }), { ort: V(0.26, 0.165, -0.35), schatten: false });
  netz(new THREE.ConeGeometry(0.052, 0.04, 14), dunkel, { ort: V(0.26, 0.222, -0.35), schatten: false });

  // ---------- Schnee ----------
  const KORN = /* glsl */`{ vec4 g1 = texture2D(uRauschen, vStelle.zy * 0.8 + 0.2), g2 = texture2D(uRauschen, vStelle.zy * 2.9);
    normal = normalize(normal + (viewMatrix * vec4((g1.r - 0.5) * 0.45 + (g2.r - 0.5) * 0.55, 0.0, (g1.g - 0.5) * 0.45 + (g2.g - 0.5) * 0.55, 0.0)).xyz);
    diffuseColor.rgb *= 0.86 + 0.24 * g2.a; }`;
  const schnee = material({ color: 0xb9cddc, side: THREE.DoubleSide }, { staub: 0, stueck: { ...wind, name: 'zeltschnee', punktKopf: `${wind.punktKopf} varying vec3 vStelle;`, punkt: 'vStelle = position;', kopf: 'varying vec3 vStelle;', oberflaeche: KORN } });
  // Auf dem Dach ist eine Schneeplatte liegen geblieben: dicke, runde Abbruchkante, auf der Wetterseite weiter unten
  for (const [s, von, breit] of [[1, 0.90, 0.62], [-1, 0.97, 0.22]]) {
    const kante = (v) => Math.min(0.985, von - breit * glatt(0.30, 0.85, rauschen(v * 1.7 + 4 + s, 2.2)) - 0.07 * rauschen(v * 6.5, 5.1 + s) - 0.03 * rauschen(v * 21, 1.4 + s));
    netz(flaeche(150, 14, (a, b) => {
      const v = s * (1 - 2 * a) * 0.995, k = kante(v), q = b ** 1.8, lippe = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, q * (1 - k) / 0.05)) ** 2)), ende = glatt(1, 0.96, Math.abs(v));
      return dach(s, k + (1 - k) * q, v, 0.002 + lippe * (0.35 + 0.65 * ende) * (0.026 + 0.030 * rauschen(v * 4, q * 3 + s) + 0.010 * rauschen(v * 15, q * 9)));
    }), schnee, { schatten: false });
  }
  // Schneewehe rundherum: am Eingang flach, hinten und auf der Wetterseite hoch
  const R = 20, U = 120, ort = [], index = [], licht = [], hangN = [], ausUm = [], DREH = new THREE.Quaternion().setFromAxisAngle(OBEN, -gruppe.rotation.y), gf = {};
  for (let j = 0; j <= R; j++) for (let i = 0; i <= U; i++) {
    const w = (i / U) * Math.PI * 2, q = j / R, c = Math.cos(w), s = Math.sin(w), k = (c ** 4 + s ** 4) ** 0.25;
    const hinten = 0.5 + 0.5 * s, wetter = Math.max(0, c), tuer = 1 - glatt(0.55, 0.95, -s);
    const weit = 0.10 + q * (0.45 + 0.65 * hinten + 0.4 * wetter + 0.35 * rauschen(w * 3.1, 8.8));
    const px = (c / k) * (BREIT + weit), pz = (s / k) * (LANG + weit);
    const berg = (0.04 + 0.18 * hinten * hinten + 0.09 * wetter * wetter + 0.08 * rauschen(w * 5, 1.4)) * tuer * Math.sin(Math.PI * Math.min(1, q * 0.8 + 0.2)) + (rauschen(px * 6, pz * 6) - 0.5) * 0.035;
    const aus = 1 - glatt(0.30, 0.94, q); // läuft außen ganz flach in die Schneedecke aus
    ort.push(px, Math.min(grund(px, pz), 0.14 + 0.1 * (1 - q)) + (berg + 0.012) * aus - 0.012, pz);
    // Sonne, offener Himmel und am Rand auch die Lichtrichtung wie am Hang darunter, sonst sieht man eine Naht
    gruppe.localToWorld(welt.set(px, 0, pz));
    licht.push(boden.sonneBei(welt.x, welt.z), boden.offenBei(welt.x, welt.z)); boden.gefaelle(welt.x, welt.z, gf); hangN.push(V(-gf.x, 1, -gf.z).normalize().applyQuaternion(DREH)); ausUm.push(aus);
    if (i < U && j < R) { const n = j * (U + 1) + i; index.push(n, n + 1, n + U + 1, n + 1, n + U + 2, n + U + 1); }
  }
  const wehe = new THREE.BufferGeometry();
  wehe.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); wehe.setIndex(index); wehe.computeVertexNormals();
  { const n = wehe.attributes.normal, v = V(); hangN.forEach((h, i) => { v.fromBufferAttribute(n, i).lerp(h, 1 - ausUm[i]).normalize(); n.setXYZ(i, v.x, v.y, v.z); }); }
  wehe.setAttribute('licht', new THREE.Float32BufferAttribute(licht, 2));
  const weheNetz = new THREE.Mesh(wehe, mitAtmosphaere(new THREE.MeshLambertMaterial(), { art: 'hang', licht: true, ultra: boden.ultra })); weheNetz.receiveShadow = true; gruppe.add(weheNetz);

  // ---------- Packtasche ----------
  {
    const TL = 0.74, TR = 0.165, px = -1.34, pz = -1.66, dreh = -0.93, ax = Math.cos(dreh) * TL / 2, az = -Math.sin(dreh) * TL / 2;
    // liegt quer, damit man sie als Tasche erkennt, passt sich dem Hang an und ist etwas eingesunken
    const lage = { ort: stelle(px, pz, 0.040), dreh: [0, dreh, Math.atan2(grund(px + ax, pz + az) - grund(px - ax, pz - az), TL)] };
    const umfang = (b) => (1 - Math.abs(2 * b - 1) ** 7) ** 0.42;                       // rundliche Enden
    const punkt = (a, b, mehr = 0) => {
      const w = -a * Math.PI * 2 - Math.PI / 2, l = 2 * b - 1, r = umfang(b) * (TR + 0.014 * (rauschen(b * 7, Math.cos(w) * 2 + 5) - 0.5) - 0.010 * (glocke(l - 0.42, 0.05) + glocke(l + 0.42, 0.05))) + mehr;
      const y = Math.sin(w) * r; return V(l * TL / 2 * (1 + mehr), Math.max(y, -0.105) * 0.92 - 0.02 * glocke(l, 0.3) * glatt(0, 0.1, y), Math.cos(w) * r * 1.10);
    };
    const nylon = material({ ...oberflaeche(512, 512, [TL, TR * 6.3], (px, py) => {
      const l = px / TL * 2 - 1; let f = (rauschen(px * 11, py * 8) - 0.5) * 0.014;
      for (const m of [-0.42, 0.42]) f += (rauschen(py * 22, m * 5) - 0.5) * 0.012 * Math.exp(-Math.abs(l - m) / 0.16);
      return f + (rauschen(px * 26, py * 3) - 0.5) * 0.007 * Math.exp(-Math.abs(py / (TR * 6.3) - 0.5) / 0.06);
    }, (g, B, H) => {
      g.fillStyle = '#7d2f22'; g.fillRect(0, 0, B, H); altern(g, B, H, 21);
      for (const e of [0, B * 0.90]) { g.fillStyle = 'rgba(18,20,23,0.75)'; g.fillRect(e, 0, B * 0.10, H); }
      g.fillStyle = '#17181a'; g.fillRect(0, H * 0.485, B, H * 0.03); strich(g, [[B * 0.08, H * 0.5], [B * 0.92, H * 0.5]], '#75797d', 4, [2.5, 2.5]);   // Reißverschluss oben
      for (const m of [0.29, 0.71]) { g.fillStyle = '#15171a'; g.fillRect(B * m - 11, 0, 22, H); strich(g, [[B * m - 8, 0], [B * m - 8, H]], 'rgba(190,195,200,0.35)', 1, [4, 3]); strich(g, [[B * m + 8, 0], [B * m + 8, H]], 'rgba(190,195,200,0.35)', 1, [4, 3]); }
      for (const [von, bis] of [[0, 0.30], [1, 0.70]]) { const v = g.createLinearGradient(0, H * von, 0, H * bis); v.addColorStop(0, 'rgba(6,8,12,0.92)'); v.addColorStop(0.5, 'rgba(8,10,14,0.55)'); v.addColorStop(1, 'rgba(8,10,14,0)'); g.fillStyle = v; g.fillRect(0, Math.min(von, bis) * H, B, H * 0.30); } // unten dunkel, wo sie im Schnee liegt
    }, 22), side: THREE.DoubleSide }, { staub: 0.08 });
    netz(flaeche(40, 44, (a, b) => punkt(a, b), (a, b) => [b, a]), nylon, lage);
    const gurt = material({ color: 0x16181b }, { staub: 0.35 });
    for (const [m, kipp] of [[-0.42, 0.07], [0.42, -0.05]]) {                          // zwei Tragegriffe, umgefallen
      const kipppunkt = (i) => { const p = punkt(0.5 + 0.10, 0.5 + m * 0.5 * (1 - 2 * i), 0.004); return p.add(V(0, 0.055 * Math.sin(Math.PI * i), 0.075 * Math.sin(Math.PI * i) + kipp * 0.2)); };
      if (m < 0) netz(rohr(reihe(11, kipppunkt), 0.0075, 30, 6), gurt, lage);
      else netz(rohr(reihe(11, (i) => { const p = punkt(0.5 - 0.10, 0.5 + m * 0.5 * (1 - 2 * i), 0.004); return p.add(V(0, 0.075 * Math.sin(Math.PI * i), -0.045 * Math.sin(Math.PI * i))); }), 0.0075, 30, 6), gurt, lage);
    }
  }

  // ---------- Seil: aufgeschossen, liegt halb im Schnee ----------
  {
    const seil = material({ map: bild(32, 64, (g, B, H) => { g.fillStyle = '#4d6a78'; g.fillRect(0, 0, B, H); for (let k = -2; k < 4; k++) { strich(g, [[-4, k * 32], [B + 4, k * 32 + 40]], '#2c3f49', 5); strich(g, [[-4, k * 32 + 14], [B + 4, k * 32 + 54]], k % 2 ? '#a9693c' : '#6f8b98', 4); } }) }, { staub: 0.55 });
    const mitte = stelle(1.12, -1.72), dreh = 0.5, runden = 9, punkte = [];
    for (let i = 0; i <= runden * 16; i++) {
      const w = i / 16 * Math.PI * 2, n = i / 16, r = 0.150 + 0.045 * rauschen(n * 1.7, 3) + 0.010 * Math.sin(w * 2 + n), lx = Math.cos(w) * r * 1.35 + (rauschen(n, 8) - 0.5) * 0.035, lz = Math.sin(w) * r * 0.85 + (rauschen(n, 14) - 0.5) * 0.035;
      const px = mitte.x + lx * Math.cos(dreh) - lz * Math.sin(dreh), pz = mitte.z + lx * Math.sin(dreh) + lz * Math.cos(dreh);
      punkte.push(stelle(px, pz, 0.006 + n * 0.0065 + 0.008 * rauschen(w * 1.3, n)));
    }
    const ende = punkte[punkte.length - 1]; for (let i = 1; i <= 6; i++) punkte.push(stelle(ende.x + i * 0.055, ende.z - 0.03 * i + 0.03 * Math.sin(i * 1.6), i < 3 ? 0.045 - i * 0.012 : 0.008));
    const g = rohr(punkte, 0.0075, 620, 6), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.999), uv.setXY(i, uv.getY(i), uv.getX(i) * 170);
    netz(g, seil, { schatten: false });
  }

  // ---------- Eispickel: steckt mit dem Schaft im Schnee ----------
  {
    const lage = { ort: stelle(0.92, -1.42, -0.10), dreh: [0.07, 2.35, 0.10] }, stahl = material({ color: 0x8d949c }, { staub: 0.12, glanz: 0xaab2ba }), schaft = material({ color: 0x33383d }, { staub: 0.1, glanz: 0x4a5056 }), gummi = material({ color: 0x141517 }, { staub: 0.2 });
    netz(rohr(reihe(8, (i) => V(0.022 * glatt(0.55, 1, i), i * 0.60, 0)), 0.0115, 24, 10), schaft, { ...lage, mass: V(1.25, 1, 0.85) });
    netz(rohr([V(0, 0.10, 0), V(0, 0.18, 0), V(0, 0.27, 0)], (i) => 0.0145 + 0.0012 * Math.sin(i * 60), 40, 10), gummi, { ...lage, mass: V(1.25, 1, 0.85) });
    // Kopf: gebogene Haue mit Zähnen vorn, Schaufel hinten
    const kopf = new THREE.Shape(), bogenOben = (i) => [0.012 + i * 0.165, 0.628 - 0.058 * i ** 1.8], bogenUnten = (i) => [0.012 + i * 0.160, 0.603 - 0.052 * i ** 1.6];
    kopf.moveTo(-0.030, 0.627); for (const i of [0, 0.2, 0.4, 0.6, 0.8, 1]) kopf.lineTo(...bogenOben(i));
    kopf.lineTo(0.172, 0.556);
    for (let i = 9; i >= 1; i--) { const [px, py] = bogenUnten(i / 10); kopf.lineTo(px + 0.004, py + (i > 3 ? 0.005 : 0)); kopf.lineTo(px, py - (i > 3 ? 0.003 : 0)); }
    kopf.lineTo(0.034, 0.588); kopf.lineTo(0.004, 0.586); kopf.lineTo(-0.030, 0.606); kopf.lineTo(-0.030, 0.627);
    netz(new THREE.ExtrudeGeometry(kopf, { depth: 0.005, bevelEnabled: true, bevelSize: 0.0018, bevelThickness: 0.0022, bevelSegments: 2 }).translate(0, 0, -0.0025), stahl, lage);
    netz(flaeche(8, 8, (a, b) => V(-0.028 - b * 0.085, 0.617 - 0.030 * b * b + 0.005 * (2 * a - 1) ** 2 * b, (a - 0.5) * (0.012 + 0.052 * glatt(0, 0.7, b)))), material({ color: 0x8d949c, side: THREE.DoubleSide }, { staub: 0.3, glanz: 0xaab2ba }), lage);
    netz(rohr(reihe(12, (i) => V(0.018 + 0.030 * Math.sin(Math.PI * i) + 0.02 * i, 0.59 - 0.27 * Math.sin(Math.PI * i) ** 0.8, 0.016 + 0.05 * Math.sin(Math.PI * i))), 0.0042, 34, 5), material({ color: 0x7c2c20 }, { staub: 0.15 }), lage);   // Handschlaufe
  }

  // ---------- Erloschenes Lagerfeuer ----------
  if (lagerfeuer) {
    const FX = -0.12, FZ = -2.22, f = stelle(FX, FZ);
    // Ruß und Asche: in der Mitte grau, außen schwarz, am Rand läuft es im Schnee aus
    const asche = bild(256, 256, (g, B, H) => {
      const p = g.createImageData(B, H);
      for (let y = 0, k = 0; y < H; y++) for (let px = 0; px < B; px++, k += 4) {
        const dx = px / B * 2 - 1, dy = y / H * 2 - 1, d = Math.hypot(dx, dy) + (rauschen(px * 0.035, y * 0.035) - 0.5) * 0.45, korn = rauschen(px * 0.45, y * 0.45), flock = rauschen(px * 0.11, y * 0.11 + 9);
        const hell = 22 + 85 * glatt(0.52, 0.12, d) * flock + 40 * korn * flock + (korn > 0.83 ? 45 : 0);
        p.data.set([hell * 1.02, hell, hell * 0.98, 255 * glatt(0.88, 0.50, d + (korn - 0.5) * 0.22)], k);
      }
      g.putImageData(p, 0, 0);
    });
    netz(flaeche(18, 18, (a, b) => { const px = FX + (a - 0.5) * 1.15, pz = FZ - (b - 0.5) * 1.15; return V(px, grund(px, pz) + 0.012 + 0.02 * glocke(Math.hypot(a - 0.5, b - 0.5), 0.2) * rauschen(a * 19, b * 19), pz); }), material({ map: asche, transparent: true, depthWrite: false, side: THREE.DoubleSide }, { staub: 0 }), { schatten: false });
    // Steine: kleine Felsformen aus der Landschaft, vom Feuer verrußt
    const kleine = felsen.formen.slice(7), ton = felsen.blaetter[kleine[0].blatt].ton;
    const stein = material({ color: 0xffffff }, { staub: 0.32, stueck: { name: 'feuerstein', saum: 0.05, uniforms: { uSteinTon: { value: ton } }, punktKopf: 'varying vec2 vBildOrt; varying vec3 vStelle;', punkt: 'vBildOrt = uv; vStelle = position;', kopf: 'uniform sampler2D uSteinTon; varying vec2 vBildOrt; varying vec3 vStelle;',
      oberflaeche: /* glsl */`{ vec4 t = texture2D(uSteinTon, vBildOrt); float russ = smoothstep(0.47, 0.30, distance(vStelle.xz, vec2(${FX.toFixed(2)}, ${FZ.toFixed(2)})));
        diffuseColor.rgb = mix(vec3(0.07, 0.066, 0.063), vec3(0.34, 0.32, 0.30), t.r) * (0.35 + 0.65 * t.g) * mix(1.0, 0.30, russ); }` } });
    for (let i = 0; i < 12; i++) {
      const w = (i + 0.5 * rauschen(i * 1.7, 7)) / 12 * Math.PI * 2, r = 0.072 + 0.045 * rauschen(i * 3.3, 1), weit = 0.40 + 0.05 * (rauschen(i * 2.1, 4) - 0.5), p = stelle(FX + Math.cos(w) * weit, FZ + Math.sin(w) * weit, r * 0.10);
      const geo = kleine[i % kleine.length].geo.clone(), e = geo.attributes.position; for (let n = 0; n < e.count; n++) e.setY(n, Math.max(e.getY(n), -0.8));
      netz(geo, stein, { ort: p, dreh: [rauschen(i, 3) * 0.8, i * 2.1, rauschen(i, 5) * 0.8], mass: V(r * 1.15, r * 0.85, r) });
    }
    // Verkohlte Äste: krumm, nach innen dünner und schwarz, außen noch Rinde
    const rinde = material({ ...oberflaeche(256, 128, [0.5, 0.18], (px, py) => (Math.abs(rauschen(px * 9 + rauschen(py * 30, 2), py * 70) - 0.5) - 0.2) * 0.010 + (rauschen(px * 60, py * 40) - 0.5) * 0.002, (g, B, H) => {
      const l = g.createLinearGradient(0, 0, B, 0); l.addColorStop(0, '#5a4636'); l.addColorStop(0.30, '#3a2c23'); l.addColorStop(0.45, '#161312'); l.addColorStop(1, '#0e0d0d'); g.fillStyle = l; g.fillRect(0, 0, B, H);
      for (let i = 0; i < 420; i++) { const q = rauschen(i * 3.7, 2); g.fillStyle = `rgba(165,162,158,${(q > 0.42 ? 0.32 : 0.05) * rauschen(i, 8)})`; g.fillRect(q * B * 1.2 - B * 0.1, rauschen(i * 1.9, 5) * H * 1.2 - H * 0.1, 2 + rauschen(i, 3) * 7, 1 + rauschen(i, 4) * 2.5); }  // Aschehaut in den Rissen
    }, 34) }, { staub: 0.30 });
    for (let i = 0; i < 8; i++) {
      const w = i * 0.83 + 0.5 * rauschen(i, 21), l = 0.20 + 0.13 * rauschen(i * 2.7, 11), dick = 0.013 + 0.013 * rauschen(i * 1.3, 17), lagig = (i % 4) * 0.022, quer = V(-Math.sin(w), 0, Math.cos(w)), innen = -0.06 - 0.07 * rauschen(i, 9);
      const p = reihe(6, (q) => { const m = l + (innen - l) * q; return stelle(FX + Math.cos(w) * m, FZ + Math.sin(w) * m, 0.020 + dick + (0.015 + lagig) * glatt(0, 0.9, q)).addScaledVector(quer, (rauschen(q * 3, i * 5) - 0.5) * 0.07); });
      netz(rohr(p, (q, rund) => dick * (1 - 0.45 * q) * (0.85 + 0.35 * rauschen(q * 7 + i, rund * 3)) * (q > 0.99 || q < 0.01 ? 0.45 : 1), 22, 9), rinde);
    }
    const kohle = material({ color: 0x100f0f, flatShading: true }, { staub: 0.15 });
    for (let i = 0; i < 22; i++) { const w = rauschen(i * 3.1, 31) * 12, r = 0.27 * rauschen(i * 1.7, 37), g = 0.008 + 0.014 * rauschen(i, 41); netz(new THREE.IcosahedronGeometry(1, 0), kohle, { ort: stelle(FX + Math.cos(w) * r, FZ + Math.sin(w) * r, 0.022 + g * 0.4), dreh: [i, i * 2, i * 3], mass: V(g * 1.5, g * 0.8, g), schatten: false }); }
    gruppe.localToWorld(welt.set(FX, 0, FZ));
    boden.hindernisse.push({ x: welt.x, z: welt.z, r: 0.5 });
  }

  fertig();
  boden.hindernisse.push({ x, z, r: 1.4 });
  return gruppe;
}
