// Hauptprogramm: baut alles zusammen und läuft 60-mal pro Sekunde durch die Schleife ganz unten.
import * as THREE from '../lib/three.module.js';
import { TEXTE } from '../texte.js';
import { LEVEL1 } from '../level/level1.js';
import { werte, beiAenderung } from './speicher.js';
import { Weg } from './weg.js';
import { Boden } from './boden.js';
import { Atmosphaere, U, sonnenRichtung } from './welt/atmosphaere.js';
import { Wetter } from './welt/wetter.js';
import { Spuren } from './welt/spuren.js';
import { Brocken } from './welt/kante.js';
import { erstelleGelaende, zeigeSteine } from './welt/gelaende.js';
import { ladeLandschaft } from './welt/oberflaeche.js';
import { erstelleKulisse } from './welt/kulisse.js';
import { ladeMara } from './figur/mara.js';
import { Steuerung } from './figur/steuerung.js';
import { SpielKamera } from './kamera.js';
import { Eingabe } from './eingabe.js';
import { Menue } from './anzeige/menue.js';
import { Betrachter } from './anzeige/betrachter.js';
import { Ton } from './ton.js';
import { Leistung } from './anzeige/leistung.js';
import { GRAFIK_MARA, GRAFIK_LANDSCHAFT, schattenGroesse, bergeGrob } from './grafik.js';
import { starteApp, inSafariStattApp } from './app.js';
import { VERSION, NUMMER, NEUES } from './version.js';

const $ = (id) => document.getElementById(id);

// ---------- Aufbau ----------
const bild = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: true, powerPreference: 'high-performance' });
bild.toneMapping = THREE.ACESFilmicToneMapping;
bild.shadowMap.enabled = true;
bild.shadowMap.type = THREE.PCFShadowMap;

const landschaft = ladeLandschaft(); // lädt schon, während der Rest rechnet
const szene = new THREE.Scene();
const weg = new Weg(LEVEL1);
const luft = new Atmosphaere(szene);
const wetter = new Wetter(szene);
const bilder = await landschaft, kulisse = erstelleKulisse(bilder);
szene.add(kulisse);
// Die Landschaft gibt es in zwei Ausführungen: normal und „Ultra“. Gebaut wird nur, was gebraucht wird; einmal gebaut, bleibt sie im Speicher.
const ausfuehrungen = {};
let boden, gelaende;
function waehleLandschaft() {
  const ultra = GRAFIK_LANDSCHAFT.ultra[werte.grafikLandschaft];
  if (boden?.ultra === ultra) return false;
  if (!ausfuehrungen[ultra]) { const b = new Boden(weg, LEVEL1, sonnenRichtung, ultra); ausfuehrungen[ultra] = { b, g: erstelleGelaende(b, weg, LEVEL1, bilder) }; }
  if (gelaende) szene.remove(gelaende);
  ({ b: boden, g: gelaende } = ausfuehrungen[ultra]);
  szene.add(gelaende);
  U.uUltra.value = ultra ? 1 : 0; U.uHoehen.value = gelaende.userData.schnee.karte; U.uHoehenFeld.value.copy(gelaende.userData.schnee.feld);
  return true;
}
waehleLandschaft();
const spuren = new Spuren(szene), brocken = new Brocken(szene);
const mara = await ladeMara(LEVEL1.kleidung);
szene.add(mara.objekt, mara.schal);
const steuerung = new Steuerung(weg, boden);
const kamera = new SpielKamera(weg, boden);
const eingabe = new Eingabe($('flaeche'), $('joystick'));
const ton = new Ton(boden);

// ---------- Spielzustand: 'titel' -> 'spiel' -> 'ende' ----------
let lage = 'titel';
const zeigeLage = (neu) => {
  lage = neu;
  document.body.dataset.lage = neu;
  $('titelbild').hidden = neu !== 'titel';
  $('ende').hidden = neu !== 'ende';
};
const losgehen = () => { if (lage === 'titel') zeigeLage('spiel'); };
const vonVorn = () => {
  steuerung.vonVorn(); alteSpuren(); nachNeustart();
  zeigeLage('spiel');
};
const nachNeustart = () => {
  figurSetzen(); mara.neuAnfang(); kamera.springe(steuerung); ton.neustart();
};

const menue = new Menue($('menue'), {
  beiOeffnen: () => document.body.classList.add('menue-offen'),
  beiSchliessen: () => { document.body.classList.remove('menue-offen'); eingabe.loslassen(); zuletzt = 0; },
  beiNeubeginn: vonVorn,
  beiMara: () => betrachter.oeffne(),
});
const betrachter = new Betrachter(bild, $('betrachter'), mara, {
  beiOeffnen: () => { document.body.classList.add('mara-ansehen'); leistung.neueAnsicht(); },
  beiSchliessen: () => { document.body.classList.remove('mara-ansehen'); leistung.neueAnsicht(); eingabe.loslassen(); zuletzt = 0; nachNeustart(); },
});
$('maraknopf').addEventListener('click', () => betrachter.oeffne());
eingabe.beiMenue = () => (betrachter.offen ? betrachter.schliesse() : menue.umschalten());
eingabe.beiBestaetigen = () => { if (menue.offen || betrachter.offen) return; if (lage === 'titel') losgehen(); else if (lage === 'ende') vonVorn(); };
$('menueknopf').addEventListener('click', () => menue.umschalten());
$('start').addEventListener('click', losgehen);
$('nochmal').addEventListener('click', vonVorn);

steuerung.beiNeustart = nachNeustart;
steuerung.beiAbsturz = () => { ton.absturz(); brocken.wirf(steuerung.ort, steuerung.hinab.x, steuerung.hinab.z, 75, 0.20, 2.2); };
mara.beiSchritt = (x, z, blick) => { spuren.setze(x, z, blick, boden); ton.schritt(x, z, steuerung.tempo, steuerung.ort); };
mara.beiAtem = (ein, puste) => ton.atem(ein, puste);
// Safari erlaubt Ton erst nach einer Berührung. Nach einem Anruf weckt ihn die nächste wieder auf.
for (const art of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(art, () => ton.wecke(werte), { capture: true, passive: true });

// ---------- Hilfen ----------
const EINSINKEN = 0.03; // Meter: so tief stehen die Stiefel im Schnee
const hoeheBei = (x, z) => boden.schnee(x, z) - EINSINKEN;
/** Spuren, die zeigen, woher Mara gekommen ist */
function alteSpuren() {
  spuren.leeren();
  const p = {};
  for (let i = 26; i > 0; i--) {
    weg.bei(weg.start - 0.3 - i * 0.62, p);
    const q = (i % 2 ? 0.1 : -0.1) + Math.sin(i * 0.5) * 0.25;
    spuren.setze(p.x + p.rx * q, p.z + p.rz * q, Math.atan2(p.tx, p.tz), boden, 0.9 - i * 0.022); // ältere sind schon halb zugeweht
  }
}
function figurSetzen() {
  mara.objekt.position.set(steuerung.ort.x, steuerung.ort.y - EINSINKEN, steuerung.ort.z);
  mara.objekt.rotation.y = steuerung.blick;
}
function groesse() {
  const b = Math.max(1, $('bild').clientWidth), h = Math.max(1, $('bild').clientHeight);
  bild.setPixelRatio(Math.min(devicePixelRatio || 1, werte.aufloesung) * leistung.faktor);
  bild.setSize(b, h, false);
  kamera.format(b, h); betrachter.format(b, h);
}
const leistung = new Leistung($('fps'), groesse);
new ResizeObserver(groesse).observe($('bild'));
beiAenderung((k) => { if (!k || k === 'aufloesung' || k === 'autoAufloesung') groesse(); });

function grafik() {
  if (waehleLandschaft()) { steuerung.boden = kamera.boden = ton.boden = boden; steuerung.ort.y = steuerung.modus === 'geht' ? boden.schnee(steuerung.ort.x, steuerung.ort.z) : steuerung.ort.y; alteSpuren(); }
  const m = werte.grafikMara, l = werte.grafikLandschaft, L = GRAFIK_LANDSCHAFT;
  mara.grafik(m); schattenGroesse(betrachter.haupt, GRAFIK_MARA.studioSchatten[m]);
  wetter.grafik(L.flocken[l], L.schwaden[l]); schattenGroesse(luft.sonne, L.schatten[l]); U.uFeinBis.value = L.feinBis[l];
  bergeGrob(kulisse, L.grobeBerge[l]);
  leistung.neueAnsicht(); leistung.stelle(1); // wieder mit voller Schärfe anfangen
}
beiAenderung((k) => { if (!k || k.startsWith('grafik')) grafik(); });
grafik();

// ---------- Schleife ----------
const zustand = { modus: 'geht', tempo: 0, blick: 0, wind: wetter.wind, boden: hoeheBei };
const STILL = { x: 0, y: 0, blickX: 0, blickY: 0 };
const ENDTAFEL_NACH = 1.5;   // Sekunden nach dem Ziel erscheint die Tafel
let zuletzt = 0, infoZeit = 0, zielZeit = 0;

function schritt(dt) {
  eingabe.aktualisiere(dt);
  const spielt = lage === 'spiel' && !menue.offen;
  wetter.aktualisiere(dt, werte, kamera.kamera.position, boden);
  if (!menue.offen) {
    steuerung.aktualisiere(dt, spielt ? eingabe : STILL, kamera.richtung ?? steuerung.blick, werte);
    figurSetzen(); brocken.aktualisiere(dt, steuerung, boden);
    zielZeit = steuerung.amEnde && steuerung.modus === 'geht' ? zielZeit + dt : 0;
    if (lage === 'spiel' && zielZeit > ENDTAFEL_NACH) zeigeLage('ende');
  }
  $('blende').classList.toggle('zu', steuerung.modus === 'faellt' && steuerung.aufgeschlagen);
  zustand.modus = steuerung.modus; zustand.tempo = menue.offen ? 0 : steuerung.tempo; zustand.blick = steuerung.blick;
  mara.aktualisiere(dt, zustand);
  kamera.aktualisiere(dt, steuerung, spielt ? eingabe : STILL, werte, wetter.wind, lage === 'titel');
  ton.wechsle(menue.offen ? 'menue' : 'draussen');
  ton.aktualisiere(dt, werte, wetter.wind, steuerung.ort, kamera.richtung ?? steuerung.blick);
  luft.aktualisiere(dt, werte, wetter.wind, kamera.anker, kamera.kamera);
  zeigeSteine(gelaende, kamera.kamera.position, GRAFIK_LANDSCHAFT.steineBis[werte.grafikLandschaft]);
  U.uFigurSonne.value += (boden.sonneBei(steuerung.ort.x, steuerung.ort.z) - U.uFigurSonne.value) * Math.min(1, dt * 5);
  bild.toneMappingExposure = werte.helligkeit;
}

function schleife(jetzt) {
  const ms = zuletzt ? jetzt - zuletzt : 16.7;
  zuletzt = jetzt;
  if (ms < 1500) leistung.bild(ms); else leistung.pause();
  const dt = Math.min(ms / 1000, 0.05);
  if (betrachter.offen) { ton.wechsle('mara'); ton.aktualisiere(dt, werte, wetter.wind, steuerung.ort, 0); eingabe.aktualisiere(dt); betrachter.aktualisiere(dt); betrachter.zeichne(); return; }
  schritt(dt);
  bild.render(szene, kamera.kamera);

  infoZeit += ms;
  if (menue.offen && infoZeit > 300) {
    infoZeit = 0;
    const i = bild.info.render, dichte = bild.getPixelRatio().toFixed(2).replace('.', ',');
    menue.setzeInfo(`${eingabe.controller ? TEXTE.controllerAn : TEXTE.controllerAus} · ${leistung.fps} FPS · Schärfe ${dichte} · ${Math.round(i.triangles / 1000)} Tsd. Dreiecke · Bild ${innerWidth}×${$('bild').clientHeight}, Fenster ${innerHeight}, Seite ${document.documentElement.offsetHeight}, Bildschirm ${screen.width}×${screen.height}, App ${navigator.standalone ? 'ja' : 'nein'} · Version ${NUMMER} (${VERSION})`);
  }
  document.body.classList.toggle('controller', eingabe.controller);
}

document.addEventListener('visibilitychange', () => { ton.sichtbar(!document.hidden); zuletzt = 0; leistung.pause(); eingabe.loslassen(); });

groesse();
alteSpuren();
nachNeustart();
bild.compile(szene, kamera.kamera);
zeigeLage('titel');
$('start').disabled = false;
$('start').textContent = TEXTE.start;
$('maraknopf').hidden = false;
$('alsapp').hidden = !inSafariStattApp();
bild.setAnimationLoop(schleife);
// ---------- Version und Update-Knopf auf dem Titelbild ----------
$('versiontext').textContent = `${TEXTE.version} ${NUMMER} – ${NEUES}`;
let knopfUhr = 0;
const zeigeUpdate = (stand, neu) => {
  const knopf = $('updateknopf');
  clearTimeout(knopfUhr);
  knopf.hidden = false;
  knopf.disabled = stand === 'sucht' || stand === 'laedt';
  knopf.classList.toggle('neu', stand === 'neu');
  knopf.textContent = TEXTE[`update${stand[0].toUpperCase()}${stand.slice(1)}`];
  $('versionneu').hidden = stand !== 'neu' || !neu;
  if (stand === 'neu' && neu) $('versionneu').textContent = `${TEXTE.updateDa} ${neu.nummer} – ${neu.neues}`;
  if (stand === 'aktuell' || stand === 'offline') knopfUhr = setTimeout(() => zeigeUpdate('bereit'), 3000);
};
const app = starteApp({
  beiStand: zeigeUpdate,
  darfNeuLaden: () => lage === 'titel' && !menue.offen && !betrachter.offen,
  vorNeuladen: () => { $('start').disabled = true; $('start').textContent = TEXTE.neueVersion; $('updateknopf').disabled = true; },
});
$('updateknopf').addEventListener('click', async () => (await app)?.knopf());

// Für automatische Tests
window.spiel = { steuerung, kamera, wetter, luft, weg, get boden() { return boden; }, werte, eingabe, menue, bild, leistung, szene, schritt, mara, betrachter, ton, get lage() { return lage; } };
