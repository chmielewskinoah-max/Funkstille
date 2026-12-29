// Verwaltet die Einstellungen: lädt die Standardwerte aus einstellungen.js,
// merkt sich Änderungen aus dem Menü auf diesem Gerät.
import { EINSTELLUNGEN } from '../einstellungen.js';

const SCHLUESSEL = 'funkstille.einstellungen';

/** Die aktuellen Werte, z. B. werte.laufTempo */
export const werte = {};
const zuhoerer = [];

function standard() {
  for (const k in EINSTELLUNGEN) werte[k] = EINSTELLUNGEN[k].wert;
}

function gueltig(k, v) {
  const e = EINSTELLUNGEN[k];
  if (!e) return false;
  if (typeof e.wert === 'boolean') return typeof v === 'boolean';
  return Number.isFinite(v) && v >= e.min && v <= e.max;
}

standard();
try {
  const alt = JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}');
  for (const k in alt) if (gueltig(k, alt[k])) werte[k] = alt[k];
} catch { /* ohne Speicher geht es auch */ }

function sichern() {
  // Nur merken, was vom Standard abweicht. So wirken neue Standardwerte aus der Datei weiter.
  const anders = {};
  for (const k in werte) if (werte[k] !== EINSTELLUNGEN[k].wert) anders[k] = werte[k];
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(anders)); } catch { /* egal */ }
}

export function setze(k, v) {
  if (!gueltig(k, v) || werte[k] === v) return;
  werte[k] = v;
  sichern();
  zuhoerer.forEach((f) => f(k));
}

export function zuruecksetzen() {
  standard();
  sichern();
  zuhoerer.forEach((f) => f(null));
}

export function beiAenderung(f) { zuhoerer.push(f); }
