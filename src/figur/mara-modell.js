// Maras Aussehen und Bewegung. Hier steckt NUR Grafik, keine Spielregeln.
//
// Später gegen ein richtiges 3D-Modell tauschen: eine neue Datei schreiben, die dasselbe liefert:
//   objekt                       wird in die Szene gelegt (Füße bei 0,0,0, Blick nach +Z)
//   schal                        Zusatzteil, das frei in der Welt hängt
//   aktualisiere(dt, zustand)    bewegt die Figur
//   neuAnfang()                  nach einem Neustart
//   beiSchritt = (x, z, blick)   wird bei jedem Fußaufsatz aufgerufen
import * as THREE from '../../lib/three.module.js';
import { mitAtmosphaere } from '../welt/atmosphaere.js';
import { mische, weich } from '../welt/rauschen.js';

// ---------- Farben ----------
const FARBEN = {
  jacke: 0x8a5f2c, jackeDunkel: 0x4a3420, hose: 0x2c333b, stiefel: 0x1c1d20, handschuh: 0x1d2126,
  haut: 0xc99a7d, haar: 0x33231b, rucksack: 0x33454b, riemen: 0x1a1f22, matte: 0x6a7168,
  schal: 0x8c2a22, seil: 0xc9b48a, metall: 0x9aa3ab, brille: 0x1b2530,
};
// ---------- Maße in Metern ----------
const HUEFTE = 0.90, OBERSCHENKEL = 0.43, SCHIENBEIN = 0.42, HUEFTBREITE = 0.095;
const KNOECHEL = 0.068; // Höhe über dem Schnee; der Stiefel sinkt gut 2 cm ein

const mat = (farbe, rau = 1, staub = 0.75) =>
  mitAtmosphaere(rau < 1 ? new THREE.MeshStandardMaterial({ color: farbe, roughness: rau }) : new THREE.MeshLambertMaterial({ color: farbe }), { art: 'figur', staub });

function teil(geo, material, eltern, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  eltern.add(m);
  return m;
}
const gruppe = (eltern, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); eltern.add(g); return g;
};
/** Gesteppte Daunenröhre: Radien von unten nach oben, dazwischen kleine Wülste */
function daune(radien, laenge, wuelste, dick = 0.009) {
  const pkt = [new THREE.Vector2(0.001, 0)], n = wuelste * 6;
  for (let i = 0; i <= n; i++) {
    const t = i / n, f = t * (radien.length - 1), k = Math.min(radien.length - 2, Math.floor(f));
    const r = mische(radien[k], radien[k + 1], weich(0, 1, f - k));
    pkt.push(new THREE.Vector2(r + dick * (Math.abs(Math.sin(t * wuelste * Math.PI)) ** 0.6 - 0.6), t * laenge));
  }
  pkt.push(new THREE.Vector2(0.001, laenge));
  return new THREE.LatheGeometry(pkt, 18);
}
const roehre = (oben, unten, l) => new THREE.CylinderGeometry(oben, unten, l, 12).translate(0, -l / 2, 0);
const kugel = (r) => new THREE.SphereGeometry(r, 14, 10);
/** Quader mit runden Kanten */
function kissen(b, h, t, r) {
  const f = new THREE.Shape(), x = b / 2 - r, y = h / 2 - r;
  f.absarc(x, y, r, 0, Math.PI / 2); f.absarc(-x, y, r, Math.PI / 2, Math.PI);
  f.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); f.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const k = r * 0.6;
  return new THREE.ExtrudeGeometry(f, { depth: t - 2 * k, bevelEnabled: true, bevelThickness: k, bevelSize: k * 0.5, bevelOffset: -k * 0.5, bevelSegments: 3, curveSegments: 5 })
    .translate(0, 0, -t / 2 + k);
}

function eispickel(M) {
  const g = new THREE.Group();
  teil(new THREE.CylinderGeometry(0.011, 0.013, 0.5, 8), M.riemen, g);
  teil(new THREE.CylinderGeometry(0.017, 0.017, 0.16, 8), M.schal, g, 0, -0.17);
  const kopf = teil(new THREE.ConeGeometry(0.014, 0.2, 6), M.metall, g, 0, 0.235, 0.09);
  kopf.rotation.x = Math.PI / 2 + 0.28;
  teil(new THREE.BoxGeometry(0.035, 0.018, 0.08), M.metall, g, 0, 0.255, -0.045);
  return g;
}

/** Fasst alle Teile zwischen zwei Gelenken zu einem Netz zusammen. "einzeln" = Materialien, die eigene Netze bleiben. */
function verschmelze(objekt, gelenke, einzeln) {
  objekt.updateMatrixWorld(true);
  const stapel = new Map(), netze = [];
  objekt.traverse((o) => { if (o.isMesh) netze.push(o); });
  for (const m of netze) {
    let g = m.parent; while (!gelenke.has(g)) g = g.parent;
    const material = einzeln.has(m.material) ? m.material : null;
    const s = stapel.get(g) ?? stapel.set(g, new Map()).get(g);
    (s.get(material) ?? s.set(material, []).get(material)).push(m);
  }
  const gemeinsam = mitAtmosphaere(new THREE.MeshLambertMaterial({ vertexColors: true }), { art: 'figur', staub: 0.75 });
  const v = new THREE.Vector3(), zu = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const [g, s] of stapel) for (const [material, teile] of s) {
    const ort = [], norm = [], farbe = [], index = [];
    for (const m of teile) {
      const { position: p, normal: n } = m.geometry.attributes, start = ort.length / 3, f = m.material.color;
      zu.copy(g.matrixWorld).invert().multiply(m.matrixWorld); nm.getNormalMatrix(zu);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(zu); ort.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); norm.push(v.x, v.y, v.z);
        farbe.push(f.r, f.g, f.b);
      }
      const ix = m.geometry.index;
      for (let i = 0; i < (ix ? ix.count : p.count); i++) index.push(start + (ix ? ix.getX(i) : i));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    if (!material) geo.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3));
    geo.setIndex(index);
    teil(geo, material ?? gemeinsam, g);
  }
  for (const m of netze) { m.geometry.dispose(); m.removeFromParent(); }
}

export function erstelleMara() {
  const M = {};
  for (const k in FARBEN) M[k] = mat(FARBEN[k]);
  M.metall = mat(FARBEN.metall, 0.35, 0.3);
  M.brille = mat(FARBEN.brille, 0.15, 0.2);
  M.haut = mat(FARBEN.haut, 0.7, 0);

  const objekt = new THREE.Group();
  objekt.name = 'mara';
  const kippen = gruppe(objekt, 0, HUEFTE);     // dreht den ganzen Körper (Absturz)
  const becken = gruppe(kippen);
  const rumpf = gruppe(becken, 0, 0.03);

  // --- Rumpf: gesteppte Jacke ---
  teil(daune([0.158, 0.170, 0.160, 0.172, 0.190, 0.172, 0.085], 0.56, 6), M.jacke, rumpf, 0, -0.10).scale.z = 0.76;
  teil(kugel(0.15), M.hose, becken, 0, -0.04).scale.set(1, 0.8, 0.78);
  const gurt = teil(new THREE.TorusGeometry(0.155, 0.014, 6, 24), M.riemen, rumpf, 0, -0.05); // Klettergurt
  gurt.rotation.x = Math.PI / 2; gurt.scale.y = 0.78;
  for (const s of [1, -1]) {
    const r = teil(new THREE.TorusGeometry(0.17, 0.016, 6, 16, Math.PI), M.riemen, rumpf, s * 0.105, 0.27, 0.005);
    r.rotation.set(0, -Math.PI / 2, 0.15); r.scale.z = 1.3;
  }

  // --- Kopf mit Kapuze ---
  const hals = gruppe(rumpf, 0, 0.45, 0.01);
  teil(roehre(0.055, 0.06, 0.09), M.haut, hals, 0, 0.05);
  const kopf = gruppe(hals, 0, 0.115, 0.015);
  teil(kugel(0.092), M.haut, kopf, 0, 0, 0.018).scale.set(0.88, 1.12, 1);
  // Kapuze: Kugel, die vorn offen ist, hinten etwas spitz zuläuft
  const kapuzenForm = new THREE.SphereGeometry(0.132, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.60).rotateX(-Math.PI / 2);
  const kp = kapuzenForm.attributes.position;
  for (let i = 0; i < kp.count; i++) {
    const h = Math.max(0, -kp.getZ(i) / 0.132);
    kp.setXYZ(i, kp.getX(i) * (0.93 - 0.05 * h), kp.getY(i) * 1.12 + h * h * 0.018, kp.getZ(i) * (1 + 0.22 * h));
  }
  kapuzenForm.computeVertexNormals();
  M.kapuze = mitAtmosphaere(new THREE.MeshLambertMaterial({ color: FARBEN.jacke, side: THREE.DoubleSide }), { art: 'figur', staub: 0.75 });
  const kapuze = teil(kapuzenForm, M.kapuze, kopf, 0, 0.012, 0.012);
  kapuze.rotation.x = 0.06;
  const rand = teil(new THREE.TorusGeometry(0.120, 0.016, 8, 28), M.jackeDunkel, kapuze, 0, 0, 0.040);
  rand.scale.set(0.95, 1.14, 1.2);
  teil(new THREE.CylinderGeometry(0.10, 0.125, 0.09, 18, 1, true), M.jacke, hals, 0, 0.028, -0.004).scale.z = 0.9; // Kragen
  // Skibrille, darunter der Schal über Mund und Nase
  teil(kissen(0.150, 0.064, 0.05, 0.028), M.riemen, kopf, 0, 0.020, 0.088);
  teil(kissen(0.134, 0.050, 0.05, 0.022), M.brille, kopf, 0, 0.020, 0.094);
  teil(kugel(0.085), M.schal, kopf, 0, -0.062, 0.034).scale.set(0.92, 0.74, 0.92);
  teil(kugel(0.05), M.haar, kopf, 0.02, 0.080, 0.070).scale.set(1.5, 0.4, 0.6);
  const wickel = teil(new THREE.TorusGeometry(0.092, 0.034, 8, 22), M.schal, hals, 0, 0.040, 0.022);
  wickel.rotation.x = Math.PI / 2 - 0.12; wickel.scale.z = 1.2;

  // --- Rucksack ---
  const sack = gruppe(rumpf, 0, 0.18, -0.215);
  teil(kissen(0.31, 0.46, 0.19, 0.06), M.rucksack, sack);
  teil(kissen(0.29, 0.13, 0.215, 0.05), M.rucksack, sack, 0, 0.235, 0.008).rotation.x = -0.1;
  teil(kissen(0.20, 0.20, 0.07, 0.035), M.rucksack, sack, 0, -0.06, -0.115);
  const matte = teil(new THREE.CylinderGeometry(0.062, 0.062, 0.42, 14), M.matte, sack, 0, -0.285, -0.01);
  matte.rotation.z = Math.PI / 2;
  for (const s of [1, -1]) {
    teil(new THREE.TorusGeometry(0.065, 0.008, 5, 14), M.riemen, sack, s * 0.12, -0.285, -0.01).rotation.y = Math.PI / 2;
    teil(new THREE.BoxGeometry(0.022, 0.5, 0.012), M.riemen, sack, s * 0.085, 0.02, -0.103);
  }
  const seil = gruppe(sack, 0, 0.315, 0);
  for (let i = 0; i < 4; i++) {
    const r = teil(new THREE.TorusGeometry(0.095 + (i % 2) * 0.012, 0.012, 6, 20), M.seil, seil, 0, i * 0.017, 0);
    r.rotation.x = Math.PI / 2 + (i - 1.5) * 0.05; r.scale.y = 0.72;
  }
  const pickelAmRucksack = gruppe(sack);
  for (const s of [1, -1]) {
    const p = eispickel(M); p.position.set(s * 0.172, 0.04, -0.06); p.rotation.set(0.08, s * 0.5, s * -0.1);
    pickelAmRucksack.add(p);
  }

  // --- Arme ---
  const arme = [1, -1].map((s) => {
    const schulter = gruppe(rumpf, s * 0.178, 0.36, 0);
    teil(kugel(0.066), M.jacke, schulter);
    const ober = teil(daune([0.055, 0.062, 0.066], 0.27, 3, 0.007), M.jacke, schulter); ober.rotation.x = Math.PI;
    const ellbogen = gruppe(schulter, 0, -0.265);
    teil(kugel(0.052), M.jacke, ellbogen);
    const unter = teil(daune([0.055, 0.056, 0.044], 0.235, 3, 0.007), M.jacke, ellbogen); unter.rotation.x = Math.PI;
    const hand = gruppe(ellbogen, 0, -0.25);
    teil(roehre(0.046, 0.040, 0.07), M.handschuh, hand, 0, 0.035);
    teil(kugel(0.047), M.handschuh, hand, 0, -0.045, 0.006).scale.set(0.72, 1.25, 1);
    teil(kugel(0.02), M.handschuh, hand, s * -0.02, -0.03, 0.045).scale.set(0.9, 1.6, 0.9);
    return { s, schulter, ellbogen, hand };
  });

  // --- Beine ---
  const beine = [1, -1].map((s) => {
    const huefte = gruppe(becken, s * HUEFTBREITE, -0.02);
    teil(kugel(0.094), M.hose, huefte);
    teil(roehre(0.094, 0.074, OBERSCHENKEL), M.hose, huefte);
    const knie = gruppe(huefte, 0, -OBERSCHENKEL);
    teil(kugel(0.075), M.hose, knie);
    teil(roehre(0.074, 0.076, SCHIENBEIN * 0.72), M.hose, knie);
    teil(roehre(0.064, 0.062, 0.18), M.stiefel, knie, 0, -SCHIENBEIN * 0.60);
    const fuss = gruppe(knie, 0, -SCHIENBEIN);
    teil(kissen(0.104, 0.245, 0.112, 0.048), M.stiefel, fuss, 0, -0.030, 0.042).rotation.x = Math.PI / 2;
    teil(new THREE.BoxGeometry(0.088, 0.014, 0.21), M.riemen, fuss, 0, -0.087, 0.042); // Steigeisen
    return { s, huefte, knie, fuss, versatz: s > 0 ? 0 : 0.5, imSchnee: true };
  });

  // Alles, was sich nicht gegeneinander bewegt, wird ein Stück: spart dem iPad viel Arbeit
  verschmelze(objekt, new Set([becken, rumpf, hals, pickelAmRucksack, ...arme.flatMap((a) => [a.schulter, a.ellbogen, a.hand]), ...beine.flatMap((b) => [b.huefte, b.knie, b.fuss])]),
    new Set([M.metall, M.brille, M.kapuze]));

  const schal = new Schal(M.schal);
  const anker = gruppe(hals, 0.045, 0.01, -0.085);

  // ---------- Bewegung ----------
  let phase = 0, gehen = 0, zeit = 0, falle = 0;
  const DAUER = 0.6; // Anteil des Schritts, in dem der Fuß am Boden steht
  const ort = new THREE.Vector3();

  const figur = {
    objekt, schal: schal.netz, beiSchritt: null,
    hand: { links: arme[0].hand, rechts: arme[1].hand }, pickelAmRucksack, // für die Kletterstelle

    neuAnfang() { falle = 0; gehen = 0; objekt.updateWorldMatrix(true, true); schal.legen(anker.getWorldPosition(ort)); },

    /** z = { modus, tempo, blick, wind, boden(x, z) } */
    aktualisiere(dt, z) {
      zeit += dt;
      const faellt = z.modus === 'faellt';
      gehen += ((faellt ? 0 : Math.min(1, z.tempo / 0.7)) - gehen) * (1 - Math.exp(-dt * 9));
      falle += ((faellt ? 1 : 0) - falle) * (1 - Math.exp(-dt * 7));
      const zyklus = 0.80 + 0.31 * z.tempo;           // Länge eines Doppelschritts in Metern
      phase = (phase + z.tempo * dt / zyklus) % 1;

      const kraft = z.wind.staerke, zittern = Math.sin(zeit * 17) * 0.004 * kraft;
      const sx = Math.sin(z.blick), sz = Math.cos(z.blick), px = objekt.position.x, py = objekt.position.y, pz = objekt.position.z;
      // Wind von vorn / von der Seite, aus Maras Sicht
      const wVorn = -(z.wind.richtung.x * sx + z.wind.richtung.z * sz) * kraft;
      const wSeite = (z.wind.richtung.x * sz - z.wind.richtung.z * sx) * kraft;

      // Rumpf
      const schwung = Math.sin(phase * Math.PI * 2);
      kippen.position.y = HUEFTE - 0.035 - 0.055 * gehen + Math.cos(phase * Math.PI * 4) * 0.016 * gehen + Math.sin(zeit * 1.7) * 0.003;
      kippen.rotation.set(falle * -1.0, 0, falle * 0.5 * Math.sin(zeit * 5));
      becken.position.x = Math.cos(phase * Math.PI * 2) * -0.022 * gehen;
      becken.rotation.set(0, schwung * -0.10 * gehen, Math.cos(phase * Math.PI * 2) * 0.03 * gehen);
      rumpf.rotation.set(0.10 + 0.13 * gehen + 0.22 * Math.max(0, wVorn) + Math.sin(zeit * 1.7) * 0.012,
        schwung * 0.17 * gehen, wSeite * 0.16 + zittern);
      hals.rotation.set(-0.05 - 0.08 * gehen + 0.10 * kraft, schwung * -0.08 * gehen + Math.sin(zeit * 0.43) * 0.16 * (1 - gehen), 0);

      // Beine: der Fuß folgt einer Bahn, Knie und Hüfte werden dazu ausgerechnet
      const halb = DAUER * zyklus / 2;
      for (const b of beine) {
        const p = (phase + b.versatz) % 1;
        const steht = p < DAUER;
        let vor, hoch = 0, neigung = 0;
        if (steht) vor = halb * (1 - 2 * p / DAUER);
        else {
          const t = (p - DAUER) / (1 - DAUER);
          vor = mische(-halb, halb, weich(0, 1, t));
          hoch = Math.sin(t * Math.PI) ** 0.8 * 0.17;
          neigung = Math.sin(t * Math.PI * 2) * 0.55;
        }
        vor = vor * gehen + (1 - gehen) * b.s * 0.05; hoch *= gehen; neigung *= gehen;
        if (steht && !b.imSchnee && gehen > 0.3 && figur.beiSchritt) {
          const v = vor + 0.04; // Mitte der Sohle liegt etwas vor dem Knöchel
          figur.beiSchritt(px + sx * v + sz * b.s * HUEFTBREITE, pz + sz * v - sx * b.s * HUEFTBREITE, z.blick);
        }
        b.imSchnee = steht;
        // Fuß an den Boden unter ihm anpassen
        const boden = faellt ? 0 : Math.max(-0.22, Math.min(0.22, z.boden(px + sx * vor + sz * b.s * 0.1, pz + sz * vor - sx * b.s * 0.1) - py));
        if (faellt) { vor = Math.sin(zeit * 11 + b.versatz * 9) * 0.28; hoch = 0.18 + 0.1 * Math.cos(zeit * 11 + b.versatz * 9); }
        const dy = kippen.position.y - 0.02 - KNOECHEL - hoch - boden, dz = vor;
        const A = OBERSCHENKEL, B = SCHIENBEIN, d = Math.min(A + B - 0.003, Math.max(0.3, Math.hypot(dy, dz)));
        const richtung = Math.atan2(-dz, dy);
        const oben = Math.acos((A * A + d * d - B * B) / (2 * A * d));
        const knie = Math.PI - Math.acos((A * A + B * B - d * d) / (2 * A * B));
        b.huefte.rotation.set(richtung - oben, 0, b.s * 0.02);
        b.knie.rotation.x = knie;
        b.fuss.rotation.x = -(richtung - oben + knie) + neigung;
      }

      // Arme: schwingen beim Gehen, eng am Körper bei Kälte, rudern beim Absturz
      for (const a of arme) {
        const schw = Math.sin(phase * Math.PI * 2) * a.s;
        const fx = Math.sin(zeit * 13 + a.s) * 0.7 - 2.1;
        a.schulter.rotation.set(
          mische(-0.10 + schw * 0.42 * gehen, fx, falle), 0,
          mische(a.s * (0.17 + 0.03 * Math.sin(zeit * 1.7)), a.s * 0.9, falle));
        a.ellbogen.rotation.x = mische(-0.42 - 0.28 * gehen - Math.max(0, -schw) * 0.25 * gehen, -0.5, falle);
        a.ellbogen.rotation.z = a.s * -0.22;
      }

      objekt.updateWorldMatrix(true, true);
      schal.aktualisiere(dt, anker.getWorldPosition(ort), z.wind, zeit);
    },
  };
  return figur;
}

/** Ein loses Schalende, das im Wind weht (einfache Seil-Simulation) */
class Schal {
  constructor(material) {
    this.n = 15; this.glied = 0.062; this.breite = 0.062;
    this.p = Array.from({ length: this.n }, () => new THREE.Vector3());
    this.alt = this.p.map((v) => v.clone());
    const geo = new THREE.BufferGeometry(), index = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < this.n - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setIndex(index);
    const m = mitAtmosphaere(new THREE.MeshLambertMaterial({ color: material.color, side: THREE.DoubleSide }), { art: 'figur', staub: 0.25 });
    this.netz = new THREE.Mesh(geo, m);
    this.netz.castShadow = true; this.netz.frustumCulled = false; this.netz.name = 'schal';
    this.quer = new THREE.Vector3(); this.r = new THREE.Vector3(); this.rest = 0;
  }

  legen(anker) {
    this.p.forEach((v, i) => { v.copy(anker); v.y -= i * this.glied; this.alt[i].copy(v); });
  }

  aktualisiere(dt, anker, wind, zeit) {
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
    }
    const o = this.netz.geometry.attributes.position;
    for (let i = 0; i < this.n; i++) {
      this.r.subVectors(this.p[Math.min(this.n - 1, i + 1)], this.p[Math.max(0, i - 1)]).normalize();
      // Breite steht senkrecht zum Verlauf und dreht sich beim Flattern etwas
      const dreh = Math.sin(zeit * 7 - i * 0.7) * 0.45;
      this.quer.set(-this.r.y * this.r.x + this.r.z * dreh, 1 - this.r.y * this.r.y + 0.02, -this.r.y * this.r.z - this.r.x * dreh).normalize();
      const b = this.breite * (0.75 + 0.25 * i / this.n), v = this.p[i];
      o.setXYZ(i * 2, v.x - this.quer.x * b, v.y - this.quer.y * b, v.z - this.quer.z * b);
      o.setXYZ(i * 2 + 1, v.x + this.quer.x * b, v.y + this.quer.y * b, v.z + this.quer.z * b);
    }
    o.needsUpdate = true;
    this.netz.geometry.computeVertexNormals();
  }
}
