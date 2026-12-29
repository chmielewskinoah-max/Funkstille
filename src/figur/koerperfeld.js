// Wo ist Mara? Damit legt sich der Schal außen an Jacke, Kopf und Rucksack an, statt hindurchzugehen.
// Oberkörper und Kopf: zwei Gitter mit fertig ausgerechneten Abständen (figur/berg-abstand.bin, alle 2 cm ein Wert).
// Arme und Beine: Kapseln zwischen den Gelenken, weil sie sich bewegen. Die Antenne am Funkgerät ist auch eine, sie ist zu dünn fürs Gitter.
import * as THREE from '../../lib/three.module.js';

const GITTER = ['brust', 'kopf']; // an diesen Knochen hängen die beiden Gitter
const GLIEDER = [['oberarm', 'unterarm', 0.071], ['unterarm', 'hand', 0.055], ['hand', 'finger3_2', 0.040], ['schenkel', 'schienbein', 0.100]]; // von, bis, Dicke in Metern
const WEICH = 0.09; // so weich gehen Arm und Körper ineinander über: füllt die Ritze dazwischen, sonst rutscht der Schal hinein

const V = () => new THREE.Vector3();

export class Koerperfeld {
  /** daten = Inhalt der .bin-Datei, knochen = Maras Knochen nach Namen, ruhe(knochen) = seine Lage beim Bauen (umgekehrt) */
  constructor(daten, knochen, ruhe) {
    const anzahl = new Uint32Array(daten, 0, 1)[0]; let ab = 4 + anzahl * 28 + 28;
    this.gitter = GITTER.slice(0, anzahl).map((name, i) => {
      const [x, y, z, teilung] = new Float32Array(daten, 4 + i * 28, 4), [nx, ny, nz] = new Uint32Array(daten, 20 + i * 28, 3);
      const werte = new Int8Array(daten, ab, nx * ny * nz); ab += werte.length;
      return { knochen: knochen[name], ruhe: ruhe(knochen[name]), x, y, z, teilung: 1 / teilung, nx, ny, nz, werte, hin: new THREE.Matrix4(), her: new THREE.Matrix4(), nachUnten: i === 0 ? 8 : 0 }; // unter dem Oberkörper geht es mit der Hüfte weiter
    });
    this.kapseln = ['L', 'R'].flatMap((s) => GLIEDER.map(([a, b, dick]) => ({ von: knochen[a + s], bis: knochen[b + s], dick, weich: WEICH, a: V(), ab: V(), l: 1 })));
    const s = new Float32Array(daten, 4 + anzahl * 28, 7); this.antenne = { unten: V().fromArray(s, 0), oben: V().fromArray(s, 3), dick: s[6], weich: WEICH * 0.2, a: V(), ab: V(), l: 1 };
    this.kapseln.push(this.antenne); this.mit = new THREE.Matrix4(); this.neu = true;
  }

  /** einmal je Bild, nachdem sich Mara bewegt hat */
  aktualisiere() {
    this.mit.copy(this.gitter[0].her); // so hat sich der Oberkörper seit dem letzten Bild bewegt
    for (const g of this.gitter) { g.hin.multiplyMatrices(g.knochen.matrixWorld, g.ruhe); g.her.copy(g.hin).invert(); }
    if (this.neu) this.mit.identity(); else this.mit.premultiply(this.gitter[0].hin); this.neu = false;
    for (const k of this.kapseln) if (k.von) { k.a.setFromMatrixPosition(k.von.matrixWorld); k.ab.setFromMatrixPosition(k.bis.matrixWorld).sub(k.a); k.l = k.ab.lengthSq(); }
    const s = this.antenne, m = this.gitter[0].hin; s.a.copy(s.unten).applyMatrix4(m); s.ab.copy(s.oben).applyMatrix4(m).sub(s.a); s.l = s.ab.lengthSq();
  }

  /** Abstand des Punktes v zu Mara in Metern (negativ = innen); "weg" zeigt danach von ihr weg */
  abstand(v, weg) {
    let d = 1; weg.set(0, 0, 0);
    // zwei Flächen verbinden: weich nur dort, wo sie sich gegenüberstehen; liegen sie aufeinander (Schulter), bleibt alles, wie es ist
    const dazu = (dk, nx, ny, nz, weich) => {
      if (dk > d + weich) return;
      const breit = Math.max(1e-4, weich * 0.5 * (1 - (nx * weg.x + ny * weg.y + nz * weg.z))), h = Math.min(1, Math.max(0, 0.5 + 0.5 * (d - dk) / breit));
      d += (dk - d) * h - breit * h * (1 - h); weg.set(weg.x * (1 - h) + nx * h, weg.y * (1 - h) + ny * h, weg.z * (1 - h) + nz * h);
      const l = weg.length(); if (l > 1e-3) weg.multiplyScalar(1 / l); else weg.set(nx, ny, nz);
    };
    for (const g of this.gitter) {
      const e = g.her.elements, { nx, ny, nz, werte: W } = g;
      const x = (e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12] - g.x) * g.teilung, y0 = (e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13] - g.y) * g.teilung, z = (e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14] - g.z) * g.teilung;
      if (!(x > 0 && y0 > -g.nachUnten && z > 0 && x < nx - 1 && y0 < ny - 1 && z < nz - 1)) continue;
      const y = Math.max(0, y0), i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, w = y - j, t = z - k, oy = nz, ox = ny * nz, o = i * ox + j * oy + k;
      const a0 = W[o], a1 = W[o + 1], b0 = W[o + oy], b1 = W[o + oy + 1], c0 = W[o + ox], c1 = W[o + ox + 1], d0 = W[o + ox + oy], d1 = W[o + ox + oy + 1];
      const a = a0 + (a1 - a0) * t, b = b0 + (b1 - b0) * t, c = c0 + (c1 - c0) * t, f = d0 + (d1 - d0) * t, l = a + (b - a) * w, r = c + (f - c) * w;
      const gx = r - l, gy = (b - a) * (1 - u) + (f - c) * u, gz = ((a1 - a0) * (1 - w) + (b1 - b0) * w) * (1 - u) + ((c1 - c0) * (1 - w) + (d1 - d0) * w) * u, h = g.hin.elements;
      const X = h[0] * gx + h[4] * gy + h[8] * gz, Y = h[1] * gx + h[5] * gy + h[9] * gz, Z = h[2] * gx + h[6] * gy + h[10] * gz, n = Math.hypot(X, Y, Z) || 1;
      dazu((l + (r - l) * u) * 0.001, X / n, Y / n, Z / n, WEICH * 0.5);
    }
    for (const k of this.kapseln) {
      const px = v.x - k.a.x, py = v.y - k.a.y, pz = v.z - k.a.z, s = Math.min(1, Math.max(0, (px * k.ab.x + py * k.ab.y + pz * k.ab.z) / k.l));
      const qx = px - k.ab.x * s, qy = py - k.ab.y * s, qz = pz - k.ab.z * s, l = Math.hypot(qx, qy, qz) || 1e-4;
      dazu(l - k.dick, qx / l, qy / l, qz / l, k.weich);
    }
    return d;
  }
}
