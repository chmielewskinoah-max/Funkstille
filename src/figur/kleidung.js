// ============================================================
//  KLEIDUNG – was Mara anziehen kann
// ============================================================
//  Welche Kleidung sie trägt, steht im Level:  kleidung: 'berg'
//
//  datei     3D-Datei im Ordner "figur"
//  haare     welche Haare zu sehen sind (offen = offenes Haar, muetze = nur Strähnen unter der Mütze)
//  schal     weht der rote Schal der Großmutter mit?
//  abstand   Datei, mit der sich der Schal außen an die Kleidung anlegt
// ============================================================
export const KLEIDUNG = {
  berg: { name: 'Bergausrüstung', datei: 'berg.glb', haare: 'muetze', schal: true, abstand: 'berg-abstand.bin' },
  schlicht: { name: 'Leichte Kleidung', datei: 'schlicht.glb', haare: 'offen', schal: false },
};
