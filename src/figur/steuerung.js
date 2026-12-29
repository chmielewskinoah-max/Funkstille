// Wie sich Mara bewegt: gehen, abrutschen, stürzen, neu starten. Keine Grafik.
const SCHWERKRAFT = 11;
const NEUSTART_NACH = 1.05; // Sekunden bis zum Neustart nach einem Absturz

const glatt = (rate, dt) => 1 - Math.exp(-rate * dt);
const winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Steuerung {
  constructor(weg) {
    this.weg = weg;
    this.ort = { x: 0, y: 0, z: 0 };
    this.stelle = {};       // Angaben zur Stelle am Weg (s, q, breite, Richtung …)
    this.beiAbsturz = null; this.beiNeustart = null; // wer mithören will
    this.vonVorn();
  }

  vonVorn() { this.speicherpunkt = this.weg.start; this.amEnde = false; this.setzeAuf(this.weg.start); }

  setzeAuf(s) {
    const p = this.weg.bei(s, {});
    this.s = s;
    this.ort.x = p.x; this.ort.z = p.z; this.ort.y = this.weg.hoehe(s, 0);
    this.blick = Math.atan2(p.tx, p.tz);
    this.vx = this.vz = this.vy = 0; this.tempo = 0;
    this.modus = 'geht'; this.fallZeit = 0;
    this.weg.finde(p.x, p.z, s, this.stelle);
  }

  /** eingabe: x = rechts, y = vor (-1..1). kameraBlick = wohin die Kamera schaut (Winkel). */
  aktualisiere(dt, eingabe, kameraBlick, werte) {
    if (this.modus === 'faellt') return this.stuerze(dt);
    const p = this.stelle, o = this.ort;

    // Wunschrichtung aus Joystick und Kamera
    let druck = Math.min(1, Math.hypot(eingabe.x, eingabe.y));
    let wx = 0, wz = 0;
    if (druck > 0.05) {
      const fx = Math.sin(kameraBlick), fz = Math.cos(kameraBlick);
      wx = fx * eingabe.y - fz * eingabe.x;
      wz = fz * eingabe.y + fx * eingabe.x;
      const l = Math.hypot(wx, wz); wx /= l; wz /= l;

      // Geh-Hilfe: wer ungefähr am Weg entlang will, wird sanft zur Mitte gelenkt
      const laengs = wx * p.tx + wz * p.tz;
      if (Math.abs(laengs) > 0.75 && werte.gehHilfe > 0) {
        const h = werte.gehHilfe * (Math.abs(laengs) - 0.75) / 0.25, v = Math.sign(laengs);
        const zurMitte = -p.q / (p.breite / 2) * 0.35;
        const zx = p.tx * v + p.rx * zurMitte, zz = p.tz * v + p.rz * zurMitte;
        wx += (zx - wx) * h; wz += (zz - wz) * h;
        const m = Math.hypot(wx, wz); wx /= m; wz /= m;
      }
    } else druck = 0;

    // Bergauf geht es langsamer
    const vor = this.weg.hoehe(Math.min(this.weg.laenge, p.s + 1), p.q) - this.weg.hoehe(p.s, p.q);
    const berg = 1 - Math.max(-0.1, Math.min(0.35, vor * 0.9)) * (wx * p.tx + wz * p.tz);
    const ziel = druck * werte.laufTempo * berg;
    const k = glatt(druck ? 6 : 9, dt);
    this.vx += (wx * ziel - this.vx) * k;
    this.vz += (wz * ziel - this.vz) * k;

    // Nahe der Kante wird sie nach außen vorsichtig – aber sie kann fallen
    const kante = Math.abs(p.q) - p.breite / 2, aussen = Math.sign(p.q);
    const vq = this.vx * p.rx + this.vz * p.rz;
    if (kante > -0.3 && vq * aussen > 0) {
      const bremse = vq * 0.55 * Math.min(1, (kante + 0.3) / 0.3);
      this.vx -= p.rx * bremse; this.vz -= p.rz * bremse;
    }

    o.x += this.vx * dt; o.z += this.vz * dt;
    this.weg.finde(o.x, o.z, p.s, p);

    // Vor dem Anfang und hinter dem Ende geht es nicht weiter
    const von = this.weg.start - 1.5, bis = this.weg.ende + 0.6;
    if (p.s < von || p.s > bis) {
      const s = p.s < von ? von : bis, q = p.q;
      this.weg.bei(s, p); p.s = s; p.q = q;
      o.x = p.x + p.rx * q; o.z = p.z + p.rz * q;
      const l = this.vx * p.tx + this.vz * p.tz; this.vx -= p.tx * l; this.vz -= p.tz * l;
    }
    this.s = p.s;
    this.tempo = Math.hypot(this.vx, this.vz);
    if (this.tempo > 0.12) this.blick += winkel(Math.atan2(this.vx, this.vz) - this.blick) * glatt(7, dt);

    const boden = this.weg.hoehe(p.s, p.q, p);
    o.y += (boden - o.y) * glatt(18, dt);

    for (const s of this.weg.speicherpunkte) if (p.s >= s && s > this.speicherpunkt) this.speicherpunkt = s;
    if (Math.abs(p.q) - p.breite / 2 > 0.22) return this.abrutschen(Math.sign(p.q));
    if (!this.amEnde && p.s >= this.weg.ende - 0.3) this.amEnde = true;
  }

  abrutschen(seite) {
    const p = this.stelle;
    this.modus = 'faellt'; this.fallZeit = 0; this.tempo = 0; this.vy = 0.4;
    this.vx += p.rx * seite * 1.3; this.vz += p.rz * seite * 1.3;
    this.seite = seite;
    this.beiAbsturz?.();
  }

  stuerze(dt) {
    const p = this.stelle, o = this.ort;
    this.fallZeit += dt;
    this.vy -= SCHWERKRAFT * dt;
    this.vx += p.rx * this.seite * 3.2 * dt; this.vz += p.rz * this.seite * 3.2 * dt;
    o.x += this.vx * dt; o.z += this.vz * dt; o.y += this.vy * dt;
    this.weg.finde(o.x, o.z, p.s, p);
    const boden = this.weg.hoehe(p.s, p.q, p) + 0.15;
    if (o.y < boden) { o.y = boden; this.vy = Math.max(this.vy, -9); }
    if (this.fallZeit > NEUSTART_NACH) { this.setzeAuf(this.speicherpunkt); this.beiNeustart?.(); }
  }
}
