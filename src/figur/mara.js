// Maras Aussehen: lädt die 3D-Dateien aus dem Ordner "figur", zieht sie an und bewegt sie. Keine Spielregeln.
//
// const mara = await ladeMara('berg');
//   objekt                       wird in die Szene gelegt (Füße bei 0,0,0, Blick nach +Z)
//   schal                        hängt frei in der Welt
//   zieheAn(name)                andere Kleidung (Namen stehen in kleidung.js), lädt sie beim ersten Mal
//   aktualisiere(dt, zustand)    bewegt die Figur
//   neuAnfang()                  nach einem Neustart
//   beiSchritt = (x, z, blick)   wird bei jedem Fußaufsatz aufgerufen
//   beiAtem = (ein, puste)       bei jedem Ein- (true) und Ausatmen, puste = wie außer Atem sie ist (0..1)
import * as THREE from '../../lib/three.module.js';
import { GLTFLoader } from '../../lib/GLTFLoader.js';
import { KLEIDUNG } from './kleidung.js';
import * as stoffe from './stoffe.js';
import { GRAFIK_MARA as G, mischeStraehnen, zeigeAnteil } from '../grafik.js';
import { Schal } from './schal.js';
import { Koerperfeld } from './koerperfeld.js';
import { Bewegung } from './bewegung.js';

const ORDNER = 'figur/';
const lader = new GLTFLoader();
const SCHAL_ORT = [0.1320, 1.5175, 0.0560]; // hier kommt der Schal unter dem Kragen heraus (linke Schulter)
const KRAGEN = [-0.0143, -0.0198, 0.0542]; // in diese Richtung läuft der Kragen dort: so breit liegt der Schal darunter
const ohneZahl = (name) => name.replace(/_\d+$/, '');
const HAARE = { offen: ['haar', 'straehnen'], muetze: [] };
const WIRFT_SCHATTEN = /^(haut|koerper|kleid_|haar$|teile_schuhe|teile_pickel|teile_hand)/;

/** Welches Material zu welchem Teil der 3D-Datei gehört */
function material(name) {
  const F = stoffe.FARBTON;
  if (name === 'haut' || name === 'koerper') return stoffe.haut(ORDNER, name);
  if (name.startsWith('auge')) return stoffe.auge(ORDNER);
  if (name === 'zaehne') return stoffe.zaehne();
  if (name === 'wimpern') return stoffe.wimpern(ORDNER);
  if (name === 'fell') return stoffe.haar(ORDNER, 'haar.webp', { ton: F.fell, hell: F.fellHell, glanz: F.fellGlanz, staub: 0.9, lose: 0.010 });
  if (name === 'straehnen' || name === 'haar_berg') return stoffe.haar(ORDNER, 'haar.webp', { lose: 0.040 });
  if (name === 'haar') return stoffe.haar(ORDNER, 'haar.webp');
  if (name === 'glas') return stoffe.glas();
  if (name === 'kleid_berg') return stoffe.stoff(ORDNER, { bild: 'berg', seiten: THREE.DoubleSide });
  if (name === 'kleid_pack') return stoffe.stoff(ORDNER, { bild: 'pack', seiten: THREE.DoubleSide });
  if (name.startsWith('kleid')) return stoffe.stoff(ORDNER, { bild: 'schlicht', rippen: name === 'kleid_top' ? 0.8 : 0, staub: 0.3, seiten: THREE.DoubleSide });
  return stoffe.teile();
}

export async function ladeMara(kleid) {
  const objekt = new THREE.Group(); objekt.name = 'mara';
  const netze = new Map(), geladen = new Map(), materialien = new Map();
  let skelett = null, an = null;

  let stufe = 2;
  /** Grafikstufe auf ein Teil anwenden */
  const stelleEin = (m) => {
    if (/^(fell|straehnen|haar)/.test(m.name)) { zeigeAnteil(m.geometry, (m.name === 'fell' ? G.pelz : G.haare)[stufe]); m.receiveShadow = G.haarSchatten[stufe]; }
    if (/^teile_(schuhe|pickel|hand)/.test(m.name)) m.castShadow = G.kleinteile[stufe];
  };
  const nimm = (datei) => {
    const liste = [];
    datei.scene.traverse((o) => { if (o.isMesh) liste.push(o); });
    if (!skelett) { skelett = liste.find((m) => m.isSkinnedMesh).skeleton; objekt.add(skelett.bones[0]); }
    for (const m of liste) {
      m.name = ohneZahl(m.name);
      const art = m.name.startsWith('auge') ? 'auge' : m.name.startsWith('teile') ? 'teile' : m.name;
      if (!materialien.has(art)) materialien.set(art, material(art === 'teile' ? 'teile' : m.name));
      m.material = materialien.get(art);
      if (art === 'teile' && !m.geometry.attributes.color) { // ein einfarbiges Teil: schwarz
        m.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 4).map((_, i) => (i % 4 === 3 ? 0.1 : 0.01)), 4));
      }
      m.bind(skelett, m.bindMatrix); // alle Teile hängen am selben Skelett
      m.frustumCulled = false; m.receiveShadow = true; m.castShadow = WIRFT_SCHATTEN.test(m.name);
      if (m.name.startsWith('auge') || m.name === 'zaehne') m.receiveShadow = false; // Schattenkanten auf Augapfel und Zähnen sehen unruhig aus
      if (m.name === 'wimpern') m.renderOrder = 2;
      if (/^(fell|straehnen|haar)/.test(m.name)) mischeStraehnen(m.geometry);
      stelleEin(m);
      if (/^(fell|straehnen|haar)/.test(m.name)) m.renderOrder = 1; // Haare zuletzt: was hinter Gesicht und Jacke liegt, wird nicht berechnet
      objekt.add(m);
    }
    return liste;
  };
  const lade = (datei) => lader.loadAsync(ORDNER + datei);

  const felder = new Map(), ladeFeld = async (n) => { if (KLEIDUNG[n].abstand) felder.set(n, await (await fetch(ORDNER + KLEIDUNG[n].abstand)).arrayBuffer()); };
  const [grund, erstes] = await Promise.all([lade('mara.glb'), lade(KLEIDUNG[kleid].datei), ladeFeld(kleid)]);
  for (const m of nimm(grund)) netze.set(m.name, m);
  geladen.set(kleid, nimm(erstes));
  const knochen = Object.fromEntries(skelett.bones.map((b) => [ohneZahl(b.name), b]));

  const schal = new Schal(), anker = new THREE.Object3D();
  knochen.brust.add(anker); objekt.updateWorldMatrix(true, true); knochen.brust.worldToLocal(anker.position.set(...SCHAL_ORT));
  anker.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...KRAGEN).normalize()).premultiply(knochen.brust.getWorldQuaternion(new THREE.Quaternion()).invert());
  const bewegung = new Bewegung(objekt, knochen, ['haut', 'wimpern', 'zaehne'].map((n) => netze.get(n)));

  let frisch = true;
  const figur = {
    objekt, schal: schal.netz, knochen, bewegung, feld: null, beiSchritt: null, beiAtem: null,
    hand: { links: knochen.handL, rechts: knochen.handR }, // für die Kletterstelle
    get kleid() { return an; },
    /** eins der 3D-Teile, zum Beispiel 'teile_pickel' */
    teil: (name) => geladen.get(an).find((m) => m.name === name) ?? netze.get(name),

    async zieheAn(name) {
      if (!geladen.has(name)) { const [d] = await Promise.all([lade(KLEIDUNG[name].datei), ladeFeld(name)]); geladen.set(name, nimm(d)); }
      await stoffe.bilderFertig();
      an = name;
      const k = KLEIDUNG[name];
      for (const [n, liste] of geladen) for (const m of liste) m.visible = n === name;
      for (const n of HAARE.offen) netze.get(n).visible = HAARE[k.haare].includes(n);
      netze.get('haut').castShadow = k.haare === 'offen'; // unter der Kapuze unnötig
      schal.netz.visible = k.schal;
      const daten = felder.get(name);
      figur.feld = daten ? new Koerperfeld(daten, knochen, (k) => skelett.boneInverses[skelett.bones.indexOf(k)]) : null;
    },

    /** 0 = Niedrig, 1 = Mittel, 2 = Hoch */
    grafik(neu) { stufe = neu; for (const m of [...netze.values(), ...[...geladen.values()].flat()]) stelleEin(m); },

    neuAnfang() {
      bewegung.neuAnfang(); frisch = true; // Schal erst im nächsten Bild hinlegen, wenn Mara wieder aufrecht steht
    },

    /** z = { modus, tempo, blick, wind, boden(x, z), schauAuf } */
    aktualisiere(dt, z) {
      bewegung.beiSchritt = figur.beiSchritt; bewegung.beiAtem = figur.beiAtem;
      bewegung.aktualisiere(dt, z);
      const { richtung: r, staerke } = z.wind, s = Math.sin(z.blick), c = Math.cos(z.blick);
      stoffe.uWehen.value.set((r.x * c - r.z * s) * (0.15 + staerke), (r.x * s + r.z * c) * (0.15 + staerke), bewegung.zeit);
      if (!schal.netz.visible) return;
      objekt.updateWorldMatrix(true, true);
      if (frisch && figur.feld) figur.feld.neu = true; // der Sprung an den Neustartpunkt ist keine Bewegung
      figur.feld?.aktualisiere();
      if (frisch) { frisch = false; schal.neuHinlegen(anker, z.wind, bewegung.zeit, figur.feld, z.blick); }
      schal.aktualisiere(dt, anker, z.wind, bewegung.zeit, figur.feld, z.blick);
    },
  };
  await figur.zieheAn(kleid);
  return figur;
}
