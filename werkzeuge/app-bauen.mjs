// Vor jedem Hochladen ausführen:  node werkzeuge/app-bauen.mjs
// Schreibt in sw.js, welche Dateien zur App gehören, und vergibt eine neue Versionsnummer.
// Nummer und Beschreibung (zum Beispiel 1.02) kommen aus neuigkeiten.js.
// Mit --pruefen wird nur geschaut, ob alles aktuell ist.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const OBEN = ['index.html', 'manifest.json', 'einstellungen.js', 'texte.js', 'neuigkeiten.js'];
export const ORDNER = ['src', 'level', 'lib', 'icons', 'figur', 'landschaft', 'klang'];
const ENDUNGEN = /\.(js|json|html|woff2|png|glb|mp3|jpg|webp|bin)$/;

export function baue(wurzel, nurPruefen = false) {
  const lies = (p) => readFileSync(join(wurzel, p));
  const summe = (daten) => createHash('sha256').update(daten).digest('hex').slice(0, 12);
  const pfade = [...OBEN];
  const sammle = (d) => { for (const e of readdirSync(join(wurzel, d), { withFileTypes: true })) e.isDirectory() ? sammle(join(d, e.name)) : pfade.push(join(d, e.name)); };
  ORDNER.forEach(sammle);
  const liste = pfade.map((p) => p.split(sep).join('/')).filter((p) => ENDUNGEN.test(p) && p !== 'src/version.js').sort();
  const alt = lies('sw.js').toString();
  const [vor, , nach] = alt.split(/\/\* LISTE-(?:ANFANG|ENDE) \*\//);
  const summen = Object.fromEntries(liste.map((p) => [p, summe(lies(p))]));
  const version = summe(JSON.stringify(summen) + vor + nach).slice(0, 7);
  const [, nummer, neues] = lies('neuigkeiten.js').toString().match(/version: '([^']+)', text: '([^']+)'/);
  const versionsdatei = `// Wird automatisch geschrieben von werkzeuge/app-bauen.mjs\nexport const VERSION = '${version}';\nexport const NUMMER = '${nummer}';\nexport const NEUES = '${neues}';\n`;
  const alle = { ...summen, 'src/version.js': summe(versionsdatei) };
  const zeilen = Object.entries(alle).map(([p, s]) => `  '${p}': '${s}',`).join('\n');
  const neu = `${vor}/* LISTE-ANFANG */\nconst VERSION = '${version}';\nconst INFO = { nummer: '${nummer}', neues: '${neues}' };\nconst DATEIEN = {\n${zeilen}\n};\n/* LISTE-ENDE */${nach}`;
  const aktuell = neu === alt && lies('src/version.js').toString() === versionsdatei;
  if (!nurPruefen && !aktuell) { writeFileSync(join(wurzel, 'sw.js'), neu); writeFileSync(join(wurzel, 'src/version.js'), versionsdatei); }
  return { version, nummer, neues, aktuell, anzahl: Object.keys(alle).length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const nurPruefen = process.argv.includes('--pruefen');
  const e = baue(fileURLToPath(new URL('..', import.meta.url)), nurPruefen);
  console.log(`Version ${e.nummer} – ${e.neues} (${e.version}), ${e.anzahl} Dateien${nurPruefen ? (e.aktuell ? ', aktuell' : ', VERALTET – bitte app-bauen ausführen') : ''}`);
  if (nurPruefen && !e.aktuell) process.exit(1);
}
