// App-Teil: Offline-Betrieb und Updates.
//   darfNeuLaden()        sagt, ob gerade niemand spielt
//   vorNeuladen()         kurz bevor die neue Version startet
//   beiStand(stand, neu)  für den Update-Knopf: 'bereit', 'sucht', 'laedt', 'aktuell', 'offline' oder 'neu' (neu = { nummer, neues })
// Gibt { knopf() } zurück: sucht nach einem Update oder startet das gefundene. Ohne App-Technik kommt null zurück.
export async function starteApp({ darfNeuLaden, vorNeuladen, beiStand }) {
  // Beim Entwickeln am Computer aus, sonst sieht man alte Dateien (mit ?app einschaltbar)
  if (location.hostname === 'localhost' && !new URLSearchParams(location.search).has('app')) return null;
  try {
    const sw = navigator.serviceWorker;
    if (!sw) return null;
    const warSchonApp = !!sw.controller;
    let laedt = false, sucht = false;
    sw.addEventListener('controllerchange', () => {
      if (!warSchonApp || laedt) return;
      laedt = true; location.reload();
    });
    const anmeldung = await sw.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' });
    const wechsle = () => { vorNeuladen?.(); anmeldung.waiting.postMessage('uebernehmen'); };
    const wartet = () => !!anmeldung.waiting && !!sw.controller;
    const melde = async () => { if (wartet()) beiStand('neu', await frage(anmeldung.waiting)); };
    const beobachte = (neu) => {
      if (!neu || !sw.controller) return; // beim allerersten Laden gibt es noch nichts zu ersetzen
      beiStand('laedt');
      neu.addEventListener('statechange', () => {
        if (neu.state === 'installed') melde();
        if (neu.state === 'redundant' && !wartet() && !laedt) beiStand('offline');
      });
    };
    anmeldung.addEventListener('updatefound', () => beobachte(anmeldung.installing));

    // Schon beim letzten Mal fertig geladen: gleich beim Öffnen wechseln
    if (wartet() && darfNeuLaden()) wechsle();
    else { beiStand('bereit'); beobachte(anmeldung.installing); }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) anmeldung.update().catch(() => {}); // ohne Internet einfach weiterspielen
    });
    return {
      async knopf() {
        if (wartet()) { wechsle(); return; }
        if (sucht || anmeldung.installing) return;
        sucht = true; beiStand('sucht');
        try { await anmeldung.update(); if (!anmeldung.installing && !wartet()) beiStand('aktuell'); } catch { beiStand('offline'); }
        sucht = false;
      },
    };
  } catch { return null; /* hier nicht erlaubt (zum Beispiel im Testlink) – das Spiel läuft trotzdem */ }
}

/** Fragt die fertig geladene neue Version nach Nummer und Beschreibung */
function frage(neu) {
  return new Promise((fertig) => {
    const k = new MessageChannel(), uhr = setTimeout(() => fertig(null), 1500);
    k.port1.onmessage = (e) => { clearTimeout(uhr); fertig(e.data); };
    neu.postMessage('info', [k.port2]);
  });
}

/** Läuft das Spiel auf dem iPad noch in Safari statt als App? */
export function inSafariStattApp() { return navigator.standalone === false && self === top; }
