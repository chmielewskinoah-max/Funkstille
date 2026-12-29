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
  const t = new DataTexture(daten, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
