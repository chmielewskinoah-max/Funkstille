// ============================================================
//  EINSTELLUNGEN – die wichtigsten Werte des Spiels
// ============================================================
//  Alles hier erscheint automatisch auch im Menü im Spiel.
//
//  So änderst du etwas:  nur die Zahl hinter "wert:" anpassen.
//    min / max  = kleinster und größter Wert am Schieberegler
//    schritt    = wie fein der Regler springt
//    wert: true / false = Schalter an / aus
//    stufen     = Auswahl aus festen Stufen, wert 0 ist die erste
//    wertHandy  = eigener Standardwert für Handys
// ============================================================

export const EINSTELLUNGEN = {

  // ---------- Grafik (was die Stufen genau bewirken, steht in src/grafik.js) ----------
  grafikMara: { gruppe: 'Grafik', name: 'Mara', wert: 2, wertHandy: 1, stufen: ['Niedrig', 'Mittel', 'Hoch'],
    hilfe: 'Haare, Pelz und Schatten. Das Gesicht bleibt immer gleich.' },
  grafikLandschaft: { gruppe: 'Grafik', name: 'Landschaft', wert: 2, wertHandy: 1, stufen: ['Niedrig', 'Mittel', 'Hoch', 'Ultra'],
    hilfe: 'Schneetreiben, Schatten, Berge und feine Details. Ultra: schroffere Felsen, Geröll und Eiszapfen, braucht am meisten Leistung.' },
  schatten: { gruppe: 'Grafik', name: 'Schatten', wert: true,
    hilfe: 'Ausschalten spart Leistung.' },
  aufloesung: { gruppe: 'Grafik', name: 'Bildschärfe', wert: 1.5, min: 0.75, max: 2, schritt: 0.25,
    hilfe: 'Höher ist schärfer, kostet aber Leistung.' },
  autoAufloesung: { gruppe: 'Grafik', name: 'Schärfe automatisch senken', wert: true,
    hilfe: 'Macht das Bild etwas weicher, wenn es ruckelt.' },

  // ---------- Ton (0 = aus) ----------
  lautstaerke: { gruppe: 'Ton', name: 'Lautstärke', wert: 0.8, min: 0, max: 1, schritt: 0.05,
    hilfe: 'Alles zusammen. 0 = Ton aus.' },
  lautWind: { gruppe: 'Ton', name: 'Wind und Berg', wert: 0.7, min: 0, max: 1, schritt: 0.05,
    hilfe: 'Sturm, flatternder Stoff, fernes Eis und Lawinen.' },
  lautMara: { gruppe: 'Ton', name: 'Schritte und Atem', wert: 0.7, min: 0, max: 1, schritt: 0.05,
    hilfe: 'Alles, was Mara selbst macht.' },
  todesklang: { gruppe: 'Ton', name: 'Todesklang', wert: 0, stufen: ['Chor', 'Herzschlag'],
    hilfe: 'Was nach dem Schrei zu hören ist, wenn Mara abstürzt' },

  // ---------- Wetter ----------
  sturmstaerke: { gruppe: 'Wetter', name: 'Sturmstärke', wert: 0.55, min: 0, max: 1, schritt: 0.05,
    hilfe: 'Wie stark es weht. Ändert Schnee, Sicht und Schal.' },
  schneeMenge: { gruppe: 'Wetter', name: 'Schneemenge', wert: 0.75, min: 0, max: 1, schritt: 0.05,
    hilfe: 'Wie viele Flocken zu sehen sind.' },
  sichtweite: { gruppe: 'Wetter', name: 'Sichtweite', wert: 230, min: 60, max: 700, schritt: 10, einheit: ' m',
    hilfe: 'Klein = dichter Nebel, groß = klare Sicht.' },

  // ---------- Licht ----------
  sonne: { gruppe: 'Licht', name: 'Sonne', wert: 1, min: 0, max: 2.5, schritt: 0.05,
    hilfe: 'Wie stark die Sonne durch den Sturm kommt.' },
  helligkeit: { gruppe: 'Licht', name: 'Helligkeit', wert: 1, min: 0.5, max: 1.8, schritt: 0.05,
    hilfe: 'Helligkeit des ganzen Bildes.' },

  // ---------- Kamera ----------
  kameraAbstand: { gruppe: 'Kamera', name: 'Kameraabstand', wert: 4.2, min: 2.2, max: 10, schritt: 0.1, einheit: ' m',
    hilfe: 'Wie weit die Kamera hinter Mara ist.' },
  kameraHoehe: { gruppe: 'Kamera', name: 'Kamerahöhe', wert: 1.9, min: 0.8, max: 5, schritt: 0.1, einheit: ' m',
    hilfe: 'Wie hoch die Kamera über dem Boden ist.' },
  sichtfeld: { gruppe: 'Kamera', name: 'Sichtfeld', wert: 52, min: 35, max: 80, schritt: 1, einheit: '°',
    hilfe: 'Klein = wie ein Fernrohr, groß = Weitwinkel.' },
  blickTempo: { gruppe: 'Kamera', name: 'Umschau-Tempo', wert: 1, min: 0.3, max: 2.5, schritt: 0.1,
    hilfe: 'Wie schnell sich die Kamera dreht.' },

  // ---------- Figur ----------
  laufTempo: { gruppe: 'Figur', name: 'Lauftempo', wert: 1.8, min: 0.8, max: 5, schritt: 0.1, einheit: ' m/s',
    hilfe: 'Höchstes Tempo bei voll gedrücktem Joystick.' },
  gehHilfe: { gruppe: 'Figur', name: 'Geh-Hilfe', wert: 0.5, min: 0, max: 1, schritt: 0.05,
    hilfe: 'Lenkt Mara sanft zur Mitte des Weges. 0 = aus.' },
  absturzgefahr: { gruppe: 'Figur', name: 'Absturzgefahr', wert: 0.5, min: 0, max: 1, schritt: 0.1,
    hilfe: 'Wie leicht der Schnee an der Kante unter Mara wegbricht.' },

  // ---------- Technik ----------
  fpsAnzeige: { gruppe: 'Technik', name: 'FPS anzeigen', wert: true,
    hilfe: 'Bilder pro Sekunde oben links.' },
};
