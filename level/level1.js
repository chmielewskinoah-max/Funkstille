// ============================================================
//  LEVEL 1 – der Weg
// ============================================================
//  Der Weg ist eine unsichtbare Linie durch den Berghang.
//  Das Gelände formt sich darum herum: Felswand, Schneehang, Abgrund.
//
//  x = links (-) / rechts (+)      y = Höhe      z = nach vorn (-)
//  platz:  [links, rechts]  so viele Meter ist es neben der Linie ungefähr eben
//  links / rechts:  wie es daneben weitergeht
//      + = steigt an (2.5 = Felswand)      - = fällt ab (-1.5 = Abgrund)
//
//  Zusätze an einem Punkt (alle freiwillig):
//    start: true          hier beginnt Mara
//    speicherpunkt: true  hier geht es nach einem Absturz weiter
//    ende: true           hier ist die Strecke zu Ende
//    kamera: { abstand, hoehe, seite }
//        abstand/hoehe = mal so viel wie in den Einstellungen
//        seite = Kamera nach rechts (+) oder links (-) in Metern
// ============================================================

export const LEVEL1 = {
  name: 'Der Grat',

  punkte: [
    // Hinter dem Start: die Rinne, durch die Mara heraufgekommen ist
    { x: 34,   y: -52,  z: 92,   platz: [2.0, 2.0], links: 1.8, rechts: 1.4 },
    { x: 20,   y: -23,  z: 52,   platz: [1.8, 1.8], links: 2.4, rechts: 2.0 },
    { x: 9,    y: -6.5, z: 24,   platz: [1.6, 1.6], links: 2.8, rechts: 2.4 },
    { x: 3,    y: -1.0, z: 10,   platz: [2.2, 1.6], links: 2.8, rechts: 2.4 },

    // 1. Biwakplatz im Windschatten der Felsen
    { x: 0,    y: 0,    z: 1,    platz: [3.4, 1.8], links: 2.6, rechts: 2.0, start: true, speicherpunkt: true, kamera: { abstand: 0.85, hoehe: 0.95, seite: 0 } },
    { x: -0.6, y: 0.7,  z: -8,   platz: [2.2, 2.0], links: 2.6, rechts: 1.6, kamera: { abstand: 0.9, hoehe: 1, seite: 0 } },

    // 2. Der Blick geht auf: breite Schneeschulter über dem Tal
    { x: 2.0,  y: 1.3,  z: -19,  platz: [4.0, 4.0], links: 1.7, rechts: -1.2, speicherpunkt: true, kamera: { abstand: 1.25, hoehe: 1.1, seite: -0.4 } },
    { x: 7.0,  y: 1.9,  z: -31,  platz: [4.0, 3.2], links: 1.5, rechts: -1.5, kamera: { abstand: 1.3, hoehe: 1.15, seite: -0.5 } },

    // 3. Engstelle zwischen Felsturm und Abgrund, dann links dahinter hinauf
    { x: 7.2,  y: 3.9,  z: -43,  platz: [2.4, 1.6], links: 2.2, rechts: -1.8, kamera: { abstand: 1, hoehe: 1.05, seite: -0.3 } },
    { x: 2.0,  y: 6.0,  z: -54,  platz: [2.6, 2.8], links: 1.8, rechts: -1.3, speicherpunkt: true },

    // 4. Luftiger Übergang: es geht auf beiden Seiten hinunter
    { x: -3.6, y: 6.5,  z: -65,  platz: [1.8, 1.8], links: -1.5, rechts: -1.6, kamera: { abstand: 1.35, hoehe: 1.3, seite: 0 } },
    { x: -2.6, y: 7.1,  z: -77,  platz: [1.2, 1.2], links: -1.8, rechts: -2.0, kamera: { abstand: 1.35, hoehe: 1.25, seite: 0 } },

    // 5. Wieder am Fels entlang, steiler hinauf in den Sattel
    { x: 2.4,  y: 8.6,  z: -88,  platz: [2.2, 2.0], links: 1.6, rechts: -1.5, speicherpunkt: true },
    { x: 5.6,  y: 11.4, z: -99,  platz: [2.6, 2.4], links: 2.2, rechts: -1.4 },
    { x: 3.0,  y: 13.4, z: -110, platz: [3.4, 3.0], links: 2.2, rechts: -1.3, speicherpunkt: true, ende: true, kamera: { abstand: 1.3, hoehe: 1.1, seite: 0 } },

    // Hinter dem Ende: hier geht es später weiter
    { x: -3.0, y: 14.6, z: -122, platz: [2.0, 2.4], links: 2.4, rechts: -1.4 },
    { x: -13,  y: 18.5, z: -138, platz: [1.4, 1.8], links: 1.8, rechts: -1.3 },
    { x: -30,  y: 26,   z: -154, platz: [1.4, 1.6], links: 1.5, rechts: -1.2 },
    { x: -70,  y: 48,   z: -186, platz: [1.6, 1.6], links: 1.4, rechts: -1.2 },
  ],

  // Große Felsen von Hand gesetzt.
  //   nach = Meter ab dem Start,  seite = Meter links (-) / rechts (+) von der Linie
  //   groesse = ungefährer Radius in Metern,  hoch = mal so hoch wie breit
  felsen: [
    // Biwakplatz: Felsen ringsum, vorn ein Tor
    { nach: -9,  seite: 4.6,  groesse: 3.0, hoch: 1.5 },
    { nach: -3,  seite: 5.0,  groesse: 3.0, hoch: 1.3 },
    { nach: 5,   seite: 5.6,  groesse: 3.3, hoch: 1.35 },
    { nach: 13,  seite: -6.6, groesse: 3.6, hoch: 1.7 },
    { nach: 12,  seite: 4.8,  groesse: 1.9, hoch: 1.1 },
    // Schneeschulter
    { nach: 24,  seite: -7.4, groesse: 3.2, hoch: 1.3 },
    { nach: 27,  seite: 5.8,  groesse: 1.5, hoch: 0.8 },
    { nach: 33,  seite: -4.8, groesse: 2.3, hoch: 1.2 },
    { nach: 37,  seite: 4.6,  groesse: 1.0, hoch: 0.8 },
    // Felsturm an der Engstelle
    { nach: 44,  seite: -6.2, groesse: 4.4, hoch: 1.9 },
    { nach: 47,  seite: 2.9,  groesse: 1.1, hoch: 0.9 },
    { nach: 52,  seite: -4.9, groesse: 2.6, hoch: 1.4 },
    { nach: 57,  seite: 4.8,  groesse: 2.2, hoch: 1.2 },
    { nach: 64,  seite: -5.0, groesse: 2.4, hoch: 1.3 },
    // Übergang
    { nach: 70,  seite: 3.4,  groesse: 1.5, hoch: 1.1 },
    { nach: 76,  seite: -3.0, groesse: 1.3, hoch: 1.0 },
    { nach: 86,  seite: 2.6,  groesse: 1.2, hoch: 1.2 },
    // Aufstieg zum Sattel
    { nach: 96,  seite: -5.2, groesse: 3.2, hoch: 1.5 },
    { nach: 103, seite: 4.6,  groesse: 1.9, hoch: 1.1 },
    { nach: 109, seite: -7.3, groesse: 4.2, hoch: 1.8 },
    { nach: 118, seite: 5.6,  groesse: 2.8, hoch: 1.5 },
    { nach: 131, seite: 5.0,  groesse: 3.4, hoch: 1.6 },
    { nach: 134, seite: -5.4, groesse: 3.8, hoch: 1.7 },
  ],

  // Maras kleines Zelt am Start
  zelt: { nach: 8.4, seite: -3.1, drehung: -40 },
};
