# Baut alle Klangdateien in klang/ (außer dem Wind, den rechnet das Spiel live in src/ton.js).
# Start:  python werkzeuge/klang/klaenge.py [Zielordner]     (braucht numpy, scipy und ffmpeg)
import os, subprocess, sys
import numpy as np
from scipy.linalg import solve_toeplitz
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt, sosfiltfilt

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HIER, '..', '..', 'klang')
R = 44100
os.makedirs(ZIEL, exist_ok=True)


def lies(name):
    roh = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HIER, 'quellen', name + '.mp3'), '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(roh, np.float32).astype(float)


def schreibe(name, x, spitze, rate=96):
    x = x * spitze / np.abs(x).max()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', os.path.join(ZIEL, name + '.mp3')], input=x.astype(np.float32).tobytes(), check=True)
    print(f'{name:12s} {len(x) / R:5.2f} s  rms {np.sqrt((x ** 2).mean()):.3f}')


def band(x, von, bis, ordnung=2):
    if von and bis: s = butter(ordnung, [von, bis], 'band', fs=R, output='sos')
    elif bis: s = butter(ordnung, bis, 'low', fs=R, output='sos')
    else: s = butter(ordnung, von, 'high', fs=R, output='sos')
    return sosfilt(s, x)


def huelle(punkte, n):
    t, w = zip(*punkte)
    return np.interp(np.arange(n) / R, t, w)


def blende(x, ein=0.004, aus=0.03):
    a, b = int(ein * R), int(aus * R)
    x = x.copy(); x[:a] *= np.linspace(0, 1, a) ** 2; x[-b:] *= np.linspace(1, 0, b) ** 2
    return x


def koerner(z, kraft, dichte, von, bis, steil=1.6, ring=(0.0006, 0.004)):
    """Viele winzige Brüche: so klingt Schnee, der zusammengedrückt wird. kraft = Verlauf des Drucks (0..1)."""
    n = len(kraft); x = np.zeros(n + R // 10)
    orte = np.flatnonzero(z.random(n) < kraft * dichte / R)
    for i in orte:
        f = np.exp(z.uniform(np.log(von), np.log(bis))); d = z.uniform(*ring) * (2500 / f) ** 0.5
        m = int(d * R * 5) + 2; t = np.arange(m) / R
        laut = min(12.0, z.pareto(steil) + 0.15) * (0.35 + 0.65 * kraft[i])
        x[i:i + m] += laut * np.exp(-t / d) * np.sin(2 * np.pi * f * t + z.uniform(0, 6.28)) * (1 + 0.6 * z.standard_normal(m))
    return np.tanh(x[:n] / 7) * 7


# ---------- Schritte: echte Aufnahmen (Stiefel in verschneitem Kies), etwas tiefer und mit mehr Gewicht ----------
def schritt(nr):
    z = np.random.default_rng(100 + nr)
    q = lies(f'stapfen-{nr + 1}'); q = resample_poly(q / np.abs(q).max(), 10, 9)  # tiefer = schwererer Stiefel
    q = q[max(0, np.argmax(np.abs(q) > 0.12) - int(0.012 * R)):][:int(0.5 * R)]
    n = int(0.5 * R); x = np.zeros(n); x[:len(q)] = q
    x = band(x, 70, 7000)
    x /= np.sqrt((x[:int(0.3 * R)] ** 2).mean()) * 6      # alle gleich laut
    x = np.tanh(x * 1.3) / 1.3                              # einzelne spitze Knackser zähmen
    x += band(x, 70, 320) * 0.8                             # mehr Körper
    t = np.arange(n) / R; f = z.uniform(62, 72) + 60 * np.exp(-t * 35)   # leiser, weicher Stoß beim Auftreten
    x += np.sin(2 * np.pi * np.cumsum(f) / R) * np.clip(t / 0.008, 0, 1) * np.exp(-t / 0.05) * 0.22
    return blende(x, 0.004, 0.12)


for i in range(8): schreibe(f'schritt-{i + 1}', schritt(i), 0.85)

# ---------- Stoff und Ausrüstung bei jedem Schritt ----------
for i in range(4):
    x = lies(f'cloth{i + 1}'); schreibe(f'stoff-{i + 1}', blende(band(band(x, 250, None), None, 6500), 0.01, 0.08), 0.6)
for i in range(3):  # kleine Metallteile am Gurt stoßen leise aneinander
    z = np.random.default_rng(40 + i); n = int(0.5 * R); t = np.arange(n) / R; x = np.zeros(n)
    for ort in np.cumsum(z.uniform(0.0, 0.09, z.integers(2, 5))):
        a = int(ort * R); laut = z.uniform(0.3, 1); grund = z.uniform(2300, 3400)
        for v, l, d in ((1, 1, .05), (1.51, .7, .035), (2.17, .55, .025), (2.89, .3, .016)):
            x[a:] += laut * l * np.exp(-t[:n - a] / (d * z.uniform(.7, 1.3))) * np.sin(2 * np.pi * grund * v * z.uniform(.98, 1.02) * t[:n - a])
    schreibe(f'metall-{i + 1}', blende(x, 0.001, 0.1), 0.5)


# ---------- Atem: Rauschen, geformt wie der Mundraum in einer echten Aufnahme ----------
def mundraum(x, ordnung=22):
    x = x * np.hanning(len(x)); r = np.correlate(x, x, 'full')[len(x) - 1:len(x) + ordnung]
    r[0] *= 1.0005
    a = np.concatenate([[1], -solve_toeplitz(r[:-1], r[1:])])
    return a * 0.955 ** np.arange(len(a))  # Resonanzen etwas breiter, sonst pfeift es


aufnahme = resample_poly(band(lies('breath-3'), 250, None, 4), 1, 2)  # 22 kHz genügt
ausschnitt = lambda a, b: aufnahme[int(a * R / 2):int(b * R / 2)]
EIN, AUS = mundraum(ausschnitt(0.17, 0.50)), mundraum(ausschnitt(1.36, 1.68))


def atem(nr, aus):
    z = np.random.default_rng(70 + nr + 10 * aus); dauer = z.uniform(0.80, 0.98) if aus else z.uniform(0.60, 0.74); n = int(dauer * R / 2)
    x = lfilter([1], AUS if aus else EIN, z.standard_normal(n))
    t = np.linspace(0, 1, n)
    form = (np.clip(t / 0.10, 0, 1) ** 1.3 * np.exp(-2.6 * np.maximum(0, t - 0.10))) if aus else np.sin(np.pi * t ** 0.75) ** 1.4
    langsam = np.interp(t, np.linspace(0, 1, 14), z.uniform(0.75, 1.15, 14))
    x = resample_poly(x * form * langsam, 2, 1)
    return blende(band(band(x, 300, None), None, 3400 if aus else 4600), 0.03, 0.12)  # das Halstuch dämpft


for i in range(3): schreibe(f'ein-{i + 1}', atem(i, 0), 0.6); schreibe(f'aus-{i + 1}', atem(i, 1), 0.6)
for i in (1, 2): schreibe(f'schreck-{i}', blende(band(lies(f'gasp-{i}'), 200, 6000)[:int(0.62 * R)], 0.005, 0.1), 0.7)

# ---------- Abrutschen: Schnee rauscht unter ihr weg ----------
z = np.random.default_rng(5); n = int(1.9 * R)
v = huelle([(0, 0), (.08, .7), (.5, .8), (1.0, 1), (1.3, .6), (1.9, 0)], n)
x = koerner(z, v, 5200, 500, 4200) * 0.6 + band(z.standard_normal(n), 220, 1500) * v * 2.2 + band(z.standard_normal(n), 35, 140) * v * 5
schreibe('rutschen', blende(x, 0.02, 0.3), 0.8)

def echo(x, sekunden, dumpf, z):
    n = int(sekunden * R); t = np.arange(n) / R; h = band(z.standard_normal(n), None, dumpf) * np.exp(-t / (sekunden / 5)) * np.clip(t / 0.05, 0, 1)
    h /= np.sqrt((h ** 2).sum()); h[0] = 0.5
    for ort in z.uniform(0.25, sekunden * 0.55, 4): h[int(ort * R)] += z.uniform(0.15, 0.4) * np.exp(-ort)
    return fftconvolve(x, h)


# ---------- Sturz: ein Schrei, der sich entfernt, und der dumpfe Aufschlag ----------
def schrei(quelle='schrei-a'):
    # Wie in klassischen Abenteuerspielen: ein langer, durchgehender Schrei, der fällt und erst vom Aufschlag abgeschnitten wird
    z = np.random.default_rng(21); q = lies(quelle); q = q / np.abs(q).max()
    an = np.flatnonzero(np.abs(q) > 0.1); q = q[max(0, an[0] - 200):an[-1]]
    n = int(1.6 * R); t = np.arange(n) / R
    tempo = huelle([(0, 1.03), (.25, 1.0), (1.6, .84)], n) * (1 + 0.016 * np.sin(2 * np.pi * 6.5 * t))  # Stimme kippt nach unten und zittert
    wo = np.cumsum(tempo); wo = wo[wo < len(q) - 1]; x = np.interp(wo, np.arange(len(q)), q); m = len(x); t = t[:m]
    x = band(x, 220, 8000) * huelle([(0, 0), (.03, 1), (m / R - .12, .95), (m / R, .6)], m)
    x = np.tanh(x * 1.6) / 1.6                                      # gepresst, wie aus voller Kehle
    ferne = np.clip((t - 0.6) / 0.8, 0, 1); x = x * (1 - 0.6 * ferne) + band(x, None, 2400) * 0.6 * ferne
    nass = echo(x, 0.8, 3500, z) * 0.3; nass[:m] += x * 1.5
    return blende(nass[:int(1.9 * R)], 0.008, 0.3)


def lege(x, teil, ab, laut):
    """einen Klang bei Sekunde "ab" dazumischen, mit Höchstwert "laut" """
    a = int(ab * R); teil = teil[:len(x) - a]; x[a:a + len(teil)] += teil * laut / max(1e-6, np.abs(teil).max())


def aufnahme_tief(name, tiefer=1.0):
    q = lies(name); q = q[max(0, np.argmax(np.abs(q) > 0.05 * np.abs(q).max()) - 100):]
    return resample_poly(q, int(100 * tiefer), 100) if tiefer != 1 else q


# Ein Aufschlag je Untergrund: erst der Körper (bei allen gleich schwer), dann das, worauf sie fällt
def aufschlag(art):
    z = np.random.default_rng({'schnee': 33, 'eis': 34, 'stein': 35}[art]); n = int(2.8 * R); t = np.arange(n) / R; x = np.zeros(n)
    lege(x, aufnahme_tief('aufprall-schlag', 1.3), 0, 0.8)
    lege(x, aufnahme_tief('aufprall-weich', 1.2), 0.005, 0.7)
    f = 42 + 70 * np.exp(-t * 20); x += np.sin(2 * np.pi * np.cumsum(f) / R) * np.clip(t / 0.004, 0, 1) * np.exp(-t / 0.16) * 0.55
    if art == 'schnee':  # dumpfes „Wumpf“, der Schnee gibt nach und rieselt hinterher
        x += band(z.standard_normal(n), 120, 750) * huelle([(0, 0), (.012, 1), (.09, .5), (.3, .08), (.6, 0), (2.8, 0)], n) * 2.2
        lege(x, aufnahme_tief('stapfen-2', 1.5), 0.01, 0.75); lege(x, aufnahme_tief('stapfen-5', 1.35), 0.07, 0.5)
        x += band(z.standard_normal(n), 900, 3800) * huelle([(0, 0), (.08, 0), (.2, 1), (.7, .3), (1.6, 0), (2.8, 0)], n) * 0.09
        x = band(x, None, 4500)
    elif art == 'eis':  # heller Knall, das Eis bricht, Splitter klirren nach
        x += band(z.standard_normal(n), 1400, 7000) * np.exp(-t / 0.02) * 1.3
        lege(x, aufnahme_tief('ice-4', 1.15), 0.004, 0.75); lege(x, aufnahme_tief('aufprall-glas-1', 1.5), 0.012, 0.55); lege(x, aufnahme_tief('ice-2', 1.6), 0.18, 0.3)
        for ort in np.sort(z.uniform(0.09, 1.1, 14)):
            lege(x, aufnahme_tief(f'aufprall-glas-{z.integers(2, 4)}', z.uniform(0.7, 1.2)), ort, 0.32 * np.exp(-ort * 2.2) + 0.03)
    else:  # hart und trocken, Knacken, dann poltern Steine hinterher
        x += band(z.standard_normal(n), 600, 3200) * np.exp(-t / 0.028) * 1.5
        lege(x, aufnahme_tief('aufprall-stein-1'), 0, 0.85)
        for ort, laut in ((0.004, 1.0), (0.033, 0.7), (0.07, 0.45)):
            m = int(0.02 * R); i = int(ort * R); x[i:i + m] += band(z.standard_normal(m), 700, 4200) * np.exp(-np.arange(m) / R / 0.0035) * laut * 2.5
        for ort in np.sort(z.uniform(0.14, 1.5, 11)):
            lege(x, band(aufnahme_tief(f'aufprall-stein-{z.integers(1, 3)}', z.uniform(0.55, 0.9)), 250, 5000)[:int(0.14 * R)] * np.exp(-np.arange(int(0.14 * R)) / R / 0.04), ort, 0.45 * np.exp(-ort * 1.6) + 0.04)
    x = np.tanh(x * 1.1)
    return blende(echo(x, 1.4, 2500, z)[:n] * 0.35 + x, 0.001, 0.6)


schreibe('schrei', schrei(), 0.8)
if len(sys.argv) > 2:  # zum Vergleichen: die anderen beiden Schreie
    for n in 'bc': schreibe(f'schrei-{n}', schrei(f'schrei-{n}'), 0.8)
for art in ('schnee', 'eis', 'stein'): schreibe(f'tod-{art}', aufschlag(art), 0.92)

# ---------- Weit weg: Eis knackt, Schnee geht ab. Das Echo der Wände ist mit eingerechnet ----------
for i in range(4):
    z = np.random.default_rng(60 + i); x = resample_poly(lies(f'ice-{i + 1}'), 5, 3 if i % 2 else 4)  # tiefer = größer
    x = band(x, 60, 1500) + 0.0; n = len(x); t = np.arange(n) / R; a = np.argmax(np.abs(x))
    schlag = np.zeros(n); schlag[a:] = np.sin(2 * np.pi * (48 + 40 * np.exp(-t[:n - a] * 14)) * t[:n - a]) * np.exp(-t[:n - a] * 7)
    x = x / np.abs(x).max() + 0.7 * schlag
    schreibe(f'eis-{i + 1}', blende(echo(x, 3.2, 1100, z), 0.01, 1.0), 0.8, 64)

z = np.random.default_rng(9); n = 11 * R  # ferne Lawine
v = huelle([(0, 0), (1.2, .25), (3.2, 1), (5.5, .7), (8, .25), (11, 0)], n) ** 1.5
stoss = np.interp(np.arange(n) / R, np.arange(0, 11.2, 0.11), z.uniform(0.35, 1.3, len(np.arange(0, 11.2, 0.11))))
x = (band(z.standard_normal(n), 28, 110) * 1.0 + band(z.standard_normal(n), 90, 420) * 0.35) * v * stoss
schreibe('lawine', blende(echo(x, 2.5, 500, z), 0.2, 1.5), 0.8, 64)

# ---------- Flatternder Stoff (Kapuze, Zelt): läuft im Kreis, src/ton.js springt von 6.25 s auf 0.25 s ----------
z = np.random.default_rng(12); L = 6 * R; x = np.zeros(L); wo = 0.0
while wo < 6 - 0.05:
    stark = 0.35 + 0.65 * np.sin(wo / 6 * 2 * np.pi * 3 + 1.3 * np.sin(wo / 6 * 2 * np.pi)) ** 2
    m = int(z.uniform(0.05, 0.10) * R); t = np.arange(m) / R
    knall = band(z.standard_normal(m), 180, 1500) * np.exp(-t / 0.013) + 1.1 * np.sin(2 * np.pi * z.uniform(85, 130) * t) * np.exp(-t / 0.018)
    x[(int(wo * R) + np.arange(m)) % L] += blende(knall, 0.0025, 0.02) * stark * z.uniform(0.4, 1.0)
    wo += z.uniform(0.045, 0.115) / (0.6 + 0.6 * stark)
v = R // 4; schreibe('flattern', np.concatenate([x[-v:], x, x[:v]]), 0.7)
