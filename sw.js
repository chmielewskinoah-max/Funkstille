// Macht das Spiel zur App: speichert alle Dateien auf dem Gerät, damit es auch ohne Internet läuft.
// Die Liste unten wird automatisch geschrieben:  node werkzeuge/app-bauen.mjs
/* LISTE-ANFANG */
const VERSION = '230f942';
const INFO = { nummer: '1.23', neues: 'Ruhigerer Gang, gleiche Landschaft' };
const DATEIEN = {
  'einstellungen.js': 'e97a8e74b83e',
  'figur/auge.webp': '163ea68c0d21',
  'figur/berg-abstand.bin': 'a76c75018744',
  'figur/berg-farbe.webp': 'e5fc7c2e43fe',
  'figur/berg-fein.webp': '45d1f54e76d7',
  'figur/berg.glb': 'b0ea0d0b108a',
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
  'index.html': '04846051bc77',
  'klang/aus-1.mp3': 'fac937438002',
  'klang/aus-2.mp3': '5702a6d2888f',
  'klang/aus-3.mp3': 'b7d222cc2db4',
  'klang/ein-1.mp3': '4c78ff91e094',
  'klang/ein-2.mp3': 'c979ae1c6d28',
  'klang/ein-3.mp3': 'a33a5c5e8019',
  'klang/eis-1.mp3': '7ccf733e513e',
  'klang/eis-2.mp3': '8f448d0f3fb9',
  'klang/eis-3.mp3': 'f6b2b8864239',
  'klang/eis-4.mp3': 'fde9e0b5f005',
  'klang/flattern.mp3': '52d22ad9b321',
  'klang/lawine.mp3': '3bc35087072e',
  'klang/metall-1.mp3': 'a71d86ff5551',
  'klang/metall-2.mp3': '123e7bc75e3a',
  'klang/metall-3.mp3': '32299d44e4f0',
  'klang/rutschen.mp3': '1c3f03382a0b',
  'klang/schreck-1.mp3': '1092b859224a',
  'klang/schreck-2.mp3': 'ba62d9f58616',
  'klang/schrei.mp3': '0db9ace54662',
  'klang/schritt-1.mp3': 'd0bda9067934',
  'klang/schritt-2.mp3': '28ce880c9e37',
  'klang/schritt-3.mp3': 'f1eac7109c3d',
  'klang/schritt-4.mp3': '5ca76e97c6fb',
  'klang/schritt-5.mp3': '6522f7e5c6aa',
  'klang/schritt-6.mp3': 'b146dd5f8f53',
  'klang/schritt-7.mp3': 'da8165c796df',
  'klang/schritt-8.mp3': 'b0d0d0e3ec93',
  'klang/stoff-1.mp3': 'fe475eb6e9ff',
  'klang/stoff-2.mp3': '1abe064fa1b2',
  'klang/stoff-3.mp3': 'c16051c83280',
  'klang/stoff-4.mp3': '8340ac33b916',
  'klang/tod-chor.mp3': '861baeb5e1bf',
  'klang/tod-herz.mp3': '8d6e390a3848',
  'landschaft/berge.bin': 'd167224caef0',
  'landschaft/berge.webp': '0b9b91ada20f',
  'landschaft/eis-gross-richtung.webp': '947894e664b1',
  'landschaft/eis-gross-ton.webp': 'cdee73ec2a28',
  'landschaft/eis-klein-richtung.webp': '17629b12b1eb',
  'landschaft/eis-klein-ton.webp': '2b71a8c2d41a',
  'landschaft/eis.bin': '2ebfdcd18bbf',
  'landschaft/eisfall.webp': '2e85920db074',
  'landschaft/fels.webp': '016c47367e2d',
  'landschaft/felsen-gross-richtung.webp': '67b797090f26',
  'landschaft/felsen-gross-ton.webp': 'a4963209338a',
  'landschaft/felsen-klein-richtung.webp': '73b057f36cb5',
  'landschaft/felsen-klein-ton.webp': '59c0b1a195e7',
  'landschaft/felsen.bin': 'aafd3f3ad074',
  'landschaft/schnee.webp': '6954187a269c',
  'level/level1.js': '3ad622546d8b',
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
  'neuigkeiten.js': '69ff9e0a315a',
  'src/anzeige/betrachter.js': '266ff299b4bf',
  'src/anzeige/leistung.js': '806a4f1666ef',
  'src/anzeige/menue.js': 'cfd3d2fcdcdb',
  'src/app.js': '88d9b80208ab',
  'src/boden.js': '03f1a8a65f8b',
  'src/eingabe.js': '1c8323e931c5',
  'src/figur/bewegung.js': '19f3a2f22a5d',
  'src/figur/kleidung.js': 'c0d9d08f4009',
  'src/figur/koerperfeld.js': 'e5c6bfbd2292',
  'src/figur/mara.js': 'e4f1bd42cfb0',
  'src/figur/schal.js': '76ac4a743720',
  'src/figur/steuerung.js': '26260485e79d',
  'src/figur/stoffe.js': '97e6e80b652f',
  'src/grafik.js': '09dab56b28d2',
  'src/kamera.js': '3106916ed414',
  'src/main.js': '40ebb88b4ab9',
  'src/speicher.js': '14760828b32f',
  'src/ton.js': '7cb7cb08a54b',
  'src/weg.js': '9c2c3197f1cd',
  'src/welt/atmosphaere.js': '0fd2d7535a64',
  'src/welt/eis.js': 'fac33d449c7b',
  'src/welt/gelaende.js': '03b2591695f8',
  'src/welt/kante.js': '6249cf7d9f91',
  'src/welt/kulisse.js': 'a7f0af6b6206',
  'src/welt/oberflaeche.js': '9e985a93b0b5',
  'src/welt/rauschen.js': '6faf5c320c6a',
  'src/welt/spuren.js': 'b9bebe08d002',
  'src/welt/wetter.js': 'f2fc12d2251b',
  'src/welt/zelt.js': '47b43a42c10d',
  'texte.js': 'adf9b55c102e',
  'src/version.js': '9a55cec08ff9',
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
