// Macht das Spiel zur App: speichert alle Dateien auf dem Gerät, damit es auch ohne Internet läuft.
// Die Liste unten wird automatisch geschrieben:  node werkzeuge/app-bauen.mjs
/* LISTE-ANFANG */
const VERSION = '18258ec';
const INFO = { nummer: '1.05', neues: 'Bergausrüstung verbessert' };
const DATEIEN = {
  'einstellungen.js': '4852e8ee3624',
  'figur/auge.webp': '163ea68c0d21',
  'figur/berg-abstand.bin': '4d6eed6bc6bb',
  'figur/berg-farbe.webp': 'e5fc7c2e43fe',
  'figur/berg-fein.webp': '45d1f54e76d7',
  'figur/berg.glb': '0365e97026ca',
  'figur/haar.webp': 'a383042308e3',
  'figur/haut-fein.webp': '0abbcdd328d6',
  'figur/haut.webp': '21870958fe68',
  'figur/koerper-fein.webp': 'ebd5e098081f',
  'figur/koerper.webp': '703b1deac637',
  'figur/mara.glb': 'c02694b93ff0',
  'figur/pack-farbe.webp': '26175fa33295',
  'figur/pack-fein.webp': '216231d40e60',
  'figur/schlicht-farbe.webp': '812602f87f98',
  'figur/schlicht-fein.webp': '24c1565d2bb7',
  'figur/schlicht.glb': '29c87844f790',
  'figur/wimpern.webp': 'a6e7cb5e2ba6',
  'icons/icon-180.png': '5fa63dfd2fe4',
  'icons/icon-192.png': '93fcd53b554b',
  'icons/icon-512.png': '47732114235a',
  'index.html': 'cd10d87da309',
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
  'neuigkeiten.js': 'c0cf306ec1dd',
  'src/anzeige/betrachter.js': '266ff299b4bf',
  'src/anzeige/leistung.js': '806a4f1666ef',
  'src/anzeige/menue.js': 'cfd3d2fcdcdb',
  'src/app.js': '88d9b80208ab',
  'src/boden.js': '234122f252b9',
  'src/eingabe.js': '1c8323e931c5',
  'src/figur/bewegung.js': 'b2fcc01cb307',
  'src/figur/kleidung.js': 'c0d9d08f4009',
  'src/figur/koerperfeld.js': 'a7d858c415ba',
  'src/figur/mara.js': '6ead3d496484',
  'src/figur/schal.js': 'b36801a9af78',
  'src/figur/steuerung.js': '8dc8757906cc',
  'src/figur/stoffe.js': '97e6e80b652f',
  'src/grafik.js': 'f6a8a22f1756',
  'src/kamera.js': 'dc1303a51d38',
  'src/main.js': '432481e2a8d2',
  'src/speicher.js': '14760828b32f',
  'src/weg.js': '9c2c3197f1cd',
  'src/welt/atmosphaere.js': 'a1caa39405f0',
  'src/welt/eis.js': 'a5d5bc2d2525',
  'src/welt/gelaende.js': '6bf06db91e78',
  'src/welt/kulisse.js': '76e00922e2f2',
  'src/welt/rauschen.js': '29b3d9cc134c',
  'src/welt/spuren.js': '7ca620fc3acf',
  'src/welt/wetter.js': 'fe2711b05ea3',
  'texte.js': 'adf9b55c102e',
  'src/version.js': 'e10880a33e72',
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

self.addEventListener('message', (e) => {
  if (e.data === 'uebernehmen') self.skipWaiting();
  if (e.data === 'info') e.ports[0]?.postMessage(INFO); // für den Update-Knopf
});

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
