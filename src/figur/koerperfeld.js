// Wo ist Mara? Damit legt sich der Schal außen an Jacke, Kragen und Rucksack an, statt hindurchzugehen.
// Oberkörper: ein Gitter mit fertig ausgerechneten Abständen (figur/berg-abstand.bin, alle 2 cm ein Wert).
// Arme: Kapseln zwischen den Gelenken, weil sie sich bewegen. Die Antenne am Funkgerät ist auch eine, sie ist zu dünn fürs Gitter.
import * as THREE from '../../lib/three.module.js';

const ARME = [['oberarm', 'unterarm', 0.071], ['unterarm', 'hand', 0.055]]; // von, bis, Dicke in Metern

export class Koerperfeld {
  /** daten = Inhalt der .bin-Datei, brust = Knochen, an dem das Gitter hängt, ruhe = seine Lage beim Bauen (umgekehrt) */
  constructor(daten, brust, ruhe, knochen) {
    const k = new Float32Array(daten, 0, 4), n = new Uint32Array(daten, 16, 3);
    [this.x0, this.y0, this.z0] = k; this.teilung = 1 / k[3]; [this.nx, this.ny, this.nz] = n;
    this.werte = new Int8Array(daten, 56);
    this.brust = brust; this.ruhe = ruhe; this.hin = new THREE.Matrix4(); this.her = new THREE.Matrix4();
    this.kapseln = ['L', 'R'].flatMap((s) => ARME.map(([a, b, dick]) => ({ von: knochen[a + s], bis: knochen[b + s], dick, a: new THREE.Vector3(), ab: new THREE.Vector3(), l: 1 })));
    const s = new Float32Array(daten, 28, 7); this.antenne = { unten: new THREE.Vector3(s[0], s[1], s[2]), oben: new THREE.Vector3(s[3], s[4], s[5]), dick: s[6], a: new THREE.Vector3(), ab: new THREE.Vector3(), l: 1 };
    this.kapseln.push(this.antenne);
  }

  /** einmal je Bild, nachdem sich Mara bewegt hat */
  aktualisiere() {
    this.hin.multiplyMatrices(this.brust.matrixWorld, this.ruhe); this.her.copy(this.hin).invert();
    for (const k of this.kapseln) if (k.von) { k.a.setFromMatrixPosition(k.von.matrixWorld); k.ab.setFromMatrixPosition(k.bis.matrixWorld).sub(k.a); k.l = k.ab.lengthSq(); }
    const s = this.antenne; s.a.copy(s.unten).applyMatrix4(this.hin); s.ab.copy(s.oben).applyMatrix4(this.hin).sub(s.a); s.l = s.ab.lengthSq();
  }

  /** Abstand des Punktes v zu Mara in Metern (negativ = innen); "weg" zeigt danach von ihr weg */
  abstand(v, weg) {
    const e = this.her.elements, { nx, ny, nz, werte: W } = this;
    const x = (e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12] - this.x0) * this.teilung, y = (e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13] - this.y0) * this.teilung, z = (e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14] - this.z0) * this.teilung;
    let d = 1;
    if (x > 0 && y > 0 && z > 0 && x < nx - 1 && y < ny - 1 && z < nz - 1) {
      const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, w = y - j, t = z - k, o = (i * ny + j) * nz + k, ox = ny * nz, oy = nz;
      const a0 = W[o], a1 = W[o + 1], b0 = W[o + oy], b1 = W[o + oy + 1], c0 = W[o + ox], c1 = W[o + ox + 1], d0 = W[o + ox + oy], d1 = W[o + ox + oy + 1];
      const a = a0 + (a1 - a0) * t, b = b0 + (b1 - b0) * t, c = c0 + (c1 - c0) * t, f = d0 + (d1 - d0) * t, l = a + (b - a) * w, r = c + (f - c) * w;
      d = (l + (r - l) * u) * 0.001;
      const gx = r - l, gy = (b - a) * (1 - u) + (f - c) * u, gz = ((a1 - a0) * (1 - w) + (b1 - b0) * w) * (1 - u) + ((c1 - c0) * (1 - w) + (d1 - d0) * w) * u, h = this.hin.elements;
      weg.set(h[0] * gx + h[4] * gy + h[8] * gz, h[1] * gx + h[5] * gy + h[9] * gz, h[2] * gx + h[6] * gy + h[10] * gz).normalize();
    }
    for (const k of this.kapseln) {
      const px = v.x - k.a.x, py = v.y - k.a.y, pz = v.z - k.a.z, s = Math.min(1, Math.max(0, (px * k.ab.x + py * k.ab.y + pz * k.ab.z) / k.l));
      const qx = px - k.ab.x * s, qy = py - k.ab.y * s, qz = pz - k.ab.z * s, l = Math.hypot(qx, qy, qz) || 1e-4;
      if (l - k.dick < d) { d = l - k.dick; weg.set(qx / l, qy / l, qz / l); }
    }
    return d;
  }
}
