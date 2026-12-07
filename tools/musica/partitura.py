"""Herramientas para escribir música: rejillas de compás, melodías en texto, acordes y arpegios."""
import numpy as np

from sintes import (NAMES, bass, bassoon, bell, brass, celesta, choir, flute, glock, harp, hz, marimba, note, pizz, rand,
                    spiccato, strings, timpani)


class Grid:
    """Rejilla de tiempo: `unit` segundos por unidad (corchea en 6/8, negra en 4/4) y `per_bar` unidades por compás."""

    def __init__(self, unit, per_bar, start=0.0):
        self.unit, self.per_bar, self.start = unit, per_bar, start

    @property
    def bar(self):
        return self.unit * self.per_bar

    def t(self, bar, pos=0.0):
        return self.start + (bar * self.per_bar + pos) * self.unit


def dotted(bpm):
    """6/8 con la negra con puntillo a `bpm`: devuelve la duración de una corchea."""
    return 60 / bpm / 3


INST = {
    'harp': lambda f, d, v, **k: harp(f, v),
    'pizz': lambda f, d, v, **k: pizz(f, v, **k),
    'bass': lambda f, d, v, **k: bass(f, v, **k),
    'marimba': lambda f, d, v, **k: marimba(f, v),
    'celesta': lambda f, d, v, **k: celesta(f, v),
    'glock': lambda f, d, v, **k: glock(f, v),
    'bell': lambda f, d, v, **k: bell(f, v),
    'timp': lambda f, d, v, **k: timpani(f, v),
    'flute': lambda f, d, v, **k: flute(f, d, v, **k),
    'strings': lambda f, d, v, **k: strings(f, d, v, **k),
    'spicc': lambda f, d, v, length=0.12, **k: spiccato(f, v, dur=length, **k),
    'choir': lambda f, d, v, **k: choir(f, d, v, **k),
    'horn': lambda f, d, v, **k: brass(f, d, v, kind='horn', **k),
    'trumpet': lambda f, d, v, **k: brass(f, d, v, kind='trumpet', **k),
    'trombone': lambda f, d, v, **k: brass(f, d, v, kind='trombone', **k),
    'tuba': lambda f, d, v, **k: brass(f, d, v, kind='tuba', **k),
    'bassoon': lambda f, d, v, **k: bassoon(f, d, v, **k),
}


def play(tr, inst, p, t, dur, vel=0.7, pan=0.0, gain=1.0, rev=0.25, human=0.004, **kw):
    """Una nota: instrumento, altura (nombre o MIDI), momento y duración en segundos."""
    v = float(np.clip(round(vel * (1 + rand().normal(0, 0.035)) * 20) / 20, 0.05, 1.0))
    if human:
        t += rand().normal(0, human)
    p = note(p) + getattr(tr, 'transpose', 0)
    x = INST[inst](hz(p), round(max(dur, 0.03), 2), v, **kw)
    tr.add(x, t, pan=pan, gain=gain, rev=rev)


def parse(text):
    """'A4:2 A4:1 | D5+F5:3 r:1' -> [([69], 2), ([69], 1), ([74, 77], 3), ([], 1)]."""
    out = []
    for tok in text.split():
        if tok == '|':
            continue
        p, d = tok.rsplit(':', 1)
        out.append(([] if p == 'r' else [note(x) for x in p.split('+')], float(d)))
    return out


def bars(text):
    """Separa una melodía por compases ('|')."""
    return [b.strip() for b in text.split('|') if b.strip()]


def melody(tr, inst, grid, bar, text, transpose=0, legato=0.95, vel=0.7, accent=0.0, **kw):
    """Toca una melodía escrita en texto desde el compás `bar`; devuelve las unidades que dura."""
    pos = 0.0
    for pitches, d in parse(text):
        for p in pitches:
            v = vel * (1 + accent) if (pos % grid.per_bar) == 0 else vel
            play(tr, inst, p + transpose, grid.t(bar, pos), d * grid.unit * legato, min(v, 1.0), **kw)
        pos += d
    return pos


QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'dim': [0, 3, 6], 'sus4': [0, 5, 7],
        'maj7': [0, 4, 7, 11], 'aug': [0, 4, 8]}


def chord(name):
    i = 1
    while i < len(name) and name[i] in '#b':
        i += 1
    root = (NAMES[name[0]] + name[1:i].count('#') - name[1:i].count('b')) % 12
    return root, QUAL[name[i:]]


def tones(name, lo, hi):
    root, ints = chord(name)
    pcs = {(root + i) % 12 for i in ints}
    return [p for p in range(int(lo), int(hi) + 1) if p % 12 in pcs]


def voicing(name, centre, count=4):
    centre = note(centre)
    cand = tones(name, centre - 12, centre + 12)
    return sorted(sorted(cand, key=lambda p: abs(p - centre))[:count])


def root(name, low=36):
    """Fundamental del acorde entre `low` y `low`+11 (por defecto, la octava grave del contrabajo)."""
    r, _ = chord(name)
    return low + (r - low) % 12


def third(name):
    return chord(name)[1][1]


def halves(harm):
    """Armonía por compases -> [(compás, posición, acorde, unidades)] (un acorde o dos por compás de 6/8)."""
    out = []
    for b, h in enumerate(harm):
        if isinstance(h, tuple):
            out += [(b, 0, h[0], 3), (b, 3, h[1], 3)]
        else:
            out.append((b, 0, h, 6))
    return out


def arp68(tr, grid, bar, pos, name, units, inst='harp', low=50, vel=0.45, **kw):
    """Arpegio que rueda en 6/8: fundamental, quinta, octava, décima, octava, quinta."""
    r = root(name, low)
    pattern = [0, 7, 12, 12 + third(name), 12, 7][:int(units)]
    for i, step in enumerate(pattern):
        play(tr, inst, r + step, grid.t(bar, pos + i), grid.unit * 1.5, vel * (1.1 if i == 0 else 0.9), **kw)


def pad(tr, inst, t, dur, name, centre, count=4, vel=0.4, **kw):
    for p in voicing(name, centre, count):
        play(tr, inst, p, t, dur, vel, **kw)
