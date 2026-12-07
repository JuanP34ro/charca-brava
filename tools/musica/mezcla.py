"""Mesa de mezcla: coloca notas en el tiempo, añade reverberación y deja cada pista lista para el juego.

- Bucles sin costura: lo que suena después del final (colas, reverberación) se suma al principio, y la
  reverberación es circular, así que al volver a empezar no hay corte ni hueco.
- Volumen medido como en la radio (LUFS, BS.1770) y limitador con margen, para que todas las pistas
  suenen parejas y los efectos del combate se sigan oyendo por encima.
"""
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy import fft as sfft
from scipy import ndimage, signal
from scipy.io import wavfile

from sintes import SR, filt, note, hz, rand


def reverb_ir(t60=2.2, predelay=0.02, seed=11):
    """Respuesta de una sala: ruido que se apaga antes en los agudos, con primeras reflexiones."""
    rng = np.random.default_rng(seed)
    n = int((t60 + predelay + 0.1) * SR)
    t = np.arange(n) / SR
    ir = np.zeros((2, n))
    bands = [('lowpass', 500, 1.15), ('bandpass', [500, 2000], 1.0), ('bandpass', [2000, 6000], 0.6), ('highpass', 6000, 0.3)]
    for ch in range(2):
        raw = rng.standard_normal(n)
        for kind, freq, k in bands:
            ir[ch] += filt(raw, kind, freq) * 10 ** (-3 * t / (t60 * k))
        ir[ch] *= np.clip((t - predelay) / 0.02, 0, 1)
        for ms, gain in ((7, 0.5), (13, 0.35), (21, 0.3), (29, 0.22), (41, 0.15)):
            d = int((predelay + ms / 1000 + rng.uniform(-0.002, 0.002)) * SR)
            ir[ch, d] += gain * (1 if rng.random() > 0.5 else -1) * 6
    ir /= np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    return ir


def shelf(x, freq, gain_db, kind):
    """Estantería RBJ (graves o agudos) de `gain_db` dB a partir de `freq`."""
    A = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * freq / SR
    alpha = np.sin(w0) / (2 / np.sqrt(2))
    cw, sq = np.cos(w0), 2 * np.sqrt(A) * alpha
    if kind == 'high':
        b = [A * ((A + 1) + (A - 1) * cw + sq), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - sq)]
        a = [(A + 1) - (A - 1) * cw + sq, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - sq]
    else:
        b = [A * ((A + 1) - (A - 1) * cw + sq), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - sq)]
        a = [(A + 1) + (A - 1) * cw + sq, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - sq]
    return signal.lfilter(b, a, x, axis=-1)


def k_weight(x):
    """Filtro K de BS.1770 (para medir sonoridad)."""
    w0 = 2 * np.pi * 1500 / SR
    A = 10 ** (4.0 / 40)
    alpha = np.sin(w0) / (2 / np.sqrt(2))
    cw = np.cos(w0)
    b = [A * ((A + 1) + (A - 1) * cw + 2 * np.sqrt(A) * alpha), -2 * A * ((A - 1) + (A + 1) * cw),
         A * ((A + 1) + (A - 1) * cw - 2 * np.sqrt(A) * alpha)]
    a = [(A + 1) - (A - 1) * cw + 2 * np.sqrt(A) * alpha, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - 2 * np.sqrt(A) * alpha]
    y = signal.lfilter(b, a, x, axis=-1)
    w0 = 2 * np.pi * 38 / SR
    alpha = np.sin(w0) / (2 * 0.5)
    cw = np.cos(w0)
    b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]
    a = [1 + alpha, -2 * cw, 1 - alpha]
    return signal.lfilter(b, a, y, axis=-1)


def lufs(x):
    y = k_weight(x)
    block, hop = int(0.4 * SR), int(0.1 * SR)
    if y.shape[1] < block:
        return -70.0
    c = np.concatenate([np.zeros((y.shape[0], 1)), np.cumsum(y ** 2, axis=1)], axis=1)
    starts = np.arange(0, y.shape[1] - block + 1, hop)
    z = ((c[:, starts + block] - c[:, starts]) / block).sum(axis=0)
    z = z[z > 0]
    loud = -0.691 + 10 * np.log10(z)
    z = z[loud > -70]
    rel = -0.691 + 10 * np.log10(z.mean()) - 10
    z = z[-0.691 + 10 * np.log10(z) > rel]
    return float(-0.691 + 10 * np.log10(z.mean()))


class Track:
    """Una pista: `length` segundos de música. En bucle, el final enlaza con el principio."""

    def __init__(self, name, length, loop=True, ring=2.5, target=-22.0, t60=2.2, room=0.22, seed=1):
        import sintes
        sintes.seed(seed)
        self.name, self.loop, self.target, self.room = name, loop, target, room
        self.N = int(round(length * SR))
        if loop:  # bloques enteros de AAC (1024 muestras): el bucle no lleva relleno al final
            self.N = int(round(self.N / 1024)) * 1024
        self.ring = int(ring * SR)
        size = self.N + int(8 * SR)
        self.dry = np.zeros((2, size))
        self.wet = np.zeros((2, size))
        self.ir = reverb_ir(t60)
        self.notes = 0

    def add(self, x, at, pan=0.0, gain=1.0, rev=0.25):
        x = np.asarray(x, dtype=float)
        if x.ndim == 1:
            th = (pan + 1) * np.pi / 4
            x = np.stack([x * np.cos(th), x * np.sin(th)]) * np.sqrt(2)
        elif pan:
            x = x * np.array([[min(1, 1 - pan)], [min(1, 1 + pan)]])
        start = int(round(at * SR))
        if self.loop:
            start %= self.N
        elif start < 0:
            x, start = x[:, -start:], 0
        end = start + x.shape[1]
        if end > self.dry.shape[1]:
            grow = end - self.dry.shape[1] + SR
            self.dry = np.pad(self.dry, ((0, 0), (0, grow)))
            self.wet = np.pad(self.wet, ((0, 0), (0, grow)))
        self.dry[:, start:end] += x * gain
        self.wet[:, start:end] += x * gain * rev
        self.notes += 1

    def _fold(self, buf):
        out = buf[:, :self.N].copy()
        k = self.N
        while k < buf.shape[1]:
            seg = buf[:, k:k + self.N]
            out[:, :seg.shape[1]] += seg
            k += self.N
        return out

    def render(self):
        if self.loop:
            dry, wet = self._fold(self.dry), self._fold(self.wet)
            ir = self._fold(np.pad(self.ir, ((0, 0), (0, max(0, self.N - self.ir.shape[1])))))
            spec = sfft.rfft(wet, axis=1) * sfft.rfft(ir, axis=1)
            mix = dry + sfft.irfft(spec, n=self.N, axis=1) * self.room * 6
        else:
            last = np.nonzero(np.abs(self.dry).max(axis=0) > 1e-5)[0]
            stop = max(self.N + self.ring, (last[-1] if len(last) else 0))
            stop = min(stop, self.N + self.ring)
            dry, wet = self.dry[:, :stop], self.wet[:, :stop]
            rev = np.stack([signal.fftconvolve(wet[c], self.ir[c])[:stop] for c in range(2)])
            mix = dry + rev * self.room * 6
            fade = int(min(self.ring, 1.5 * SR))
            mix[:, -fade:] *= np.linspace(1, 0, fade) ** 2
        return self.master(mix)

    def master(self, x):
        mode = 'wrap' if self.loop else 'nearest'
        pre = int(1.5 * SR)
        if self.loop:  # filtros con memoria: se calientan con el final del bucle para que no haya costura
            x = np.concatenate([x[:, -pre:], x], axis=1)
        # Ecualización final: fuera el subgrave que un móvil no reproduce, menos barro y algo más de brillo.
        x = filt(x, 'highpass', 45, order=4)
        x = shelf(x, 120, -5.0, 'low')
        x = shelf(x, 3000, 4.0, 'high')
        if self.loop:
            x = x[:, pre:]
        # Compresión suave («pegamento»): nivel RMS de 40 ms, 2:1 por encima de -20 dB.
        level = np.sqrt(ndimage.uniform_filter1d((x ** 2).mean(axis=0), int(0.04 * SR), mode=mode)) + 1e-9
        db = 20 * np.log10(level)
        over = np.maximum(db - (-20), 0)
        gain_db = -over * (1 - 1 / 2.0)
        gain = 10 ** (ndimage.uniform_filter1d(gain_db, int(0.12 * SR), mode=mode) / 20)
        x = x * gain
        x = x * 10 ** ((self.target - lufs(x)) / 20)
        # Limitador con anticipación (sin fase): nunca pasa de -1,5 dBFS.
        ceiling = 10 ** (-1.5 / 20)
        need = np.minimum(1.0, ceiling / (np.abs(x).max(axis=0) + 1e-12))
        look = int(0.004 * SR)
        g = ndimage.minimum_filter1d(need, 2 * look + 1, mode=mode)
        g = ndimage.uniform_filter1d(g, look + 1, mode=mode)
        x = x * np.minimum(g, need)
        return x.astype(np.float32)


def encode(x, path, bitrate='96k'):
    """Guarda en AAC (.m4a), el formato que el iPhone reproduce de forma nativa.

    La lista de edición del .m4a (retardo del codificador y duración exacta) va en muestras
    (`movie_timescale` = SR), no en milésimas: así el bucle cierra justo en su última muestra.
    """
    path = Path(path)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / 'pista.wav'
        wavfile.write(wav, SR, x.T)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(wav), '-c:a', 'aac', '-b:a', bitrate, '-aac_coder', 'twoloop',
                        '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-movie_timescale', str(SR),
                        '-movflags', '+faststart', str(path)], check=True)
    return path


def decode(path):
    """Lee un .m4a con ffmpeg (para comprobar duración y costuras)."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T


def seam(x):
    """Salto en la costura comparado con los saltos normales (≈1 si no se nota)."""
    d = np.abs(np.diff(x, axis=1)).max(axis=0)
    jump = np.abs(x[:, 0] - x[:, -1]).max()
    return float(jump / (np.percentile(d, 99.5) + 1e-9))
