// Schnee, der an der Kante zum Abgrund wegbricht. Wo die Kante liegt, steht in src/boden.js.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { rauschen } from './rauschen.js';

/** Schneebrocken, die an der Kante abbrechen und hinunterrollen */
export class Brocken {
  constructor(szene, anzahl = 110) {
    const geo = new THREE.IcosahedronGeometry(1, 2), o = geo.attributes.position;
    for (let i = 0; i < o.count; i++) { const x = o.getX(i), y = o.getY(i), z = o.getZ(i), r = 0.62 + 0.55 * rauschen(x * 1.4 + 5, y * 1.4 + z * 1.9 + 9) + 0.30 * rauschen(x * 4.1 + z * 2, y * 4.3 + 3); o.setXYZ(i, x * r, y * r * 0.8, z * r); }
    geo.computeVertexNormals();
    this.netz = new THREE.InstancedMesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial({ color: 0xdfe9f0 }), { art: 'figur', staub: 1 }), anzahl);
    this.netz.frustumCulled = false; this.netz.castShadow = this.netz.receiveShadow = true; this.netz.name = 'brocken'; this.netz.count = 0;
    this.liste = Array.from({ length: anzahl }, () => ({ da: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, w: 0 })); this.nr = 0; this.rest = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
    szene.add(this.netz);
  }

  /** wirft Brocken ab: ort = Maras Füße, x/z = Richtung hinunter, gross = bis zu dieser Größe in Metern */
  wirf(ort, x, z, wieviele, gross, tempo) {
    for (let i = 0; i < wieviele; i++) {
      const b = this.liste[this.nr = (this.nr + 1) % this.liste.length], z1 = Math.random(), quer = (Math.random() - 0.5) * (0.5 + gross * 6), vor = Math.random() * 0.5;
      Object.assign(b, { da: 1.6 + z1 * 1.4, x: ort.x + x * vor - z * quer, y: ort.y + 0.05, z: ort.z + z * vor + x * quer, g: gross * (0.14 + 0.86 * z1 ** 5), w: Math.random() * 6,
        vx: x * tempo * (0.5 + Math.random()) + (Math.random() - 0.5) * 0.5, vy: 0.2 + Math.random() * 0.9, vz: z * tempo * (0.5 + Math.random()) + (Math.random() - 0.5) * 0.5 });
    }
  }

  /** Solange Mara an der Kante steht, bröckelt es unter ihr */
  aktualisiere(dt, steuerung, boden) {
    const r = steuerung.modus === 'geht' ? steuerung.rutscht : 0;
    if (r > 0.02) {
      this.rest += dt * (4 + 26 * r);
      if (this.rest >= 1) { const g = steuerung.g, n = Math.floor(this.rest); this.rest -= n; this.wirf(steuerung.ort, -g.x / g.steil, -g.z / g.steil, n, 0.035 + 0.05 * r, 1.1); }
    }
    let n = 0;
    for (const b of this.liste) {
      if (b.da <= 0) continue;
      b.da -= dt; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.w += dt * Math.hypot(b.vx, b.vz) / (b.g + 0.05) * 0.6;
      const h = boden.hoehe(b.x, b.z) + b.g * 0.4;
      if (b.y < h) { // rollt am Hang weiter
        const g = boden.gefaelle(b.x, b.z, this.neigung ??= {}); b.y = h; b.vy = Math.max(b.vy * -0.25, -g.steil * Math.hypot(b.vx, b.vz));
        b.vx += (-g.x * 7 - b.vx * 1.6) * dt; b.vz += (-g.z * 7 - b.vz * 1.6) * dt;
      }
      const s = b.g * Math.min(1, b.da * 3);
      this.netz.setMatrixAt(n++, this.m.compose(this.a.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(b.w, b.w * 0.37, b.w * 0.71)), this.b.set(s, s, s)));
    }
    this.netz.count = n; this.netz.visible = n > 0; if (n) this.netz.instanceMatrix.needsUpdate = true;
  }
}
