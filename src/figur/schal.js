// Der rote Schal von Maras Großmutter: ein loses Ende, das zeigt, woher der Wind kommt.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from '../welt/atmosphaere.js';

const FARBE = 0x7d1c18;
const BREIT = 0.30, TIEF = 0.305, MITTE = 0.10; // so viel Platz brauchen Mara und ihr Rucksack (Meter)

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
    this.quer = new THREE.Vector3(); this.r = new THREE.Vector3(); this.v = new THREE.Vector3(); this.dick = new THREE.Vector3(); this.rest = 0;
  }

  legen(anker) {
    this.p.forEach((v, i) => { v.copy(anker); v.y -= i * this.glied; this.alt[i].copy(v); });
  }

  /** koerper = { x, y, z, blick }: der Schal soll nicht durch Mara und ihren Rucksack gehen */
  aktualisiere(dt, anker, wind, zeit, koerper) {
    const s = Math.sin(koerper.blick), c = Math.cos(koerper.blick);
    if (this.p[0].distanceToSquared(anker) > 4) this.legen(anker);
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
      for (let i = 2; i < this.n; i++) {
        const v = this.p[i], dx = v.x - koerper.x, dz = v.z - koerper.z; if (v.y > koerper.y + 1.47) continue;
        const lx = dx * c - dz * s, lz = dx * s + dz * c + MITTE, e = Math.hypot(lx / BREIT, lz / TIEF); if (e >= 1) continue;
        const f = 1 / Math.max(e, 0.2), nx = lx * f, nz = lz * f - MITTE; v.x = koerper.x + nx * c + nz * s; v.z = koerper.z - nx * s + nz * c;
      }
    }
    const o = this.netz.geometry.attributes.position, { quer, r, v } = this;
    for (let i = 0; i < this.reihen; i++) {
      const u = i / 2, a = Math.floor(u), P = (k) => this.p[Math.min(this.n - 1, Math.max(0, k))];
      if (u === a) v.copy(P(a)); else v.copy(P(a)).add(P(a + 1)).multiplyScalar(0.5625).addScaledVector(P(a - 1), -0.0625).addScaledVector(P(a + 2), -0.0625);
      r.subVectors(P(a + 1), P(u === a ? a - 1 : a)).normalize();
      // Breite steht senkrecht zum Verlauf und dreht sich beim Flattern etwas; hängt er herunter, liegt er flach am Körper an
      const dx = v.x - koerper.x, dz = v.z - koerper.z, nx = (dx * c - dz * s) / BREIT ** 2, nz = (dx * s + dz * c + MITTE) / TIEF ** 2, l = Math.hypot(nx, nz) || 1;
      const tx = nz / l, tz = -nx / l;
      const dreh = Math.sin(zeit * 7 - u * 0.7) * 0.45, haengt = Math.abs(r.y);
      quer.set(-r.y * r.x + r.z * dreh + (tx * c + tz * s) * haengt, 1 - r.y * r.y + 0.02, -r.y * r.z - r.x * dreh + (tz * c - tx * s) * haengt).addScaledVector(r, -quer.dot(r)).normalize();
      this.dick.crossVectors(r, quer).normalize();
      const t = u / (this.n - 1), b = this.breite * (0.32 + 0.68 * Math.min(1, t * 2.2)), falte = this.breite * (0.20 + 0.10 * t);
      for (let j = 0; j < SPALTEN; j++) {
        const q = (j / (SPALTEN - 1)) * 2 - 1, f = Math.sin(q * 5.2 + u * 0.35 + Math.sin(zeit * 3 - u * 0.5) * 0.4) * falte;
        o.setXYZ(i * SPALTEN + j, v.x + quer.x * q * b + this.dick.x * f, v.y + quer.y * q * b + this.dick.y * f, v.z + quer.z * q * b + this.dick.z * f);
      }
    }
    o.needsUpdate = true;
    this.netz.geometry.computeVertexNormals();
  }
}
