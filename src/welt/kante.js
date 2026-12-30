// Die Kante zum Abgrund: überhängende Schneewächten zeigen, wo es gefährlich wird, und Schnee, der dort wegbricht.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from './atmosphaere.js';
import { rauschen, weich, mische } from './rauschen.js';

const SCHRITT = 0.2;       // Meter zwischen zwei Querschnitten
const AB = 0.45;           // hier liegt die Wächte: so nah am Abgrund (0 = sicher, 1 = kein Halt)
const RISS = 3;            // dieser Punkt im Querschnitt ist der Boden des Spannungsrisses, der die Kante ankündigt
// Querschnitt von innen nach außen: [Meter zur Kante, Höhe über dem Schnee, Teil des Überhangs]
const FORM = [[-1.5, -0.04, 0], [-1.05, 0.01, 0], [-0.72, 0.045, 0], [-0.68, -0.03, 0], [-0.63, 0.055, 0], [-0.30, 0.11, 0], [0, 0.15, 0], [0, 0.145, 0.5], [0, 0.11, 0.85], [0, 0.04, 1], [0, -0.05, 0.93], [0, -0.13, 0.70], [0, -0.24, 0.35], [0.06, -0.48, 0]];

export function erstelleWaechten(boden, weg) {
  const ort = [], licht = [], eigen = [], index = [], p = {}, g = {}, M = FORM.length;
  for (const seite of [-1, 1]) {
    // 1. Wo liegt die Kante? Bei jedem Meter vom Weg nach außen suchen
    const reihe = [];
    for (let s = weg.start - 4; s <= weg.ende + 3; s += SCHRITT) {
      weg.bei(s, p);
      let q = null;
      if ((seite < 0 ? p.links : p.rechts) < 0) for (let t = 0.5; t < 6.5 && q === null; t += 0.08) { const x = p.x + p.rx * t * seite, z = p.z + p.rz * t * seite; if (boden.abgrund(x, z, boden.gefaelle(x, z, g)) > AB) q = t; }
      reihe.push({ s, q });
    }
    // 2. Linie glätten, Lücken lassen, wo sie springt oder ein Felsen steht
    const glatt = reihe.map((r, i) => {
      if (r.q === null) return null;
      let a = 0, w = 0;
      for (let k = -8; k <= 8; k++) { const n = reihe[i + k]; if (n && n.q !== null && Math.abs(n.q - r.q) < 1.2) { const v = 9 - Math.abs(k); a += n.q * v; w += v; } }
      const q = a / w; weg.bei(r.s, p);
      const x = p.x + p.rx * q * seite, z = p.z + p.rz * q * seite, frei = Math.min(...boden.hindernisse.map((h) => Math.hypot(h.x - x, h.z - z) - h.r));
      return Math.abs(q - r.q) > 0.6 || frei < 0.1 ? null : { x, z, ax: p.rx * seite, az: p.rz * seite, s: r.s };
    });
    // 3. Zusammenhängende Stücke, die an den Enden flach auslaufen
    for (let i = 0; i < glatt.length; i++) {
      if (!glatt[i]) continue;
      let j = i; while (glatt[j + 1] && Math.hypot(glatt[j + 1].x - glatt[j].x, glatt[j + 1].z - glatt[j].z) < SCHRITT * 3) j++;
      if (j - i >= 7) for (let n = i; n <= j; n++) {
        const r = glatt[n], ende = weich(0, 7, n - i) * weich(0, 7, j - n);
        const stark = ende * mische(0.35, 1.5, rauschen(r.s * 0.33, seite * 7 + 20)) * (0.75 + 0.5 * rauschen(r.s * 1.9, seite * 3 + 9)), weit = ende * (0.14 + 0.42 * rauschen(r.s * 0.55 + 7, seite + 40) + 0.16 * rauschen(r.s * 2.7, seite + 60));
        const oben = boden.hoehe(r.x, r.z), basis = ort.length / 3;
        const offen = weich(0.40, 0.56, rauschen(r.s * 0.75 + 3, seite + 80)) * ende, zick = (rauschen(r.s * 1.3, seite + 90) - 0.5) * 0.46 + (rauschen(r.s * 4.7, seite + 95) - 0.5) * 0.20;
        for (let [k, [o, h, u]] of FORM.entries()) {
          if (k >= RISS - 1 && k <= RISS + 1) { h = k === RISS ? mische(0.05, h, offen) : h; o = -0.68 + zick + (o + 0.68) * mische(0.3, 0.25 + 1.3 * rauschen(r.s * 3.3, k + 100), offen); }
          const a = o + u * weit, x = r.x + r.ax * a, z = r.z + r.az * a, schnee = boden.hoehe(x, z);
          ort.push(x, o < 0 || (o === 0 && u === 0) ? schnee + h * (h < 0 || k === RISS ? 1 : stark) : o > 0 ? schnee - 0.3 : oben + h * stark - 0.10 * u * weit, z);
          ort[ort.length - 2] -= 0.07 * (1 - ende); eigen.push(ende * [0, 0.15, 0.6][k] || (k > 2 ? ende : 0)); // an den Enden taucht sie in den Schnee ein
          const lx = o < 0 ? x : r.x, lz = o < 0 ? z : r.z, tief = k === RISS ? offen : 0;
          licht.push(boden.sonneBei(lx, lz) * (1 - tief), boden.offenBei(lx, lz) * (h < -0.08 && o >= 0 ? 0.62 : 1 - 0.75 * tief));
        }
        if (n > i) for (let k = 0; k < M - 1; k++) { const a = basis - M + k, b = basis + k; if (seite > 0) index.push(a, a + 1, b, a + 1, b + 1, b); else index.push(a, b, a + 1, a + 1, b, b + 1); }
      }
      i = j;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); geo.setAttribute('licht', new THREE.Float32BufferAttribute(licht, 2)); geo.setIndex(index); geo.computeVertexNormals();
  // Wo die Wächte in den Hang übergeht, bekommt sie dessen Lichtrichtung. Sonst sieht man die Naht.
  const n = geo.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  eigen.forEach((e, i) => { const { x, z } = boden.gefaelle(ort[i * 3], ort[i * 3 + 2], g); v.fromBufferAttribute(n, i).lerp(w.set(-x, 1, -z).normalize(), 1 - e).normalize(); n.setXYZ(i, v.x, v.y, v.z); });
  const netz = new THREE.Mesh(geo, mitAtmosphaere(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { art: 'hang', licht: true, stueck: { name: 'waechte', kopf: '#define NUR_SCHNEE' } }));
  netz.receiveShadow = true; netz.name = 'waechten';
  return netz;
}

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
