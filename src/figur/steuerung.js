// Wie sich Mara bewegt: gehen, Felsen ausweichen, abrutschen, stürzen, neu starten. Keine Grafik.
import { reichweite } from '../boden.js';

const SCHWERKRAFT = 11;
const AUFSCHLAG_NACH = 1.3; // Sekunden fällt sie, dann wird das Bild schwarz
const SCHWARZ = 0.7;        // so lange bleibt es schwarz, bevor sie neu beginnt
const ZU_STEIL = 0.95;      // so steil kommt sie nicht mehr hinauf (1 = 45 Grad)
const SOG = 6;              // wie stark der wegbrechende Schnee sie an der Kante hinunterzieht (die Kante selbst steht in src/boden.js)
const KOERPER = 0.32;       // Abstand zu Felsen in Metern

const glatt = (rate, dt) => 1 - Math.exp(-rate * dt);
const winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));

export class Steuerung {
  constructor(weg, boden) {
    this.weg = weg; this.boden = boden;
    this.ort = { x: 0, y: 0, z: 0 };
    this.stelle = {};       // Angaben zur nächsten Stelle der Weglinie (s, q, Richtung …)
    this.g = {};            // Neigung des Bodens unter ihr
    this.beiAbsturz = null; this.beiNeustart = null; // wer mithören will
    this.rutscht = 0;       // 0 = fester Stand, 1 = der Schnee bricht unter ihr weg
    this.vonVorn();
  }

  vonVorn() { this.speicherpunkt = this.weg.start; this.amEnde = false; this.setzeAuf(this.weg.start); }

  setzeAuf(s) {
    const p = this.weg.bei(s, {});
    this.s = s;
    this.ort.x = p.x; this.ort.z = p.z; this.ort.y = this.boden.schnee(p.x, p.z);
    this.blick = Math.atan2(p.tx, p.tz);
    this.vx = this.vz = this.vy = 0; this.tempo = 0;
    this.modus = 'geht'; this.fallZeit = 0; this.aufgeschlagen = false; this.rutscht = 0;
    this.weg.finde(p.x, p.z, s, this.stelle);
  }

  /** eingabe: x = rechts, y = vor (-1..1). kameraBlick = wohin die Kamera schaut (Winkel). */
  aktualisiere(dt, eingabe, kameraBlick, werte) {
    if (this.modus === 'faellt') return this.stuerze(dt);
    const p = this.stelle, o = this.ort, g = this.boden.gefaelle(o.x, o.z, this.g);

    this.rutscht = this.boden.abgrund(o.x, o.z, g, werte.absturzgefahr);

    // Wunschrichtung aus Joystick und Kamera
    let druck = Math.min(1, Math.hypot(eingabe.x, eingabe.y)), wx = 0, wz = 0;
    if (druck > 0.05) {
      const fx = Math.sin(kameraBlick), fz = Math.cos(kameraBlick);
      wx = fx * eingabe.y - fz * eingabe.x;
      wz = fz * eingabe.y + fx * eingabe.x;
      const l = Math.hypot(wx, wz); wx /= l; wz /= l;

      // Geh-Hilfe: wer ungefähr am Weg entlang will, wird sanft auf der Linie gehalten
      const laengs = wx * p.tx + wz * p.tz;
      if (Math.abs(laengs) > 0.7 && werte.gehHilfe > 0) {
        const h = werte.gehHilfe * (Math.abs(laengs) - 0.7) / 0.3 * (1 - this.rutscht), v = Math.sign(laengs);
        const zurMitte = klemme(-p.q * 0.22, -0.7, 0.7);
        const zx = p.tx * v + p.rx * zurMitte, zz = p.tz * v + p.rz * zurMitte;
        wx += (zx - wx) * h; wz += (zz - wz) * h;
        const m = Math.hypot(wx, wz); wx /= m; wz /= m;
      }
    } else druck = 0;

    // Bergauf langsamer, bergab etwas schneller
    const steigung = klemme(wx * g.x + wz * g.z, -0.4, 0.9);
    const ziel = druck * werte.laufTempo * (1 - (steigung > 0 ? 0.55 : 0.2) * steigung);
    const k = glatt(druck ? 6 : 9, dt);
    this.vx += (wx * ziel - this.vx) * k;
    this.vz += (wz * ziel - this.vz) * k;

    // Steiler Boden: hinauf geht es irgendwann nicht mehr, hinunter wird es rutschig
    if (g.steil > 0.55) {
      const ux = g.x / g.steil, uz = g.z / g.steil;       // zeigt bergauf
      const hinauf = this.vx * ux + this.vz * uz;
      if (hinauf > 0) {
        const zu = klemme((g.steil - ZU_STEIL * 0.75) / (ZU_STEIL * 0.25), 0, 1);
        this.vx -= ux * hinauf * zu; this.vz -= uz * hinauf * zu;
      } else {
        // Einen steilen Hang geht sie vorsichtig hinunter. An der Kante zum Abgrund bremst sie nicht mehr.
        const brems = hinauf * 0.45 * klemme((g.steil - 0.55) / 0.3, 0, 1) * (1 - this.rutscht);
        this.vx -= ux * brems; this.vz -= uz * brems;
      }
    }
    // Zu dicht am Abgrund: der Schnee gibt nach und zieht sie hinunter. Wer sofort umdreht, kommt noch weg.
    if (this.rutscht > 0) {
      const x = -g.x / g.steil, z = -g.z / g.steil;
      if (this.rutscht >= 1) return this.abrutschen(x, z);
      this.vx += x * SOG * this.rutscht * dt; this.vz += z * SOG * this.rutscht * dt;
    }

    o.x += this.vx * dt; o.z += this.vz * dt;

    // An Felsen entlanggleiten
    for (const f of this.boden.hindernisse) {
      const dx = o.x - f.x, dz = o.z - f.z, r = reichweite(f, dx, dz) + KOERPER, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      const d = Math.sqrt(d2) || 0.01, nx = dx / d, nz = dz / d, v = this.vx * nx + this.vz * nz;
      o.x = f.x + nx * r; o.z = f.z + nz * r;
      if (v < 0) { this.vx -= nx * v; this.vz -= nz * v; }
    }
    this.weg.finde(o.x, o.z, p.s, p);

    // Vor dem Anfang und hinter dem Ende geht es nicht weiter
    const von = this.weg.start - 2.5, bis = this.weg.ende + 0.8;
    if (p.s < von || p.s > bis) {
      const s = p.s < von ? von : bis, q = p.q;
      this.weg.bei(s, p); p.s = s; p.q = q;
      o.x = p.x + p.rx * q; o.z = p.z + p.rz * q;
      const l = this.vx * p.tx + this.vz * p.tz; this.vx -= p.tx * l; this.vz -= p.tz * l;
    }
    this.s = p.s;
    this.tempo = Math.hypot(this.vx, this.vz);
    if (this.tempo > 0.12) this.blick += winkel(Math.atan2(this.vx, this.vz) - this.blick) * glatt(7, dt);
    o.y += (this.boden.schnee(o.x, o.z) - o.y) * glatt(18, dt);

    for (const s of this.weg.speicherpunkte) if (p.s >= s && s > this.speicherpunkt) this.speicherpunkt = s;
    if (!this.amEnde && p.s >= this.weg.ende - 0.5) this.amEnde = true;
  }

  /** x, z = Richtung hinunter */
  abrutschen(x, z) {
    this.modus = 'faellt'; this.fallZeit = 0; this.tempo = 0; this.vy = 0.3;
    this.hinab = { x, z };
    this.vx += x * 1.5; this.vz += z * 1.5;
    this.beiAbsturz?.();
  }

  stuerze(dt) {
    const o = this.ort;
    this.fallZeit += dt;
    this.vy -= SCHWERKRAFT * dt;
    this.vx += this.hinab.x * 4.2 * dt; this.vz += this.hinab.z * 4.2 * dt;
    o.x += this.vx * dt; o.z += this.vz * dt; o.y += this.vy * dt;
    const boden = this.boden.hoehe(o.x, o.z) + 0.15;
    if (o.y < boden) { o.y = boden; this.vy = Math.max(this.vy, -9); }
    if (!this.aufgeschlagen && this.fallZeit >= AUFSCHLAG_NACH) { this.aufgeschlagen = true; }
    if (this.fallZeit > AUFSCHLAG_NACH + SCHWARZ) { this.setzeAuf(this.speicherpunkt); this.beiNeustart?.(); }
  }
}
