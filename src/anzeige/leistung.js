// Misst die Bilder pro Sekunde (FPS) und macht das Bild etwas weicher, wenn das iPad nicht hinterherkommt.
import { werte } from '../speicher.js';

export class Leistung {
  constructor(feld, setzeSchaerfe) {
    this.feld = feld; this.setzeSchaerfe = setzeSchaerfe;
    this.bilder = 0; this.zeit = 0; this.laengstes = 0; this.fps = 0;
    this.faktor = 1; this.langsam = 0; this.schnell = 0; this.vorher = 0; this.versuche = 0; this.gesperrt = false;
  }

  /** ms = echte Dauer des letzten Bildes */
  bild(ms) {
    this.bilder++; this.zeit += ms; this.laengstes = Math.max(this.laengstes, ms);
    if (this.zeit < 500) return;
    this.fps = Math.round(this.bilder * 1000 / this.zeit);
    const min = Math.min(this.fps, Math.round(1000 / this.laengstes));
    this.bilder = this.zeit = this.laengstes = 0;
    this.feld.hidden = !werte.fpsAnzeige;
    if (werte.fpsAnzeige) {
      this.feld.textContent = `${this.fps} FPS`;
      this.feld.title = `kleinster Wert: ${min}`;
      this.feld.dataset.lage = this.fps >= 55 ? 'gut' : this.fps >= 40 ? 'mittel' : 'schlecht';
    }
    this.regle();
  }

  regle() {
    if (!werte.autoAufloesung) { if (this.faktor !== 1) this.stelle(1); this.gesperrt = false; this.versuche = 0; return; }
    if (this.gesperrt) return;
    if (this.fps < 54) { this.langsam++; this.schnell = 0; } else { this.schnell++; this.langsam = 0; }
    if (this.langsam >= 4 && this.faktor > 0.5) {
      // Bringt weicher machen überhaupt etwas? Sonst (z. B. Stromsparmodus) lieber scharf bleiben.
      if (this.versuche >= 2 && this.fps < this.vorher + 3) { this.stelle(1); this.gesperrt = true; return; }
      if (this.versuche === 0) this.vorher = this.fps;
      this.versuche++; this.langsam = 0;
      this.stelle(this.faktor - 0.15);
    }
  }

  stelle(f) { this.faktor = f; this.setzeSchaerfe(); }
  /** neue Ansicht: darf wieder ausprobieren, ob ein weicheres Bild hilft */
  neueAnsicht() { this.gesperrt = false; this.versuche = this.langsam = this.schnell = 0; this.pause(); }
  pause() { this.bilder = this.zeit = this.laengstes = 0; }
}
