// Macht das Spiel zur App: speichert alle Dateien auf dem Gerät, damit es auch ohne Internet läuft.
// Die Liste unten wird automatisch geschrieben:  node werkzeuge/app-bauen.mjs
/* LISTE-ANFANG */
const VERSION = '787cb05';
const DATEIEN = {
  'einstellungen.js': 'ebc2890a6697',
  'figur/auge.webp': '163ea68c0d21',
  'figur/berg-farbe.webp': '15669eff4c8d',
  'figur/berg-fein.webp': 'd803b8631d80',
  'figur/berg.glb': '25c0d0a8d3f2',
  'figur/haar.webp': 'a383042308e3',
  'figur/haut-fein.webp': '19fe20cd306e',
  'figur/haut.webp': '6db38e4332fd',
  'figur/koerper-fein.webp': '1261ef2eda6a',
  'figur/koerper.webp': 'fb0f56408a63',
  'figur/mara.glb': '20744c8eb22a',
  'figur/pack-farbe.webp': 'bbe5a97b250b',
  'figur/pack-fein.webp': '328882b1dae6',
  'figur/schlicht-farbe.webp': '95c1e0f39f20',
  'figur/schlicht-fein.webp': 'fbd10a715464',
  'figur/schlicht.glb': '249547dd42f9',
  'figur/wimpern.webp': '2f77299a3813',
  'icons/icon-180.png': '5fa63dfd2fe4',
  'icons/icon-192.png': '93fcd53b554b',
  'icons/icon-512.png': '47732114235a',
  'index.html': '89428e1a51c2',
  'level/level1.js': '960031ec536c',
  'lib/BufferGeometryUtils.js': '319782169ed4',
  'lib/GLTFLoader.js': '7bbda9f3af9b',
  'lib/SkeletonUtils.js': 'eedd768765d6',
  'lib/schrift/barlow-condensed-latin-500-normal.woff2': 'e8cdddcef568',
  'lib/schrift/barlow-condensed-latin-600-normal.woff2': '1db1bfc7c7e6',
  'lib/schrift/barlow-latin-400-normal.woff2': 'ecda3dececea',
  'lib/schrift/barlow-latin-500-normal.woff2': '2bb52fb4fc06',
  'lib/three.core.js': '613e370f7663',
  'lib/three.module.js': '104f56145899',
  'manifest.json': '7f25fa2550cb',
  'src/anzeige/betrachter.js': '1db4beca3bf6',
  'src/anzeige/leistung.js': '4fd4f8228913',
  'src/anzeige/menue.js': 'fce8edd7a342',
  'src/app.js': '210728fcdada',
  'src/boden.js': '234122f252b9',
  'src/eingabe.js': '1c8323e931c5',
  'src/figur/bewegung.js': '7852d46d610c',
  'src/figur/kleidung.js': '7ac189795731',
  'src/figur/mara.js': 'a4b89eb9af00',
  'src/figur/schal.js': '033fad3e5768',
  'src/figur/steuerung.js': '8dc8757906cc',
  'src/figur/stoffe.js': 'b975bd23392f',
  'src/kamera.js': 'dc1303a51d38',
  'src/main.js': '202429711408',
  'src/speicher.js': 'bf75f78b31b9',
  'src/weg.js': '9c2c3197f1cd',
  'src/welt/atmosphaere.js': '8d1e17057e7d',
  'src/welt/eis.js': 'a5d5bc2d2525',
  'src/welt/gelaende.js': '6bf06db91e78',
  'src/welt/kulisse.js': '3667129ff765',
  'src/welt/rauschen.js': '29b3d9cc134c',
  'src/welt/spuren.js': '7ca620fc3acf',
  'src/welt/wetter.js': 'e972fa688cdb',
  'texte.js': 'aae385f77580',
  'src/version.js': 'bfebd387ea59',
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
