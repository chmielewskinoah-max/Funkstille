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


# ---------- Schritte: Ferse bricht ein, Fuß rollt ab, Ballen drückt nach ----------
def schritt(nr):
    z = np.random.default_rng(100 + nr); n = int(0.37 * R)
    rolle = z.uniform(0.17, 0.21)
    kraft = huelle([(0, 0), (0.012, 1), (0.07, z.uniform(.45, .65)), (0.12, z.uniform(.08, .16)), (rolle, z.uniform(.30, .48)), (0.26, .10), (0.35, 0)], n)
    x = koerner(z, kraft, 3200, 1300, 6000) * 1.3
    x += koerner(z, kraft ** 1.5, 600, 350, 1100, ring=(0.002, 0.006)) * 0.4
    # Kalter Schnee quietscht leise: die Körner reißen im schnellen Takt
    t = np.arange(n) / R; f = z.uniform(150, 210) + 90 * t / 0.3 + 14 * np.cumsum(z.standard_normal(n)) / np.sqrt(R) * 3
    takt = np.maximum(0, np.sin(2 * np.pi * np.cumsum(f) / R)) ** 5
    x += band(z.standard_normal(n) * takt, 700, 3200) * kraft * huelle([(0, 0), (.05, .3), (rolle, 1), (.4, .4)], n) * z.uniform(0.8, 1.7)
    # Dumpfer Auftritt aus den echten Aufnahmen
    q = lies(f'footstep_snow_00{nr % 5}'); q = q[np.argmax(np.abs(q) > 0.03):][:n]; q = band(q, 45, 900) * z.uniform(2.6, 3.6)
    x[:len(q)] += blende(q)
    return blende(band(x, None, 8500), 0.002, 0.06)


for i in range(8): schreibe(f'schritt-{i + 1}', schritt(i), 0.8)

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

# ---------- Weit weg: Eis knackt, Schnee geht ab. Das Echo der Wände ist mit eingerechnet ----------
def echo(x, sekunden, dumpf, z):
    n = int(sekunden * R); t = np.arange(n) / R; h = band(z.standard_normal(n), None, dumpf) * np.exp(-t / (sekunden / 5)) * np.clip(t / 0.05, 0, 1)
    h /= np.sqrt((h ** 2).sum()); h[0] = 0.5
    for ort in z.uniform(0.25, sekunden * 0.55, 4): h[int(ort * R)] += z.uniform(0.15, 0.4) * np.exp(-ort)
    return fftconvolve(x, h)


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
