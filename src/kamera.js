// Third-Person-Kamera: folgt Mara, schaut am Weg entlang, lässt sich drehen, wackelt im Wind.
import { reichweite } from './boden.js';
import * as THREE from '../lib/three.module.js';

const glatt = (rate, dt) => 1 - Math.exp(-rate * dt);
const winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const RUECKKEHR_NACH = 1.6; // Sekunden, bis die Kamera wieder nach vorn schwenkt
const UMGEDREHT = 2.2;      // ab hier (rund 125 Grad) schaut man zurück: dann bleibt die Kamera hinten

export class SpielKamera {
  constructor(weg, boden) {
    this.weg = weg; this.boden = boden; this.frei = 1;
    this.kamera = new THREE.PerspectiveCamera(52, 4 / 3, 0.15, 4200);
    this.anker = new THREE.Vector3();
    this.ziel = new THREE.Vector3();
    this.unten = new THREE.Vector3();
    this.p = {}; this.v = {};
    this.dreh = 0; this.neig = 0; this.ruhe = 9; this.zeit = 0;
    this.titel = 1; // 1 = Titelbild, 0 = Spiel
  }

  /** Sofort an die richtige Stelle springen (Start, Neustart) */
  springe(figur) {
    this.anker.set(figur.ort.x, figur.ort.y, figur.ort.z);
    this.dreh = this.neig = 0;
    this.blick = this.wegBlick(figur);
    this.frei = 1;
    this.abstand = null;
  }

  /** Von Mara aus zu einem Punkt ein Stück voraus (oder zurück) – so zeigt die Kamera nebenbei, wo es weitergeht */
  wegBlick(figur, weit = 10) {
    this.weg.bei(figur.s + weit, this.v);
    return Math.atan2(this.v.x - figur.ort.x, this.v.z - figur.ort.z);
  }

  /** Wie weit ist die Sicht von Mara zur Kamera frei? 1 = ganz, 0.3 = Fels dahinter */
  freieSicht(a, k) {
    const ay = a.y + 1.4;
    for (let i = 3; i <= 14; i++) {
      const t = i / 14, x = a.x + (k.x - a.x) * t, y = ay + (k.y - ay) * t, z = a.z + (k.z - a.z) * t;
      if (y < this.boden.hoehe(x, z) + 0.25) return Math.max(0.3, (i - 1.2) / 14);
      for (const h of this.boden.hindernisse) {
        if (!h.f || h.r < 0.8) continue;
        const oben = h.f.y + h.f.groesse * h.f.hoch * 0.85;
        if (y < oben + 0.2 && (x - h.x) ** 2 + (z - h.z) ** 2 < (reichweite(h, x - h.x, z - h.z) * 0.95 + 0.25) ** 2) return Math.max(0.3, (i - 1.2) / 14);
      }
    }
    return 1;
  }

  aktualisiere(dt, figur, eingabe, werte, wind, imTitel) {
    this.zeit += dt;
    this.titel += ((imTitel ? 1 : 0) - this.titel) * glatt(2.2, dt);
    const k = this.kamera, T = this.titel, o = figur.ort, faellt = figur.modus === 'faellt';

    // Umschauen; beim Gehen schwenkt die Kamera nach kurzer Zeit zurück
    if (eingabe.blickX || eingabe.blickY) {
      this.dreh = winkel(this.dreh - eingabe.blickX * werte.blickTempo); // ohne Anschlag, rundherum
      this.neig = Math.max(-0.6, Math.min(1.0, this.neig + eingabe.blickY * werte.blickTempo));
      this.ruhe = 0;
    } else this.ruhe += dt;
    if (this.ruhe > RUECKKEHR_NACH && figur.tempo > 0.4) {
      const zurueck = Math.abs(this.dreh) > UMGEDREHT ? winkel(this.wegBlick(figur, -10) - this.blick) : 0;
      this.dreh = winkel(this.dreh + winkel(zurueck - this.dreh) * glatt(1.6, dt));
      this.neig -= this.neig * glatt(1.6, dt);
    }

    this.blick += winkel(this.wegBlick(figur) - this.blick) * glatt(2.2, dt);
    const p = this.weg.bei(figur.s, this.p);
    const w = [werte.kameraAbstand * p.kAbstand, werte.kameraHoehe * p.kHoehe, 0.3 + p.kSeite];
    if (!this.abstand) this.abstand = w;
    else for (let i = 0; i < 3; i++) this.abstand[i] += (w[i] - this.abstand[i]) * glatt(3, dt);
    let [abstand, hoehe, seite] = this.abstand;
    seite -= T * 1.5; // Titelbild: Mara steht rechts

    // Beim Absturz bleibt die Kamera oben stehen und schaut Mara nach
    if (!faellt) {
      this.anker.x += (o.x - this.anker.x) * glatt(12, dt);
      this.anker.z += (o.z - this.anker.z) * glatt(12, dt);
      this.anker.y += (o.y - this.anker.y) * glatt(6, dt);
    }
    const b = this.blick + this.dreh + T * Math.sin(this.zeit * 0.12) * 0.10;
    this.richtung = b; // danach richtet sich der Joystick
    const n = this.neig, fx = Math.sin(b), fz = Math.cos(b);
    const flach = abstand * Math.cos(n), a = this.anker;
    k.position.set(a.x - fx * flach - fz * seite, a.y + hoehe + abstand * Math.sin(n), a.z - fz * flach + fx * seite);

    // Vor Felsen und Wänden näher heran, danach langsam wieder zurück
    const frei = this.freieSicht(a, k.position);
    this.frei += (frei - this.frei) * glatt(frei < this.frei ? 14 : 1.8, dt);
    k.position.set(a.x + (k.position.x - a.x) * this.frei, a.y + 1.4 + (k.position.y - a.y - 1.4) * this.frei, a.z + (k.position.z - a.z) * this.frei);
    const boden = this.boden.hoehe(k.position.x, k.position.z) + 0.45; // nicht in den Schnee eintauchen
    if (k.position.y < boden) k.position.y = boden;

    // Blickpunkt: etwas vor und über Mara
    this.ziel.set(a.x + fx * 2.2 - fz * seite * 0.7, a.y + 1.45 + T * 0.35, a.z + fz * 2.2 + fx * seite * 0.7);
    if (faellt) {
      const f = Math.min(1, figur.fallZeit * 2.2);
      this.ziel.lerp(this.unten.set(o.x, o.y + 0.6, o.z), f * f);
    }
    k.lookAt(this.ziel);

    // Sturm rüttelt an der Kamera
    const r = wind.staerke ** 2 * 0.006, t = this.zeit;
    k.rotateZ((Math.sin(t * 5.1) + Math.sin(t * 8.3 + 1)) * r);
    k.rotateX((Math.sin(t * 6.7 + 2) + Math.sin(t * 11.9)) * r * 0.5);

    if (k.fov !== werte.sichtfeld) { k.fov = werte.sichtfeld; k.updateProjectionMatrix(); }
  }

  format(b, h) { this.kamera.aspect = b / h; this.kamera.updateProjectionMatrix(); }
}
