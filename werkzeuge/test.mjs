// Automatischer Test: spielt das Spiel in einem unsichtbaren Browser und prüft die wichtigsten Dinge.
// Start:  node werkzeuge/test.mjs      (braucht Playwright)      nur einzelne Teile:  node werkzeuge/test.mjs Ton App
import { createRequire } from 'node:module';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { starte } from './server.mjs';
import { baue, OBEN, ORDNER } from './app-bauen.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 20000 + process.pid % 20000 * 2; // je Lauf ein eigener, so können mehrere Testläufe nebeneinander laufen
const server = await starte(PORT);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const meldungen = [];
// Ohne Grafikkarte dauert ein Bild sehr lange. Die Regeln laufen in jedem Bild, gezeichnet wird hier nur jedes 12. Mal.
const seltenZeichnen = () => {
  let spiel;
  Object.defineProperty(window, 'spiel', { configurable: true, get: () => spiel, set(v) {
    spiel = v; let n = 0; const zeichne = v.bild.render.bind(v.bild);
    v.bild.setPixelRatio(0.25); v.bild.render = (...a) => { if (n++ % 12 === 0) zeichne(...a); };
  } });
};
async function neueSeite() {
  const umgebung = await browser.newContext({ viewport: { width: 480, height: 320 }, hasTouch: true }); await umgebung.addInitScript(seltenZeichnen);
  const seite = await umgebung.newPage();
  seite.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) meldungen.push(m.text()); });
  seite.on('response', (a) => { if (a.status() === 404) meldungen.push(`fehlt: ${a.url()}`); });
  seite.on('pageerror', (e) => meldungen.push(e.message));
  await seite.goto(`http://localhost:${PORT}/`);
  await seite.waitForFunction(() => window.spiel, null, { timeout: 30000 });
  return seite;
}
const anhalten = (seite, ultra = false) => seite.evaluate((u) => { spiel.bild.setAnimationLoop(null); document.getElementById('start').click(); if (u) document.querySelector('#wert-grafikLandschaft button:last-child').click(); }, ultra);

let fehler = 0;
const pruefe = (name, ok, mehr = '') => { console.log(`${ok ? 'OK    ' : 'FEHLER'}  ${name}${mehr !== '' ? `  (${mehr})` : ''}`); if (!ok) fehler++; };
const pruefeMit = (ultra) => (name, ...rest) => pruefe(ultra ? `Ultra: ${name}` : name, ...rest);

async function teilBeruehrung() {
  const seite = await neueSeite();
  pruefe('Spiel lädt und zeigt den Titel', await seite.evaluate(() => spiel.lage) === 'titel');

  // --- Echte Berührung: Joystick links ---
  await seite.tap('#start');
  const vorher = await seite.evaluate(() => spiel.steuerung.s);
  const cdp = await seite.context().newCDPSession(seite);
  const finger = (type, punkte) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkte });
  await finger('touchStart', [{ x: 110, y: 230, id: 1 }]);
  await finger('touchMove', [{ x: 110, y: 165, id: 1 }]);
  await seite.waitForFunction((v) => spiel.steuerung.s > v + 0.5, vorher, { timeout: 15000 }).catch(() => {});
  pruefe('Touch-Joystick bewegt Mara nach vorn', await seite.evaluate(() => spiel.steuerung.s) > vorher + 0.5);
  const dreh = await seite.evaluate(() => spiel.kamera.dreh);
  await finger('touchStart', [{ x: 110, y: 165, id: 1 }, { x: 300, y: 150, id: 2 }]);
  await finger('touchMove', [{ x: 110, y: 165, id: 1 }, { x: 400, y: 150, id: 2 }]);
  await seite.waitForFunction((d) => Math.abs(spiel.kamera.dreh - d) > 0.1, dreh, { timeout: 8000 }).catch(() => {});
  pruefe('Zweiter Finger rechts dreht die Kamera', Math.abs(await seite.evaluate(() => spiel.kamera.dreh) - dreh) > 0.1);
  await finger('touchEnd', []);
  pruefe('Loslassen hält an', await seite.evaluate(() => spiel.eingabe.stick.y) === 0);

  // --- Einstellungen ---
  await seite.click('#menueknopf');
  await seite.evaluate(() => { const f = document.getElementById('wert-laufTempo'); f.value = 3; f.dispatchEvent(new Event('input')); });
  pruefe('Menü ändert Werte sofort', await seite.evaluate(() => spiel.werte.laufTempo) === 3);
  // Grafikstufen: der Test-Bildschirm ist klein wie ein Handy, also Standard „Mittel“
  const stufe = async (feld, name) => { if (name) await seite.locator(`#wert-${feld}`).getByRole('button', { name }).click(); return seite.evaluate(() => { spiel.schritt(1 / 60); return { m: spiel.werte.grafikMara, l: spiel.werte.grafikLandschaft, pelz: spiel.mara.teil('fell').geometry.drawRange.count, haut: spiel.mara.teil('haut').geometry.drawRange.count, flocken: spiel.wetter.flocken.geometry.instanceCount, schatten: spiel.luft.sonne.shadow.mapSize.x }; }); };
  const s1 = await stufe('grafikMara'), sH = await stufe('grafikMara', 'Hoch'), sN = await stufe('grafikMara', 'Niedrig');
  pruefe('Grafik Mara: 3 Stufen, weniger Pelz, Gesicht bleibt gleich', s1.m === 1 && s1.l === 1 && sH.m === 2 && sN.m === 0 && sN.pelz < s1.pelz && s1.pelz < sH.pelz && sN.haut === sH.haut);
  const lH = await stufe('grafikLandschaft', 'Hoch'), lN = await stufe('grafikLandschaft', 'Niedrig');
  const steine = () => seite.evaluate(() => { let n = 0; spiel.szene.traverse((o) => { if (o.name === 'felsen') n += o.count; }); return { n, ultra: spiel.boden.ultra, gleich: spiel.steuerung.boden === spiel.boden && spiel.kamera.boden === spiel.boden }; });
  const nNiedrig = await steine(); await stufe('grafikLandschaft', 'Hoch'); const nHoch = await steine(); await stufe('grafikLandschaft', 'Ultra'); const nUltra = await steine(); await stufe('grafikLandschaft', 'Niedrig'); const nZurueck = await steine();
  pruefe('Ultra hat eine eigene Landschaft, alle anderen Stufen teilen sich eine', nHoch.n === nNiedrig.n && nZurueck.n === nHoch.n && !nHoch.ultra && nUltra.ultra && nUltra.n > nHoch.n * 1.5 && [nNiedrig, nHoch, nUltra, nZurueck].every((x) => x.gleich), `${nHoch.n} und ${nUltra.n} Felsen`);
  pruefe('Grafik Landschaft: Stufen ändern Schnee und Schatten, Mara nicht', lN.flocken < lH.flocken && lN.schatten < lH.schatten && lN.pelz === lH.pelz && lN.m === 0);
  await seite.reload(); await seite.waitForFunction(() => window.spiel);
  pruefe('Grafikstufen bleiben nach dem Neuladen', await seite.evaluate(() => spiel.werte.grafikMara === 0 && spiel.werte.grafikLandschaft === 0));
  pruefe('Werte bleiben nach dem Neuladen', await seite.evaluate(() => spiel.werte.laufTempo) === 3);
  await seite.click('#menueknopf'); await seite.getByRole('button', { name: 'Standardwerte' }).click();
  pruefe('Standardwerte wiederherstellen', await seite.evaluate(() => spiel.werte.laufTempo) !== 3);
}

// Zeitraffer: Schritte von Hand ausführen
// Die Landschaft gibt es in zwei Ausführungen (bis „Hoch“ und „Ultra“). Weg und Sturz müssen in beiden stimmen
const teilUltraWeg = () => teilWeg(true), teilUltraSturz = () => teilSturz(true);
async function teilWeg(ultra) {
  const seite = await neueSeite(); await anhalten(seite, ultra); const pruefe = pruefeMit(ultra);
  const lauf = await seite.evaluate(() => {
    const { steuerung: s, kamera: k, eingabe: e, werte: w, schritt, weg } = spiel;
    const aus = {};
    for (const hilfe of [0.5, 0]) for (const bilder of [60, 30]) {
      w.gehHilfe = hilfe; s.vonVorn(); k.springe(s); k.titel = 0; e.stick.x = 0; e.stick.y = 1;
      let abstuerze = 0, t = 0; s.beiAbsturz = () => abstuerze++;
      while (!s.amEnde && t < 200) { schritt(1 / bilder); t += 1 / bilder; }
      s.beiAbsturz = null;
      aus[`hilfe ${hilfe}, ${bilder} Bilder`] = { ende: s.amEnde, sekunden: Math.round(t), abstuerze };
    }
    w.gehHilfe = 0.5; e.stick.y = 0;
    return aus;
  });
  for (const k in lauf) pruefe(`Nur nach vorn drücken führt ans Ziel – ${k}`, lauf[k].ende && lauf[k].abstuerze === 0, `${lauf[k].sekunden} s, ${lauf[k].abstuerze} Abstürze`);

}

// Kamera rundherum, zurückgehen, und das Bild bis zum unteren Rand
async function teilKamera() {
  const seite = await neueSeite(); await anhalten(seite);
  const k360 = await seite.evaluate(() => {
    const { steuerung: s, kamera: k, eingabe: e, schritt, weg } = spiel, aus = {}, winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (const [name, r] of [['links', 1], ['rechts', -1]]) {
      s.vonVorn(); s.setzeAuf(weg.start + 30); k.springe(s); k.titel = 0; schritt(1 / 60);
      let summe = 0, vorher = k.richtung, sprung = 0;
      for (let i = 0; i < 400; i++) { // eine ganze Umdrehung und noch etwas mehr
        
        spiel.kamera.aktualisiere(1 / 60, s, { x: 0, y: 0, blickX: -r * 0.02 / spiel.werte.blickTempo, blickY: 0 }, spiel.werte, spiel.wetter?.wind ?? { staerke: 0 }, false);
        const d = winkel(k.richtung - vorher); summe += d; sprung = Math.max(sprung, Math.abs(d)); vorher = k.richtung;
      }
      aus[name] = { summe: summe * r, sprung };
    }
    // Umdrehen und mit „nach vorn“ zurücklaufen: die Kamera bleibt hinter Mara
    s.vonVorn(); s.setzeAuf(weg.start + 34); k.springe(s); schritt(1 / 60); k.dreh = 3; k.ruhe = 0;
    const von = s.s; e.stick.x = 0; e.stick.y = 1; let gestuerzt = false;
    for (let i = 0; i < 600; i++) { schritt(1 / 60); gestuerzt ||= s.modus === 'faellt'; }
    e.stick.y = 0; aus.zurueck = { weit: von - s.s, dreh: Math.abs(k.dreh), gestuerzt };
    // Schräg geschaut und losgelaufen: die Kamera kommt wieder nach vorn
    s.vonVorn(); k.springe(s); k.dreh = 1.2; k.ruhe = 0; e.stick.y = 1; for (let i = 0; i < 420; i++) schritt(1 / 60); e.stick.y = 0;
    aus.vorn = Math.abs(k.dreh);
    return aus;
  });
  pruefe('Kamera dreht sich ganz im Kreis, in beide Richtungen', ['links', 'rechts'].every((r) => k360[r].summe > 6.4 && k360[r].sprung < 0.1), `${k360.links.summe.toFixed(1)} / ${k360.rechts.summe.toFixed(1)}`);
  pruefe('Umdrehen und zurücklaufen geht, die Kamera bleibt hinter Mara', k360.zurueck.weit > 8 && k360.zurueck.dreh > 2.2 && !k360.zurueck.gestuerzt, `${k360.zurueck.weit.toFixed(1)} m`);
  pruefe('Beim Gehen schwenkt die Kamera wieder nach vorn', k360.vorn < 0.1);

  // iPad als App nachgestellt: das Fenster ist um die Statusleiste (32 Punkte) zu niedrig
  const pad = await (await browser.newContext({ viewport: { width: 1590, height: 1160 }, hasTouch: true })).newPage();
  await pad.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
    Object.defineProperty(screen, 'width', { get: () => 1192 }); Object.defineProperty(screen, 'height', { get: () => 1590 });
  });
  await pad.route('**/src/main.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'window.da = true;' })); // nur die Seite, ohne Spiel
  await pad.goto(`http://localhost:${PORT}/`); await pad.waitForFunction(() => window.da);
  const hoehe = async (b, h, soll) => { // Fenstergröße einstellen und warten, bis alle Ebenen so hoch sind wie gewünscht
    await pad.setViewportSize({ width: b, height: h });
    // Auch die Seite selbst (html) muss so hoch sein: nur dann vergrößert iPadOS das Fenster
    const messen = () => [document.documentElement, ...['bild', 'flaeche', 'rand', 'blende'].map((i) => document.getElementById(i))].map((e) => e.getBoundingClientRect()).map((r) => (r.top === 0 ? Math.round(r.height) : -1));
    await pad.waitForFunction(`innerHeight === ${h} && (${messen})().every((x) => x === ${soll})`, null, { timeout: 8000 }).catch(() => {});
    const ist = await pad.evaluate(messen); return ist.every((x) => x === soll) ? '' : `${b}×${h}: ${ist}`;
  };
  // quer zu niedrig, danach von iPadOS vergrößert (Wert muss stehen bleiben), hochkant ebenso, zwei Apps nebeneinander
  const falsch = [];
  for (const [b, h, soll] of [[1590, 1160, 1192], [1590, 1192, 1192], [1192, 1558, 1590], [1192, 1590, 1590], [795, 1160, 1160]]) falsch.push(await hoehe(b, h, soll));
  pruefe('Bild füllt als App auf dem iPad auch den unteren Rand', !falsch.some(Boolean), falsch.filter(Boolean).join(' | '));
}

async function teilSturz(ultra) {
  const seite = await neueSeite(); await anhalten(seite, ultra); const pruefe = pruefeMit(ultra);
  const sturz = await seite.evaluate(() => {
    const { steuerung: s, kamera: k, eingabe: e, schritt, weg } = spiel, aus = [];
    // [Meter nach dem Start, Richtung]: rechts ins Tal, am Übergang auf beiden Seiten
    for (const [start, seite] of [[30, 1], [47, 1], [78, -1], [78, 1], [112, 1]]) {
      s.vonVorn(); s.setzeAuf(weg.start + start); k.springe(s); schritt(1 / 60);
      s.speicherpunkt = weg.speicherpunkte.filter((p) => p <= s.s).pop();
      const soll = s.speicherpunkt;
      e.stick.x = seite; let t = 0;
      while (s.modus !== 'faellt' && t < 12) { schritt(1 / 60); t += 1 / 60; }
      const bisSturz = t; e.stick.x = 0; let u = 0;
      while (s.modus === 'faellt' && u < 6) { schritt(1 / 60); u += 1 / 60; }
      aus.push({ ort: `${start}/${seite}`, zeit: bisSturz, gestuerzt: bisSturz < 12, neustart: u, richtig: Math.abs(s.s - soll) < 0.01, zahl: [s.ort.x, s.ort.y, s.ort.z].every(Number.isFinite) });
    }
    return aus;
  });
  pruefe('Über die Kante laufen führt zum Absturz', sturz.every((x) => x.gestuerzt), sturz.filter((x) => !x.gestuerzt).map((x) => x.ort).join(' '));
  pruefe('An der Kante bricht der Schnee schnell weg', sturz.every((x) => x.zeit < 5), sturz.map((x) => `${x.ort} ${x.zeit.toFixed(1)} s`).join(', '));
  const gefahr = await seite.evaluate(() => {
    const { steuerung: s, boden, weg, schritt, eingabe: e, werte: w, szene } = spiel, p = weg.bei(weg.start + 52, {}), g = {}, erst = [0, 0.5, 1].map((f) => { for (let q = 0; q < 9; q += 0.05) if (boden.abgrund(p.x + p.rx * q, p.z + p.rz * q, boden.gefaelle(p.x + p.rx * q, p.z + p.rz * q, g), f) >= 1) return q; return 99; });
    // Wer nur kurz zu nah herankommt und sofort umdreht, kann sich retten
    s.vonVorn(); s.setzeAuf(weg.start + 52); spiel.kamera.springe(s); e.stick.x = 1; let t = 0; while (s.rutscht < 0.15 && s.modus === 'geht' && t < 8) { schritt(1 / 60); t += 1 / 60; }
    const brocken = szene.getObjectByName('brocken').count; e.stick.x = -1; for (let i = 0; i < 90; i++) schritt(1 / 60); e.stick.x = 0;
    return { erst, gerettet: s.modus === 'geht' && s.rutscht === 0, brocken };
  });
  pruefe('Regler Absturzgefahr verschiebt die Kante', gefahr.erst[0] > gefahr.erst[1] && gefahr.erst[1] > gefahr.erst[2] && gefahr.erst[2] > 0.8, gefahr.erst.map((q) => q.toFixed(1)).join(' / ') + ' m');
  pruefe('Wer an der Kante sofort umdreht, rettet sich', gefahr.gerettet);
  pruefe('Neustart nach Sturz und kurzem Schwarzbild', sturz.every((x) => x.neustart < 2.2), `${Math.max(...sturz.map((x) => x.neustart)).toFixed(2)} s`);
  pruefe('Neustart am letzten Speicherpunkt', sturz.every((x) => x.richtig && x.zahl));


  // Felswände und Felsen halten auf, ohne dass Mara hängen bleibt oder hineinläuft
  const wand = await seite.evaluate(() => {
    const { steuerung: s, kamera: k, eingabe: e, schritt, weg, boden } = spiel, aus = [];
    for (const [start, seite] of [[1, -1], [1, 1], [8, 1], [30, -1], [45, -1], [100, -1], [112, -1]]) {
      s.vonVorn(); s.setzeAuf(weg.start + start); k.springe(s); schritt(1 / 60);
      let gestuerzt = false, drin = 0; e.stick.x = seite; e.stick.y = 0.35;
      for (let i = 0; i < 480; i++) {
        schritt(1 / 60); gestuerzt ||= s.modus === 'faellt';
        for (const h of boden.hindernisse) drin = Math.max(drin, (h.umriss ? Math.min(...h.umriss) : h.r) - Math.hypot(s.ort.x - h.x, s.ort.z - h.z));
      }
      const hoch = s.ort.y - weg.bei(s.s, {}).y;
      e.stick.x = 0; e.stick.y = 0;
      if (gestuerzt || drin > 0 || hoch > 6) aus.push(`${start}/${seite}: ${gestuerzt ? 'Sturz' : ''} drin ${drin.toFixed(2)} hoch ${hoch.toFixed(1)}`);
    }
    return aus;
  });
  pruefe('Felswände halten auf', wand.length === 0, wand.join(' | '));
  // Der unsichtbare Umriss, der Mara aufhält, muss zum sichtbaren Stein passen
  const stein = await seite.evaluate(() => {
    const { szene, boden, weg } = spiel, V = spiel.kamera.kamera.position.constructor, m = szene.matrix.clone(), p = new V(), aus = []; let geprueft = 0, imWeg = 9, leer = 0;
    const linie = []; for (let q = weg.start; q <= weg.ende; q += 0.5) linie.push({ ...weg.bei(q, {}) });
    const felsen = []; szene.traverse((o) => { if (o.name !== 'felsen') return; const n = o.geometry.attributes.normal; for (let i = 0; i < n.count; i++) if (p.fromBufferAttribute(n, i).length() < 0.8) leer++; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const h = boden.hindernisse.find((q) => q.umriss && Math.hypot(q.x - m.elements[12], q.z - m.elements[14]) < 0.001); if (!h) continue;
      const a = o.geometry.attributes.position, punkte = []; for (let j = 0; j < a.count; j++) { p.fromBufferAttribute(a, j).applyMatrix4(m); const hoch = p.y - boden.hoehe(p.x, p.z); if (hoch > 0.15 && hoch < 1.7) { punkte.push([p.x, p.z]); for (const l of linie) imWeg = Math.min(imWeg, Math.hypot(l.x - p.x, l.z - p.z)); } } felsen.push({ h, punkte }); } });
    for (const { h, punkte } of felsen) for (let w = 0; w < 12; w++) { // jeder Außenpunkt muss innerhalb des Umrisses liegen
      const c = Math.cos(w * Math.PI / 6), d = Math.sin(w * Math.PI / 6); let weit = 0; for (const [x, z] of punkte) if (Math.abs((x - h.x) * d - (z - h.z) * c) < 0.12 && (x - h.x) * c + (z - h.z) * d > 0) weit = Math.max(weit, Math.hypot(x - h.x, z - h.z));
      const n = h.umriss.length, r = Math.max(h.umriss[w * n / 12], 0); geprueft++; if (weit > r + 0.3) aus.push(`${h.x.toFixed(0)}/${h.z.toFixed(0)}: ${(weit - r).toFixed(2)}`); }
    return { aus, geprueft, imWeg, leer };
  });
  pruefe('Felsen haben überall eine Lichtrichtung (sonst schwarze Dreiecke)', stein.leer === 0, `${stein.leer} Ecken ohne`);
  pruefe('Umriss der Felsen passt zum sichtbaren Stein, Weg ist frei', stein.geprueft > 200 && !stein.aus.length && stein.imWeg > 1.2, `${stein.geprueft} Richtungen, ${stein.imWeg.toFixed(1)} m Platz ${stein.aus.slice(0, 5).join(' ')}`);

  if (ultra) { // Die Kante ist Teil der Schneedecke: kein Spalt, kein aufgelegter Streifen
    const naht = await seite.evaluate(() => {
      const { szene, boden } = spiel, rand = new Map(); let dreiecke = 0;
      szene.traverse((o) => {
        if (o.name !== 'hang' && o.name !== 'kante') return;
        const a = o.geometry.attributes.position.array, idx = o.geometry.index.array, ort = (n) => [0, 1, 2].map((c) => Math.round(a[n * 3 + c] * 1e4)).join(); if (o.name === 'kante') dreiecke += idx.length / 3;
        for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) { const u = ort(idx[i + k]), v = ort(idx[i + (k + 1) % 3]), hin = `${u}|${v}`, her = `${v}|${u}`; if (rand.has(her)) rand.delete(her); else rand.set(hin, 1); }
      });
      const { X, Z } = boden, innen = [...rand.keys()].filter((k) => { const [x, , z] = k.split('|')[0].split(',').map((n) => n / 1e4); return x > X[1] && x < X[X.length - 2] && z > Z[1] && z < Z[Z.length - 2]; });
      const ab = []; szene.traverse((o) => { if (o.name !== 'kante') return; const a = o.geometry.attributes.position; for (const n of new Set(o.geometry.index.array)) { const x = a.getX(n), z = a.getZ(n); if (boden.abgrund(x, z) < 0.4) ab.push(Math.abs(a.getY(n) - boden.schnee(x, z))); } });
      return { offen: innen.length, wo: innen.slice(0, 3), dreiecke, zahl: ab.length, fast: ab.sort((u, v) => u - v)[Math.floor(ab.length * 0.99)], tief: ab.at(-1) };
    });
    pruefe('Schneekante ist überall mit der Schneedecke verbunden', naht.offen === 0 && naht.dreiecke > 10000, `${naht.dreiecke} Dreiecke, ${naht.offen} offene Ränder ${naht.wo.join(' ')}`);
    pruefe('Stiefel und Spuren liegen an der Kante auf dem Schnee', naht.zahl > 1000 && naht.fast < 0.05 && naht.tief < 0.2, `99 von 100 Stellen höchstens ${(naht.fast * 100).toFixed(1)} cm daneben, schlechteste ${(naht.tief * 100).toFixed(0)} cm`);
  }

  const blende = await seite.evaluate(() => {
    const { steuerung: s, kamera: k, eingabe: e, schritt, menue } = spiel, weiss = () => document.getElementById('blende').classList.contains('zu');
    s.vonVorn(); s.setzeAuf(spiel.weg.start + 78); k.springe(s); e.stick.x = 1; for (let i = 0; i < 900 && s.modus !== 'faellt'; i++) schritt(1 / 60);
    e.stick.x = 0; for (let i = 0; i < 20; i++) schritt(1 / 60);
    menue.oeffne(); for (let i = 0; i < 200; i++) schritt(1 / 60);
    const imMenue = weiss(); menue.schliesse(); for (let i = 0; i < 130; i++) schritt(1 / 60);
    return { imMenue, danach: weiss(), modus: s.modus };
  });
  pruefe('Menü mitten im Sturz hinterlässt kein schwarzes Bild', !blende.imMenue && !blende.danach && blende.modus === 'geht');

  // --- Controller (nachgestellt) ---
  const pad = await seite.evaluate(() => {
    const { steuerung: s, kamera: k, schritt } = spiel;
    const knoepfe = Array.from({ length: 17 }, () => ({ pressed: false }));
    const g = { connected: true, axes: [0, -1, 0.6, 0], buttons: knoepfe };
    navigator.getGamepads = () => [null, g];
    s.vonVorn(); k.springe(s); const a = s.s;
    for (let i = 0; i < 60; i++) schritt(1 / 60);
    const erg = { weit: s.s - a, dreh: k.dreh };
    g.axes = [0.1, 0.1, 0, 0]; for (let i = 0; i < 40; i++) schritt(1 / 60);
    erg.ruhe = s.tempo;
    knoepfe[9].pressed = true; schritt(1 / 60); schritt(1 / 60); erg.menue = spiel.menue.offen;
    knoepfe[9].pressed = false; schritt(1 / 60); spiel.menue.schliesse();
    navigator.getGamepads = () => { throw new Error('gesperrt'); }; schritt(1 / 60);
    return erg;
  });
  pruefe('Controller: linker Stick geht, rechter dreht die Kamera', pad.weit > 0.8 && pad.dreh < -0.2, `${pad.weit.toFixed(1)} m`);
  pruefe('Controller: kleine Stick-Bewegungen werden ignoriert', pad.ruhe < 0.02);
  pruefe('Controller: Menü-Taste öffnet Einstellungen', pad.menue);
}

// App: offline spielen und automatisches Update, unter derselben Adresse wie auf GitHub Pages
async function teilMara() {
  const seite = await neueSeite();
  await seite.evaluate(() => spiel.bild.setAnimationLoop(null));
  const sichtbar = () => seite.evaluate(() => { const l = []; spiel.mara.objekt.traverse((o) => { if (o.isMesh && o.visible) l.push(o.name); }); return l; });
  const warte = () => seite.waitForFunction(() => !spiel.betrachter.beschaeftigt, null, { timeout: 20000 });
  const imSpiel = await sichtbar();
  pruefe('Im Spiel trägt Mara die Bergausrüstung', imSpiel.includes('kleid_berg') && imSpiel.includes('haut') && !imSpiel.includes('haar') && !imSpiel.includes('koerper'));
  await seite.click('#maraknopf'); await warte();
  await seite.getByRole('button', { name: 'Leichte Kleidung' }).click(); await warte();
  const leicht = await sichtbar();
  pruefe('„Mara ansehen“ wechselt die Kleidung', ['kleid_top', 'kleid_hose', 'koerper', 'haar'].every((n) => leicht.includes(n)) && !leicht.includes('kleid_berg') && !leicht.includes('kleid_pack'));
  const fehltAn = await seite.evaluate(() => { spiel.betrachter.aktualisiere(1 / 60); spiel.betrachter.zeichne(); const { x, y, z } = spiel.mara.knochen.kopf.getWorldPosition(spiel.kamera.kamera.position.clone()); return ![x, y, z].every(Number.isFinite) || y < 1.4 || y > 1.7; });
  pruefe('Mara steht aufrecht in der Ansicht', !fehltAn);
  await seite.getByRole('button', { name: 'Zurück' }).click(); await seite.waitForFunction(() => !spiel.betrachter.offen);
  const danach = await seite.evaluate(() => ({ szene: spiel.mara.objekt.parent === spiel.szene, titel: spiel.lage }));
  pruefe('Danach ist sie wieder im Schnee, mit Bergausrüstung', danach.szene && danach.titel === 'titel' && (await sichtbar()).join() === imSpiel.join());

  // Schal: rundherum verweht, Mara dreht sich dabei schnell um. Er darf nicht in ihr stecken, und ohne Wind hängt er ruhig und glatt
  const schal = await seite.evaluate(() => {
    const { mara } = spiel, stoff = mara.schal.geometry.attributes.position, V = mara.objekt.position, p = V.clone(), q = V.clone(), weg = V.clone(), anfang = mara.objekt.rotation.y;
    const z = { modus: 'steht', tempo: 0, blick: anfang, wind: { staerke: 0.7, tempo: 11, richtung: V.clone() }, boden: () => V.y }, bild = () => { mara.objekt.rotation.y = z.blick; mara.aktualisiere(1 / 60, z); };
    mara.neuAnfang(); let innen = 0, alle = 0, weit = 0, lang = 0;
    for (let i = 0; i < 540; i++) {
      const w = i / 540 * Math.PI * 2; z.wind.richtung.set(Math.sin(w), 0, Math.cos(w)); z.tempo = i % 180 < 90 ? 0 : 1.6; if (i % 180 < 14) z.blick += 0.19; bild();
      if (i > 30 && i % 3 === 0) for (let k = 27; k < stoff.count; k += 4) {
        const d = mara.feld.abstand(p.fromBufferAttribute(stoff, k), weg); alle++; if (d < -0.004) innen++; weit = Math.max(weit, d); lang = Math.max(lang, p.distanceTo(q.fromBufferAttribute(stoff, k - 9)));
      }
    }
    const kopf = mara.feld.abstand(p.setFromMatrixPosition(mara.knochen.kopf.matrixWorld).setY(p.y + 0.08), weg), brust = mara.feld.abstand(p.setFromMatrixPosition(mara.knochen.brust.matrixWorld), weg);
    // Windstille
    z.wind.tempo = 0.6; z.wind.staerke = 0; z.tempo = 0; for (let i = 0; i < 240; i++) bild();
    let ruhe = 0, knick = 0; const vorher = stoff.array.slice(); for (let i = 0; i < 30; i++) { bild(); for (let k = 27; k < stoff.count; k++) ruhe = Math.max(ruhe, Math.hypot(stoff.array[k * 3] - vorher[k * 3], stoff.array[k * 3 + 1] - vorher[k * 3 + 1], stoff.array[k * 3 + 2] - vorher[k * 3 + 2]) * 60); vorher.set(stoff.array); }
    const quer = (r, ziel) => ziel.fromBufferAttribute(stoff, r * 9 + 8).sub(weg.fromBufferAttribute(stoff, r * 9)).normalize(); for (let r = 3; r < stoff.count / 9; r++) knick = Math.max(knick, quer(r, p).angleTo(quer(r - 1, q)) * 57.3);
    mara.objekt.rotation.y = anfang; mara.neuAnfang(); return { anteil: innen / alle, weit, lang, kopf, brust, ruhe, knick };
  });
  pruefe('Schal geht im Sturm nicht durch Jacke, Kopf und Rucksack', schal.brust < -0.05 && schal.kopf < -0.05 && schal.anteil < 0.003 && schal.weit > 0.1 && schal.lang < 0.12, `${(schal.anteil * 100).toFixed(2)} % der Punkte innen`);
  pruefe('Schal hängt bei Windstille ruhig und glatt', schal.ruhe < 0.15 && schal.knick < 25, `${(schal.ruhe * 100).toFixed(0)} cm/s, ${schal.knick.toFixed(0)}°`);

  // Von Nahem werden die Schuhe zur Entlastung weggelassen, ganz im Bild und danach im Spiel müssen sie da sein
  await seite.click('#maraknopf'); await warte();
  const schuhe = await seite.evaluate(() => {
    const b = spiel.betrachter, da = (knopf) => { [...b.fenster.querySelectorAll('button')].find((k) => k.textContent === knopf).click(); for (let i = 0; i < 90; i++) b.aktualisiere(1 / 60); b.zeichne(); return spiel.mara.teil('teile_schuhe').visible; };
    const [ganz, nah] = [...b.fenster.querySelectorAll('.wahl')[1].children].map((k) => k.textContent); return { ganz: da(ganz), nah: da(nah) };
  });
  await seite.getByRole('button', { name: 'Zurück' }).click(); await seite.waitForFunction(() => !spiel.betrachter.offen);
  pruefe('Schuhe: ganz im Bild da, von Nahem weggelassen, im Spiel wieder da', schuhe.ganz && !schuhe.nah && (await sichtbar()).join() === imSpiel.join());

  // Die Füße dürfen beim Gehen weder schweben noch rutschen
  const fuss = await seite.evaluate(() => {
    const { mara: m } = spiel, V = spiel.kamera.kamera.position.constructor, z = { modus: 'geht', tempo: 1.6, blick: 0, wind: { staerke: 0, tempo: 0, richtung: new V(1, 0, 0) }, boden: () => 0 }, dt = 1 / 60;
    m.objekt.position.set(0, 0, 0); m.objekt.rotation.y = 0; let rutscht = 0, tief = 1, hoch = 0, vorher = null; const p = new V();
    for (let i = 0; i < 300; i++) {
      m.objekt.position.z += z.tempo * dt; m.aktualisiere(dt, z); m.objekt.updateWorldMatrix(true, true); m.knochen.zehenL.getWorldPosition(p);
      const phase = m.bewegung.phase; tief = Math.min(tief, p.y); hoch = Math.max(hoch, p.y);
      if (i > 120 && phase > 0.12 && phase < 0.5 && vorher && phase > vorher.phase) rutscht = Math.max(rutscht, Math.abs(p.z - vorher.z) / dt);
      vorher = { z: p.z, phase };
    }
    return { rutscht, tief, hoch };
  });
  pruefe('Füße rutschen beim Auftreten nicht', fuss.rutscht < 0.35 && fuss.tief > -0.02 && fuss.hoch < 0.35, `${fuss.rutscht.toFixed(2)} m/s, Höhe ${fuss.tief.toFixed(2)} bis ${fuss.hoch.toFixed(2)} m`);
}

async function teilTon() {
  const seite = await neueSeite();
  pruefe('Ton wartet auf die erste Berührung', await seite.evaluate(() => spiel.ton.ctx === null));
  await seite.tap('#start');
  await seite.waitForFunction(() => spiel.ton.ctx?.state === 'running', null, { timeout: 8000 }).catch(() => {});
  pruefe('Ton startet beim Antippen', await seite.evaluate(() => spiel.ton.ctx?.state) === 'running');
  const klaenge = await seite.evaluate(async () => { spiel.bild.setAnimationLoop(null); await spiel.ton.fertig; return Object.values(spiel.ton.klang).flat().length; });
  pruefe('Alle Klangdateien da', klaenge === 33, klaenge);
  // 1. gehen: Schritte wie Fußspuren, Atem wird stärker   2. Menü: still   3. Absturz   4. Hintergrund
  const e = await seite.evaluate(async () => {
    const { ton, schritt, eingabe, steuerung, menue, mara, wetter, werte } = spiel, g = ton.gespielt, lauf = (s) => { for (let i = 0; i < s * 60; i++) schritt(1 / 60); };
    let fuesse = 0; const bei = mara.beiSchritt; mara.beiSchritt = (...a) => { fuesse++; bei(...a); }; g.schritt = 0;
    lauf(3); const ruhig = mara.bewegung.puste; eingabe.stick.y = 1; lauf(12); eingabe.stick.y = 0;
    const aus = { fuesse, schritte: g.schritt, atem: [g.ein, g.aus], puste: [ruhig, mara.bewegung.puste] };
    lauf(1); menue.oeffne(); const vorher = JSON.stringify(g); lauf(6); aus.menueStill = JSON.stringify(g) === vorher; menue.schliesse(); lauf(0.5);
    steuerung.abrutschen(1, 0); lauf(2); aus.sturz = [g.schreck, g.rutschen, g.schrei, g['tod-chor']];
    lauf(2); werte.todesklang = 1; lauf(0.2); steuerung.abrutschen(1, 0); lauf(2.2); aus.wahl = [g['tod-chor'], g['tod-herz']]; werte.todesklang = 0;
    // Der Wind im Ton folgt dem Wind auf dem Bild
    const paare = []; for (let i = 0; i < 90; i++) { lauf(1); paare.push([wetter.wind.staerke, ton.v]); }
    const m = (k) => paare.reduce((s, p) => s + p[k], 0) / paare.length, a = m(0), b = m(1), sum = (f) => paare.reduce((s, p) => s + f(p), 0);
    aus.folgt = sum((p) => (p[0] - a) * (p[1] - b)) / Math.sqrt(sum((p) => (p[0] - a) ** 2) * sum((p) => (p[1] - b) ** 2));
    ton.sichtbar(false); await new Promise((r) => setTimeout(r, 300)); aus.hintergrund = ton.ctx.state;
    return aus;
  });
  pruefe('Jeder Fußaufsatz ist zu hören', e.schritte > 20 && e.schritte === e.fuesse, e.schritte);
  pruefe('Mara atmet ein und aus, beim Gehen stärker', e.atem.every((n) => n > 3) && Math.abs(e.atem[0] - e.atem[1]) <= 1 && e.puste[1] > e.puste[0] + 0.3, e.atem.join('/'));
  pruefe('Im Menü keine Schritte, kein Atem', e.menueStill);
  pruefe('Absturz ist zu hören', e.sturz.every((n) => n === 1));
  pruefe('Todesklang im Menü wählbar', e.wahl[0] === 1 && e.wahl[1] === 1, e.wahl.join('/'));
  pruefe('Wind im Ton folgt den Böen im Bild', e.folgt > 0.5, e.folgt.toFixed(2));
  pruefe('App im Hintergrund: Ton hält an', e.hintergrund === 'suspended', e.hintergrund);
}

async function teilSchal() {
  const seite = await neueSeite(); await anhalten(seite);
  const e = await seite.evaluate(() => {
    const { steuerung: s, schritt, weg, mara, kamera } = spiel, g = mara.schal.geometry.attributes.position, lauf = () => schritt(1 / 60);
    const laengstes = () => { let l = 0; for (let i = 1; i < 37; i++) { const a = i * 9 + 4, b = a - 9; l = Math.max(l, Math.hypot(g.getX(a) - g.getX(b), g.getY(a) - g.getY(b), g.getZ(a) - g.getZ(b))); } return l / (0.66 / 36); };
    for (let i = 0; i < 30; i++) lauf();
    s.setzeAuf(weg.start + 30); kamera.springe(s); s.abrutschen(1, 0);
    let schwarz = 0; while (s.modus === 'faellt') { lauf(); if (document.getElementById('blende').classList.contains('zu')) schwarz += 1 / 60; }
    let l = laengstes(); for (let i = 0; i < 30; i++) { lauf(); l = Math.max(l, laengstes()); }
    return { l, schwarz };
  });
  pruefe('Nach dem Neustart liegt der Schal sofort richtig', e.l < 2.5, e.l.toFixed(2));
  pruefe('Kurz schwarzes Bild vor dem Neustart', e.schwarz > 0.6 && e.schwarz < 0.85, e.schwarz.toFixed(2));
}

async function teilApp() {
  const wurzel = fileURLToPath(new URL('..', import.meta.url));
  pruefe('App-Dateiliste ist aktuell (sonst: node werkzeuge/app-bauen.mjs)', baue(wurzel, true).aktuell);

  const kopie = mkdtempSync(join(tmpdir(), 'funkstille-')) + sep;
  for (const d of ['sw.js', ...OBEN, ...ORDNER]) cpSync(join(wurzel, d), join(kopie, d), { recursive: true });
  const srv = await starte(PORT + 1, kopie);
  const umgebung = await browser.newContext({ viewport: { width: 240, height: 160 }, hasTouch: true }); await umgebung.addInitScript(seltenZeichnen);
  try {
    const seite = await umgebung.newPage(), adresse = `http://localhost:${PORT + 1}/Funkstille/?app`;
    seite.on('pageerror', (e) => meldungen.push(`App: ${e.message}`));
    const bereit = () => seite.waitForFunction(() => window.spiel, null, { timeout: 20000 });
    await seite.goto(adresse); await bereit();
    await seite.evaluate(() => caches.open('fremdes-spiel').then((c) => c.put('/x', new Response('x'))));
    await seite.evaluate(() => navigator.serviceWorker.ready);

    await umgebung.setOffline(true); srv.closeAllConnections?.();
    await seite.reload(); await bereit();
    pruefe('App startet ohne Internet', await seite.evaluate(() => spiel.lage) === 'titel');
    await umgebung.setOffline(false);

    // Neue Version hochladen: im laufenden Spiel nichts tun, beim nächsten Öffnen wechseln
    const text = join(kopie, 'texte.js');
    writeFileSync(text, readFileSync(text, 'utf8').replace("titel: 'Funkstille'", "titel: 'Neu'")); baue(kopie);
    await seite.evaluate(() => { document.getElementById('start').click(); window.nochDa = true; });
    await seite.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await seite.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()).waiting, null, { timeout: 20000 });
    pruefe('Update unterbricht das laufende Spiel nicht', await seite.evaluate(() => window.nochDa === true && spiel.lage === 'spiel'));
    await seite.reload();
    await seite.waitForFunction(() => window.spiel && document.title === 'Neu', null, { timeout: 25000 });
    pruefe('Neue Version kommt beim nächsten Öffnen von selbst', true);
    // Noch eine Version: diesmal mit dem Knopf auf dem Titelbild
    const neu = join(kopie, 'neuigkeiten.js'), knopf = () => seite.evaluate(() => document.getElementById('updateknopf').click());
    const steht = (t) => seite.waitForFunction((t) => document.getElementById('version').textContent.includes(t), t, { timeout: 20000 });
    await steht('Nach Update suchen'); await knopf(); await steht('Alles aktuell');
    pruefe('Update-Knopf meldet „Alles aktuell“', true);
    writeFileSync(neu, readFileSync(neu, 'utf8').replace(/version: '[^']+', text: '[^']+'/, "version: '9.99', text: 'Testupdate'")); baue(kopie);
    await knopf(); await steht('Neu: 9.99 – Testupdate');
    pruefe('Update-Knopf zeigt neue Version mit Beschreibung', true);
    await knopf(); await steht('Version 9.99 – Testupdate'); await bereit();
    pruefe('Update-Knopf startet die neue Version', await seite.evaluate(() => document.getElementById('versionneu').hidden));
    const speicher = await seite.evaluate(() => caches.keys());
    pruefe('Alte Version aufgeräumt, andere Spiele unberührt', speicher.length === 2 && speicher.includes('fremdes-spiel'), speicher.join(', '));
  } catch (e) { pruefe('App-Test lief durch', false, e.message); }
  await umgebung.close(); srv.close(); srv.closeAllConnections?.();
  rmSync(kopie, { recursive: true, force: true });
}

try {
  const t0 = Date.now(), dauer = {};
  const nur = process.argv.slice(2), alle = [teilBeruehrung, teilWeg, teilKamera, teilSturz, teilMara, teilTon, teilSchal, teilApp, teilUltraWeg, teilUltraSturz];
  await Promise.all(alle.filter((f) => !nur.length || nur.includes(f.name.slice(4))).map((f) => f().then(() => { dauer[f.name.slice(4)] = Math.round((Date.now() - t0) / 1000); })));
  console.log('Sekunden:', JSON.stringify(dauer));
  pruefe('Keine Fehlermeldungen', meldungen.length === 0, meldungen.join(' | ').slice(0, 600));
} catch (e) { pruefe('Test lief durch', false, e.message); }

await browser.close(); server.close();
console.log(fehler ? `\n${fehler} Problem(e)` : '\nAlles in Ordnung');
process.exit(fehler ? 1 : 0);
