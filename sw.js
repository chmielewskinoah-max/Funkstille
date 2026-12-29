// Macht das Spiel zur App: speichert alle Dateien auf dem Gerät, damit es auch ohne Internet läuft.
// Die Liste unten wird automatisch geschrieben:  node werkzeuge/app-bauen.mjs
/* LISTE-ANFANG */
const VERSION = 'f87f540';
const DATEIEN = {
  'einstellungen.js': 'ebc2890a6697',
  'icons/icon-180.png': '5fa63dfd2fe4',
  'icons/icon-192.png': '93fcd53b554b',
  'icons/icon-512.png': '47732114235a',
  'index.html': '22b0b116ba1b',
  'level/level1.js': 'b5449442ff82',
  'lib/schrift/barlow-condensed-latin-500-normal.woff2': 'e8cdddcef568',
  'lib/schrift/barlow-condensed-latin-600-normal.woff2': '1db1bfc7c7e6',
  'lib/schrift/barlow-latin-400-normal.woff2': 'ecda3dececea',
  'lib/schrift/barlow-latin-500-normal.woff2': '2bb52fb4fc06',
  'lib/three.core.js': '613e370f7663',
  'lib/three.module.js': '104f56145899',
  'manifest.json': '7f25fa2550cb',
  'src/anzeige/leistung.js': '4fd4f8228913',
  'src/anzeige/menue.js': 'c04dc28e913f',
  'src/app.js': '210728fcdada',
  'src/boden.js': '234122f252b9',
  'src/eingabe.js': '1c8323e931c5',
  'src/figur/mara-modell.js': '505cf4beb6e9',
  'src/figur/steuerung.js': '8dc8757906cc',
  'src/kamera.js': 'dc1303a51d38',
  'src/main.js': '9c958dc4aa84',
  'src/speicher.js': 'bf75f78b31b9',
  'src/weg.js': '9c2c3197f1cd',
  'src/welt/atmosphaere.js': 'd8827b359785',
  'src/welt/eis.js': 'a5d5bc2d2525',
  'src/welt/gelaende.js': '6bf06db91e78',
  'src/welt/kulisse.js': '3667129ff765',
  'src/welt/rauschen.js': '29b3d9cc134c',
  'src/welt/spuren.js': '7ca620fc3acf',
  'src/welt/wetter.js': 'e972fa688cdb',
  'texte.js': 'cb2a960d6a8b',
  'src/version.js': '6d79861624d9',
};
/* LISTE-ENDE */

const VORNAME = 'funkstille-';               // nur eigene Speicher anfassen, andere Spiele liegen auf derselben Adresse
const SPEICHER = VORNAME + VERSION;
const BASIS = new URL('./', self.location.href);
const schluessel = (pfad) => `${BASIS.href}${pfad}?v=${DATEIEN[pfad]}`;

async function laden(speicher, pfad) {
  const antwort = await fetch(schluessel(pfad), { cache: 'no-cache' });
  if (!antwort.ok) throw new Error(`${pfad}: ${antwort.status}`);
  const sauber = new Response(await antwort.blob(), { headers: { 'content-type': antwort.headers.get('content-type') ?? '' } });
  await speicher.put(schluessel(pfad), sauber.clone());
  return sauber;
}

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const neu = await caches.open(SPEICHER);
  const alte = (await caches.keys()).filter((k) => k.startsWith(VORNAME) && k !== SPEICHER);
  await Promise.all(Object.keys(DATEIEN).map(async (pfad) => {
    // Unveränderte Dateien (zum Beispiel Three.js) nicht noch einmal herunterladen
    for (const k of alte) {
      const da = await (await caches.open(k)).match(schluessel(pfad));
      if (da) return neu.put(schluessel(pfad), da);
    }
    return laden(neu, pfad);
  }));
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(VORNAME) && k !== SPEICHER) await caches.delete(k);
})()));

self.addEventListener('message', (e) => { if (e.data === 'uebernehmen') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== BASIS.origin || !url.pathname.startsWith(BASIS.pathname)) return;
  const pfad = decodeURIComponent(url.pathname.slice(BASIS.pathname.length)) || 'index.html';
  if (!(pfad in DATEIEN)) return;
  e.respondWith((async () => {
    const speicher = await caches.open(SPEICHER);
    return (await speicher.match(schluessel(pfad))) ?? laden(speicher, pfad);
  })());
});
