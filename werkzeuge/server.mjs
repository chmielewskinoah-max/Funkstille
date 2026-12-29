// Kleiner Webserver zum Testen am Computer:  node werkzeuge/server.mjs   dann http://localhost:8080 öffnen
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WURZEL = fileURLToPath(new URL('..', import.meta.url));
const ARTEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };

export function starte(port = 8080) {
  const s = createServer(async (anfrage, antwort) => {
    try {
      const pfad = decodeURIComponent(new URL(anfrage.url, 'http://x').pathname);
      const datei = normalize(join(WURZEL, pfad === '/' ? 'index.html' : pfad));
      if (!datei.startsWith(WURZEL) || datei.includes(`${sep}.git`)) throw 0;
      antwort.writeHead(200, { 'content-type': ARTEN[extname(datei)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      antwort.end(await readFile(datei));
    } catch { antwort.writeHead(404).end('nicht gefunden'); }
  });
  return new Promise((r) => s.listen(port, () => r(s)));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { await starte(); console.log('http://localhost:8080'); }
