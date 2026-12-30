// Die grobe Form des Berghangs gegenüber (1 Punkt je Meter), wird von berge.py aufgerufen: node hang.mjs <Ordner>
import { writeFileSync } from 'node:fs';
import { rauschen, schichten, kanten, weich, mische } from '../../src/welt/rauschen.js';

/** Schräge Felsrippen, dazwischen Schneerinnen; in der Mitte eine Rinne für den Gletscher (RINNE steht genauso in src/welt/kulisse.js) */
const RINNE = (x) => -62 - (x - 215) * 0.42 + 34 * Math.sin(x * 0.019 + 0.6); // Mitte des Gletschers (z) an der Stelle x
const rinnenBreite = (x) => 34 + (x - 200) * 0.10;
function hangHoehe(x, z) {
  // Verbogenes Muster: so laufen die Rippen in verschiedene Richtungen
  const wx = x + (schichten(x * 0.007 + 3, z * 0.007, 3) - 0.5) * 130, wz = z + (schichten(x * 0.007 + 40, z * 0.007 + 9, 3) - 0.5) * 130;
  const d = wx - 196 - 46 * rauschen(z * 0.009 + 2, 4.5) - 16 * rauschen(z * 0.031, 8.5);
  const auf = weich(-20, 90, d);
  let h = -112 + 205 * (1 - Math.exp(-Math.max(0, d) / 175)) + 44 * (rauschen(z * 0.006 + 11, 2.5) - 0.4) * auf;
  h += (kanten((wz + wx * 0.75) * 0.0105, (wx - wz * 0.3) * 0.0065 + 5, 4) - 0.40) * 105 * auf;       // große, schräge Rippen
  h += (kanten((wx - wz * 0.6) * 0.026 + 8, (wz + wx * 0.2) * 0.022, 2) - 0.42) * 24 * auf;             // kleinere quer dazu
  const bank = 17, t = h / bank + schichten(x * 0.013, z * 0.013 + 60, 2) * 2.4, r = t - Math.floor(t);
  h += (weich(0.4, 1, r) - r) * bank * 0.62 * auf;                                                      // Absätze mit Schnee
  // Rinne für den Gletscher
  const w = Math.abs(z - RINNE(x)) / rinnenBreite(x);
  return mische(h, Math.min(h, -78 + (x - 200) * 0.36), weich(1.45, 0.85, w));
}

const nx = 512, nz = 800, h = new Float32Array(nx * nz), w = new Float32Array(nx * nz);
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = 140 + i, z = -490 + j; h[j * nx + i] = hangHoehe(x, z); w[j * nx + i] = Math.abs(z - RINNE(x)) / rinnenBreite(x); }
writeFileSync(process.argv[2] + '/hang_h.bin', h); writeFileSync(process.argv[2] + '/hang_w.bin', w);
