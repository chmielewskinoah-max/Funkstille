// Ansicht „Mara ansehen“: ruhiges Studio, in dem man Mara drehen, heranholen und umziehen kann.
//   ein Finger ziehen = drehen,  zwei Finger = näher / weiter und verschieben,  Mausrad = näher / weiter
import * as THREE from '../../lib/three.module.js';
import { TEXTE } from '../../texte.js';
import { KLEIDUNG } from '../figur/kleidung.js';
import { uStudio } from '../figur/stoffe.js';
import { U } from '../welt/atmosphaere.js';

const HINTERGRUND = 0x23282d;
const NAH = 0.55, WEIT = 6;                       // Abstand der Kamera in Metern
const GANZ = { hoehe: 0.79, abstand: 5.3 }, GESICHT = { hoehe: 1.625, abstand: 1.05 };
const SCHUHHOEHE = 0.45;
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
const el = (name, klasse, text) => { const e = document.createElement(name); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };

export class Betrachter {
  constructor(bild, fenster, mara, { beiOeffnen, beiSchliessen }) {
    this.bild = bild; this.fenster = fenster; this.mara = mara; this.offen = false; this.beschaeftigt = false;
    this.beiOeffnen = beiOeffnen; this.beiSchliessen = beiSchliessen;
    this.kamera = new THREE.PerspectiveCamera(24, 1, 0.05, 30);
    this.ist = { dreh: 0.35, hoch: 0.04, ...GANZ }; this.soll = { ...this.ist };
    this.wind = { staerke: 0, tempo: 0.6, richtung: new THREE.Vector3(0.5, 0, -0.86) };
    this.zustand = { modus: 'geht', tempo: 0, blick: 0, wind: this.wind, boden: () => 0, schauAuf: null };
    this.baueSzene(); this.baueKnoepfe(); this.baueBedienung();
  }

  baueSzene() {
    const s = this.szene = new THREE.Scene(); s.background = new THREE.Color(HINTERGRUND);
    const haupt = this.haupt = new THREE.DirectionalLight(0xffe6cf, 2.4); haupt.position.set(1.15, 2.25, 2.7); haupt.target.position.set(0, 0.85, 0);
    haupt.castShadow = true; haupt.shadow.mapSize.set(2048, 2048); haupt.shadow.bias = -0.0004; haupt.shadow.normalBias = 0.004; haupt.shadow.radius = 3; haupt.shadow.autoUpdate = false; this.nummer = 0;
    Object.assign(haupt.shadow.camera, { left: -1, right: 1, top: 1.1, bottom: -1.1, near: 0.5, far: 7 });
    const fuell = new THREE.DirectionalLight(0xd6dce8, 0.6); fuell.position.set(-2.2, 1.9, 1.0);
    const kante = new THREE.DirectionalLight(0xe8e4e0, 1.5); kante.position.set(-0.8, 2.5, -2.5);
    // runder Boden, der weich im Dunkeln verschwindet
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), v = x.createRadialGradient(64, 64, 6, 64, 64, 64);
    v.addColorStop(0, '#fff'); v.addColorStop(0.35, '#999'); v.addColorStop(1, '#000'); x.fillStyle = v; x.fillRect(0, 0, 128, 128);
    const boden = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x59636c, alphaMap: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    boden.receiveShadow = true;
    s.add(new THREE.HemisphereLight(0xc4c0bc, 0x6a564a, 1.2), haupt, haupt.target, fuell, kante, boden);
  }

  baueKnoepfe() {
    const knopf = (text, f, eltern, klasse = '') => { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', f); eltern.append(b); return b; };
    this.flaeche = el('div', 'ziehen');
    const leiste = el('div', 'leiste'), kleider = el('div', 'wahl'), sicht = el('div', 'wahl');
    this.kleider = Object.fromEntries(Object.keys(KLEIDUNG).map((k) => [k, knopf(KLEIDUNG[k].name, () => this.zieheAn(k), kleider)]));
    knopf(TEXTE.maraGanz, () => Object.assign(this.soll, GANZ, { hoch: 0.04 }), sicht);
    knopf(TEXTE.maraGesicht, () => Object.assign(this.soll, GESICHT, { hoch: 0.02 }), sicht);
    leiste.append(kleider, sicht, el('p', '', TEXTE.maraBedienung));
    this.fenster.append(this.flaeche, leiste);
    this.zu = knopf(TEXTE.maraZu, () => this.schliesse(), this.fenster, 'zurueck haupt');
  }

  baueBedienung() {
    const finger = new Map(), F = this.flaeche, S = this.soll;
    const weite = () => { const [a, b] = [...finger.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), y: (a.y + b.y) / 2 }; };
    const zoome = (faktor) => { S.abstand = klemme(S.abstand * faktor, NAH, WEIT); };
    F.addEventListener('pointerdown', (e) => { F.setPointerCapture(e.pointerId); finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    F.addEventListener('pointermove', (e) => {
      const f = finger.get(e.pointerId); if (!f) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y;
      if (finger.size === 1) { S.dreh -= dx * 0.008; S.hoch = klemme(S.hoch + dy * 0.004, -0.35, 1.1); f.x = e.clientX; f.y = e.clientY; return; }
      const vorher = weite(); f.x = e.clientX; f.y = e.clientY; const nachher = weite();
      zoome(vorher.d / Math.max(20, nachher.d)); S.hoehe = klemme(S.hoehe + (nachher.y - vorher.y) * S.abstand * 0.0008, 0.05, 1.75);
    });
    for (const n of ['pointerup', 'pointercancel']) F.addEventListener(n, (e) => finger.delete(e.pointerId));
    F.addEventListener('wheel', (e) => { e.preventDefault(); zoome(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }

  async zieheAn(name) {
    if (this.beschaeftigt) return;
    this.beschaeftigt = true; this.fenster.classList.add('laedt');
    try { await this.mara.zieheAn(name); } catch (e) { console.error(e); }
    for (const k in this.kleider) this.kleider[k].setAttribute('aria-pressed', String(k === this.mara.kleid));
    this.beschaeftigt = false; this.nummer = 1; this.fenster.classList.remove('laedt'); // Schatten passend zur neuen Kleidung
  }

  oeffne() {
    if (this.offen) return;
    this.offen = true; this.fenster.hidden = false; this.vorher = { kleid: this.mara.kleid, eltern: this.mara.objekt.parent, werte: ['uFigurStaub', 'uSicht', 'uSonnenKraft', 'uFigurSonne'].map((k) => [k, U[k].value]), farbe: U.uSonnenFarbe.value.clone(), hell: this.bild.toneMappingExposure };
    this.szene.add(this.mara.objekt, this.mara.schal); this.mara.objekt.position.set(0, 0, 0); this.mara.objekt.rotation.y = 0; this.mara.neuAnfang();
    Object.assign(this.soll, GANZ, { dreh: 0.35, hoch: 0.04 }); Object.assign(this.ist, this.soll, { dreh: 0.9, abstand: 6 });
    this.licht(true); this.nummer = 1; this.beiOeffnen?.(); this.zieheAn(this.mara.kleid);
  }

  async schliesse() {
    if (!this.offen || this.beschaeftigt) return;
    if (this.mara.kleid !== this.vorher.kleid) await this.zieheAn(this.vorher.kleid);
    this.offen = false; this.fenster.hidden = true;
    this.mara.teil('teile_schuhe').visible = true; // von Nahem ausgeblendet, im Spiel wieder da
    this.vorher.eltern.add(this.mara.objekt, this.mara.schal); this.licht(false); this.beiSchliessen?.();
  }

  licht(studio) {
    uStudio.value = studio ? 1 : 0;
    if (studio) { U.uFigurStaub.value = 0; U.uSicht.value = 1e6; U.uSonnenKraft.value = 0; U.uFigurSonne.value = 1; U.uSonnenFarbe.value.setScalar(0); this.bild.toneMappingExposure = 1; return; }
    for (const [k, w] of this.vorher.werte) U[k].value = w;
    U.uSonnenFarbe.value.copy(this.vorher.farbe); this.bild.toneMappingExposure = this.vorher.hell;
  }

  format(b, h) { this.kamera.aspect = b / h; this.kamera.updateProjectionMatrix(); }

  aktualisiere(dt) {
    const { ist, soll, kamera } = this, w = 1 - Math.exp(-dt * 7);
    for (const k in ist) ist[k] += (soll[k] - ist[k]) * w;
    // im Hochformat weiter weg, damit alles ins Bild passt
    const d = ist.abstand * Math.max(1, 0.62 / kamera.aspect), c = Math.cos(ist.hoch);
    kamera.position.set(Math.sin(ist.dreh) * c * d, Math.max(0.06, ist.hoehe + Math.sin(ist.hoch) * d), Math.cos(ist.dreh) * c * d + 0.03);
    kamera.lookAt(0, ist.hoehe, 0.03);
    this.zustand.schauAuf = kamera.position;
    this.mara.aktualisiere(dt, this.zustand);
  }

  zeichne() {
    // Von Nahem: Schuhe und Steigeisen sind nicht im Bild, also gar nicht erst berechnen
    const schuhe = this.beschaeftigt ? null : this.mara.teil('teile_schuhe');
    const k = this.kamera.position, unten = Math.min(1.5, this.ist.hoch + 0.25); // Blickwinkel am unteren Bildrand
    if (schuhe) schuhe.visible = k.y - Math.tan(unten) * (Math.hypot(k.x, k.z) + 0.2) < SCHUHHOEHE;
    // Mara bewegt sich hier kaum: den Schatten nur in jedem zweiten Bild neu berechnen
    this.haupt.shadow.needsUpdate = (this.nummer = (this.nummer + 1) % 2) === 0;
    this.bild.render(this.szene, this.kamera);
  }
}
