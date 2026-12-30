// Wie sich Mara bewegt: bewegt ihr Skelett. Gehen, stehen, gegen den Wind lehnen, stürzen, blinzeln.
// Zahlen zum Ändern stehen oben in GANG und HALTUNG.
import * as THREE from '../../lib/three.module.js';
import { mische, weich } from '../welt/rauschen.js';

const GANG = {
  schrittGrund: 0.74, schrittTempo: 0.32, // Länge eines Doppelschritts in Metern = Grund + Tempo mal Lauftempo
  amBoden: 0.62,       // Anteil des Schritts, in dem ein Fuß am Boden steht
  heben: 0.10,         // wie hoch sie die Füße durch den Schnee hebt
  spur: 0.080,         // Abstand der Füße von der Mitte
  abrollen: 0.62,      // Ferse hebt sich am Ende des Schritts (Winkel)
  auftreten: -0.24,    // Fußspitze ist beim Aufsetzen angehoben (Winkel)
  arme: 0.34,          // Schwung der Arme
};
const HALTUNG = { vor: 0.06, vorBeimGehen: 0.07, bergauf: 0.32, imWind: 0.20, seitwind: 0.15, standSpur: 0.128 };

// Maße von Maras Skelett in Metern (stehen fest, kommen aus der 3D-Datei)
const EINSINKEN = 0.022;                    // so tief steht der Stiefel im Schnee
const SOHLE = 0.103 - EINSINKEN;            // Knöchel über dem Boden
const BALLEN = { y: -0.092, z: 0.118 }, FERSE = { y: -0.092, z: -0.062 }; // vom Knöchel aus

const E = new THREE.Euler(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M4 = new THREE.Matrix4();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), V = new THREE.Vector3(), W = new THREE.Vector3();
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const dreh = (x, y = 0, z = 0) => Q.setFromEuler(E.set(x, y, z));

export class Bewegung {
  constructor(objekt, knochen, gesicht) {
    this.objekt = objekt; this.k = knochen; this.gesicht = gesicht;
    this.ruhe = {}; for (const n in knochen) this.ruhe[n] = { q: knochen[n].quaternion.clone(), p: knochen[n].position.clone() };
    this.oben = knochen.schienbeinL.position.length(); this.unten = knochen.fussL.position.length();
    this.beine = [1, -1].map((s) => ({ s, n: s > 0 ? 'L' : 'R', versatz: s > 0 ? 0 : 0.5, amBoden: true, hoch: 0 }));
    this.phase = 0; this.gehen = 0; this.zeit = 0; this.falle = 0; this.steig = 0;
    this.lid = 0; this.naechstesBlinzeln = 2;
    this.blickX = this.blickY = 0; this.auge = { x: 0, y: 0, wechsel: 0 };
    this.beiSchritt = null; this.beiAtem = null;
    this.atemPhase = 0; this.puste = 0; // puste: wie außer Atem sie ist, 0..1
  }

  neuAnfang() { this.falle = 0; this.gehen = 0; this.steig = 0; for (const b of this.beine) b.hoch = 0; }

  // ---------- kleine Helfer ----------
  /** dreht einen Knochen aus der Ruhelage; Achsen wie beim Körper: x = nicken, y = drehen, z = zur Seite */
  aussen(name, x, y = 0, z = 0) { this.k[name].quaternion.copy(dreh(x, y, z)).multiply(this.ruhe[name].q); }
  /** dreht einen Knochen um seine eigenen Achsen; x = beugen */
  innen(name, x, y = 0, z = 0) { this.k[name].quaternion.copy(this.ruhe[name].q).multiply(dreh(x, y, z)); }

  /** Zwei Gelenke (Hüfte + Knie) so beugen, dass das Ende bei "ziel" liegt. Alles aus Sicht der Figur. */
  zweiGelenke(huefte, ziel, dreher, A, B, eltern, eins, zwei) {
    Y.subVectors(huefte, ziel); const weite = Y.length(), d = klemme(weite, 0.30, A + B - 0.002); Y.divideScalar(weite);
    Z.set(Math.sin(dreher), 0, Math.cos(dreher)); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
    Q2.setFromRotationMatrix(M4.makeBasis(X, Y, Z));
    const oben = Math.acos(klemme((A * A + d * d - B * B) / (2 * A * d), -1, 1)), knie = Math.PI - Math.acos(klemme((A * A + B * B - d * d) / (2 * A * B), -1, 1));
    eins.quaternion.copy(eltern).invert().multiply(Q2).multiply(dreh(-oben));
    zwei.quaternion.copy(dreh(knie));
    return Q2.multiply(dreh(knie - oben)); // Lage des Unterschenkels
  }

  /** z = { modus, tempo, blick, wind, boden(x, z), schauAuf }. Meldet jeden Fußaufsatz (beiSchritt) und Atemzug (beiAtem). */
  aktualisiere(dt, z) {
    const zeit = this.zeit += dt, { k, ruhe } = this;
    const faellt = z.modus === 'faellt';
    this.gehen += ((faellt ? 0 : Math.min(1, z.tempo / 0.7)) - this.gehen) * (1 - Math.exp(-dt * 8));
    this.falle += ((faellt ? 1 : 0) - this.falle) * (1 - Math.exp(-dt * 7));
    const g = this.gehen, f = this.falle, steht = 1 - g;
    const zyklus = GANG.schrittGrund + GANG.schrittTempo * z.tempo;
    this.phase = (this.phase + z.tempo * dt / zyklus) % 1;
    const w = this.phase * Math.PI * 2, c = Math.cos(w) * g, s = Math.sin(w) * g;

    const o = this.objekt.position, bx = Math.sin(z.blick), bz = Math.cos(z.blick);
    // Boden an einer Stelle aus Maras Sicht (rechts/links, vorn), verglichen mit ihrem Standpunkt
    const boden = (seite, vor) => klemme(z.boden(o.x + bx * vor + bz * seite, o.z + bz * vor - bx * seite) - o.y, -0.24, 0.24);
    const kraft = z.wind.staerke, wVorn = -(z.wind.richtung.x * bx + z.wind.richtung.z * bz) * kraft, wSeite = (z.wind.richtung.x * bz - z.wind.richtung.z * bx) * kraft;
    if (!faellt) this.steig += ((boden(0, 0.30) - boden(0, -0.30)) / 0.6 - this.steig) * (1 - Math.exp(-dt * 6));
    // Gehen, vor allem bergauf, bringt sie außer Atem. Im Stehen beruhigt sie sich langsam.
    this.puste += (Math.min(1, faellt ? 1 : g * (0.62 + Math.max(0, this.steig))) - this.puste) * (1 - Math.exp(-dt / (g > 0.5 || faellt ? 5 : 9)));
    const vorher = this.atemPhase; this.atemPhase += dt * mische(1.7, 3.5, this.puste);
    for (const [wo, ein] of [[1.5, true], [0.5, false]]) if (Math.floor(this.atemPhase / Math.PI / 2 - wo / 2) > Math.floor(vorher / Math.PI / 2 - wo / 2)) this.beiAtem?.(ein, this.puste);
    const atem = Math.sin(this.atemPhase), zittern = Math.sin(zeit * 17) * 0.004 * kraft;

    // ---------- Becken und Rücken ----------
    const verlagern = Math.sin(zeit * 0.31) * steht;
    k.huefte.position.copy(ruhe.huefte.p); k.huefte.position.x += 0.022 * s + 0.012 * verlagern;
    k.huefte.position.y += -0.014 - 0.036 * g - Math.cos(w * 2) * 0.014 * g - Math.abs(this.steig) * 0.06 + atem * 0.0015;
    k.huefte.quaternion.copy(dreh(0.03 * g - f, -0.10 * c, 0.035 * s + 0.012 * verlagern + f * 0.5 * Math.sin(zeit * 5)));
    const vor = HALTUNG.vor + HALTUNG.vorBeimGehen * g + HALTUNG.bergauf * this.steig * (0.4 + 0.6 * g) + HALTUNG.imWind * Math.max(0, wVorn) + atem * 0.006;
    const seite = wSeite * HALTUNG.seitwind + zittern - 0.040 * s - 0.018 * verlagern;
    for (const [n, a, b, d] of [['bauch', 0.35, 0.2, 0.4], ['ruecken', 0.35, 0.4, 0.35], ['brust', 0.30, 0.4, 0.25]]) this.aussen(n, vor * a * (1 - f), 0.20 * c * b, seite * d);

    // ---------- Kopf und Blick ----------
    let kx = -vor * 0.55 + 0.02 + 0.13 * kraft, ky = -0.09 * c + (Math.sin(zeit * 0.43) * 0.17 + Math.sin(zeit * 0.19 + 2) * 0.12) * steht, ax, ay, zueinander = 0;
    this.auge.wechsel -= dt;
    if (this.auge.wechsel < 0) { this.auge.wechsel = 0.8 + Math.random() * 2.6; this.auge.x = (Math.random() - 0.5) * 0.10; this.auge.y = (Math.random() - 0.5) * 0.34; }
    ax = this.auge.x; ay = this.auge.y;
    if (z.schauAuf) { // jemanden ansehen: der Kopf dreht ein Stück mit, den Rest machen die Augen
      this.objekt.updateWorldMatrix(true, false); V.copy(z.schauAuf); this.objekt.worldToLocal(V).sub(W.set(0, 1.688, 0.11)); // von den Augen aus
      const seitlich = Math.atan2(V.x, V.z), hoch = Math.atan2(V.y, Math.hypot(V.x, V.z)), da = weich(2.0, 1.3, Math.abs(seitlich));
      this.blickY += (klemme(seitlich * 0.55, -0.55, 0.55) * da - this.blickY) * (1 - Math.exp(-dt * 3)); this.blickX += (klemme(-hoch * 0.4, -0.2, 0.2) * da - this.blickX) * (1 - Math.exp(-dt * 3));
      kx = 0.02 + this.blickX + atem * 0.004 + Math.sin(zeit * 0.5) * 0.010; ky = this.blickY + Math.sin(zeit * 0.37) * 0.025;
      ax = klemme(-hoch - kx, -0.30, 0.30) * da; ay = klemme(seitlich - ky - 0.02 * Math.sin(zeit * 0.37), -0.50, 0.50) * da;
      zueinander = 0.5 * Math.atan(0.030 / Math.max(0.35, V.length())) * da; // die Augen drehen sich leicht zueinander; mit 1.0 wirkt es schon wie Schielen
    }
    const kz = -seite * 0.5;
    this.aussen('hals', kx * 0.45, ky * 0.4, kz * 0.5); this.aussen('kopf', kx * 0.55, ky * 0.6, kz * 0.5);
    this.innen('augeL', ax, ay - zueinander); this.innen('augeR', ax, ay + zueinander);
    this.blinzle(dt, z.schauAuf ? 0 : kraft, g, atem);

    // ---------- Beine: der Fuß folgt einer Bahn, Knie und Hüfte werden dazu ausgerechnet ----------
    const halb = GANG.amBoden * zyklus / 2, spur = mische(HALTUNG.standSpur, GANG.spur, g);
    k.huefte.updateMatrix();
    for (const b of this.beine) {
      const p = (this.phase + b.versatz) % 1, stand = p < GANG.amBoden, n = b.n;
      let weit, hoch = 0, kipp;
      if (stand) {
        const t = p / GANG.amBoden; weit = mische(halb * 0.85, -halb * 1.15, t);
        kipp = t < 0.14 ? GANG.auftreten * (1 - t / 0.14) : GANG.abrollen * Math.max(0, (t - 0.60) / 0.40) ** 1.6;
      } else {
        const t = (p - GANG.amBoden) / (1 - GANG.amBoden); weit = mische(-halb * 1.15, halb * 0.85, weich(0, 1, t));
        hoch = Math.sin(t * Math.PI) ** 0.9 * GANG.heben; kipp = t < 0.22 ? mische(GANG.abrollen, 0.74, weich(0, 0.22, t)) : mische(0.74, GANG.auftreten, weich(0.22, 0.92, t));
      }
      weit = weit * g + steht * b.s * 0.045; hoch *= g; kipp *= g;
      if (stand && !b.amBoden && g > 0.3 && this.beiSchritt) this.beiSchritt(o.x + bx * (weit + 0.03) + bz * b.s * spur, o.z + bz * (weit + 0.03) - bx * b.s * spur, z.blick);
      b.amBoden = stand;
      // Boden unter dem Fuß: Höhe und Neigung, weich nachgeführt
      const x = b.s * spur, unter = faellt ? 0 : boden(x, weit + 0.03), hang = faellt ? 0 : klemme((boden(x, weit + 0.13) - boden(x, weit - 0.07)) / 0.20, -0.7, 0.7);
      b.hoch += (unter - b.hoch) * (stand ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 14));
      // Abrollen über Ballen oder Ferse hebt und schiebt den Knöchel
      const D = kipp > 0 ? BALLEN : FERSE, cs = Math.cos(kipp) - 1, sn = Math.sin(kipp);
      W.set(x, SOHLE + b.hoch + hoch - D.y * cs + D.z * sn, weit - 0.012 - D.y * sn - D.z * cs);
      V.copy(ruhe['schenkel' + n].p).applyMatrix4(k.huefte.matrix);
      const lage = this.zweiGelenke(V, W, b.s * 0.10, this.oben, this.unten, k.huefte.quaternion, k['schenkel' + n], k['schienbein' + n]);
      const fuss = k['fuss' + n].quaternion.copy(lage).invert(); fuss.multiply(dreh(kipp - Math.atan(hang) * (1 - Math.abs(kipp)), b.s * 0.10, 0));
      this.innen('zehen' + n, stand ? -Math.max(0, kipp) * 0.9 : -Math.max(0, kipp) * 0.35);
      if (f > 0.01) { // Absturz: Beine strampeln
        const t = zeit * 11 + b.versatz * 9;
        k['schenkel' + n].quaternion.slerp(dreh(-0.7 + Math.sin(t) * 0.55, 0, b.s * 0.15), f); k['schienbein' + n].quaternion.slerp(dreh(1.0 + Math.cos(t) * 0.5), f); fuss.slerp(dreh(0.3), f);
      }
    }

    // ---------- Arme: schwingen beim Gehen, eng am Körper bei Kälte, rudern beim Absturz ----------
    const frieren = kraft * 0.5 * steht;
    for (const b of this.beine) {
      const n = b.n, schw = c * b.s, nachVorn = Math.max(0, -schw);
      this.aussen('schulter' + n, 0, schw * -0.05, b.s * (0.03 * kraft + atem * 0.006));
      this.aussen('oberarm' + n, mische(0.05 + schw * GANG.arme - 0.10 * g - 0.18 * frieren, -2.1 + Math.sin(zeit * 13 + b.s) * 0.7, f), 0, mische(b.s * (-0.05 + 0.05 * g + atem * 0.004), b.s * 0.8, f));
      this.innen('unterarm' + n, mische(-0.10 - 0.32 * g - nachVorn * 0.35 - 0.55 * frieren, -0.5, f), 0, b.s * -0.10 * (g + frieren));
      this.innen('hand' + n, 0.04 * Math.sin(w * 2) * g, 0, 0);
      const faust = mische(0.10, 0.34, g) + 0.25 * kraft * steht;
      for (let i = 2; i <= 5; i++) { this.innen(`finger${i}_1${n}`, 0, 0, b.s * -faust * 0.8); this.innen(`finger${i}_2${n}`, 0, 0, b.s * -faust * 1.3); this.innen(`finger${i}_3${n}`, 0, 0, b.s * -faust); }
    }
  }

  /** Blinzeln, Augen zukneifen im Sturm, Atmen durch den Mund */
  blinzle(dt, kraft, g, atem) {
    this.naechstesBlinzeln -= dt;
    if (this.naechstesBlinzeln < 0) { this.lid = 1; this.naechstesBlinzeln = 1.8 + Math.random() * 3.8; }
    this.lid = Math.max(0, this.lid - dt / 0.20);
    const zu = Math.sin(Math.min(1, this.lid) * Math.PI) ** 0.7;
    const form = { blinzeln: Math.max(zu, 0.10 * kraft), anstrengung: 0.45 * kraft + 0.15 * g, mundauf: Math.max(0, (0.10 + 0.16 * atem) * g), laecheln: 0, freundlich: (1 - Math.min(1, kraft + 0.4 * g)) * (1 - zu) };
    for (const n of this.gesicht) for (const f in form) { const i = n.morphTargetDictionary?.[f]; if (i !== undefined) n.morphTargetInfluences[i] = form[f]; }
  }
}
