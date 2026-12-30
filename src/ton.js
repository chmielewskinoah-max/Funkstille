// Der Ton. Den Wind rechnet das Spiel live, damit er mit den Böen auf dem Bild anschwillt.
// Alles andere sind kurze Klangdateien in klang/. Wer eine austauschen will: gleiche Dateinamen verwenden.
//
// Safari erlaubt Ton erst, nachdem jemand den Bildschirm berührt oder eine Taste gedrückt hat.
import { mische, weich, rauschen } from './welt/rauschen.js';

/** Wie laut die einzelnen Klänge gegeneinander sind. Hier kann man fein abmischen. */
const LAUT = {
  grollen: 0.75, brausen: 1.25, heulen: 1.5, rieseln: 0.22, kapuze: 0.2, zelt: 0.8,
  schritt: 0.55, stoff: 0.09, metall: 0.02, atem: 0.48, schreck: 0.45, schrei: 0.45, rutschen: 0.4, tod: 0.45,
  eis: 0.42, lawine: 0.5,
};
/** Zur Auswahl im Menü, gleiche Reihenfolge wie dort */
const TODESKLAENGE = ['tod-chor', 'tod-herz'];
/** Sekunden nach dem Abrutschen: Der Todesklang setzt ein, während der Schrei ausblendet */
const UEBERBLENDE = { todAb: 0.86, todAuf: 0.45, schreiLeiseAb: 0.91, schreiAus: 1.71 };
const EIS_ALLE = [16, 42], LAWINE_ALLE = [70, 160]; // Sekunden Pause von/bis
const DATEIEN = { schritt: 8, stoff: 4, metall: 3, ein: 3, aus: 3, schreck: 2, eis: 4, schrei: 0, 'tod-chor': 0, 'tod-herz': 0, rutschen: 0, lawine: 0, flattern: 0 }; // Anzahl, 0 = nur eine ohne Nummer
const FERNES_EIS = [[0.9, -0.4], [0.5, -0.85], [-0.8, -0.6]]; // aus diesen Richtungen (x, z) knackt es
const TAKT = 0.05; // so oft (Sekunden) werden die Regler nachgestellt

const klemme = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const zwischen = ([a, b]) => a + Math.random() * (b - a);

export class Ton {
  constructor(boden) {
    this.boden = boden; this.ctx = null; this.klang = {}; this.zuletzt = {};
    this.zeit = 0; this.takt = 0; this.todesklang = 0; this.naechstesEis = 9; this.naechsteLawine = 45;
    this.ort = 'draussen'; this.schutz = 0; this.gespielt = {}; // gespielt = Zähler für automatische Tests
    // Dateien schon laden, während noch niemand getippt hat
    this.roh = Object.entries(DATEIEN).flatMap(([n, zahl]) => (zahl ? Array.from({ length: zahl }, (_, i) => [n, `${n}-${i + 1}`]) : [[n, n]]))
      .map(async ([n, datei]) => { const a = await fetch(new URL(`../klang/${datei}.mp3`, import.meta.url)); if (!a.ok) throw new Error(datei); return [n, await a.arrayBuffer()]; });
    this.roh.forEach((p) => p.catch(() => {})); // fehlt eine Datei, bleibt nur dieser eine Klang stumm
  }

  /** Bei jeder Berührung aufrufen: startet den Ton oder weckt ihn wieder auf (zum Beispiel nach einem Anruf). */
  wecke(werte, ctx) {
    if (!this.ctx) {
      if (!ctx && !(werte.lautstaerke > 0)) return; // ohne Ton läuft die eigene Musik ungestört weiter
      try {
        if (!ctx && navigator.audioSession) navigator.audioSession.type = 'playback'; // auch zu hören, wenn das Gerät auf stumm steht
        this.baue(ctx ?? new AudioContext({ latencyHint: 'interactive' }));
      } catch (e) { console.info('Kein Ton:', e); this.wecke = () => {}; return; }
    }
    if (!ctx && this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
  }

  /** App im Hintergrund: Ton anhalten */
  sichtbar(ja) { if (this.ctx) (ja ? this.ctx.resume() : this.ctx.suspend()).catch(() => {}); }

  // ---------- Aufbau ----------
  baue(ctx) {
    this.ctx = ctx;
    const regler = (ziel, wert = 0) => { const g = ctx.createGain(); g.gain.value = wert; g.connect(ziel); return g; };
    const filter = (ziel, type, frequenz, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequenz; f.Q.value = q; f.connect(ziel); return f; };
    const seite = (ziel) => { const p = ctx.createStereoPanner(); p.connect(ziel); return p; };
    const quelle = (ziel, puffer, ab = 0) => { const q = ctx.createBufferSource(); q.buffer = puffer; q.loop = true; q.connect(ziel); q.start(0, ab); return q; };

    const bremse = ctx.createDynamicsCompressor(); // fängt laute Spitzen ab
    bremse.threshold.value = -10; bremse.knee.value = 8; bremse.ratio.value = 8; bremse.attack.value = 0.004; bremse.release.value = 0.2;
    bremse.connect(regler(ctx.destination, 0.8)); // auch bei vollem Sturm und voller Lautstärke übersteuert nichts
    this.alles = regler(bremse);
    this.dumpf = filter(this.alles, 'lowpass', 20000);      // im Menü und nach einem Absturz klingt alles wie durch Watte
    this.wind = regler(this.dumpf); this.mara = regler(this.dumpf);
    this.ende = regler(this.alles); // der Todesklang, nie gedämpft

    const r1 = this.rauschen(5.3), r2 = this.rauschen(8.9), w = {};
    w.seite = seite(this.wind);
    w.grollen = regler(this.wind); quelle(filter(filter(w.grollen, 'lowpass', 170), 'highpass', 55), r1);
    w.brausen = regler(w.seite); w.farbe = filter(w.brausen, 'lowpass', 500, 0.4); quelle(filter(w.farbe, 'highpass', 190, 0.5), r2);
    w.rieseln = regler(w.seite); quelle(filter(filter(w.rieseln, 'highpass', 2600), 'lowpass', 8500), r1, 3);
    // Heulen: schmale Töne, die mit dem Wind steigen und fallen, wie an Felskanten
    w.heulen = [[330, -0.5], [470, 0.45], [690, 0.1]].map(([ton, wo], i) => {
      const s = seite(this.wind); s.pan.value = wo;
      const laut = regler(s), a = filter(laut, 'bandpass', ton, 7), b = filter(a, 'bandpass', ton, 5);
      quelle(b, i % 2 ? r1 : r2, i * 2.1); return { ton, laut, a, b, i };
    });
    this.w = w; this.bausteine = { regler, filter, seite, quelle };

    this.fertig = Promise.all(this.roh.map(async (p) => {
      try { const [n, daten] = await p; (this.klang[n] ??= []).push(await ctx.decodeAudioData(daten)); } catch (e) { console.info('Klang fehlt:', e); }
    })).then(() => { this.roh = []; this.flattern(); });
  }

  /** Rauschen in zwei Kanälen, das ohne Knacken im Kreis läuft (tiefe Töne lauter als hohe, wie in der Natur) */
  rauschen(sekunden) {
    const { ctx } = this, R = ctx.sampleRate, n = Math.floor(sekunden * R), m = Math.floor(R * 0.5), puffer = ctx.createBuffer(2, n, R);
    for (let kanal = 0; kanal < 2; kanal++) {
      const x = new Float32Array(n + m); let a = 0, b = 0, c = 0;
      for (let i = 0; i < x.length; i++) {
        const z = Math.random() * 2 - 1;
        a = 0.99765 * a + z * 0.0990460; b = 0.96300 * b + z * 0.2965164; c = 0.57000 * c + z * 1.0526913;
        x[i] = (a + b + c + z * 0.1848) * 0.11;
      }
      for (let i = 0; i < m; i++) { const t = i / m; x[i] = x[i] * Math.sqrt(t) + x[n + i] * Math.sqrt(1 - t); }
      puffer.copyToChannel(x.subarray(0, n), kanal);
    }
    return puffer;
  }

  flattern() {
    const p = this.klang.flattern?.[0]; if (!p) return;
    const { regler, filter, seite, quelle } = this.bausteine, w = this.w;
    const kreis = (ziel, ab) => { const q = quelle(ziel, p, ab); q.loopStart = 0.25; q.loopEnd = 6.25; return q; };
    w.kapuze = regler(this.wind); w.kapuzeTempo = kreis(filter(w.kapuze, 'lowpass', 1400), 1);
    w.zeltSeite = seite(this.wind); w.zelt = regler(w.zeltSeite); w.zeltTempo = kreis(filter(w.zelt, 'lowpass', 900), 4);
  }

  // ---------- einzelne Klänge ----------
  /** o = { laut, seite, tempo, dumpf, ziel, nach } */
  spiele(name, { laut = 1, seite = 0, tempo = 1, dumpf = 0, ziel = this.mara, nach = 0 } = {}) {
    const liste = this.klang[name]; if (!liste?.length || !(laut > 0.0005)) return null;
    let nr = Math.floor(Math.random() * liste.length);
    if (liste.length > 1 && nr === this.zuletzt[name]) nr = (nr + 1) % liste.length; // nie zweimal der gleiche hintereinander
    this.zuletzt[name] = nr; this.gespielt[name] = (this.gespielt[name] ?? 0) + 1;
    const { ctx } = this, { regler, filter, seite: wohin } = this.bausteine;
    const p = wohin(ziel); p.pan.value = klemme(seite, -1, 1);
    const g = regler(p, laut), q = ctx.createBufferSource(); q.buffer = liste[nr]; q.playbackRate.value = tempo;
    q.connect(dumpf ? filter(g, 'lowpass', dumpf) : g); q.start(ctx.currentTime + nach);
    q.onended = () => p.disconnect();
    return { q, g };
  }

  /** wie weit rechts (+) oder links (-) etwas zu hören ist */
  seiteVon(dx, dz) { const l = Math.hypot(dx, dz) || 1, k = this.kameraBlick ?? 0; return (-Math.cos(k) * dx + Math.sin(k) * dz) / l; }

  get still() { return !this.ctx || this.ort === 'mara' || this.ort === 'menue'; }

  schritt(x, z, tempo, figur) {
    if (this.still) return;
    const s = this.seiteVon(x - figur.x, z - figur.z) * 0.22, kraft = mische(0.55, 1, klemme(tempo / 1.8));
    this.spiele('schritt', { laut: LAUT.schritt * kraft * zwischen([0.8, 1.05]), seite: s, tempo: zwischen([0.92, 1.08]) });
    this.spiele('stoff', { laut: LAUT.stoff * kraft * zwischen([0.4, 1]), seite: -s, tempo: zwischen([0.85, 1.05]), nach: 0.08 });
    if (Math.random() < 0.4) this.spiele('metall', { laut: LAUT.metall * kraft * zwischen([0.4, 1]), seite: s, tempo: zwischen([0.9, 1.1]), nach: 0.05 });
  }

  atem(ein, puste) {
    if (this.still || this.faellt) return;
    this.spiele(ein ? 'ein' : 'aus', { laut: LAUT.atem * mische(0.16, 1, puste ** 1.3) * (ein ? 0.75 : 1) * zwischen([0.85, 1.1]), tempo: mische(0.88, 1.12, puste) * zwischen([0.96, 1.04]) });
  }

  absturz() {
    this.faellt = true; if (this.still) return;
    this.spiele('schreck', { laut: LAUT.schreck });
    this.gleiten = this.spiele('rutschen', { laut: LAUT.rutschen, nach: 0.05 });
    this.schreien = this.spiele('schrei', { laut: LAUT.schrei, tempo: zwischen([0.97, 1.03]), nach: 0.16 });

    // Schrei und Rutschen blenden aus, gleichzeitig blendet der Todesklang ein
    const jetzt = this.ctx.currentTime, U = UEBERBLENDE;
    for (const k of [this.gleiten, this.schreien]) if (k) { k.g.gain.setValueAtTime(k.g.gain.value, jetzt + U.schreiLeiseAb); k.g.gain.linearRampToValueAtTime(0, jetzt + U.schreiAus); }
    this.sterben = this.spiele(TODESKLAENGE[this.todesklang], { laut: LAUT.tod, ziel: this.ende, nach: U.todAb });
    if (this.sterben) {
      this.sterben.ab = jetzt + U.todAb;
      this.sterben.g.gain.setValueAtTime(0, jetzt); this.sterben.g.gain.setValueAtTime(0, this.sterben.ab);
      this.sterben.g.gain.linearRampToValueAtTime(LAUT.tod, this.sterben.ab + U.todAuf);
    }
  }

  verstumme(traege) {
    for (const k of [this.gleiten, this.schreien]) if (k) { k.g.gain.cancelScheduledValues(this.ctx.currentTime); k.g.gain.setTargetAtTime(0, this.ctx.currentTime, traege); }
    this.gleiten = this.schreien = null;
  }

  neustart() {
    this.faellt = false; if (!this.ctx) return;
    this.verstumme(0.08);
    // Nach dem Sturz klingt der Todesklang aus. War er noch gar nicht dran („Von vorn“ mitten im Fall), fällt er weg.
    if (this.sterben && this.ctx.currentTime < this.sterben.ab) this.sterben.q.stop();
    this.sterben = null;
  }

  offenBis() { return this.ort === 'menue' ? 700 : 20000; }

  /** 'draussen', 'menue' (dumpf und leiser) oder 'mara' (Ansicht drinnen, still) */
  wechsle(ort) {
    if (ort === this.ort) return; this.ort = ort;
    if (this.ctx) this.dumpf.frequency.setTargetAtTime(this.offenBis(), this.ctx.currentTime, 0.12);
  }

  // ---------- in jedem Bild ----------
  /** figur = wo Mara steht, kameraBlick = wohin die Kamera schaut (Winkel) */
  aktualisiere(dt, werte, wind, figur, kameraBlick) {
    this.todesklang = werte.todesklang;
    if (!this.ctx) return;
    this.zeit += dt; this.takt += dt; this.kameraBlick = kameraBlick;
    if (this.takt < TAKT) return;
    const schritt = this.takt; this.takt = 0;
    const { ctx, w } = this, jetzt = ctx.currentTime, z = this.zeit;
    const stelle = (regler, wert, traege = 0.12) => regler.setTargetAtTime(wert, jetzt, traege);

    stelle(this.alles.gain, werte.lautstaerke ** 1.6 * 1.5 * { draussen: 1, menue: 0.45, mara: 0 }[this.ort], 0.15);
    stelle(this.wind.gain, werte.lautWind ** 1.6 * 1.6); stelle(this.mara.gain, werte.lautMara ** 1.6 * 1.6); stelle(this.ende.gain, werte.lautMara ** 1.6 * 1.6);

    // Windschatten: Steht der Hang oder ein Fels auf der Seite, von der es weht?
    const { x: rx, z: rz } = wind.richtung; let wand = 0;
    for (const d of [2.5, 5, 9]) wand = Math.max(wand, (this.boden.hoehe(figur.x - rx * d, figur.z - rz * d) - figur.y - 1.2) / d);
    const schutz = klemme(wand * 0.8) * 0.6 + klemme(1.15 - this.boden.offenBei(figur.x, figur.z)) * 0.4;
    this.schutz += (schutz - this.schutz) * (1 - Math.exp(-schritt * 1.5));

    // Der Wind zerrt schneller, als man es am Schnee sieht
    const zerren = rauschen(z * 0.8, 7.7) * 0.55 + rauschen(z * 2.6, 1.3) * 0.3 + rauschen(z * 6.5, 4.1) * 0.15;
    const v = klemme(wind.staerke * mische(0.72, 1.3, zerren) * mische(1, 0.62, this.schutz)); this.v = v;
    const herkunft = this.seiteVon(-rx, -rz);
    stelle(w.seite.pan, herkunft * 0.45, 0.3);
    stelle(w.grollen.gain, LAUT.grollen * v ** 1.5, 0.2);
    stelle(w.brausen.gain, LAUT.brausen * v ** 1.6); stelle(w.farbe.frequency, mische(320, 1900, v ** 1.3) * mische(1, 0.7, this.schutz));
    stelle(w.rieseln.gain, LAUT.rieseln * v ** 2 * (0.4 + 1.2 * rauschen(z * 4.7, 9.9)) * klemme(werte.schneeMenge * 1.35), 0.06);
    for (const h of w.heulen) {
      const lauf = rauschen(z * (0.23 + h.i * 0.07), 20 + h.i * 5), ton = h.ton * mische(0.65, 1.75, klemme(v * 0.75 + lauf * 0.3 + rauschen(z * 1.1, 40 + h.i) * 0.2 - 0.1));
      stelle(h.a.frequency, ton, 0.18); stelle(h.b.frequency, ton * 1.03, 0.18);
      stelle(h.laut.gain, LAUT.heulen * v ** 2.2 * weich(0.45, 0.85, lauf), 0.3);
    }
    if (w.kapuze) {
      stelle(w.kapuze.gain, LAUT.kapuze * v ** 1.8, 0.08); stelle(w.kapuzeTempo.playbackRate, mische(0.75, 1.35, v), 0.2);
      const t = this.boden.zeltplatz, dx = t.x - figur.x, dz = t.z - figur.z, weit = Math.hypot(dx, dz);
      stelle(w.zelt.gain, LAUT.zelt * v ** 1.3 / (1 + (weit / 3.2) ** 2), 0.15); stelle(w.zeltTempo.playbackRate, mische(0.55, 0.95, v), 0.2);
      stelle(w.zeltSeite.pan, this.seiteVon(dx, dz) * klemme(weit / 4) * 0.7, 0.2);
    }

    // Ab und zu knackt weit weg das Eis oder eine Lawine geht ab
    if (this.ort !== 'draussen') return;
    if ((this.naechstesEis -= schritt) < 0) {
      this.naechstesEis = zwischen(EIS_ALLE); const [ex, ez] = FERNES_EIS[Math.floor(Math.random() * FERNES_EIS.length)];
      this.spiele('eis', { laut: LAUT.eis * zwischen([0.45, 1]), seite: this.seiteVon(ex, ez) * 0.7, tempo: zwischen([0.8, 1.05]), ziel: this.wind });
    }
    if ((this.naechsteLawine -= schritt) < 0) { this.naechsteLawine = zwischen(LAWINE_ALLE); this.spiele('lawine', { laut: LAUT.lawine * zwischen([0.6, 1]), seite: this.seiteVon(1, -0.3) * 0.6, tempo: zwischen([0.85, 1.05]), ziel: this.wind }); }
  }
}
