// App-Teil: Offline-Betrieb und automatische Updates.
// darfNeuLaden() sagt, ob gerade niemand spielt. Nur dann wird auf eine neue Version gewechselt.
export async function starteApp({ darfNeuLaden, vorNeuladen }) {
  // Beim Entwickeln am Computer aus, sonst sieht man alte Dateien (mit ?app einschaltbar)
  if (location.hostname === 'localhost' && !new URLSearchParams(location.search).has('app')) return;
  try {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const warSchonApp = !!sw.controller;
    let laedt = false;
    sw.addEventListener('controllerchange', () => {
      if (!warSchonApp || laedt) return;
      laedt = true; location.reload();
    });
    const anmeldung = await sw.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' });
    const wechsle = () => {
      if (!anmeldung.waiting || !sw.controller || !darfNeuLaden()) return;
      vorNeuladen?.();
      anmeldung.waiting.postMessage('uebernehmen');
    };
    const beobachte = (neu) => neu?.addEventListener('statechange', () => { if (neu.state === 'installed') wechsle(); });
    beobachte(anmeldung.installing);
    anmeldung.addEventListener('updatefound', () => beobachte(anmeldung.installing));
    wechsle();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      anmeldung.update().catch(() => {}); // ohne Internet einfach weiterspielen
      wechsle();
    });
  } catch { /* hier nicht erlaubt (zum Beispiel im Testlink) – das Spiel läuft trotzdem */ }
}

/** Läuft das Spiel auf dem iPad noch in Safari statt als App? */
export function inSafariStattApp() { return navigator.standalone === false && self === top; }
