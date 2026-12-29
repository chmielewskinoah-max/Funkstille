// Der rote Schal von Maras Großmutter: ein loses Ende, das zeigt, woher der Wind kommt.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from '../welt/atmosphaere.js';

const FARBE = 0x7d1c18;
const LUFT_SEIL = 0.020, LUFT_STOFF = 0.009; // Abstand zur Jacke in Metern: Seilpunkte, Stoff

/** Bild für den Stoff: gestrickte Rippen, unten Fransen */
function strick() {
  const B = 128, H = 512, c = document.createElement('canvas'); c.width = B; c.height = H;
  const x = c.getContext('2d'), rippen = 10, w = B / rippen;
  x.fillStyle = '#b9b4b0'; x.fillRect(0, 0, B, H); x.lineCap = 'round';
  for (let i = 0; i < rippen; i++) for (let y = -4; y < H; y += 7) {
    const hell = 200 + ((i * 37 + y * 13) % 41) + 12, m = (i + 0.5) * w; x.strokeStyle = `rgb(${hell},${hell - 6},${hell - 9})`; x.lineWidth = 3.6;
    x.beginPath(); x.moveTo(m - w * 0.36, y); x.lineTo(m, y + 6); x.lineTo(m + w * 0.36, y); x.stroke();
  }
  for (let i = 0; i < 16; i++) x.clearRect(i * 8 + 5.2, H - 44 - ((i * 7) % 5) * 2, 2.8, 60); // Fransen
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const SPALTEN = 9; // Punkte quer über den Stoff

/** Ein loses Schalende, das im Wind weht (einfache Seil-Simulation) */
export class Schal {
  constructor(farbe = FARBE) {
    this.n = 13; this.glied = 0.055; this.breite = 0.058;
    this.p = Array.from({ length: this.n }, () => new THREE.Vector3());
    this.alt = this.p.map((v) => v.clone());
    // Stoff: SPALTEN Punkte quer (in Falten gelegt), zwischen den Seilpunkten rund weitergeführt
    this.reihen = (this.n - 1) * 2 + 1;
    const anzahl = this.reihen * SPALTEN, geo = new THREE.BufferGeometry(), index = [], uv = new Float32Array(anzahl * 2);
    for (let i = 0; i < this.reihen; i++) for (let j = 0; j < SPALTEN; j++) {
      const k = i * SPALTEN + j; uv[k * 2] = j / (SPALTEN - 1); uv[k * 2 + 1] = i / (this.reihen - 1);
      if (i && j) index.push(k - SPALTEN - 1, k - SPALTEN, k - 1, k - SPALTEN, k, k - 1);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(anzahl * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(index);
    const m = mitAtmosphaere(new THREE.MeshLambertMaterial({ color: farbe, map: strick(), alphaTest: 0.5, side: THREE.DoubleSide }), { art: 'figur', staub: 0.25 });
    this.netz = new THREE.Mesh(geo, m);
    this.netz.castShadow = true; this.netz.frustumCulled = false; this.netz.name = 'schal';
    this.quer = new THREE.Vector3(); this.r = new THREE.Vector3(); this.v = new THREE.Vector3(); this.dick = new THREE.Vector3(); this.weg = new THREE.Vector3(0, 0, 1); this.t = new THREE.Vector3(); this.w = new THREE.Vector3(); this.rest = 0;
  }

  /** neu hinlegen: vor Mara, damit er nicht in ihr steckt */
  legen(anker, blick = 0) {
    this.p.forEach((v, i) => { const vor = 0.17 * Math.min(1, i / 3); v.set(anker.x + Math.sin(blick) * vor, anker.y - i * this.glied * 0.9, anker.z + Math.cos(blick) * vor); this.alt[i].copy(v); });
  }

  /** feld = Koerperfeld (oder null): der Schal legt sich außen an Mara und ihren Rucksack an */
  aktualisiere(dt, anker, wind, zeit, feld, blick) {
    if (this.p[0].distanceToSquared(anker) > 4) this.legen(anker, blick);
    this.rest = Math.min(this.rest + dt, 0.05);
    const H = 1 / 90;
    while (this.rest >= H) {
      this.rest -= H;
      for (let i = 1; i < this.n; i++) {
        const v = this.p[i], a = this.alt[i], w = i / this.n;
        const flattern = Math.sin(zeit * 8.3 - i * 0.75) * 0.6 + Math.sin(zeit * 14.1 - i * 1.3) * 0.4;
        const seitlich = Math.sin(zeit * 9.7 - i * 0.85 + 1) * wind.tempo * 2.6 * w;
        const kraft = wind.tempo * (0.9 + 0.45 * flattern);
        const vx = (v.x - a.x) * 0.955, vy = (v.y - a.y) * 0.955, vz = (v.z - a.z) * 0.955;
        a.copy(v);
        v.x += vx + (wind.richtung.x * kraft * 1.9 - wind.richtung.z * seitlich) * H * H;
        v.y += vy + (-9.8 + kraft * 0.45 + flattern * wind.tempo * 2.4 * w) * H * H;
        v.z += vz + (wind.richtung.z * kraft * 1.9 + wind.richtung.x * seitlich) * H * H;
      }
      this.p[0].copy(anker);
      for (let k = 0; k < 6; k++) for (let i = 1; i < this.n; i++) {
        const a = this.p[i - 1], b = this.p[i];
        this.r.subVectors(b, a);
        const l = this.r.length() || 1e-4, f = (l - this.glied) / l;
        if (i === 1) b.addScaledVector(this.r, -f);
        else { a.addScaledVector(this.r, f * 0.5); b.addScaledVector(this.r, -f * 0.5); }
      }
      this.p[0].copy(anker);
      if (feld) for (let i = 1; i < this.n; i++) {
        const v = this.p[i], tief = LUFT_SEIL - feld.abstand(v, this.weg); if (tief <= 0) continue;
        v.addScaledVector(this.weg, Math.min(tief, 0.03)); this.alt[i].lerp(v, 0.25); // Stoff rutscht nicht wie auf Eis
      }
    }
    const o = this.netz.geometry.attributes.position, { quer, r, v } = this;
    for (let i = 0; i < this.reihen; i++) {
      const u = i / 2, a = Math.floor(u), P = (k) => this.p[Math.min(this.n - 1, Math.max(0, k))];
      if (u === a) v.copy(P(a)); else v.copy(P(a)).add(P(a + 1)).multiplyScalar(0.5625).addScaledVector(P(a - 1), -0.0625).addScaledVector(P(a + 2), -0.0625);
      r.subVectors(P(a + 1), P(u === a ? a - 1 : a)).normalize();
      // Breite steht senkrecht zum Verlauf und dreht sich beim Flattern etwas; nah an Mara liegt der Stoff flach an
      const dreh = Math.sin(zeit * 7 - u * 0.7) * 0.45, d = feld ? feld.abstand(v, this.weg) : 1, liegt = Math.max(Math.abs(r.y) * 0.3, 1 - Math.max(0, d - 0.03) / 0.10);
      const t = this.t.crossVectors(this.weg, r); if (t.y < 0 || (Math.abs(t.y) < 0.2 && t.dot(this.quer) < 0)) t.negate();
      quer.set(-r.y * r.x + r.z * dreh, 1 - r.y * r.y + 0.02, -r.y * r.z - r.x * dreh); if (d < 0.13) quer.multiplyScalar(1 - Math.min(1, liegt)).addScaledVector(t, 2 * Math.min(1, liegt));
      quer.addScaledVector(r, -quer.dot(r)).normalize();
      this.dick.crossVectors(r, quer).normalize();
      const l = u / (this.n - 1), b = this.breite * (0.32 + 0.68 * Math.min(1, l * 2.2)), falte = this.breite * (0.20 + 0.10 * l) * Math.min(1, 0.3 + l * 3.5), kragen = u > 0 ? 1 : 0; // nur die erste Reihe steckt unter dem Kragen
      for (let j = 0; j < SPALTEN; j++) {
        const q = (j / (SPALTEN - 1)) * 2 - 1, f = Math.sin(q * 5.2 + u * 0.35 + Math.sin(zeit * 3 - u * 0.5) * 0.4) * falte;
        const w = this.w.copy(v).addScaledVector(quer, q * b).addScaledVector(this.dick, f);
        if (feld && kragen > 0) { const tief = LUFT_STOFF + (Math.sin(q * 5.2 + u * 0.35) + 1) * 0.003 - feld.abstand(w, this.weg); if (tief > 0) w.addScaledVector(this.weg, tief * kragen); }
        o.setXYZ(i * SPALTEN + j, w.x, w.y, w.z);
      }
    }
    o.needsUpdate = true;
    this.netz.geometry.computeVertexNormals();
  }
}
