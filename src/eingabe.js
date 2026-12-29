// Sammelt alle Eingaben: Touch, Controller und Tastatur (für den Computer).
// Ergebnis je Bild:  x, y = gehen (-1..1)   blickX, blickY = umschauen
const TOTZONE = 0.16;   // kleine Stick-Bewegungen ignorieren
const RADIUS = 58;      // Größe des Joysticks in Pixeln
const TASTEN = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export class Eingabe {
  constructor(flaeche, joystick) {
    this.x = this.y = this.blickX = this.blickY = 0;
    this.controller = false;
    this.beiMenue = null; this.beiBestaetigen = null;
    this.joystick = joystick; this.knopf = joystick.firstElementChild;
    this.tasten = new Set();
    this.gehFinger = null; this.blickFinger = null;
    this.stick = { x: 0, y: 0 }; this.wisch = { x: 0, y: 0 };
    this.vorher = {};

    flaeche.addEventListener('pointerdown', (e) => this.runter(e, flaeche));
    flaeche.addEventListener('pointermove', (e) => this.bewegt(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) flaeche.addEventListener(n, (e) => this.hoch(e));
    // iPad: kein Zoomen, Markieren oder Scrollen
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) {
      flaeche.addEventListener(n, (e) => e.preventDefault(), { passive: false });
    }
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat) this.beiMenue?.();
      if (TASTEN[e.code]) { this.tasten.add(e.code); if (e.target === document.body) e.preventDefault(); }
    });
    addEventListener('keyup', (e) => this.tasten.delete(e.code));
    addEventListener('blur', () => this.loslassen());
  }

  runter(e, flaeche) {
    const links = e.clientX < innerWidth * 0.5;
    if (links && this.gehFinger === null && e.pointerType !== 'mouse') {
      this.gehFinger = e.pointerId;
      this.mitte = { x: Math.max(RADIUS + 12, e.clientX), y: Math.min(innerHeight - RADIUS - 12, e.clientY) };
      Object.assign(this.joystick.style, { left: `${this.mitte.x}px`, top: `${this.mitte.y}px`, bottom: 'auto' });
      this.joystick.classList.add('aktiv');
      this.zeichne(e);
    } else if (this.blickFinger === null) {
      this.blickFinger = e.pointerId;
      this.letzte = { x: e.clientX, y: e.clientY };
    } else return;
    try { flaeche.setPointerCapture(e.pointerId); } catch { /* egal */ }
  }

  bewegt(e) {
    if (e.pointerId === this.gehFinger) this.zeichne(e);
    else if (e.pointerId === this.blickFinger) {
      this.wisch.x += e.clientX - this.letzte.x; this.wisch.y += e.clientY - this.letzte.y;
      this.letzte = { x: e.clientX, y: e.clientY };
    }
  }

  hoch(e) {
    if (e.pointerId === this.gehFinger) {
      this.gehFinger = null; this.stick.x = this.stick.y = 0;
      this.knopf.style.transform = ''; this.joystick.removeAttribute('style');
      this.joystick.classList.remove('aktiv');
    } else if (e.pointerId === this.blickFinger) this.blickFinger = null;
  }

  loslassen() {
    this.tasten.clear();
    if (this.gehFinger !== null) this.hoch({ pointerId: this.gehFinger });
    this.blickFinger = null; this.wisch.x = this.wisch.y = 0;
  }

  zeichne(e) {
    let dx = e.clientX - this.mitte.x, dy = e.clientY - this.mitte.y;
    const l = Math.hypot(dx, dy), f = l > RADIUS ? RADIUS / l : 1;
    dx *= f; dy *= f;
    this.stick.x = dx / RADIUS; this.stick.y = -dy / RADIUS;
    this.knopf.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  pad() {
    try { for (const g of navigator.getGamepads?.() ?? []) if (g?.connected) return g; } catch { /* nicht erlaubt */ }
    return null;
  }

  aktualisiere(dt) {
    let { x, y } = this.stick;
    let bx = this.wisch.x * 0.0052, by = this.wisch.y * 0.0040;
    this.wisch.x = this.wisch.y = 0;
    for (const t of this.tasten) { x += TASTEN[t][0]; y += TASTEN[t][1]; }

    const g = this.pad();
    this.controller = !!g;
    if (g) {
      const zone = (a, b) => {
        const l = Math.hypot(a, b);
        if (l < TOTZONE) return [0, 0];
        const f = Math.min(1, (l - TOTZONE) / (1 - TOTZONE)) / l;
        return [a * f, b * f];
      };
      const [lx, ly] = zone(g.axes[0] ?? 0, g.axes[1] ?? 0), [rx, ry] = zone(g.axes[2] ?? 0, g.axes[3] ?? 0);
      const an = (i) => !!g.buttons[i]?.pressed;
      x += lx + (an(15) ? 1 : 0) - (an(14) ? 1 : 0);
      y += -ly + (an(12) ? 1 : 0) - (an(13) ? 1 : 0);
      bx += rx * 2.4 * dt; by += ry * 1.6 * dt;
      if (an(9) && !this.vorher.menue) this.beiMenue?.();
      if (an(0) && !this.vorher.ok) this.beiBestaetigen?.();
      this.vorher = { menue: an(9), ok: an(0) };
    }
    const l = Math.hypot(x, y);
    this.x = l > 1 ? x / l : x; this.y = l > 1 ? y / l : y;
    this.blickX = bx; this.blickY = by;
  }
}
