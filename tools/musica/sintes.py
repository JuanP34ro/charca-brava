"""Instrumentos sintetizados para la banda sonora de Charca Brava (solo numpy y scipy).

Cada función devuelve una nota ya tocada: un array mono (n,) o estéreo (2, n) a SR muestras por segundo.
No hay muestras grabadas: todo sale de fórmulas (parciales que se apagan, ondas filtradas, ruido),
así que no hay licencias de terceros. El azar va sembrado: dos ejecuciones dan el mismo audio.
"""
import numpy as np
from scipy import signal

SR = 44100
TAU = 2 * np.pi
_rng = np.random.default_rng(7)


def seed(value):
    """Reinicia el azar (cada pista lo hace al empezar, para que el resultado no dependa del orden)."""
    global _rng
    _rng = np.random.default_rng(value)
    _cache.clear()


def rand():
    return _rng


NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def note(name):
    """'C#5' -> 73, 'Bb3' -> 58, 'D4' -> 62."""
    if isinstance(name, (int, float)):
        return name
    i, acc = 1, 0
    while name[i] in '#b':
        acc += 1 if name[i] == '#' else -1
        i += 1
    return 12 * (int(name[i:]) + 1) + NAMES[name[0]] + acc


def hz(n):
    return 440.0 * 2 ** ((note(n) - 69) / 12)


def tt(n):
    return np.arange(n) / SR


def smooth(t, a):
    """Subida suave de 0 a 1 en `a` segundos (smoothstep)."""
    x = np.clip(t / max(a, 1e-4), 0, 1)
    return x * x * (3 - 2 * x)


def release(t, start, r):
    """1 hasta `start`; después cae unos 60 dB en `r` segundos."""
    return np.where(t < start, 1.0, np.exp(-np.maximum(t - start, 0) * 6.9 / max(r, 1e-3)))


def fade_end(x, ms=6):
    k = int(SR * ms / 1000)
    if k and x.shape[-1] > k:
        x[..., -k:] *= np.linspace(1, 0, k)
    return x


def sos(kind, freq, order=2, q=None):
    nyq = SR / 2 * 0.98
    if isinstance(freq, (list, tuple)):
        freq = [min(max(f, 20), nyq) for f in freq]
    else:
        freq = min(max(freq, 20), nyq)
    return signal.butter(order, freq, kind, fs=SR, output='sos')


def filt(x, kind, freq, order=2):
    return signal.sosfilt(sos(kind, freq, order), x, axis=-1)


def peak(x, freq, q, gain):
    """Suma una resonancia (paso banda) de ganancia `gain` a la señal."""
    b, a = signal.iirpeak(min(freq, SR * 0.45), q, fs=SR)
    return x + gain * signal.lfilter(b, a, x, axis=-1)


def noise(n):
    return _rng.standard_normal(n)


# ───────── osciladores de tabla (sin aliasing) ─────────
_tables = {}


def table(kind, fmax):
    harmonics = int(max(1, min(SR / 2.2 / max(fmax, 1), 160)))
    key = (kind, harmonics)
    if key not in _tables:
        size = 4096
        k = np.arange(1, harmonics + 1)
        if kind == 'saw':
            amps = 1 / k
        elif kind == 'square':
            amps = np.where(k % 2 == 1, 1 / k, 0)
        elif kind == 'reed':
            amps = np.where(k % 2 == 1, 1 / k, 0.3 / k)
        else:
            raise ValueError(kind)
        ph = np.arange(size) / size
        wave = np.zeros(size)
        for kk, a in zip(k, amps):
            if a:
                wave += a * np.sin(TAU * kk * ph)
        _tables[key] = wave / np.abs(wave).max()
    return _tables[key]


def osc(kind, freq):
    """Oscilador de tabla con frecuencia variable `freq` (array en Hz)."""
    wave = table(kind, float(np.max(freq)))
    size = len(wave)
    x = (np.cumsum(freq) / SR % 1.0) * size
    i = x.astype(np.int64)
    fr = x - i
    return wave[i] * (1 - fr) + wave[(i + 1) % size] * fr


def vibrato(t, rate, depth, delay=0.18, ramp=0.35, phase=None):
    ph = _rng.uniform(0, TAU) if phase is None else phase
    return 1 + depth * smooth(t - delay, ramp) * np.sin(TAU * rate * t + ph)


# ───────── parciales que se apagan (cuerdas pulsadas, láminas, campanas) ─────────
def partials(f, n, modes):
    t = tt(n)
    out = np.zeros(n)
    for ratio, amp, tau in modes:
        fr = f * ratio
        if fr >= SR * 0.45 or amp <= 0:
            continue
        m = int(min(n, tau * 7.5 * SR))
        out[:m] += amp * np.exp(-t[:m] / tau) * np.sin(TAU * fr * t[:m])
    return out


def string_modes(f, count, beta, tilt, tau0, slope, inharm=8e-5):
    modes = []
    for k in range(1, count + 1):
        amp = abs(np.sin(np.pi * k * beta)) / k ** tilt
        modes.append((k * np.sqrt(1 + inharm * k * k), amp, tau0 / (1 + slope * (k - 1))))
    return modes


def click(n, freq, decay, kind='band'):
    t = tt(n)
    x = noise(n) * np.exp(-t / decay)
    if kind == 'band':
        return filt(x, 'bandpass', [freq * 0.6, freq * 1.6])
    return filt(x, kind, freq)


def norm(x, level=0.5):
    p = np.abs(x).max()
    return x * (level / p) if p > 0 else x


# ───────── caché de notas: una nota idéntica se sintetiza una vez ─────────
_cache = {}


def cached(fn):
    def wrapper(*args, **kw):
        key = (fn.__name__, tuple(round(a, 4) if isinstance(a, float) else a for a in args), tuple(sorted(kw.items())))
        if key not in _cache:
            _cache[key] = fn(*args, **kw)
        return _cache[key]
    wrapper.__name__ = fn.__name__
    return wrapper


# ───────── instrumentos ─────────
@cached
def harp(f, vel=0.7):
    T = float(np.clip(1.0 + 320 / f, 1.2, 4.0))
    n = int(T * SR)
    x = partials(f, n, string_modes(f, 24, 0.19, 1.2 - 0.25 * vel, 0.5 * T, 0.25))
    x += click(n, min(f * 4, 6000), 0.004) * 0.06
    x *= smooth(tt(n), 0.0015)
    return fade_end(norm(x, 0.45 * vel))


@cached
def pizz(f, vel=0.7, length=1.0):
    T = float(np.clip((0.35 + 110 / f) * length, 0.25, 1.4))
    n = int(T * SR)
    x = np.zeros(n)
    for cents, delay in ((0, 0), (6, 0.006), (-5, 0.011)):  # una sección, no un solo violín
        fr = f * 2 ** (cents / 1200)
        d = int(delay * SR)
        x[d:] += partials(fr, n - d, string_modes(fr, 16, 0.3, 1.55, 0.42 * T, 0.55))
    x += click(n, 900, 0.006) * 0.12
    x = peak(x, 320, 1.5, 0.6)
    x *= smooth(tt(n), 0.002)
    return fade_end(norm(x, 0.45 * vel))


@cached
def bass(f, vel=0.7, length=1.0):
    """Contrabajo pulsado."""
    T = float(np.clip(1.1 * length, 0.3, 1.6))
    n = int(T * SR)
    x = partials(f, n, string_modes(f, 14, 0.22, 1.35, 0.55 * T, 0.5))
    x += click(n, 500, 0.008) * 0.1
    x = filt(x, 'lowpass', 2400)
    x *= smooth(tt(n), 0.003)
    return fade_end(norm(x, 0.5 * vel))


@cached
def marimba(f, vel=0.7):
    T = float(np.clip(0.25 + 140 / f, 0.32, 1.1))
    n = int(T * SR)
    modes = [(1, 1, 0.42 * T), (1.0015, 0.3, 0.42 * T), (3.93, 0.3 * (0.4 + 0.6 * vel), 0.1 * T), (9.24, 0.1 * vel, 0.035 * T)]
    x = partials(f, n, modes) + click(n, 2200, 0.0018, 'lowpass') * 0.08
    x *= smooth(tt(n), 0.0012)
    return fade_end(norm(x, 0.45 * vel))


@cached
def celesta(f, vel=0.6):
    T = float(np.clip(0.9 + 400 / f, 1.0, 2.6))
    n = int(T * SR)
    modes = [(1, 1, 0.45 * T), (2.0, 0.07, 0.25 * T), (4.0, 0.06 * vel, 0.05 * T), (5.4, 0.05 * vel, 0.03), (8.93, 0.025 * vel, 0.015)]
    x = partials(f, n, modes) * smooth(tt(n), 0.002)
    return fade_end(norm(x, 0.4 * vel))


@cached
def glock(f, vel=0.6):
    n = int(2.6 * SR)
    modes = [(1, 1, 1.2), (2.76, 0.3 * vel, 0.35), (5.40, 0.14 * vel, 0.14), (8.93, 0.06 * vel, 0.06)]
    x = partials(f, n, modes) + click(n, 7000, 0.0015, 'highpass') * 0.05
    return fade_end(norm(x, 0.35 * vel))


@cached
def bell(f, vel=0.8):
    """Campana grande (parciales de campana de iglesia, con batido)."""
    n = int(6.5 * SR)
    base = [(0.5, 0.45, 5.0), (1.0, 0.8, 3.4), (1.183, 0.55, 2.6), (1.506, 0.3, 2.0), (2.0, 0.5, 1.6),
            (2.514, 0.22, 1.1), (2.662, 0.15, 0.9), (3.011, 0.15, 0.7), (4.166, 0.08, 0.45)]
    modes = base + [(r * (1 + 0.4 / (f * r)), a * 0.5, tau) for r, a, tau in base]
    x = partials(f, n, modes) + click(n, 3000, 0.006, 'highpass') * 0.05
    return fade_end(norm(x * smooth(tt(n), 0.002), 0.5 * vel))


@cached
def flute(f, dur, vel=0.7, vib=1.0, breath=1.0):
    rel = 0.1
    n = int((dur + rel + 0.03) * SR)
    t = tt(n)
    fc = f * (1 - 0.012 * np.exp(-t / 0.03))
    if dur > 0.3:
        fc = fc * vibrato(t, 5.2, 0.0045 * vib, delay=0.2, ramp=0.3)
    ph = TAU * np.cumsum(fc) / SR
    tone = np.sin(ph) + 0.2 * np.sin(2 * ph + 0.4) + 0.07 * np.sin(3 * ph + 1.1) + 0.025 * np.sin(4 * ph)
    air = filt(noise(n), 'bandpass', [f * 0.9, f * 3.2]) * 0.06 * breath
    chiff = filt(noise(n), 'highpass', 2500) * np.exp(-t / 0.025) * 0.08 * breath
    env = (1 - np.exp(-t / 0.022)) * (0.92 + 0.08 * smooth(t, max(dur, 0.05))) * release(t, dur, rel)
    x = (tone + air) * env + chiff * release(t, dur, rel)
    return fade_end(norm(x, 0.4 * vel))


@cached
def strings(f, dur, vel=0.6, attack=0.22, rel=0.5, voices=4, bright=0.5, trem=0.0, vib=1.0):
    """Sección de cuerda con arco (estéreo): varias voces algo desafinadas, filtradas y con vibrato."""
    n = int((dur + rel * 1.2 + 0.05) * SR)
    t = tt(n)
    out = np.zeros((2, n))
    for v in range(voices):
        cents = (v - (voices - 1) / 2) * 5 + _rng.normal(0, 2)
        drift = 1 + 0.0012 * np.sin(TAU * 0.37 * t + _rng.uniform(0, TAU))
        fc = f * 2 ** (cents / 1200) * drift * vibrato(t, 5.0 + _rng.uniform(-0.4, 0.4), 0.0035 * vib, delay=0.12, ramp=0.4)
        x = osc('saw', fc)
        p = v / (voices - 1) if voices > 1 else 0.5
        out[0] += x * np.cos(p * np.pi / 2)
        out[1] += x * np.sin(p * np.pi / 2)
    out /= voices ** 0.7
    cutoff = float(np.clip(f * 3.5 + 3200 * bright * vel, 700, 9000))
    out = filt(filt(out, 'lowpass', cutoff), 'highpass', 70)
    out = peak(out, 450, 1.2, 0.35)
    env = smooth(t, attack) * release(t, dur, rel)
    if trem:
        env = env * (1 - trem * 0.5 * (1 + np.sin(TAU * 12.5 * t + 0.6 * np.sin(TAU * 1.3 * t))))
    out *= env
    bow = filt(noise(n), 'bandpass', [cutoff * 0.5, cutoff * 1.2]) * 0.015 * smooth(t, attack) * np.exp(-t / 0.15)
    out += bow
    return fade_end(norm(out, 0.4 * vel))


@cached
def spiccato(f, vel=0.7, dur=0.12, bright=0.6):
    """Cuerda corta y saltada, para los ostinatos."""
    n = int((dur + 0.18) * SR)
    t = tt(n)
    out = np.zeros((2, n))
    for v, cents in enumerate((-6, 0, 7)):
        fc = f * 2 ** (cents / 1200)
        x = osc('saw', np.full(n, fc))
        p = v / 2
        out[0] += x * np.cos(p * np.pi / 2)
        out[1] += x * np.sin(p * np.pi / 2)
    cutoff = float(np.clip(f * 4 + 4000 * bright * vel, 900, 9000))
    out = filt(filt(out, 'lowpass', cutoff), 'highpass', 60)
    env = smooth(t, 0.006) * (0.55 + 0.45 * np.exp(-t / 0.04)) * release(t, dur, 0.09)
    out = out * env + filt(noise(n), 'bandpass', [1500, 5000]) * np.exp(-t / 0.01) * 0.03
    return fade_end(norm(out, 0.4 * vel))


VOWELS = {
    'a': [(730, 1.0, 90), (1150, 0.55, 110), (2650, 0.22, 160), (3500, 0.08, 220)],
    'o': [(470, 1.0, 70), (820, 0.55, 80), (2800, 0.12, 110), (3500, 0.05, 200)],
    'u': [(330, 1.0, 55), (700, 0.3, 65), (2530, 0.06, 170)],
}


@cached
def choir(f, dur, vel=0.6, vowel='a', attack=0.35, rel=0.7, voices=6):
    n = int((dur + rel * 1.2 + 0.05) * SR)
    t = tt(n)
    src = np.zeros((2, n))
    for v in range(voices):
        cents = _rng.normal(0, 9)
        fc = f * 2 ** (cents / 1200) * vibrato(t, 4.6 + _rng.uniform(-0.5, 0.5), 0.006, delay=0.1, ramp=0.5)
        x = osc('saw', fc)
        p = v / (voices - 1)
        src[0] += x * np.cos(p * np.pi / 2)
        src[1] += x * np.sin(p * np.pi / 2)
    src /= voices ** 0.7
    src += filt(noise(n), 'highpass', 1500) * 0.06
    out = src * 0.04
    for freq, gain, bw in VOWELS[vowel]:
        b, a = signal.iirpeak(freq, freq / bw, fs=SR)
        out = out + gain * signal.lfilter(b, a, src, axis=-1)
    out = filt(out, 'lowpass', 5500)
    out *= smooth(t, attack) * release(t, dur, rel)
    return fade_end(norm(out, 0.4 * vel))


BRASS = {
    'horn': dict(voices=3, attack=0.07, dark=2.2, bright=6.0, mix=0.55, det=5),
    'trumpet': dict(voices=2, attack=0.035, dark=3.0, bright=12.0, mix=0.8, det=4),
    'trombone': dict(voices=2, attack=0.05, dark=2.5, bright=9.0, mix=0.7, det=4),
    'tuba': dict(voices=2, attack=0.07, dark=2.5, bright=6.0, mix=0.5, det=3),
}


@cached
def brass(f, dur, vel=0.7, kind='horn', to=None, wobble=0.0):
    p = BRASS[kind]
    rel = 0.16
    n = int((dur + rel * 1.3 + 0.03) * SR)
    t = tt(n)
    fc = f * (1 - 0.022 * np.exp(-t / 0.04))
    if to is not None:  # glisando hasta la nota `to` (Hz) a lo largo de la nota
        fc = fc * (to / f) ** np.clip(t / max(dur, 1e-3), 0, 1)
    if wobble:
        fc = fc * (1 + wobble * smooth(t, dur * 0.6) * np.sin(TAU * 6.5 * t))
    if dur > 0.4:
        fc = fc * vibrato(t, 5.0, 0.003, delay=0.25, ramp=0.4)
    raw = np.zeros(n)
    for v in range(p['voices']):
        cents = (v - (p['voices'] - 1) / 2) * p['det']
        raw += osc('saw', fc * 2 ** (cents / 1200))
    raw /= p['voices']
    dark = filt(raw, 'lowpass', f * p['dark'])
    brightp = filt(raw, 'lowpass', min(f * p['bright'], 8000))
    env = smooth(t, p['attack']) * (0.8 + 0.2 * np.exp(-t / 0.15)) * release(t, dur, rel)
    b = np.clip(env * vel, 0, 1) ** 1.5 * p['mix']
    x = (dark * (1 - b) + brightp * b) * env
    return fade_end(norm(x, 0.42 * vel))


@cached
def bassoon(f, dur, vel=0.7, staccato=False):
    rel = 0.06 if staccato else 0.1
    n = int((dur + rel * 1.3 + 0.03) * SR)
    t = tt(n)
    fc = f * (1 - 0.01 * np.exp(-t / 0.02))
    if dur > 0.35:
        fc = fc * vibrato(t, 5.0, 0.004, delay=0.2)
    raw = osc('reed', fc)
    x = filt(raw, 'lowpass', 2800) * 0.35
    x = peak(x, 480, 2.5, 1.6)
    x = peak(x, 1200, 4.0, 0.7)
    x += filt(noise(n), 'bandpass', [300, 1800]) * 0.02
    env = (1 - np.exp(-t / (0.012 if staccato else 0.025))) * release(t, dur, rel)
    return fade_end(norm(x * env, 0.42 * vel))


# ───────── percusión ─────────
@cached
def taiko(vel=0.8, size=1.0):
    n = int(1.6 * SR)
    t = tt(n)
    f0 = 70 / size
    fcurve = f0 * (1 + 0.8 * np.exp(-t / 0.035))
    body = np.sin(TAU * np.cumsum(fcurve) / SR) * np.exp(-t / 0.32)
    over = (np.sin(TAU * f0 * 1.59 * t) * np.exp(-t / 0.16) * 0.45 + np.sin(TAU * f0 * 2.3 * t) * np.exp(-t / 0.08) * 0.3)
    stick = click(n, 1500, 0.012, 'lowpass') * 0.45
    skin = click(n, 420, 0.11) * 0.35
    x = body + over + stick + skin
    x = np.tanh(1.6 * x) / np.tanh(1.6)
    return fade_end(norm(x, 0.6 * vel))


@cached
def timpani(f, vel=0.7):
    n = int(2.8 * SR)
    t = tt(n)
    modes = [(1, 1, 1.5), (1.505, 0.55, 0.9), (1.993, 0.35, 0.7), (2.44, 0.18, 0.45), (2.9, 0.1, 0.3)]
    x = partials(f, n, modes)
    x += np.sin(TAU * f * 0.62 * t) * np.exp(-t / 0.08) * 0.6
    x += click(n, 700, 0.01, 'lowpass') * 0.25
    return fade_end(norm(x * smooth(t, 0.002), 0.55 * vel))


@cached
def frame(vel=0.7, pitch=1.0):
    """Tambor de marco grave (pulso de la giga)."""
    n = int(0.6 * SR)
    t = tt(n)
    fcurve = 95 * pitch * (1 + 0.5 * np.exp(-t / 0.02))
    x = np.sin(TAU * np.cumsum(fcurve) / SR) * np.exp(-t / 0.2)
    x += click(n, 600, 0.03) * 0.3 + click(n, 2500, 0.006) * 0.08
    return fade_end(norm(x, 0.5 * vel))


@cached
def snare(vel=0.6, tone=1.0):
    n = int(0.45 * SR)
    t = tt(n)
    head = (np.sin(TAU * 185 * tone * t) * 0.6 + np.sin(TAU * 330 * tone * t) * 0.3) * np.exp(-t / 0.05)
    wires = filt(noise(n), 'bandpass', [1800, 9000]) * np.exp(-t / 0.13)
    x = head * 0.7 + wires * 0.9
    return fade_end(norm(x * smooth(t, 0.0008), 0.42 * vel))


@cached
def shaker(vel=0.4):
    n = int(0.16 * SR)
    t = tt(n)
    x = filt(noise(n), 'bandpass', [5000, 12000]) * smooth(t, 0.012) * np.exp(-np.maximum(t - 0.012, 0) / 0.035)
    return fade_end(norm(x, 0.25 * vel))


@cached
def tambourine(vel=0.5):
    n = int(0.5 * SR)
    t = tt(n)
    x = np.zeros(n)
    for _ in range(10):
        d = int(_rng.uniform(0, 0.006) * SR)
        fr = _rng.uniform(5200, 11000)
        x[d:] += np.sin(TAU * fr * t[: n - d]) * np.exp(-t[: n - d] / _rng.uniform(0.06, 0.16)) * _rng.uniform(0.3, 1)
    x = x * 0.25 + filt(noise(n), 'highpass', 6000) * np.exp(-t / 0.05) * 0.6
    x += click(n, 400, 0.01) * 0.15
    return fade_end(norm(x, 0.3 * vel))


@cached
def castanets(vel=0.5):
    n = int(0.12 * SR)
    t = tt(n)
    x = click(n, 2300, 0.012) + np.sin(TAU * 1850 * t) * np.exp(-t / 0.018) * 0.4
    d = int(0.016 * SR)
    x[d:] += x[: n - d] * 0.6
    return fade_end(norm(x, 0.3 * vel))


@cached
def clap(vel=0.5):
    n = int(0.25 * SR)
    t = tt(n)
    raw = noise(n)
    env = np.zeros(n)
    for ms in (0, 9, 19):
        d = int(ms / 1000 * SR)
        env[d:] += np.exp(-t[: n - d] / 0.006)
    env += np.exp(-t / 0.06) * 0.5 * (t > 0.02)
    x = filt(filt(raw * env, 'bandpass', [800, 3500]), 'highpass', 600)
    return fade_end(norm(x, 0.3 * vel))


@cached
def woodblock(vel=0.5, pitch=1.0):
    n = int(0.15 * SR)
    t = tt(n)
    x = np.sin(TAU * 950 * pitch * t) * np.exp(-t / 0.045) + np.sin(TAU * 2650 * pitch * t) * np.exp(-t / 0.015) * 0.5
    x += click(n, 3000, 0.002) * 0.2
    return fade_end(norm(x, 0.3 * vel))


@cached
def triangle(vel=0.4):
    n = int(2.0 * SR)
    f = 1650
    x = partials(f, n, [(1, 1, 1.2), (2.76, 0.6, 0.9), (3.55, 0.4, 0.8), (4.31, 0.35, 0.6), (5.4, 0.25, 0.5)])
    return fade_end(norm(x, 0.18 * vel))


def _metal(n, count, lo, hi, tau_lo, tau_hi):
    t = tt(n)
    x = np.zeros(n)
    for _ in range(count):
        fr = np.exp(_rng.uniform(np.log(lo), np.log(hi)))
        tau = _rng.uniform(tau_lo, tau_hi)
        m = int(min(n, tau * 7 * SR))
        x[:m] += np.sin(TAU * fr * t[:m] + _rng.uniform(0, TAU)) * np.exp(-t[:m] / tau) / np.sqrt(fr / lo)
    return x


@cached
def cymbal(vel=0.7, length=2.6):
    n = int(length * SR)
    t = tt(n)
    hiss = filt(noise(n), 'highpass', 3500) * (np.exp(-t / (length * 0.25)) + np.exp(-t / 0.03))
    ring = _metal(n, 45, 400, 9000, length * 0.12, length * 0.35)
    x = hiss * 0.8 + norm(ring, 1) * 0.35
    return fade_end(norm(x * smooth(t, 0.001), 0.4 * vel))


def swell(length, vel=0.6):
    """Platillo suspendido que crece hasta el final (redoble con baqueta blanda)."""
    n = int(length * SR)
    t = tt(n)
    x = filt(noise(n), 'highpass', 2500) * 0.7 + norm(_metal(n, 30, 500, 8000, 0.4, 1.2), 1) * 0.3
    env = (t / length) ** 2.2
    return fade_end(norm(x * env, 0.3 * vel), 4)


@cached
def gong(vel=0.8, length=6.0):
    """Tam-tam: florece despacio. Con `length` corto se apaga (con la mano) a tiempo."""
    n = int(6.0 * SR)
    t = tt(n)
    x = norm(_metal(n, 40, 70, 900, 1.2, 4.0), 1) * (1 - np.exp(-t / 0.25))
    x += filt(noise(n), 'bandpass', [1500, 6000]) * np.exp(-t / 1.2) * 0.12 * smooth(t, 0.2)
    x += click(n, 300, 0.05) * 0.3
    x *= release(t, max(length - 0.5, 0.1), 0.5)
    return fade_end(norm(x, 0.5 * vel))


@cached
def boom(vel=0.8):
    """Golpe grave de cine (con un armónico para que se oiga en altavoces pequeños)."""
    n = int(2.0 * SR)
    t = tt(n)
    fcurve = 36 + 46 * np.exp(-t / 0.18)
    ph = TAU * np.cumsum(fcurve) / SR
    x = (np.sin(ph) + 0.35 * np.sin(2 * ph)) * np.exp(-t / 0.55)
    x += click(n, 900, 0.03, 'lowpass') * 0.4
    x = np.tanh(1.8 * x) / np.tanh(1.8)
    return fade_end(norm(x, 0.6 * vel))


def riser(length, vel=0.5):
    """Soplido que sube (ruido en bandas que se encienden una tras otra)."""
    n = int(length * SR)
    t = tt(n)
    x = np.zeros(n)
    bands = [250, 500, 1000, 2000, 4000, 8000]
    raw = noise(n)
    for i, fr in enumerate(bands):
        centre = (i + 1) / len(bands) * length
        width = length * 0.35
        env = np.exp(-((t - centre) / width) ** 2)
        x += filt(raw, 'bandpass', [fr * 0.7, fr * 1.4]) * env
    x *= (t / length) ** 1.5
    return fade_end(norm(x, 0.3 * vel), 4)


@cached
def guiro(vel=0.4, length=0.22, rate=38.0):
    """Güiro: suena a croar de rana."""
    n = int((length + 0.05) * SR)
    t = tt(n)
    x = np.zeros(n)
    raw = noise(n)
    k = 0.0
    while k < length:
        d = int(k * SR)
        m = min(n - d, int(0.012 * SR))
        x[d:d + m] += raw[d:d + m] * np.exp(-t[:m] / 0.0035) * (0.6 + 0.4 * np.sin(np.pi * k / length))
        k += 1 / rate
    x = filt(x, 'bandpass', [1800, 4200])
    return fade_end(norm(x, 0.3 * vel))


@cached
def cricket(vel=0.3, pulses=3):
    n = int((pulses * 0.045 + 0.05) * SR)
    t = tt(n)
    gate = np.zeros(n)
    for i in range(pulses):
        d = int(i * 0.045 * SR)
        m = int(0.03 * SR)
        gate[d:d + m] = np.sin(np.pi * np.arange(m) / m) ** 2
    x = np.sin(TAU * 4700 * t) * gate * (1 + 0.3 * np.sin(TAU * 410 * t))
    return fade_end(norm(x, 0.12 * vel))
