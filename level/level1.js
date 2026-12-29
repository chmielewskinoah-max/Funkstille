// ============================================================
//  LEVEL 1 – der Weg
// ============================================================
//  Der Weg ist eine Kette von Punkten. Das Spiel verbindet sie
//  zu einer weichen Linie und baut daraus den Schneegrat.
//
//  x = links (-) / rechts (+)      y = Höhe      z = nach vorn (-)
//  breite = wie breit man gehen kann (alles in Metern)
//
//  Zusätze an einem Punkt (alle freiwillig):
//    start: true         hier beginnt Mara
//    speicherpunkt: true hier geht es nach einem Absturz weiter
//    ende: true          hier ist die Strecke zu Ende
//    kamera: { abstand, hoehe, seite }
//        abstand/hoehe = mal so viel wie in den Einstellungen
//        seite = Kamera nach rechts (+) oder links (-) in Metern
// ============================================================

export const LEVEL1 = {
  name: 'Der Grat',

  punkte: [
    // hinter dem Start – nur zu sehen, nicht begehbar
    { x: -7,   y: -5.5, z: 48,   breite: 3.0 },
    { x: -2.5, y: -1.6, z: 22,   breite: 2.6 },

    // Abschnitt 1: Start auf dem schmalen Grat
    { x: 0,    y: 0,    z: 0,    breite: 2.2, start: true, speicherpunkt: true },
    { x: 1.4,  y: 0.7,  z: -14,  breite: 1.8 },
    { x: 0.2,  y: 1.9,  z: -29,  breite: 1.6, speicherpunkt: true },

    // Abschnitt 2: hier kommen in Schritt 2 die Windböen dazu
    { x: -3.4, y: 2.6,  z: -44,  breite: 1.5, kamera: { abstand: 1.7, hoehe: 1.5, seite: -1.4 } },
    { x: -5.0, y: 2.2,  z: -58,  breite: 1.4, speicherpunkt: true, kamera: { abstand: 1.5, hoehe: 1.25, seite: -0.8 } },
    { x: -2.6, y: 3.4,  z: -74,  breite: 1.7 },
    { x: 1.0,  y: 5.4,  z: -89,  breite: 2.4, speicherpunkt: true, ende: true },

    // hinter dem Ende – nur zu sehen, hier geht es später weiter
    { x: 3.0,  y: 6.2,  z: -104, breite: 2.2 },
    { x: 1.0,  y: 6.0,  z: -124, breite: 1.4 },
    { x: -4.0, y: 9.5,  z: -152, breite: 1.6 },
    { x: -6.0, y: 19,   z: -190, breite: 3.0 },
    { x: -2.0, y: 38,   z: -240, breite: 5.0 },
  ],
};
