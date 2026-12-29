// Zufallsmuster ("Rauschen") für Berge, Schnee und Wolken. Alles selbst berechnet, keine fremden Bilder.
import { DataTexture, RGBAFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from '../../lib/three.module.js';

function wuerfel(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Weiches Muster, Werte 0..1. "takt" = Wiederholung nach so vielen Feldern (0 = nie). */
export function rauschen(x, y, takt = 0) {
  let xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  let x1 = xi + 1, y1 = yi + 1;
  if (takt) {
    xi = ((xi % takt) + takt) % takt; yi = ((yi % takt) + takt) % takt;
    x1 = ((x1 % takt) + takt) % takt; y1 = ((y1 % takt) + takt) % takt;
  }
  const a = wuerfel(xi, yi), b = wuerfel(x1, yi), c = wuerfel(xi, y1), d = wuerfel(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Mehrere Schichten übereinander: grobe Form plus feine Details, 0..1 */
export function schichten(x, y, n = 4, takt = 0) {
  let summe = 0, staerke = 0.5, gesamt = 0;
  for (let i = 0; i < n; i++) {
    summe += rauschen(x, y, takt) * staerke;
    gesamt += staerke;
    x = x * 2 + (takt ? 0 : 17.3); y = y * 2 + (takt ? 0 : 9.1);
    takt *= 2; staerke *= 0.5;
  }
  return summe / gesamt;
}

/** Scharfe Kanten wie Felsgrate, 0..1 */
export function kanten(x, y, n = 5) {
  let summe = 0, staerke = 0.5, gesamt = 0;
  for (let i = 0; i < n; i++) {
    const k = 1 - Math.abs(rauschen(x, y) * 2 - 1);
    summe += k * k * staerke;
    gesamt += staerke;
    x = x * 2.03 + 31.7; y = y * 2.03 + 11.9;
    staerke *= 0.5;
  }
  return summe / gesamt;
}

/**
 * Bruchstücke: teilt die Fläche in unregelmäßige Stücke.
 * aus.f1 = Abstand zur Mitte des Stücks, aus.f2 = zum nächsten Nachbarn (f2 - f1 klein = am Rand),
 * dx, dy = Lage im Stück, a, b, c = drei Zufallszahlen, die im ganzen Stück gleich sind
 */
export function zellen(x, y, aus, taktX = 0, taktY = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9, mx = 0, my = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    let hx = xi + i, hy = yi + j;
    const cx = hx, cy = hy;
    if (taktX) hx = ((hx % taktX) + taktX) % taktX;
    if (taktY) hy = ((hy % taktY) + taktY) % taktY;
    const dx = x - cx - 0.08 - 0.84 * wuerfel(hx, hy), dy = y - cy - 0.08 - 0.84 * wuerfel(hx + 57, hy + 113), d = Math.sqrt(dx * dx + dy * dy);
    if (d < f1) { f2 = f1; f1 = d; aus.dx = dx; aus.dy = dy; mx = hx; my = hy; } else if (d < f2) f2 = d;
  }
  aus.f1 = f1; aus.f2 = f2;
  aus.a = wuerfel(mx + 7, my + 31); aus.b = wuerfel(mx + 91, my + 5); aus.c = wuerfel(mx + 23, my + 77);
  return aus;
}

export const weich = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const mische = (a, b, t) => a + (b - a) * t;

/**
 * Eine nahtlose Textur für alle Oberflächen.
 * R, G = Neigung (für kleine Schatten), B = grobe Flecken, A = feine Flecken
 */
export function rauschTextur(groesse = 256) {
  const n = groesse, h = new Float32Array(n * n), daten = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = schichten(x / n * 8, y / n * 8, 5, 8);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n];
      const dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
      const klemme = (v) => Math.max(0, Math.min(255, Math.round(v)));
      daten[i * 4] = klemme(127.5 - dx * 1400);
      daten[i * 4 + 1] = klemme(127.5 - dy * 1400);
      daten[i * 4 + 2] = klemme((schichten(x / n * 4 + 0, y / n * 4 + 0, 3, 4) - 0.2) / 0.6 * 255);
      daten[i * 4 + 3] = klemme((h[i] - 0.2) / 0.6 * 255);
    }
  }
  return alsTextur(daten, n);
}
function alsTextur(daten, n) {
  const t = new DataTexture(daten, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * Nahtloses Felsmuster aus kantigen Bruchflächen.
 * R, G = Neigung, B = Risse (dunkel = Riss), A = wie weit das Stück vorsteht
 */
export function felsTextur(n = 512) {
  const h = new Float32Array(n * n), riss = new Float32Array(n * n), daten = new Uint8Array(n * n * 4), z = {};
  // Drei Größen von Bruchstücken, breiter als hoch: [Stücke quer, Stücke hoch, Stärke, Rissbreite]
  const LAGEN = [[3, 4, 0.46, 0.06], [7, 10, 0.27, 0.06], [16, 24, 0.15, 0.09]];
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
    const u = x / n, v = y / n;
    const wu = (schichten(u * 5, v * 5, 2, 5) - 0.5) * 0.10, wv = wu * 0.7 + (rauschen(u * 3, v * 3, 3) - 0.5) * 0.10, wo = rauschen(u * 6, v * 6, 6) * 0.6;
    let hoch = 0, r = 1;
    for (const [a, b, s, breit] of LAGEN) {
      zellen((u + wu) * a, (v + wv) * b, z, a, b);
      hoch += s * (z.a + (z.dx * (z.b - 0.5) + z.dy * (z.c - 0.5)) * 1.7);
      // Nicht jede Kante ist ein Riss, sonst sieht es aus wie ein Netz
      r = Math.min(r, 1 - (1 - weich(0, breit, z.f2 - z.f1)) * weich(0.55, 0.85, wo + z.b * 0.5) * (0.4 + s));
    }
    h[k] = hoch + (schichten(u * 24, v * 24, 3, 24) - 0.5) * 0.22; riss[k] = r;
  }
  // Kanten etwas abrunden, sonst werden daraus dünne schwarze Striche
  const weicher = (f) => { for (const [ax, ay] of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const g = f.slice(); for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) f[k] = (g[k] * 2 + g[((y + ay) % n) * n + (x + ax) % n] + g[((y - ay + n) % n) * n + (x - ax + n) % n]) / 4; } };
  weicher(h); weicher(h); weicher(riss);
  let min = 9, max = -9; for (const w of h) { min = Math.min(min, w); max = Math.max(max, w); }
  const klemme = (w) => Math.max(0, Math.min(255, Math.round(w)));
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
    const dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    const sanft = (d) => 127.5 - 127 * d * 9 / (1 + Math.abs(d * 9));
    daten[k * 4] = klemme(sanft(dx)); daten[k * 4 + 1] = klemme(sanft(dy));
    daten[k * 4 + 2] = klemme(riss[k] * 255); daten[k * 4 + 3] = klemme((h[k] - min) / (max - min) * 255);
  }
  return alsTextur(daten, n);
}
