"""Las pistas de Charca Brava. Cada función compone una y devuelve la pista sin masterizar (Track).

Material común (para que todo suene a la misma película):
- Tema de las ranas («Charca Brava»): 6/8, Re menor, galope de espadachines. Baja por la cadencia
  andaluza (Rem, Do, Sib, La) y en el epílogo se vuelve mayor.
- Tema B: el mismo mundo, más ancho y cantado (oleada 3 y el menú).
- Motivo de Don Zumbón: Re, Mi bemol, Re, Do sostenido... (frigio: medio tono que amenaza y hace gracia).
"""
from sintes import (boom, castanets, clap, cricket, cymbal, frame, gong, guiro, hz, note, rand, riser, shaker, snare, swell,
                    taiko, tambourine, timpani, triangle, woodblock, bell)
from mezcla import Track
from partitura import Grid, arp68, bars, dotted, halves, melody, pad, play, root, tones

THEME_A = ('A4:2 A4:1 D5:2 E5:1 | F5:2 E5:1 D5:2 A4:1 | Bb4:2 C5:1 D5:2 F5:1 | E5:3 C#5:2 A4:1 | '
           'A4:2 A4:1 D5:2 E5:1 | F5:2 G5:1 A5:2 G5:1 | F5:2 E5:1 D5:2 C#5:1 | D5:3 r:3')
HARM_A = ['Dm', 'C', 'Bb', 'A', 'Dm', 'F', ('Bb', 'A'), 'Dm']
THEME_B = ('D5:2 F5:1 Bb5:3 | A5:2 G5:1 E5:3 | F5:2 A5:1 D6:3 | C#6:3 A5:3 | '
           'D6:2 C6:1 Bb5:2 A5:1 | G5:2 F5:1 E5:2 F5:1 | G5:2 A5:1 Bb5:2 G5:1 | A5:6')
HARM_B = ['Bb', 'C', 'Dm', 'A', 'Gm', 'C', 'Gm', 'A']
VILLAIN = 'D3:1 Eb3:1 D3:1 C#3:1 | D3:2 A2:2'
VILLAIN68 = 'D3:2 Eb3:1 D3:2 C#3:1 | D3:3 A2:3'


def first(h):
    return h if isinstance(h, str) else h[0]


def hit(tr, x, t, pan=0.0, gain=1.0, rev=0.15, human=0.003):
    tr.add(x, t + (rand().normal(0, human) if human else 0), pan=pan, gain=gain, rev=rev)


def roll(tr, make, t0, t1, rate, v0, v1, pan=0.0, gain=1.0, rev=0.2):
    """Redoble: golpes seguidos que crecen de `v0` a `v1`."""
    n = max(2, int((t1 - t0) * rate))
    for i in range(n):
        v = v0 + (v1 - v0) * i / (n - 1)
        hit(tr, make(round(v * 20) / 20), t0 + i / rate, pan, gain, rev, human=0.004)


def gliss(tr, inst, low, high, t0, length, vel=0.4, scale=(0, 2, 4, 5, 7, 9, 11), down=False, **kw):
    """Glisando de arpa (o celesta) por una escala, de `low` a `high`."""
    lo, hi = note(low), note(high)
    tonic = lo % 12
    steps = [p for p in range(lo, hi + 1) if (p - tonic) % 12 in scale]
    if down:
        steps = steps[::-1]
    for i, p in enumerate(steps):
        play(tr, inst, p, t0 + length * i / len(steps), 0.4, vel, **kw)


MINOR = (0, 2, 3, 5, 7, 8, 10)


def crickets(tr, length, every=1.5, vel=0.3, start=0.0):
    t = start + rand().uniform(0, every)
    while t < start + length:
        x = cricket(round(rand().uniform(vel * 0.6, vel) * 20) / 20, int(rand().integers(2, 5)))
        hit(tr, x, t, pan=float(rand().uniform(-0.7, 0.7)), rev=0.25, human=0)
        t += rand().uniform(every * 0.5, every * 1.5)


# ───────── menú: noche en la charca ─────────
def menu():
    g = Grid(dotted(60), 6)
    harm = HARM_A + HARM_B
    tr = Track('menu', 16 * g.bar, loop=True, target=-23.5, t60=2.8, room=0.3, seed=101)
    for b, pos, ch, units in halves(harm):
        arp68(tr, g, b, pos, ch, units, low=50, vel=0.34 if b < 8 else 0.4, pan=-0.35, rev=0.38)
        pad(tr, 'strings', g.t(b, pos), units * g.unit + 0.1, ch, 'F4', count=3, vel=0.2 if b < 8 else 0.28,
            attack=0.9, rel=1.2, bright=0.25, pan=0.1, rev=0.4)
        if pos == 0:
            play(tr, 'bass', root(ch), g.t(b), 1.0, 0.34, pan=0.25, rev=0.12, length=1.4)
    melody(tr, 'celesta', g, 0, THEME_A, vel=0.5, pan=-0.2, rev=0.45)
    melody(tr, 'flute', g, 8, THEME_B, transpose=-12, vel=0.48, legato=0.98, pan=-0.1, rev=0.38, vib=0.8)
    for b in range(8, 16, 2):
        play(tr, 'celesta', max(tones(first(harm[b]), 79, 91)), g.t(b, 3), 0.5, 0.22, pan=0.4, rev=0.5)
    for b in range(8, 16):
        hit(tr, frame(0.28, 0.9), g.t(b, 0), rev=0.25)
        hit(tr, frame(0.18, 0.9), g.t(b, 3), rev=0.25)
    hit(tr, guiro(0.26), g.t(3, 4.5), pan=-0.6, rev=0.25)
    hit(tr, guiro(0.22, 0.18), g.t(11, 4.5), pan=0.6, rev=0.25)
    crickets(tr, 16 * g.bar, every=1.6, vel=0.28)
    return tr


# ───────── oleadas: tres actos, cada uno de dos oleadas de 12 s (8 compases de 6/8) ─────────
def groove(tr, g, b, level):
    hit(tr, frame(0.6), g.t(b, 0), rev=0.14)
    hit(tr, frame(0.42, 1.05), g.t(b, 3), rev=0.14)
    for i in (1, 2, 4, 5):
        hit(tr, shaker(0.2 if i in (2, 5) else 0.3), g.t(b, i), pan=0.3, rev=0.08)
    if level >= 2:
        hit(tr, tambourine(0.38), g.t(b, 3), pan=-0.3, rev=0.14)
        hit(tr, snare(0.16), g.t(b, 5), pan=0.05, rev=0.14)
    if level >= 3:
        hit(tr, snare(0.4), g.t(b, 3), rev=0.16)
        hit(tr, frame(0.35, 1.1), g.t(b, 5), rev=0.14)


def bass68(tr, g, b, pos, ch, units, vel=0.55, walk=False):
    r = root(ch)
    play(tr, 'bass', r, g.t(b, pos), g.unit * 2, vel, pan=0.2, rev=0.08)
    if units == 6:
        play(tr, 'bass', r + 7, g.t(b, 3), g.unit * 1.5, vel * 0.85, pan=0.2, rev=0.08)
        if walk:
            play(tr, 'bass', r + 12, g.t(b, 5), g.unit, vel * 0.7, pan=0.2, rev=0.08)


def answer(tr, g, bar, harm, vel=0.38):
    """La marimba contesta a la melodía con notas del acorde a contratiempo."""
    for b, pos, ch, units in halves(harm):
        notes = sorted(tones(ch, 62, 74))[:3]
        for i, step in enumerate((0, 2, 3, 5) if units == 6 else (0, 2)):
            play(tr, 'marimba', notes[i % len(notes)], g.t(bar + b, pos + step), g.unit, vel, pan=0.35, rev=0.2)


def oleadas_1():
    g = Grid(dotted(80), 6)
    harm = HARM_A + HARM_A
    tr = Track('oleadas-1', 16 * g.bar, loop=True, target=-22.5, seed=201)
    for b, pos, ch, units in halves(harm):
        arp68(tr, g, b, pos, ch, units, low=50, vel=0.4, pan=-0.35, rev=0.3)
        bass68(tr, g, b, pos, ch, units)
        pad(tr, 'strings', g.t(b, pos), units * g.unit + 0.05, ch, 'F4', count=3, vel=0.18 if b < 8 else 0.3,
            attack=0.5, rel=0.6, bright=0.3, rev=0.3)
    # Oleada 1: la marimba canta el tema. Oleada 2: la flauta, y la marimba contesta.
    melody(tr, 'marimba', g, 0, THEME_A, vel=0.6, pan=0.25, rev=0.2)
    melody(tr, 'flute', g, 8, THEME_A, vel=0.64, legato=0.92, pan=-0.12, rev=0.3)
    answer(tr, g, 8, HARM_A)
    for b in range(16):
        groove(tr, g, b, 1 if b < 8 else 2)
    for b in range(12, 16):
        pad(tr, 'horn', g.t(b), g.bar * 0.95, first(harm[b]), 'D4', count=2, vel=0.28, pan=0.2, rev=0.3)
    hit(tr, guiro(0.34), g.t(3, 4), pan=-0.55, rev=0.2)
    hit(tr, guiro(0.34, 0.18), g.t(7, 4), pan=0.55, rev=0.2)
    hit(tr, swell(g.unit * 3, 0.32), g.t(15, 3), rev=0.2)
    roll(tr, lambda v: timpani(hz('A2'), v), g.t(15, 3), g.t(16) - 0.05, 14, 0.15, 0.4, pan=-0.15)
    return tr


def oleadas_2():
    g = Grid(dotted(80), 6)
    harm = HARM_B + HARM_A
    tr = Track('oleadas-2', 16 * g.bar, loop=True, target=-22, seed=202)
    for b, pos, ch, units in halves(harm):
        arp68(tr, g, b, pos, ch, units, low=50, vel=0.42, pan=-0.35, rev=0.3)
        bass68(tr, g, b, pos, ch, units, vel=0.6, walk=True)
        pad(tr, 'horn', g.t(b, pos), units * g.unit * 0.97, ch, 'C4', count=3, vel=0.3, pan=0.2, rev=0.3)
    # Oleada 3: el tema B, ancho, en violines y flauta.
    melody(tr, 'strings', g, 0, THEME_B, transpose=-12, vel=0.6, legato=1.0, attack=0.12, rel=0.35, bright=0.55, pan=-0.2, rev=0.32)
    melody(tr, 'flute', g, 0, THEME_B, vel=0.46, legato=0.95, pan=-0.05, rev=0.3)
    # Oleada 4: el tema A con todos.
    melody(tr, 'flute', g, 8, THEME_A, transpose=12, vel=0.48, legato=0.92, pan=-0.05, rev=0.3)
    melody(tr, 'strings', g, 8, THEME_A, vel=0.6, legato=0.97, attack=0.06, rel=0.25, bright=0.6, pan=-0.25, rev=0.3)
    melody(tr, 'trumpet', g, 8, THEME_A, vel=0.38, legato=0.9, pan=0.3, rev=0.28)
    answer(tr, g, 8, HARM_A, vel=0.4)
    for b in range(16):
        groove(tr, g, b, 2 if b < 8 else 3)
    hit(tr, cymbal(0.35), g.t(0), pan=-0.2, rev=0.3)
    hit(tr, cymbal(0.5), g.t(8), pan=0.2, rev=0.3)
    for b in (3, 11):
        play(tr, 'timp', 'A2', g.t(b), 1.0, 0.5, pan=-0.15, rev=0.2)
    hit(tr, swell(g.unit * 3, 0.38), g.t(15, 3), rev=0.2)
    roll(tr, snare, g.t(15, 3), g.t(16) - 0.05, 16, 0.12, 0.45)
    return tr


def oleadas_3():
    """Las dos últimas oleadas, un tono más arriba (Mi menor) y con tambores grandes."""
    g = Grid(dotted(80), 6)
    harm = HARM_A + HARM_A
    tr = Track('oleadas-3', 16 * g.bar, loop=True, target=-21.5, seed=203)
    tr.transpose = 2
    for b, pos, ch, units in halves(harm):
        r = root(ch, 38)
        for i in range(int(units)):
            play(tr, 'spicc', r + 12 + (12 if i % 3 == 2 else 0), g.t(b, pos + i), g.unit * 0.6,
                 0.6 if i % 3 == 0 else 0.42, pan=0.25, rev=0.18)
        if b < 14:
            play(tr, 'tuba', r, g.t(b, pos), g.unit * 2.6, 0.48, pan=0.15, rev=0.15)
            if units == 6:
                play(tr, 'tuba', r, g.t(b, 3), g.unit * 2.6, 0.42, pan=0.15, rev=0.15)
        pad(tr, 'choir', g.t(b, pos), units * g.unit, ch, 'A3', count=3, vel=0.28 if b < 8 else 0.4,
            vowel='o' if b < 8 else 'a', attack=0.2, rel=0.4, rev=0.4)
        if b >= 8:
            pad(tr, 'strings', g.t(b, pos), units * g.unit, ch, 'D5', count=3, vel=0.32, attack=0.08, rel=0.3,
                trem=0.6, bright=0.6, rev=0.3, pan=-0.2)
            pad(tr, 'horn', g.t(b, pos), units * g.unit * 0.95, ch, 'F4', count=2, vel=0.36, pan=0.15, rev=0.3)
    melody(tr, 'horn', g, 0, THEME_A, vel=0.6, legato=0.93, pan=0.1, rev=0.28)
    melody(tr, 'trumpet', g, 8, THEME_A, vel=0.56, legato=0.9, pan=0.25, rev=0.28)
    melody(tr, 'strings', g, 8, THEME_A, transpose=12, vel=0.48, legato=0.97, attack=0.05, rel=0.25, bright=0.65, pan=-0.3, rev=0.3)
    for b in range(16):
        hit(tr, taiko(0.72 if b >= 8 else 0.6), g.t(b, 0), rev=0.18)
        hit(tr, taiko(0.48, 1.25), g.t(b, 3), rev=0.18)
        hit(tr, snare(0.44 if b >= 8 else 0.34), g.t(b, 3), rev=0.18)
        hit(tr, snare(0.16), g.t(b, 5))
        for i in range(6):
            hit(tr, shaker(0.3 if i % 3 == 0 else 0.2), g.t(b, i), pan=0.3, rev=0.08)
        if b >= 8:
            hit(tr, tambourine(0.36), g.t(b, 3), pan=-0.3)
        if b % 4 == 3:
            for i in (4, 5):
                hit(tr, taiko(0.42, 1.4), g.t(b, i))
    hit(tr, cymbal(0.5), g.t(0), pan=-0.2, rev=0.3)
    hit(tr, cymbal(0.65), g.t(8), pan=0.2, rev=0.3)
    hit(tr, cymbal(0.45), g.t(12), pan=-0.1, rev=0.3)
    # Al final asoma en los graves el motivo de Don Zumbón: viene el jefe.
    melody(tr, 'trombone', g, 14, VILLAIN68, vel=0.6, legato=0.85, pan=0.25, rev=0.25)
    melody(tr, 'tuba', g, 14, VILLAIN68, transpose=-12, vel=0.5, legato=0.85, pan=0.2, rev=0.2)
    return tr


# ───────── el jefe ─────────
BOSS_HARM = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Eb', 'Gm', 'A']


def buzz(tr, g, b0, b1, v0, v1, low='D5', high='Eb5', pan=-0.35):
    """El zumbido de Don Zumbón: violines en trino rapidísimo (semicorcheas) entre dos notas a medio tono."""
    steps = int((b1 - b0) * g.per_bar * 4)
    for i in range(steps):
        v = v0 + (v1 - v0) * i / max(steps - 1, 1)
        play(tr, 'spicc', low if i % 2 == 0 else high, g.t(b0, i / 4), g.unit * 0.3, v, pan=pan, rev=0.25, length=0.07, bright=0.8)


def jefe_entrada():
    g = Grid(60 / 140, 4)
    tr = Track('jefe-entrada', 2 * g.bar, loop=True, target=-21.5, seed=301)
    hit(tr, taiko(0.9, 0.9), g.t(0))
    hit(tr, boom(0.55), g.t(0), rev=0.2)
    play(tr, 'tuba', 'D2', g.t(0), g.unit * 3.5, 0.6, pan=0.2, rev=0.25)
    play(tr, 'trombone', 'D3', g.t(0), g.unit * 3.5, 0.55, pan=0.25, rev=0.25)
    roll(tr, lambda v: timpani(hz('D2'), v), g.t(0, 1), g.t(1) - 0.04, 12, 0.15, 0.55, pan=-0.15)
    for p in ('D4', 'Eb4'):
        play(tr, 'strings', p, g.t(0), g.bar * 2 - 0.1, 0.3, attack=0.4, rel=0.2, trem=0.7, bright=0.5, rev=0.3, pan=-0.25)
    melody(tr, 'trombone', g, 1, 'D3:1 Eb3:1 D3:1 C#3:1', vel=0.7, legato=0.7, pan=0.25, rev=0.22)
    melody(tr, 'tuba', g, 1, 'D2:1 Eb2:1 D2:1 C#2:1', vel=0.6, legato=0.7, pan=0.2, rev=0.2)
    for k in range(4):
        hit(tr, taiko(0.7 if k % 2 == 0 else 0.55), g.t(1, k))
    roll(tr, snare, g.t(1, 3), g.t(2) - 0.03, 16, 0.15, 0.5)
    buzz(tr, g, 0, 2, 0.1, 0.4)
    return tr


def jefe(rage=False):
    g = Grid(60 / (156 if rage else 140), 4)
    tr = Track('jefe-furia' if rage else 'jefe', 8 * g.bar, loop=True, target=-21 if rage else -21.5, seed=302 + rage)
    for b, ch in enumerate(BOSS_HARM):
        r = root(ch, 38)
        for i in range(8):  # ostinato: el medio tono de arriba, como un zumbido
            step = (1 if i in (2, 6) else 0) + (12 if rage and i % 2 == 1 else 0)
            play(tr, 'spicc', r + 12 + step, g.t(b, i * 0.5), g.unit * 0.4, 0.6 if i % 4 == 0 else 0.44, pan=0.25, rev=0.15)
        for beat in (0, 2):
            play(tr, 'spicc', r, g.t(b, beat), g.unit * 0.5, 0.58, pan=0.3, rev=0.12)
        hit(tr, taiko(0.85), g.t(b, 0))
        hit(tr, taiko(0.45, 1.3), g.t(b, 1.5))
        hit(tr, taiko(0.7), g.t(b, 2))
        hit(tr, taiko(0.45, 1.3), g.t(b, 3))
        hit(tr, taiko(0.55, 1.15), g.t(b, 3.5))
        hit(tr, snare(0.34), g.t(b, 1))
        hit(tr, snare(0.4), g.t(b, 3))
        if rage:
            for i in range(8):
                hit(tr, shaker(0.32 if i % 2 == 0 else 0.22), g.t(b, i * 0.5), pan=0.3, rev=0.08)
        if b % 2 == 0:
            play(tr, 'timp', r, g.t(b), 1.0, 0.5, pan=-0.15, rev=0.2)
        if b >= 4 or rage:
            pad(tr, 'strings', g.t(b), g.bar, ch, 'D5', count=3, vel=0.3, attack=0.1, rel=0.2, trem=0.7, bright=0.55, rev=0.3, pan=-0.25)
    motif = VILLAIN + ' | D3:1 Eb3:1 F3:1 Eb3:1 | Eb3:2 Bb2:2'
    melody(tr, 'trombone', g, 0, VILLAIN, vel=0.72, legato=0.75, pan=0.25, rev=0.22)
    melody(tr, 'tuba', g, 0, VILLAIN, transpose=-12, vel=0.6, legato=0.75, pan=0.2, rev=0.2, gain=0.7)
    melody(tr, 'bassoon', g, 0, VILLAIN, transpose=12, vel=0.42, legato=0.6, staccato=True, pan=-0.1, rev=0.2)
    melody(tr, 'trombone', g, 4, bars(motif)[2] + ' | ' + bars(motif)[3], vel=0.75, legato=0.75, pan=0.25, rev=0.22)
    melody(tr, 'tuba', g, 4, bars(motif)[2] + ' | ' + bars(motif)[3], transpose=-12, vel=0.62, legato=0.75, pan=0.2, rev=0.2, gain=0.7)
    melody(tr, 'horn', g, 2, 'F4:2 Eb4:1 D4:1 | C#4:4', vel=0.6, legato=0.92, pan=0.15, rev=0.28)
    melody(tr, 'horn', g, 6, 'Bb4:2 A4:1 G4:1 | A4:2 r:2', vel=0.62, legato=0.92, pan=0.15, rev=0.28)
    if rage:
        melody(tr, 'trumpet', g, 0, VILLAIN, transpose=24, vel=0.5, legato=0.7, pan=0.3, rev=0.25)
        melody(tr, 'trumpet', g, 4, bars(motif)[2] + ' | ' + bars(motif)[3], transpose=24, vel=0.52, legato=0.7, pan=0.3, rev=0.25)
        melody(tr, 'trumpet', g, 2, 'F5:2 Eb5:1 D5:1 | C#5:4', vel=0.5, legato=0.9, pan=0.3, rev=0.28)
    for beat in (2, 2.5, 3):  # ¡pam, pam, pam! en La
        for inst, p in (('trombone', 'A2'), ('tuba', 'A2'), ('horn', 'A3')):
            play(tr, inst, p, g.t(7, beat), g.unit * 0.35, 0.75, pan=0.2, rev=0.22)
    roll(tr, snare, g.t(7, 3), g.t(8) - 0.03, 16, 0.15, 0.55)
    for b in ((0, 2, 4, 6) if rage else (0, 4)):
        hit(tr, cymbal(0.55 if b % 4 == 0 else 0.4), g.t(b), pan=0.15, rev=0.3)
    for b0 in (0, 4):  # el zumbido crece en cada frase
        buzz(tr, g, b0, b0 + 2, 0.14, 0.34 if rage else 0.28)
    if rage:
        buzz(tr, g, 2, 4, 0.2, 0.3, 'F5', 'Gb5', pan=0.35)
        buzz(tr, g, 6, 8, 0.2, 0.36, 'Bb5', 'B5', pan=0.35)
    return tr


# ───────── el Eclipse ─────────
def eclipse_renace():
    """Va con la escena en la que renace Don Zumbón (STORY_CUES de eclipse.mjs: 0, 2, 3.25, 4.85, 6.25, 7.95, 9.25)."""
    tr = Track('eclipse-renace', 11.15, loop=False, ring=1.8, target=-21, t60=3.0, room=0.3, seed=401)
    # Cae (0–2): cuerdas graves y una línea que baja.
    play(tr, 'strings', 'D2', 0.0, 1.95, 0.42, attack=0.3, rel=0.5, bright=0.2, pan=0.25, rev=0.3)
    for i, p in enumerate(('D3', 'C3', 'Bb2', 'A2')):
        play(tr, 'strings', p, 0.05 + i * 0.48, 0.5, 0.45, attack=0.08, rel=0.3, bright=0.3, pan=0.3, rev=0.3)
    for p in ('D4', 'F4'):
        play(tr, 'choir', p, 0.1, 1.85, 0.28, vowel='u', attack=0.4, rel=0.4, rev=0.5)
    roll(tr, lambda v: timpani(hz('D2'), v), 1.0, 1.97, 14, 0.15, 0.5, pan=-0.15)
    # Corona (2.0): una campana y un acorde misterioso.
    hit(tr, bell(hz('D4'), 0.7), 2.0, rev=0.5)
    for i, p in enumerate(('A5', 'D6', 'F6', 'A6')):
        play(tr, 'glock', p, 2.0 + i * 0.07, 0.5, 0.34, pan=-0.3, rev=0.45)
    pad(tr, 'choir', 2.0, 1.2, 'Bb', 'D4', count=3, vel=0.4, vowel='o', attack=0.25, rel=0.35, rev=0.45)
    pad(tr, 'strings', 2.0, 1.2, 'Bb', 'Bb3', count=3, vel=0.35, attack=0.2, rel=0.3, rev=0.35)
    play(tr, 'strings', 'Bb1', 2.0, 1.2, 0.4, attack=0.2, rel=0.3, bright=0.2, pan=0.25, rev=0.3)
    # Revelación (3.25): golpe enorme y el acorde del Eclipse (Mi bemol sobre Re).
    hit(tr, gong(0.8, 2.9), 3.25, rev=0.3)
    hit(tr, boom(0.9), 3.25, rev=0.2)
    hit(tr, taiko(1.0, 0.85), 3.25)
    hit(tr, cymbal(0.8), 3.25, rev=0.3)
    play(tr, 'timp', 'D2', 3.25, 1.0, 0.9)
    dur = 4.85 - 3.25 - 0.12
    for inst, p, pan in (('tuba', 'D2', 0.2), ('trombone', 'Eb3', 0.25), ('horn', 'G3', 0.15), ('horn', 'Bb3', 0.15),
                         ('horn', 'Eb4', 0.1), ('trumpet', 'G4', 0.3)):
        play(tr, inst, p, 3.25, dur, 0.75, pan=pan, rev=0.3)
    for p in ('Eb4', 'G4', 'Bb4'):
        play(tr, 'choir', p, 3.25, dur, 0.62, vowel='a', attack=0.08, rel=0.35, rev=0.45)
    for p in ('D3', 'Eb4', 'G4', 'Bb4'):
        play(tr, 'strings', p, 3.25, dur, 0.5, attack=0.05, rel=0.3, trem=0.7, bright=0.6, rev=0.3, pan=-0.2)
    # Onda (4.85–6.2): todo sube… y se corta en seco.
    for i, p in enumerate(('Eb4', 'F4', 'G4', 'A4')):
        play(tr, 'choir', p, 4.85 + i * 0.33, 0.36, 0.5 + i * 0.08, vowel='a', attack=0.06, rel=0.08, rev=0.4)
    for p in ('D4', 'Eb4', 'A4', 'Bb4'):
        play(tr, 'strings', p, 4.85, 1.3, 0.55, attack=0.9, rel=0.06, trem=0.8, bright=0.7, rev=0.3, pan=-0.2)
    hit(tr, riser(1.35, 0.6), 4.85)
    hit(tr, swell(1.3, 0.6), 4.9)
    for t, v in ((4.85, 0.6), (5.35, 0.6), (5.75, 0.7), (6.0, 0.75), (6.12, 0.8)):
        hit(tr, taiko(v), t)
    # Calma (6.25–7.95): un hilo de esperanza en Re mayor.
    play(tr, 'strings', 'A5', 6.3, 1.65, 0.25, attack=0.5, rel=0.8, bright=0.15, vib=0.5, rev=0.5, pan=-0.2)
    pad(tr, 'choir', 6.35, 1.6, 'D', 'F#4', count=3, vel=0.24, vowel='u', attack=0.6, rel=0.7, rev=0.5)
    # Estrellas (7.95): la celesta y las campanitas suben.
    for i, p in enumerate(('D5', 'F#5', 'A5', 'D6', 'F#6', 'A6')):
        play(tr, 'celesta', p, 7.95 + i * 0.11, 0.5, 0.45, pan=-0.3 + i * 0.12, rev=0.5)
    for i, p in enumerate(('A5', 'D6', 'F#6', 'A6')):
        play(tr, 'glock', p, 8.0 + i * 0.14, 0.5, 0.28, pan=0.3, rev=0.5)
    gliss(tr, 'harp', 'D4', 'D6', 7.95, 0.55, vel=0.35, pan=-0.4, rev=0.45)
    hit(tr, triangle(0.5), 7.95, rev=0.4)
    pad(tr, 'strings', 7.95, 1.3, 'D', 'A4', count=4, vel=0.3, attack=0.4, rel=0.5, rev=0.4)
    # Renace (9.25–11.15): crece hasta el primer golpe de la batalla.
    for t0, ch, dur in ((9.25, 'Bb', 0.75), (10.0, 'C', 0.6), (10.6, 'A', 0.55)):
        k = (t0 - 9.25) / 1.35
        pad(tr, 'strings', t0, dur, ch, 'F4', count=4, vel=0.45 + 0.25 * k, attack=0.15, rel=0.15, bright=0.5, rev=0.3)
        pad(tr, 'choir', t0, dur, ch, 'A4', count=3, vel=0.42 + 0.25 * k, vowel='a', attack=0.15, rel=0.2, rev=0.4)
        pad(tr, 'horn', t0, dur, ch, 'F4', count=3, vel=0.5 + 0.25 * k, pan=0.15, rev=0.3)
        play(tr, 'tuba', root(ch, 33), t0, dur, 0.55 + 0.2 * k, pan=0.2, rev=0.2)
    roll(tr, lambda v: timpani(hz('A2'), v), 9.25, 11.08, 14, 0.2, 0.75, pan=-0.15)
    hit(tr, riser(1.6, 0.55), 9.55)
    hit(tr, swell(1.0, 0.6), 10.15)
    return tr


def eclipse():
    """La batalla final: 6/8 épico. Primero manda el villano; después las ranas contestan con su tema."""
    g = Grid(dotted(100), 6)
    harm = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A'] + HARM_A
    tr = Track('eclipse', 16 * g.bar, loop=True, target=-21, t60=2.6, room=0.26, seed=402)
    for b, pos, ch, units in halves(harm):
        r = root(ch, 38)
        for i in range(int(units)):
            play(tr, 'spicc', r + 12 + (12 if i % 3 == 2 else 0), g.t(b, pos + i), g.unit * 0.6,
                 0.64 if i % 3 == 0 else 0.44, pan=0.25, rev=0.16)
        for i in range(0, int(units), 3):
            play(tr, 'spicc', r, g.t(b, pos + i), g.unit * 0.8, 0.58, pan=0.3, rev=0.12)
        pad(tr, 'choir', g.t(b, pos), units * g.unit, ch, 'A3' if b < 8 else 'D4', count=3, vel=0.44 if b < 8 else 0.38,
            vowel='a' if b < 8 else 'o', attack=0.15, rel=0.35, rev=0.45)
        if b < 8:
            pad(tr, 'strings', g.t(b, pos), units * g.unit, ch, 'D5', count=3, vel=0.3, attack=0.06, rel=0.25, trem=0.7,
                bright=0.55, rev=0.3, pan=-0.25)
    villain = ('D3:2 Eb3:1 D3:2 C#3:1 | D3:3 A2:3 | Bb2:2 B2:1 Bb2:2 A2:1 | Bb2:3 F2:3 | '
               'G2:2 Ab2:1 G2:2 F#2:1 | G2:3 D2:3 | A2:2 Bb2:1 A2:2 G#2:1 | A2:6')
    melody(tr, 'trombone', g, 0, villain, vel=0.72, legato=0.85, pan=0.25, rev=0.22)
    melody(tr, 'horn', g, 0, villain, transpose=12, vel=0.6, legato=0.85, pan=0.15, rev=0.25)
    melody(tr, 'tuba', g, 0, villain, transpose=-12, vel=0.5, legato=0.85, pan=0.2, rev=0.2, gain=0.8)
    melody(tr, 'horn', g, 8, THEME_A, vel=0.74, legato=0.92, pan=0.15, rev=0.28)
    melody(tr, 'trumpet', g, 8, THEME_A, vel=0.56, legato=0.9, pan=0.3, rev=0.28)
    melody(tr, 'strings', g, 8, THEME_A, transpose=12, vel=0.48, legato=0.97, attack=0.05, rel=0.25, bright=0.65, pan=-0.3, rev=0.3)
    melody(tr, 'tuba', g, 8, ' | '.join(f'{p}:6' for p in ('D2', 'C2', 'Bb1', 'A1', 'D2', 'F2')) + ' | Bb1:3 A1:3 | D2:6',
           vel=0.5, legato=0.95, pan=0.2, rev=0.2)
    for b in range(16):
        hit(tr, taiko(0.85), g.t(b, 0))
        hit(tr, taiko(0.6, 1.2), g.t(b, 3))
        if b % 2 == 1:
            hit(tr, taiko(0.42, 1.4), g.t(b, 4))
            hit(tr, taiko(0.5, 1.4), g.t(b, 5))
        hit(tr, snare(0.4), g.t(b, 3))
        if b >= 8:
            hit(tr, tambourine(0.34), g.t(b, 3), pan=-0.3)
            for i in range(6):
                hit(tr, shaker(0.28 if i % 3 == 0 else 0.18), g.t(b, i), pan=0.3, rev=0.08)
    for b, p in ((0, 'D2'), (4, 'G2'), (8, 'D2'), (12, 'D2')):
        play(tr, 'timp', p, g.t(b), 1.0, 0.6, pan=-0.15, rev=0.2)
    for b, v in ((0, 0.7), (4, 0.5), (8, 0.8), (12, 0.55)):
        hit(tr, cymbal(v), g.t(b), pan=0.15 if b % 8 else -0.15, rev=0.3)
    hit(tr, bell(hz('D3'), 0.6), g.t(0), rev=0.5)
    hit(tr, bell(hz('A3'), 0.5), g.t(8), rev=0.5)
    for b in (9, 13):
        for i, p in enumerate(('D6', 'F6', 'A6')):
            play(tr, 'celesta', p, g.t(b, i), 0.4, 0.3, pan=-0.35, rev=0.5)
    roll(tr, lambda v: timpani(hz('A2'), v), g.t(7, 3), g.t(8) - 0.04, 14, 0.2, 0.6, pan=-0.15)
    roll(tr, snare, g.t(15, 3), g.t(16) - 0.03, 16, 0.15, 0.5)
    return tr


# ───────── final ─────────
def victoria():
    tr = Track('victoria', 3.0, loop=False, ring=2.0, target=-20, seed=501)
    u = 0.18
    hit(tr, cymbal(0.75), 0.0, rev=0.3)
    hit(tr, taiko(0.9), 0.0)
    play(tr, 'timp', 'D2', 0.0, 1.0, 0.8)
    melody(tr, 'trumpet', Grid(u, 6), 0, 'A4:1 D5:1 F#5:1 A5:3 | G5:1 F#5:1 E5:1', vel=0.78, legato=0.85, pan=0.3, rev=0.3)
    melody(tr, 'horn', Grid(u, 6), 0, 'A3:1 D4:1 F#4:1 A4:3 | G4:1 F#4:1 E4:1', vel=0.65, legato=0.85, pan=0.15, rev=0.3)
    roll(tr, lambda v: timpani(hz('A2'), v), 6 * u, 9 * u - 0.03, 14, 0.2, 0.6, pan=-0.15)
    T = 9 * u
    hold = 3.0 - T
    for inst, p, v in (('trumpet', 'D5', 0.8), ('trumpet', 'F#5', 0.7), ('horn', 'A3', 0.7), ('horn', 'D4', 0.7),
                       ('horn', 'F#4', 0.7), ('trombone', 'D3', 0.7), ('trombone', 'A3', 0.65), ('tuba', 'D2', 0.7)):
        play(tr, inst, p, T, hold, v, pan=0.2, rev=0.32)
    pad(tr, 'strings', T, hold, 'D', 'A4', count=5, vel=0.5, attack=0.05, rel=0.6, trem=0.4, bright=0.6, rev=0.35)
    pad(tr, 'choir', T, hold, 'D', 'A4', count=3, vel=0.45, vowel='a', attack=0.1, rel=0.6, rev=0.45)
    for i, p in enumerate(('D6', 'F#6', 'A6', 'D7')):
        play(tr, 'glock', p, T + i * 0.08, 0.5, 0.35, pan=-0.3, rev=0.45)
    hit(tr, cymbal(0.8), T, rev=0.35)
    play(tr, 'timp', 'D2', T, 1.0, 0.85)
    return tr


def epilogo():
    """Va con el epílogo (film.mjs): amanecer, fiesta, Don Zumbón se va y «FIN»."""
    tr = Track('epilogo', 17.6, loop=False, ring=3.0, target=-20.5, t60=2.6, room=0.28, seed=502)
    # Amanecer (0–3): cuerdas que se abren en Re mayor, flauta y pájaros.
    pad(tr, 'strings', 0.0, 2.95, 'D', 'F#4', count=4, vel=0.4, attack=1.0, rel=0.4, bright=0.35, rev=0.4)
    play(tr, 'strings', 'D2', 0.0, 2.95, 0.38, attack=1.0, rel=0.4, bright=0.2, pan=0.25, rev=0.3)
    gd = Grid(0.25, 6)
    for b, ch in enumerate(('D', 'G')):
        arp68(tr, gd, b, 0, ch, 6, low=50, vel=0.34, pan=-0.35, rev=0.4)
    melody(tr, 'flute', Grid(0.25, 6, 0.5), 0, 'A4:2 D5:1 E5:1 F#5:4', vel=0.5, legato=0.98, pan=-0.1, rev=0.38)
    for t0 in (1.9, 2.45):
        for i in range(8):
            play(tr, 'flute', 'A6' if i % 2 == 0 else 'B6', t0 + i * 0.05, 0.05, 0.22, vib=0, breath=0.4, pan=0.45, rev=0.4)
    for i, p in enumerate(('F#6', 'A6', 'D7')):
        play(tr, 'glock', p, 1.2 + i * 0.5, 0.5, 0.2, pan=0.3, rev=0.5)
    # Fiesta (3–8.45): el tema de las ranas en mayor, con panderetas, castañuelas y palmas.
    g = Grid(dotted(88), 6, start=3.0)
    fiesta = 'A4:2 A4:1 D5:2 E5:1 | F#5:2 E5:1 D5:2 A4:1 | B4:2 C#5:1 D5:2 G5:1 | E5:3 C#5:2 A4:1'
    harm = ['D', 'D', 'G', 'A']
    hit(tr, snare(0.3), g.t(0) - 2 * g.unit / 2)
    hit(tr, castanets(0.4), g.t(0) - g.unit / 2)
    melody(tr, 'flute', g, 0, fiesta, vel=0.62, legato=0.9, pan=-0.1, rev=0.3)
    melody(tr, 'strings', g, 0, fiesta, transpose=-12, vel=0.48, legato=0.95, attack=0.05, rel=0.2, bright=0.55, pan=-0.25, rev=0.3)
    melody(tr, 'marimba', g, 0, fiesta, transpose=-12, vel=0.4, pan=0.3, rev=0.2)
    for b, ch in enumerate(harm):
        bass68(tr, g, b, 0, ch, 6, vel=0.55)
        arp68(tr, g, b, 0, ch, 6, low=50, vel=0.36, pan=-0.35, rev=0.3)
        pad(tr, 'horn', g.t(b), g.bar * 0.95, ch, 'C4', count=3, vel=0.3, pan=0.2, rev=0.3)
        hit(tr, frame(0.55), g.t(b, 0))
        hit(tr, frame(0.4, 1.05), g.t(b, 3))
        hit(tr, tambourine(0.42), g.t(b, 3), pan=-0.3)
        hit(tr, clap(0.4), g.t(b, 3), pan=0.35, rev=0.2)
        hit(tr, clap(0.3), g.t(b, 5), pan=-0.35, rev=0.2)
        for i in (1, 2, 4, 5):
            hit(tr, castanets(0.3 if i in (2, 5) else 0.38), g.t(b, i), pan=0.4, rev=0.15)
    hit(tr, cymbal(0.4), g.t(0), pan=0.2, rev=0.3)
    # Don Zumbón se va (8.45–13.6): se desinfla, y el trombón llora.
    end = g.t(4)
    hit(tr, woodblock(0.45), end, rev=0.25)
    gliss(tr, 'harp', 'D4', 'D6', end + 0.05, 0.35, vel=0.32, down=True, pan=-0.4, rev=0.4)
    gv = Grid(0.5, 4, start=9.05)
    melody(tr, 'bassoon', gv, 0, 'D3:1 Eb3:1 D3:1 C#3:1 | D3:2', vel=0.55, legato=0.8, pan=-0.05, rev=0.3)
    for i in range(5):
        play(tr, 'pizz', 'D3' if i % 2 == 0 else 'A2', gv.t(0, 0.5 + i), 0.2, 0.3, pan=0.3, rev=0.25)
    for i, (p, d) in enumerate((('A3', 0.42), ('G#3', 0.42), ('G3', 0.42), ('F#3', 1.1))):
        play(tr, 'trombone', p, 11.3 + i * 0.5, d, 0.5, wobble=0.012 if i == 3 else 0.0, pan=0.2, rev=0.3)
    play(tr, 'timp', 'D2', 13.0, 1.0, 0.3)
    play(tr, 'pizz', 'D2', 13.0, 0.3, 0.4, pan=0.3, rev=0.2)
    # «Gracias por jugar» (13.7–17.6): el tema entero, ancho, y un Re mayor que se queda sonando.
    gliss(tr, 'harp', 'D4', 'D6', 13.55, 0.35, vel=0.35, pan=-0.4, rev=0.45)
    gf = Grid(0.25, 6, start=13.9)
    final = 'A4:2 A4:1 D5:2 E5:1 | F#5:2 E5:1 D5:2 C#5:1'
    for inst, tp, v in (('horn', 0, 0.68), ('strings', 0, 0.55), ('flute', 12, 0.5), ('trumpet', 0, 0.45)):
        kw = dict(attack=0.06, rel=0.25, bright=0.6) if inst == 'strings' else {}
        melody(tr, inst, gf, 0, final, transpose=tp, vel=v, legato=0.95, pan=-0.2 if inst in ('strings', 'flute') else 0.2, rev=0.32, **kw)
    for t0, ch, dur in ((13.9, 'D', 1.5), (15.4, 'G', 0.75), (16.15, 'A7', 0.75)):
        pad(tr, 'strings', t0, dur, ch, 'D4', count=4, vel=0.45, attack=0.1, rel=0.2, bright=0.45, rev=0.35)
        pad(tr, 'choir', t0, dur, ch, 'A3', count=3, vel=0.38, vowel='a', attack=0.15, rel=0.25, rev=0.45)
        play(tr, 'tuba', root(ch, 33), t0, dur, 0.5, pan=0.2, rev=0.2)
    roll(tr, lambda v: timpani(hz('A2'), v), 16.15, 16.86, 14, 0.25, 0.65, pan=-0.15)
    T = 16.9
    for inst, p, v in (('trumpet', 'D5', 0.75), ('trumpet', 'A5', 0.6), ('horn', 'F#4', 0.7), ('horn', 'A4', 0.7),
                       ('horn', 'D4', 0.7), ('trombone', 'D3', 0.65), ('trombone', 'A3', 0.62), ('tuba', 'D2', 0.68),
                       ('flute', 'F#6', 0.4)):
        play(tr, inst, p, T, 2.4, v, pan=0.2, rev=0.35)
    pad(tr, 'strings', T, 2.4, 'D', 'A4', count=6, vel=0.5, attack=0.05, rel=1.0, trem=0.3, bright=0.55, rev=0.4)
    pad(tr, 'choir', T, 2.4, 'D', 'A4', count=4, vel=0.45, vowel='a', attack=0.1, rel=1.0, rev=0.5)
    gliss(tr, 'harp', 'D3', 'D6', T - 0.05, 0.4, vel=0.3, scale=(0, 4, 7), pan=-0.4, rev=0.45)
    for i, p in enumerate(('D6', 'F#6', 'A6', 'D7')):
        play(tr, 'glock', p, T + i * 0.09, 0.5, 0.32, pan=-0.3, rev=0.45)
    hit(tr, cymbal(0.85, 3.5), T, rev=0.35)
    play(tr, 'timp', 'D2', T, 1.0, 0.85)
    hit(tr, taiko(0.6), T)
    return tr


def derrota():
    """Hoy mandan los bichos: el motivo de Don Zumbón, burlón, y un Re menor que se cae."""
    tr = Track('derrota', 2.6, loop=False, ring=1.6, target=-22, seed=601)
    g = Grid(0.3, 4)
    melody(tr, 'bassoon', g, 0, 'D3:1 Eb3:1 D3:1 C#3:1 | D3:1 r:1 A2:1', vel=0.55, legato=0.7, staccato=True, pan=-0.05, rev=0.28)
    melody(tr, 'tuba', g, 0, 'D2:1 Eb2:1 D2:1 C#2:1 | D2:1 r:1 A1:1', vel=0.45, legato=0.7, pan=0.2, rev=0.2)
    for p in ('D3', 'F3'):
        play(tr, 'strings', p, 0.0, 1.15, 0.2, attack=0.2, rel=0.3, trem=0.5, bright=0.3, rev=0.3)
    for p in ('D3', 'F3', 'A3'):
        play(tr, 'pizz', p, g.t(1), 0.3, 0.45, pan=-0.2, rev=0.25)
    play(tr, 'bass', 'D2', g.t(1), 0.5, 0.5, pan=0.2, rev=0.12)
    play(tr, 'timp', 'D2', g.t(1), 1.0, 0.45)
    play(tr, 'pizz', 'A2', g.t(1, 2), 0.3, 0.4, pan=0.2, rev=0.2)
    hit(tr, woodblock(0.35, 0.8), g.t(1, 2.02), pan=0.3, rev=0.25)
    return tr


def prologo():
    """Iba con el prólogo (retirado por ahora): la charca tranquila, llega Don Zumbón, las ranas y «¡A LAS ESPADAS!»."""
    tr = Track('prologo', 17.4, loop=False, ring=1.6, target=-20.5, t60=2.6, room=0.28, seed=701)
    # 1. La charca tranquila (0–3.6): Re mayor, arpa, celesta y grillos.
    g1 = Grid(0.3, 6)
    for b, ch in enumerate(('D', 'G')):
        arp68(tr, g1, b, 0, ch, 6, low=50, vel=0.36, pan=-0.35, rev=0.4)
        pad(tr, 'strings', g1.t(b), g1.bar + 0.1, ch, 'F#4', count=3, vel=0.22, attack=0.7, rel=0.6, bright=0.25, rev=0.4)
        play(tr, 'bass', root(ch), g1.t(b), 1.2, 0.34, pan=0.25, rev=0.15, length=1.4)
    melody(tr, 'celesta', g1, 0, 'A4:2 A4:1 D5:2 E5:1 | F#5:3 E5:2 D5:1', vel=0.5, pan=-0.15, rev=0.5)
    for i in range(6):
        play(tr, 'flute', 'A6' if i % 2 == 0 else 'B6', 2.3 + i * 0.055, 0.05, 0.2, vib=0, breath=0.4, pan=0.45, rev=0.45)
    crickets(tr, 3.4, every=1.1, vel=0.26)
    # 2. Llega Don Zumbón (3.6–8.8).
    gliss(tr, 'harp', 'D4', 'D6', 3.5, 0.4, vel=0.34, scale=MINOR, down=True, pan=-0.4, rev=0.4)
    roll(tr, lambda v: timpani(hz('A2'), v), 3.7, 4.28, 16, 0.15, 0.6, pan=-0.15)
    for p in ('D2', 'D3'):
        play(tr, 'strings', p, 3.7, 4.6, 0.42, attack=0.5, rel=0.4, trem=0.6, bright=0.3, pan=0.25, rev=0.3)
    hit(tr, boom(0.7), 4.3, rev=0.2)
    hit(tr, taiko(0.85), 4.3)
    gv = Grid(0.42, 4, start=4.6)
    melody(tr, 'bassoon', gv, 0, VILLAIN + ' | ' + VILLAIN + ' | D3:1 Eb3:1', vel=0.6, legato=0.65, staccato=True, pan=-0.05, rev=0.25)
    melody(tr, 'tuba', gv, 0, VILLAIN + ' | ' + VILLAIN + ' | D3:1 Eb3:1', transpose=-12, vel=0.5, legato=0.65, pan=0.2, rev=0.2)
    for b in range(2):
        for k in range(4):
            play(tr, 'pizz', 'D4' if k % 2 == 0 else 'A3', gv.t(b, k + 0.5), 0.2, 0.32, pan=0.3, rev=0.25)
        hit(tr, taiko(0.5, 1.2), gv.t(b, 0))
    for p in ('Eb4', 'G4', 'Bb4'):
        play(tr, 'horn', p, gv.t(1, 2), 0.3, 0.65, pan=0.15, rev=0.3)
    for p in ('Eb3', 'Bb3'):
        play(tr, 'trombone', p, gv.t(1, 2), 0.3, 0.6, pan=0.25, rev=0.3)
    for p in ('D4', 'Eb4'):
        play(tr, 'strings', p, 6.3, 2.45, 0.38, attack=1.6, rel=0.08, trem=0.8, bright=0.5, rev=0.3, pan=-0.2)
    hit(tr, swell(0.9, 0.5), 7.9)
    roll(tr, snare, 8.2, 8.76, 18, 0.12, 0.5)
    # 3. Pero dos ranas de barrio dijeron que no (8.8–14.1): el tema de las ranas crece.
    g3 = Grid(5.3 / 24, 6, start=8.8)
    harm = ['Dm', 'C', 'Bb', 'A']
    for b, ch in enumerate(harm):
        arp68(tr, g3, b, 0, ch, 6, low=50, vel=0.38 + 0.05 * b, pan=-0.35, rev=0.3)
        bass68(tr, g3, b, 0, ch, 6, vel=0.5 + 0.05 * b)
        pad(tr, 'strings', g3.t(b), g3.bar, ch, 'F4', count=3, vel=0.3 + 0.07 * b, attack=0.3, rel=0.2, bright=0.45, rev=0.3)
        for i, v in ((0, 0.45), (2, 0.25), (3, 0.38), (5, 0.25)):
            hit(tr, snare(v + 0.04 * b), g3.t(b, i), rev=0.18)
        hit(tr, frame(0.5), g3.t(b, 0))
        hit(tr, frame(0.38, 1.05), g3.t(b, 3))
    theme = ' | '.join(bars(THEME_A)[:4])
    melody(tr, 'flute', g3, 0, theme, vel=0.6, legato=0.92, pan=-0.1, rev=0.3)
    melody(tr, 'pizz', g3, 0, theme, transpose=-12, vel=0.45, pan=0.3, rev=0.2)
    melody(tr, 'horn', g3, 2, ' | '.join(bars(THEME_A)[2:4]), transpose=-12, vel=0.6, legato=0.92, pan=0.15, rev=0.28)
    roll(tr, lambda v: timpani(hz('A2'), v), g3.t(3), 14.06, 16, 0.2, 0.7, pan=-0.15)
    hit(tr, swell(14.1 - g3.t(3, 2), 0.55), g3.t(3, 2))
    # 4. ¡A las espadas! Charca Brava (14.1–17.4).
    T = 14.1
    hit(tr, cymbal(0.9), T, rev=0.35)
    hit(tr, taiko(1.0), T)
    hit(tr, boom(0.75), T, rev=0.2)
    play(tr, 'timp', 'D2', T, 1.0, 0.9)
    for inst, p in (('tuba', 'D2'), ('trombone', 'D3'), ('trombone', 'A3'), ('horn', 'D4'), ('horn', 'F4'), ('trumpet', 'A4'), ('trumpet', 'D5')):
        play(tr, inst, p, T, 0.42, 0.8, pan=0.2, rev=0.32)
    pad(tr, 'strings', T, 0.42, 'Dm', 'D4', count=5, vel=0.55, attack=0.02, rel=0.3, bright=0.6, rev=0.3)
    gf = Grid(0.2, 6, start=14.6)
    fanfare = 'A4:2 A4:1 D5:2 E5:1 | F5:3'
    melody(tr, 'trumpet', gf, 0, fanfare, vel=0.8, legato=0.88, pan=0.3, rev=0.3)
    melody(tr, 'horn', gf, 0, fanfare, transpose=-12, vel=0.7, legato=0.9, pan=0.15, rev=0.3)
    melody(tr, 'strings', gf, 0, fanfare, transpose=-12, vel=0.5, legato=0.95, attack=0.04, rel=0.2, bright=0.6, pan=-0.25, rev=0.3)
    pad(tr, 'strings', 14.6, 1.15, 'Dm', 'F3', count=3, vel=0.4, attack=0.05, rel=0.15, trem=0.5, rev=0.3)
    pad(tr, 'strings', 15.8, 0.55, 'Bb', 'F3', count=3, vel=0.45, attack=0.05, rel=0.15, trem=0.5, rev=0.3)
    play(tr, 'tuba', 'D2', 14.6, 1.15, 0.55, pan=0.2)
    play(tr, 'tuba', 'Bb1', 15.8, 0.55, 0.6, pan=0.2)
    for i in range(9):
        hit(tr, snare(0.42 if i % 3 == 0 else 0.26), gf.t(0, i), rev=0.18)
    roll(tr, lambda v: timpani(hz('A2'), v), 15.8, 16.36, 16, 0.3, 0.7, pan=-0.15)
    T = 16.4
    for inst, p, v in (('trumpet', 'D5', 0.8), ('trumpet', 'F#5', 0.7), ('horn', 'A3', 0.7), ('horn', 'D4', 0.7), ('horn', 'F#4', 0.7),
                       ('trombone', 'D3', 0.7), ('trombone', 'A3', 0.65), ('tuba', 'D2', 0.7)):
        play(tr, inst, p, T, 0.75, v, pan=0.2, rev=0.35)
    pad(tr, 'strings', T, 0.75, 'D', 'A4', count=5, vel=0.55, attack=0.03, rel=0.5, bright=0.6, rev=0.35)
    pad(tr, 'choir', T, 0.75, 'D', 'A4', count=3, vel=0.45, vowel='a', attack=0.08, rel=0.5, rev=0.45)
    hit(tr, cymbal(0.85), T, rev=0.35)
    hit(tr, taiko(0.9), T)
    play(tr, 'timp', 'D2', T, 1.0, 0.85)
    for i, p in enumerate(('D6', 'F#6', 'A6')):
        play(tr, 'glock', p, T + i * 0.08, 0.5, 0.35, pan=-0.3, rev=0.45)
    return tr


SONGS = {
    'menu': menu,
    # 'prologo': prologo,  # retirado del juego con el prólogo; vuelve si se rehace la historia
    'oleadas-1': oleadas_1,
    'oleadas-2': oleadas_2,
    'oleadas-3': oleadas_3,
    'jefe-entrada': jefe_entrada,
    'jefe': jefe,
    'jefe-furia': lambda: jefe(True),
    'eclipse-renace': eclipse_renace,
    'eclipse': eclipse,
    'victoria': victoria,
    'epilogo': epilogo,
    'derrota': derrota,
}
