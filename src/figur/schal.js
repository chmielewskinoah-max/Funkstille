// Der rote Schal von Maras Großmutter: ein loses Ende, das zeigt, woher der Wind kommt.
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from '../welt/atmosphaere.js';

const FARBE = 0x7d1c18;
// Zahlen zum Ändern, Längen in Metern
const LAENGE = 0.66, BREITE = 0.116;    // so groß ist das Schalende
const FALTEN = 0.014;                   // wie tief die Längsfalten sind
const ABSTAND = 0.018;                  // so weit liegt der Stoff über der Jacke (Mitte des Stoffs, Falten brauchen Platz)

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

const N = 13, K = 3;                    // Tuch zum Rechnen: 13 Reihen mit je 3 Punkten (links, Mitte, rechts)
const FEIN = 3, REIHEN = (N - 1) * FEIN + 1, SPALTEN = 9; // sichtbarer Stoff: feiner, dazwischen rund weitergeführt
const GLIED = LAENGE / (N - 1);
const halb = (i) => BREITE / 2 * (0.42 + 0.58 * Math.min(1, i / (N - 1) * 2.2)); // halbe Breite je Reihe: oben gerafft

/** Ein loses Schalende als kleines Tuch: Punkte, die durch Fäden verbunden sind (längs, quer, schräg) */
export class Schal {
  constructor(farbe = FARBE) {
    this.p = Array.from({ length: N * K }, () => new THREE.Vector3()); // wo die Punkte sind
    this.alt = this.p.map((v) => v.clone());                           // wo sie einen Rechenschritt vorher waren
    this.seite = this.p.map((v) => v.clone());                         // auf welcher Seite von Mara sie zuletzt lagen (0 = weit weg)
    // Fäden: von, bis, Länge, Kraft, nurDruck (hält nur auseinander, damit der Stoff nicht scharf knickt)
    const f = this.faeden = [], faden = (a, b, l, kraft, nurDruck = false) => f.push({ a, b, l, kraft, nurDruck, fa: a < K ? 0 : 1, fb: b < K ? 0 : 1 });
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) {
      const k = i * K + j, h = halb(i);
      if (i && j < K - 1) faden(k, k + 1, h, 1);
      if (i && j === 0) faden(k, k + 2, h * 2, 0.6);
      if (i < N - 1) {
        faden(k, k + K, Math.hypot(GLIED, (halb(i + 1) - h) * (j - 1)), 1);
        if (j < K - 1) { faden(k, k + K + 1, Math.hypot(GLIED, halb(i + 1) * j + h * (1 - j)), 0.4); faden(k + 1, k + K, Math.hypot(GLIED, h * j + halb(i + 1) * (1 - j)), 0.4); }
      }
      if (i < N - 2) faden(k, k + 2 * K, GLIED * 1.88, 0.35, true);
    }

    const anzahl = REIHEN * SPALTEN, geo = new THREE.BufferGeometry(), index = [], uv = new Float32Array(anzahl * 2);
    for (let i = 0; i < REIHEN; i++) for (let j = 0; j < SPALTEN; j++) {
      const k = i * SPALTEN + j; uv[k * 2] = j / (SPALTEN - 1); uv[k * 2 + 1] = i / (REIHEN - 1);
      if (i && j) index.push(k - SPALTEN - 1, k - SPALTEN, k - 1, k - SPALTEN, k, k - 1);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(anzahl * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(index);
    const m = mitAtmosphaere(new THREE.MeshLambertMaterial({ color: farbe, map: strick(), alphaTest: 0.5, side: THREE.DoubleSide }), { art: 'figur', staub: 0.25 });
    this.netz = new THREE.Mesh(geo, m);
    this.netz.castShadow = true; this.netz.frustumCulled = false; this.netz.name = 'schal';
    const V = () => new THREE.Vector3();
    this.r = V(); this.weg = V(); this.v = V(); this.l = V(); this.m = V(); this.o = V(); this.quer = V(); this.laengs = V(); this.dick = V(); this.wehen = 0; this.klemmt = 0; this.naehe = new Float32Array(N * K); this.schritt = 1 / 120;
  }

  /** erste Reihe: steckt unter dem Kragen fest. anker = Object3D, seine x-Achse läuft am Kragen entlang */
  haltFest(anker) { for (let j = 0; j < K; j++) this.p[j].set((j - 1) * halb(0), 0, 0).applyMatrix4(anker.matrixWorld); }

  /** neu hinlegen: hängt vor Mara, damit er nicht in ihr steckt */
  legen(anker, blick = 0) {
    this.haltFest(anker); const { p, m } = this, mitte = m.copy(p[1]), x = Math.sin(blick), z = Math.cos(blick);
    for (let i = 1; i < N; i++) for (let j = 0; j < K; j++) {
      const vor = 0.17 * Math.min(1, i / 3), seite = (1 - j) * halb(i);
      p[i * K + j].set(mitte.x + x * vor + z * seite, mitte.y - i * GLIED * 0.9, mitte.z + z * vor - x * seite);
    }
    p.forEach((v, k) => { this.alt[k].copy(v); this.seite[k].set(0, 0, 0); });
  }

  /** neu hinlegen und gleich zur Ruhe kommen lassen, ohne dass man es sieht. Erst aufrufen, wenn Mara schon richtig dasteht */
  neuHinlegen(anker, wind, zeit, feld, blick) {
    this.legen(anker, blick); this.klemmt = 0;
    for (let s = 0; s < 120; s++) this.rechne(1 / 120, anker, wind, zeit - (120 - s) / 120, feld);
  }

  /** feld = Koerperfeld (oder null): der Schal legt sich außen an Mara und ihren Rucksack an */
  aktualisiere(dt, anker, wind, zeit, feld, blick) {
    if (this.p[1].distanceToSquared(this.m.setFromMatrixPosition(anker.matrixWorld)) > 4) this.legen(anker, blick);
    // immer ganze Schritte je Bild, sonst ruckelt der Stoff
    const schritte = Math.min(6, Math.max(1, Math.round(dt * 120))), h = Math.min(dt, 0.05) / schritte;
    if (feld) this.nimmMit(feld);
    if (h > 0) for (let s = 0; s < schritte; s++) this.rechne(h, anker, wind, zeit + h * s, feld);
    // Auffangnetz: hat sich der Stoff doch einmal verhakt und ist lange überdehnt, wird er neu hingelegt
    let lang = 0; for (let k = K + 1; k < N * K; k += K) lang = Math.max(lang, this.p[k].distanceTo(this.p[k - K]));
    this.klemmt = lang > GLIED * 1.8 ? this.klemmt + dt : 0; if (this.klemmt > 0.25) { this.klemmt = 0; this.legen(anker, blick); }
    this.zeige(feld, wind, dt);
  }

  /** wo der Stoff anliegt, bewegt er sich mit Mara mit (sonst dreht sie sich durch ihn hindurch) */
  nimmMit(feld) {
    const { p, alt, seite, r } = this, e = feld.mit.elements;
    const sprung = e[0] + e[5] + e[10] < 2.75 || r.copy(p[1]).applyMatrix4(feld.mit).distanceTo(p[1]) > 0.5; // plötzlich umgesetzt oder umgedreht: alles mitnehmen
    for (let k = K; k < N * K; k++) {
      const mit = sprung ? 1 : this.naehe[k]; if (mit <= 0) continue;
      r.copy(p[k]).applyMatrix4(feld.mit).sub(p[k]).multiplyScalar(mit); p[k].add(r); alt[k].add(r);
      if (seite[k].lengthSq()) seite[k].transformDirection(feld.mit);
    }
  }

  rechne(H, anker, wind, zeit, feld) {
    const { p, alt, r, weg } = this, stark = Math.min(1, wind.tempo / 7), tempo = wind.tempo * stark; // bei wenig Wind hängt er ruhig
    const bremse = (0.88 + 0.075 * stark) ** (H * 90) * H / this.schritt, hh = H * H, { x: wx, z: wz } = wind.richtung; this.schritt = H;
    for (let i = 1; i < N; i++) {
      const w = i / N, flattern = Math.sin(zeit * 8.3 - i * 0.75) * 0.6 + Math.sin(zeit * 14.1 - i * 1.3) * 0.4;
      const seitlich = Math.sin(zeit * 9.7 - i * 0.85 + 1) * tempo * 2.6 * w, kraft = tempo * (0.9 + 0.45 * flattern) * 1.9;
      const ax = (wx * kraft - wz * seitlich) * hh, ay = (-9.8 + tempo * (0.9 + 0.45 * flattern) * 0.45 + flattern * tempo * 2.4 * w) * hh, az = (wz * kraft + wx * seitlich) * hh;
      for (let j = 0; j < K; j++) {
        const v = p[i * K + j], a = alt[i * K + j], drall = 1 + (j - 1) * 0.10 * Math.sin(zeit * 6.1 - i * 0.6) * stark; // die Ränder flattern etwas versetzt
        const vx = (v.x - a.x) * bremse, vy = (v.y - a.y) * bremse, vz = (v.z - a.z) * bremse; a.copy(v);
        v.x += vx + ax * drall; v.y += vy + ay * drall; v.z += vz + az * drall;
      }
    }
    this.haltFest(anker);
    for (let k = 0; k < 6; k++) for (const f of this.faeden) {
      const g = f.fa + f.fb; if (!g) continue;
      const a = p[f.a], b = p[f.b]; r.subVectors(b, a); const l = r.length() || 1e-5; if (f.nurDruck && l > f.l) continue;
      const z = f.kraft * (l - f.l) / (l * g); if (f.fa) a.addScaledVector(r, z); if (f.fb) b.addScaledVector(r, -z);
    }
    if (feld) for (let k = K; k < N * K; k++) {
      const v = p[k], a = alt[k], n = this.seite[k]; let tief = ABSTAND - feld.abstand(v, weg);
      this.naehe[k] = Math.min(1, Math.max(0, 1 + (tief + 0.01) / 0.05)); // 1 = liegt an, 0 = weit weg
      if (tief < -0.06) { n.set(0, 0, 0); continue; }
      // Zeigt es plötzlich zur anderen Seite hinaus, ist der Punkt halb durch Hals oder Arm gerutscht: dorthin zurück, wo er herkam
      if (n.dot(weg) < -0.3 && tief > ABSTAND) { weg.copy(n); tief = 0.03; } else n.lerp(weg, 0.3).normalize();
      if (tief <= 0) continue;
      v.addScaledVector(weg, Math.min(tief, 0.03));
      // Reibung: auf der Jacke rutscht der Stoff kaum, und er federt nicht zurück
      r.subVectors(v, a); const hinaus = r.dot(weg); r.addScaledVector(weg, -hinaus).multiplyScalar(0.55); a.copy(v).sub(r);
    }
  }

  /** aus dem groben Tuch den sichtbaren Stoff machen: rund weiterführen und in Längsfalten legen */
  zeige(feld, wind, dt) {
    const o = this.netz.geometry.attributes.position, { p, l, m, o: re, v, weg, quer, laengs, dick } = this;
    this.wehen += dt * Math.min(3, wind.tempo * 0.35) * Math.min(1, wind.tempo / 7); // die Falten wandern nur im Wind
    const an = (ziel, i, t, j) => { // runde Kurve durch die Punkte einer Spalte (Catmull-Rom)
      const P = (k) => p[Math.min(N - 1, Math.max(0, k)) * K + j], t2 = t * t, t3 = t2 * t;
      return ziel.set(0, 0, 0).addScaledVector(P(i - 1), (-t3 + 2 * t2 - t) / 2).addScaledVector(P(i), (3 * t3 - 5 * t2 + 2) / 2).addScaledVector(P(i + 1), (-3 * t3 + 4 * t2 + t) / 2).addScaledVector(P(i + 2), (t3 - t2) / 2);
    };
    for (let i = 0; i < REIHEN; i++) {
      const u = i / FEIN, a = Math.min(N - 2, Math.floor(u)), t = u - a, w = u / (N - 1);
      an(l, a, t, 0); an(m, a, t, 1); an(re, a, t, 2);
      quer.subVectors(re, l).multiplyScalar(0.5); laengs.subVectors(p[(a + 1) * K + 1], p[a * K + 1]); dick.crossVectors(laengs, quer).normalize();
      // unten = 0 am Kragen (steckt flach darunter), 1 ab der fünften Reihe
      l.add(re).multiplyScalar(0.5).sub(m); // so stark ist der Stoff quer gewölbt
      const d = feld ? feld.abstand(m, weg) : 1, nah = Math.min(1, Math.max(0, 1 - (d - 0.02) / 0.08)), unten = Math.min(1, i / 5), falte = FALTEN * (1 - 0.3 * w) * (1 - 0.3 * nah) * unten, heben = nah * dick.dot(weg) * falte * 0.7;
      for (let j = 0; j < SPALTEN; j++) {
        const q = (j / (SPALTEN - 1)) * 2 - 1, f = Math.sin(q * 5.2 + u * 0.35 + Math.sin(this.wehen - u * 0.5) * 0.4) * falte + heben;
        v.copy(m).addScaledVector(quer, q).addScaledVector(l, q * q).addScaledVector(dick, f);
        if (i && nah > 0) { const tief = 0.006 - 0.012 * (1 - unten) - feld.abstand(v, weg); if (tief > 0) v.addScaledVector(weg, tief); }
        o.setXYZ(i * SPALTEN + j, v.x, v.y, v.z);
      }
    }
    o.needsUpdate = true;
    this.netz.geometry.computeVertexNormals();
  }
}
