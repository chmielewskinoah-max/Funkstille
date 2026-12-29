// Einstellungsmenü. Baut sich selbst aus einstellungen.js – neue Werte dort erscheinen hier automatisch.
import { EINSTELLUNGEN } from '../../einstellungen.js';
import { TEXTE } from '../../texte.js';
import { werte, setze, zuruecksetzen, beiAenderung } from '../speicher.js';

const el = (name, klasse, text) => {
  const e = document.createElement(name);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  return e;
};

export class Menue {
  constructor(fenster, { beiOeffnen, beiSchliessen, beiNeubeginn, beiMara }) {
    this.fenster = fenster;
    this.offen = false;
    this.beiOeffnen = beiOeffnen; this.beiSchliessen = beiSchliessen;
    this.zeiger = {};

    const kopf = el('header');
    kopf.append(el('h2', '', TEXTE.menue));
    this.info = el('p', 'info');
    kopf.append(this.info);

    const liste = el('div', 'liste');
    const gruppen = new Map();
    for (const k in EINSTELLUNGEN) {
      const e = EINSTELLUNGEN[k];
      if (!gruppen.has(e.gruppe)) {
        const g = el('section'); g.append(el('h3', '', e.gruppe));
        gruppen.set(e.gruppe, g); liste.append(g);
      }
      gruppen.get(e.gruppe).append(this.zeile(k, e));
    }

    const fuss = el('footer');
    const knopf = (text, f, klasse = '') => { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', () => f(b)); fuss.append(b); return b; };
    knopf(TEXTE.weiter, () => this.schliesse(), 'haupt');
    knopf(TEXTE.vomAnfang, () => { this.schliesse(); beiNeubeginn(); });
    knopf(TEXTE.zuruecksetzen, () => zuruecksetzen());
    knopf(TEXTE.kopieren, (b) => this.kopiere(b));
    knopf(TEXTE.mara, () => { this.schliesse(); beiMara(); }, 'breit');
    this.kopierfeld = el('textarea'); this.kopierfeld.id = 'kopierfeld'; this.kopierfeld.readOnly = true; this.kopierfeld.hidden = true;
    fuss.append(this.kopierfeld);

    fenster.append(kopf, liste, fuss);
    beiAenderung(() => this.zeige());
    this.zeige();
  }

  /** Auswahl aus festen Stufen: nebeneinander liegende Knöpfe */
  stufen(k, e) {
    const z = el('div', 'zeile'), text = el('span', 'text'), wahl = el('div', 'stufen');
    text.append(el('b', '', e.name), el('small', '', e.hilfe));
    wahl.id = `wert-${k}`; wahl.setAttribute('role', 'group'); wahl.setAttribute('aria-label', `${e.gruppe}: ${e.name}`);
    wahl.append(...e.stufen.map((name, i) => { const b = el('button', '', name); b.type = 'button'; b.addEventListener('click', () => setze(k, i)); return b; }));
    z.append(text, wahl); this.zeiger[k] = { feld: wahl, e };
    return z;
  }

  zeile(k, e) {
    if (e.stufen) return this.stufen(k, e);
    const z = el('label', 'zeile'), text = el('span', 'text');
    text.append(el('b', '', e.name), el('small', '', e.hilfe));
    const feld = el('input'); feld.id = `wert-${k}`;
    const zahl = el('output');
    if (typeof e.wert === 'boolean') {
      feld.type = 'checkbox'; feld.className = 'schalter';
      feld.addEventListener('change', () => setze(k, feld.checked));
      z.append(text, feld);
    } else {
      feld.type = 'range'; feld.min = e.min; feld.max = e.max; feld.step = e.schritt;
      feld.addEventListener('input', () => setze(k, Number(feld.value)));
      z.append(text, feld, zahl);
    }
    this.zeiger[k] = { feld, zahl, e };
    return z;
  }

  zeige() {
    for (const k in this.zeiger) {
      const { feld, zahl, e } = this.zeiger[k];
      if (e.stufen) [...feld.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === werte[k])));
      else if (typeof e.wert === 'boolean') feld.checked = werte[k];
      else {
        feld.value = werte[k];
        feld.style.setProperty('--voll', `${(werte[k] - e.min) / (e.max - e.min) * 100}%`);
        zahl.textContent = (e.schritt < 1 ? werte[k].toFixed(e.schritt < 0.1 || e.schritt === 0.25 ? 2 : 1).replace('.', ',') : werte[k]) + (e.einheit ?? '');
      }
    }
  }

  async kopiere(knopf) {
    const text = Object.keys(EINSTELLUNGEN).map((k) => `${k}: ${werte[k]}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      knopf.textContent = TEXTE.kopiert;
    } catch {
      knopf.textContent = TEXTE.kopierenGehtNicht;
      this.kopierfeld.hidden = false; this.kopierfeld.value = text; this.kopierfeld.select();
    }
    setTimeout(() => { knopf.textContent = TEXTE.kopieren; }, 2500);
  }

  setzeInfo(text) { if (this.info.textContent !== text) this.info.textContent = text; }
  oeffne() { this.offen = true; this.fenster.hidden = false; this.beiOeffnen?.(); }
  schliesse() { this.offen = false; this.fenster.hidden = true; this.kopierfeld.hidden = true; this.beiSchliessen?.(); }
  umschalten() { this.offen ? this.schliesse() : this.oeffne(); }
}
