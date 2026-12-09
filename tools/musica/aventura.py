"""Las pistas de Charca Brava · Aventura (Capítulo I). Cada función compone una y devuelve la pista (Track).

Material común:
- Tema de la aventura: 4/4, Sol mayor, paso de viaje (sube a Re y vuelve a casa por La menor y Re).
  En la mazmorra suena en Mi menor y despacio; contra la avispa, en Mi menor y a la carga.
- Motivo de la avispa: un trino de medio tono (Si-Do) en las cuerdas, como un zumbido.
- La Canción de la Charca: la nana que cantan las piedras cantoras. 3/4, Re mayor, despacio. Suena en el prólogo
  (de noche, como una caja de música) y en el epílogo (con toda la charca, cuando la rueda vuelve a cantar).
Los instrumentos son los del juego clásico (sintes.py): todo sintetizado, sin muestras ni música de terceros.
"""
from sintes import boom, cricket, cymbal, frame, glock as _glock, hz, rand, shaker, snare, swell, taiko, tambourine, timpani, triangle, woodblock
from mezcla import Track
from partitura import Grid, melody, pad, play, root, tones

# Tema A (8 compases de 4/4; la negra vale 1).
TEMA = ('G4:1 B4:1 D5:2 | C5:1 B4:1 A4:2 | B4:1 D5:1 G5:1.5 F#5:0.5 | E5:3 D5:1 | '
        'C5:1 E5:1 A5:2 | G5:1 F#5:1 E5:1 D5:1 | E5:1.5 D5:0.5 C5:1 A4:1 | G4:4')
ARM_TEMA = ['G', 'C', 'G', 'Em', 'Am', 'Em', 'D', 'G']
# Tema B: más cantado, por el relativo menor.
PUENTE = ('B4:2 A4:1 G4:1 | A4:2 C5:2 | B4:1 C5:1 D5:2 | D5:3 r:1 | '
          'E5:2 D5:1 C5:1 | B4:2 G4:1 B4:1 | A4:1 B4:1 C5:1 D5:1 | D5:2 F#4:2')
ARM_PUENTE = ['Em', 'Am', 'G', 'D', 'C', 'Em', 'Am', 'D']
# El tema en menor (mazmorra y jefe).
TEMA_MENOR = ('E4:1 G4:1 B4:2 | A4:1 G4:1 F#4:2 | G4:1 B4:1 E5:1.5 D#5:0.5 | C5:3 B4:1 | '
              'A4:1 C5:1 E5:2 | D#5:1 C5:1 B4:1 A4:1 | G4:1.5 F#4:0.5 E4:1 D#4:1 | E4:4')

# La Canción de la Charca (16 compases de 3/4; la negra vale 1). La segunda mitad cierra en casa.
CANCION = ('A4:1 D5:1 E5:1 | F#5:2 E5:1 | D5:1 B4:1 A4:1 | B4:3 | '
           'B4:1 D5:1 F#5:1 | A5:2 G5:1 | F#5:1 E5:1 D5:1 | E5:3 | '
           'A4:1 D5:1 E5:1 | F#5:2 E5:1 | D5:1 B4:1 A4:1 | B4:2 D5:1 | '
           'G5:1 F#5:1 E5:1 | D5:2 B4:1 | A4:1 E5:1 F#5:0.5 E5:0.5 | D5:3')
ARM_CANCION = ['D', 'D', 'G', 'Em', 'Bm', 'D', 'G', 'A', 'D', 'D', 'G', 'Em', 'Em', 'Bm', 'A', 'D']


def hit(tr, x, t, pan=0.0, gain=1.0, rev=0.15, human=0.003):
    tr.add(x, t + (rand().normal(0, human) if human else 0), pan=pan, gain=gain, rev=rev)


def roll(tr, make, t0, t1, rate, v0, v1, pan=0.0, rev=0.2):
    n = max(2, int((t1 - t0) * rate))
    for i in range(n):
        v = v0 + (v1 - v0) * i / (n - 1)
        hit(tr, make(round(v * 20) / 20), t0 + i / rate, pan, 1.0, rev, human=0.004)


def arp44(tr, g, b, ch, inst='harp', low=43, vel=0.36, **kw):
    """Arpegio de corcheas en 4/4: fundamental, quinta, octava, tercera arriba... y vuelta."""
    r = root(ch, low)
    tercera = 4 if not ch.endswith('m') else 3
    for i, paso in enumerate([0, 7, 12, 12 + tercera, 19, 12 + tercera, 12, 7]):
        play(tr, inst, r + paso, g.t(b, i * 0.5), g.unit * 0.9, vel * (1.12 if i == 0 else 0.92), **kw)


def bajo(tr, g, b, ch, vel=0.5, low=36, paseo=False):
    r = root(ch, low)
    play(tr, 'bass', r, g.t(b, 0), g.unit * 1.6, vel, pan=0.18, rev=0.08)
    play(tr, 'bass', r + 7, g.t(b, 2), g.unit * 1.2, vel * 0.85, pan=0.18, rev=0.08)
    if paseo:
        play(tr, 'bass', r + 12, g.t(b, 3.5), g.unit * 0.4, vel * 0.6, pan=0.18, rev=0.08)


def gota(tr, t, vel=0.22):
    """Gota de agua en la mazmorra: una nota de glockenspiel aguda, sola, con mucha sala."""
    p = int(rand().choice([76, 79, 83, 86, 88, 91]))
    tr.add(_glock(hz(p), vel), t, pan=float(rand().uniform(-0.8, 0.8)), rev=0.7)


def zumbido(tr, g, b0, b1, v0, v1, bajo_='B5', alto='C6', pan=-0.3):
    """La avispa: cuerdas en trino rapidísimo (semicorcheas) a medio tono."""
    pasos = int((b1 - b0) * g.per_bar * 4)
    for i in range(pasos):
        v = v0 + (v1 - v0) * i / max(pasos - 1, 1)
        play(tr, 'spicc', bajo_ if i % 2 == 0 else alto, g.t(b0, i / 4), g.unit * 0.2, v, pan=pan, rev=0.25, length=0.06, bright=0.85)


# ───────── La Orilla: el viaje empieza ─────────
def orilla():
    g = Grid(60 / 100, 4)
    secciones = [(ARM_TEMA, 0), (ARM_PUENTE, 8), (ARM_TEMA, 16)]
    tr = Track('orilla', 24 * g.bar, loop=True, target=-23.0, t60=2.0, room=0.24, seed=401)
    for arm, b0 in secciones:
        for i, ch in enumerate(arm):
            b = b0 + i
            arp44(tr, g, b, ch, vel=0.3 if b < 8 else 0.34, pan=-0.3, rev=0.3)
            bajo(tr, g, b, ch, vel=0.46, paseo=(b % 4 == 3))
            pad(tr, 'strings', g.t(b), g.bar + 0.05, ch, 'E4', count=3, vel=0.14 if b < 8 else 0.22,
                attack=0.6, rel=0.7, bright=0.3, rev=0.32, pan=0.1)
            # Percusión de camino: pandero en 1 y 3, maraca en corcheas, más en el último tramo.
            hit(tr, frame(0.46), g.t(b, 0), rev=0.12)
            hit(tr, frame(0.3, 1.1), g.t(b, 2), rev=0.12)
            for k in range(8):
                hit(tr, shaker(0.24 if k % 2 else 0.16), g.t(b, k * 0.5), pan=0.32, rev=0.06)
            if b >= 16:
                hit(tr, tambourine(0.3), g.t(b, 1), pan=-0.3, rev=0.12)
                hit(tr, tambourine(0.34), g.t(b, 3), pan=-0.3, rev=0.12)
            if b % 8 == 3:
                hit(tr, woodblock(0.34, 1.1), g.t(b, 3.5), pan=0.5, rev=0.1)
                hit(tr, woodblock(0.3), g.t(b, 3.75), pan=0.5, rev=0.1)
    # El tema: marimba, luego la flauta canta el puente y al final flauta y trompa juntas.
    melody(tr, 'marimba', g, 0, TEMA, vel=0.58, pan=0.22, rev=0.22)
    melody(tr, 'flute', g, 8, PUENTE, vel=0.6, legato=0.96, pan=-0.12, rev=0.32, vib=0.9)
    melody(tr, 'flute', g, 16, TEMA, vel=0.64, legato=0.94, pan=-0.12, rev=0.3)
    melody(tr, 'horn', g, 16, TEMA, transpose=-12, vel=0.36, legato=0.9, pan=0.18, rev=0.3)
    # La marimba contesta en el puente con notas del acorde a contratiempo.
    for i, ch in enumerate(ARM_PUENTE):
        notas = sorted(tones(ch, 67, 79))[:3]
        for k, pos in enumerate((0.5, 1.5, 2.5, 3.5)):
            play(tr, 'marimba', notas[k % len(notas)], g.t(8 + i, pos), g.unit * 0.5, 0.3, pan=0.35, rev=0.2)
    hit(tr, swell(g.unit * 4, 0.28), g.t(15), rev=0.2)
    hit(tr, cymbal(0.32), g.t(16), pan=0.2, rev=0.3)
    roll(tr, lambda v: timpani(hz('D2'), v), g.t(23, 2), g.t(24) - 0.05, 12, 0.12, 0.34, pan=-0.15)
    return tr


# ───────── Bajo el Molino: piedra, agua y cera ─────────
def molino():
    g = Grid(60 / 68, 4)
    arm = ['Em', 'Em', 'C', 'B', 'Am', 'Em', 'C', 'B', 'Em', 'G', 'Am', 'B', 'C', 'Am', 'B', 'B']
    tr = Track('molino', 16 * g.bar, loop=True, target=-24.0, t60=3.4, room=0.34, seed=402)
    for b, ch in enumerate(arm):
        # Bordón grave de cuerdas que respira.
        pad(tr, 'strings', g.t(b), g.bar + 0.2, ch, 'B3', count=3, vel=0.2 if b < 8 else 0.26,
            attack=1.2, rel=1.4, bright=0.18, trem=0.15, rev=0.4, pan=-0.1)
        play(tr, 'bass', root(ch, 33), g.t(b), g.unit * 3, 0.42, pan=0.15, rev=0.15, length=1.6)
        # Arpa lenta: cuatro notas por compás, como pasos en la piedra.
        r = root(ch, 52)
        tercera = 3 if ch.endswith('m') else 4
        for k, paso in enumerate((0, 7, 12 + tercera, 7)):
            play(tr, 'harp', r + paso, g.t(b, k), g.unit * 1.5, 0.26, pan=0.3, rev=0.42)
        # Latido.
        hit(tr, taiko(0.34, 1.25), g.t(b, 0), rev=0.25)
        hit(tr, taiko(0.22, 1.35), g.t(b, 0.5), rev=0.25)
        if b % 2 == 1:
            hit(tr, frame(0.18, 0.8), g.t(b, 2.75), pan=-0.4, rev=0.3)
    # El tema en menor: fagot y luego flauta grave.
    melody(tr, 'bassoon', g, 0, TEMA_MENOR, vel=0.46, legato=0.9, pan=0.15, rev=0.35)
    melody(tr, 'flute', g, 8, TEMA_MENOR, transpose=0, vel=0.42, legato=0.95, pan=-0.15, rev=0.45, vib=0.7, breath=1.3)
    melody(tr, 'celesta', g, 8, 'r:2 B5:1 G5:1 | r:4 | r:2 E6:1 B5:1 | r:4 | r:2 C6:1 A5:1 | r:4 | r:2 F#5:1 D#5:1 | r:4',
           vel=0.3, pan=0.4, rev=0.55)
    # Gotas sueltas.
    t = 0.7
    while t < 16 * g.bar - 0.4:
        gota(tr, t, float(rand().uniform(0.14, 0.26)))
        t += float(rand().uniform(1.6, 4.2))
    hit(tr, swell(g.bar, 0.18), g.t(15), rev=0.3)
    return tr


# ───────── La Avispa del Molino ─────────
def jefe():
    g = Grid(60 / 150, 4)
    arm = ['Em', 'C', 'Am', 'B', 'Em', 'C', 'D', 'B', 'Em', 'G', 'C', 'B', 'Am', 'C', 'B', 'B']
    tr = Track('jefe', 16 * g.bar, loop=True, target=-21.5, t60=1.8, room=0.2, seed=403)
    for b, ch in enumerate(arm):
        r = root(ch, 40)
        for i in range(8):  # ostinato de espadas: medio tono arriba en los contratiempos, como un zumbido
            paso = 1 if i in (3, 7) else 0
            play(tr, 'spicc', r + 12 + paso, g.t(b, i * 0.5), g.unit * 0.4, 0.58 if i % 4 == 0 else 0.42, pan=0.25, rev=0.14)
        play(tr, 'spicc', r, g.t(b, 0), g.unit * 0.6, 0.6, pan=0.3, rev=0.12)
        play(tr, 'spicc', r, g.t(b, 2), g.unit * 0.6, 0.55, pan=0.3, rev=0.12)
        hit(tr, taiko(0.85), g.t(b, 0))
        hit(tr, taiko(0.4, 1.3), g.t(b, 1.5))
        hit(tr, taiko(0.7), g.t(b, 2))
        hit(tr, taiko(0.42, 1.3), g.t(b, 3.5))
        hit(tr, snare(0.36), g.t(b, 1))
        hit(tr, snare(0.42), g.t(b, 3))
        for k in range(8):
            hit(tr, shaker(0.26 if k % 2 == 0 else 0.18), g.t(b, k * 0.5), pan=0.32, rev=0.06)
        if b % 4 == 0:
            play(tr, 'timp', root(ch, 40), g.t(b), 1.0, 0.5, pan=-0.15, rev=0.2)
            hit(tr, cymbal(0.5 if b % 8 == 0 else 0.36), g.t(b), pan=0.15, rev=0.3)
        if b >= 8:
            pad(tr, 'strings', g.t(b), g.bar, ch, 'E5', count=3, vel=0.28, attack=0.08, rel=0.2, trem=0.7, bright=0.55, rev=0.3, pan=-0.25)
    # El tema de las ranas, ahora a la carga: trompas y trombones.
    mitad = TEMA_MENOR.split(' | ')
    melody(tr, 'horn', g, 0, ' | '.join(mitad[:4]), vel=0.66, legato=0.85, pan=0.15, rev=0.25)
    melody(tr, 'trombone', g, 0, ' | '.join(mitad[:4]), transpose=-12, vel=0.6, legato=0.8, pan=0.25, rev=0.22)
    melody(tr, 'horn', g, 4, ' | '.join(mitad[4:]), vel=0.68, legato=0.85, pan=0.15, rev=0.25)
    melody(tr, 'trombone', g, 4, ' | '.join(mitad[4:]), transpose=-12, vel=0.62, legato=0.8, pan=0.25, rev=0.22)
    melody(tr, 'trumpet', g, 8, ' | '.join(mitad[:4]), transpose=12, vel=0.5, legato=0.8, pan=0.3, rev=0.25)
    melody(tr, 'trumpet', g, 12, ' | '.join(mitad[4:]), transpose=12, vel=0.52, legato=0.8, pan=0.3, rev=0.25)
    melody(tr, 'tuba', g, 8, 'E2:4 | C2:4 | A1:4 | B1:4 | A1:4 | C2:4 | B1:4 | B1:2 B1:0.5 B1:0.5 B1:1', vel=0.5, legato=0.9, pan=0.2, rev=0.2)
    # La avispa zumba en cada frase y más fuerte al final.
    for b0, v in ((2, 0.26), (6, 0.3), (10, 0.3), (14, 0.38)):
        zumbido(tr, g, b0, b0 + 2, 0.12, v)
    for beat in (2, 2.5, 3):  # ¡pam, pam, pam! en Si
        for inst, p in (('trombone', 'B2'), ('tuba', 'B1'), ('horn', 'B3')):
            play(tr, inst, p, g.t(15, beat), g.unit * 0.35, 0.74, pan=0.2, rev=0.22)
    roll(tr, snare, g.t(15, 3), g.t(16) - 0.03, 16, 0.15, 0.55)
    hit(tr, boom(0.4), g.t(0), rev=0.2)
    return tr


def arp34(tr, g, b, ch, inst='harp', low=50, vel=0.3, **kw):
    """Arpegio de corcheas en 3/4 que sube y vuelve: fundamental, quinta, octava, décima, octava, quinta."""
    r = root(ch, low)
    tercera = 3 if ch.endswith('m') else 4
    for i, paso in enumerate([0, 7, 12, 12 + tercera, 12, 7]):
        play(tr, inst, r + paso, g.t(b, i * 0.5), g.unit * 1.4, vel * (1.12 if i == 0 else 0.9), **kw)


# ───────── Prólogo: la nana de las piedras, de noche ─────────
def prologo():
    g = Grid(60 / 64, 3)
    tr = Track('prologo', 16 * g.bar, loop=True, target=-24.0, t60=3.2, room=0.36, seed=404)
    for b, ch in enumerate(ARM_CANCION):
        arp34(tr, g, b, ch, vel=0.24 if b < 8 else 0.28, pan=-0.28, rev=0.42)
        play(tr, 'bass', root(ch, 38), g.t(b), g.bar * 0.95, 0.3, pan=0.15, rev=0.2, length=2.2)
        pad(tr, 'strings', g.t(b), g.bar + 0.3, ch, 'F#4', count=3, vel=0.1 if b < 8 else 0.16,
            attack=1.1, rel=1.2, bright=0.2, rev=0.45, pan=0.1)
    # Primero la caja de música; luego canta la flauta y la celesta le contesta arriba.
    melody(tr, 'celesta', g, 0, ' | '.join(CANCION.split(' | ')[:8]), vel=0.44, pan=0.2, rev=0.5)
    melody(tr, 'flute', g, 8, ' | '.join(CANCION.split(' | ')[8:]), vel=0.46, legato=0.97, pan=-0.1, rev=0.45, vib=0.7, breath=1.2)
    for b, ch in enumerate(ARM_CANCION[8:], start=8):
        alta = sorted(tones(ch, 81, 93))
        play(tr, 'celesta', alta[-1], g.t(b, 2.5), g.unit * 0.5, 0.2, pan=0.45, rev=0.6)
    # La noche: grillos lejos y alguna gota.
    t = 0.4
    while t < 16 * g.bar - 0.5:
        hit(tr, cricket(float(rand().uniform(0.25, 0.45)), int(rand().integers(2, 5))), t, pan=float(rand().uniform(-0.9, 0.9)), rev=0.35)
        t += float(rand().uniform(1.2, 3.4))
    for b in (3, 7, 11, 15):
        gota(tr, g.t(b, 1.5), 0.16)
    hit(tr, swell(g.bar, 0.12), g.t(15), rev=0.4)
    return tr


# ───────── Epílogo: la rueda vuelve a cantar ─────────
def epilogo():
    g = Grid(60 / 76, 3)
    tr = Track('epilogo', 16 * g.bar, loop=True, target=-22.5, t60=2.6, room=0.3, seed=405)
    for b, ch in enumerate(ARM_CANCION):
        arp34(tr, g, b, ch, vel=0.3, pan=-0.3, rev=0.32)
        play(tr, 'bass', root(ch, 38), g.t(b), g.unit * 1.6, 0.42, pan=0.15, rev=0.12)
        play(tr, 'pizz', root(ch, 50) + 7, g.t(b, 1), g.unit * 0.5, 0.24, pan=0.3, rev=0.2)
        play(tr, 'pizz', root(ch, 50) + 12, g.t(b, 2), g.unit * 0.5, 0.22, pan=0.3, rev=0.2)
        pad(tr, 'strings', g.t(b), g.bar + 0.1, ch, 'A4', count=4, vel=0.18 if b < 8 else 0.24,
            attack=0.5, rel=0.8, bright=0.35, rev=0.34, pan=0.05)
        hit(tr, frame(0.3), g.t(b, 0), rev=0.15)
        hit(tr, shaker(0.14), g.t(b, 1), pan=0.3, rev=0.08)
        hit(tr, shaker(0.14), g.t(b, 2), pan=0.3, rev=0.08)
    # La flauta canta la canción entera; la trompa la abraza por debajo en la segunda mitad y la marimba
    # pone las gotas de agua que vuelven a correr.
    melody(tr, 'flute', g, 0, CANCION, vel=0.6, legato=0.96, pan=-0.1, rev=0.34, vib=0.9)
    melody(tr, 'horn', g, 8, ' | '.join(CANCION.split(' | ')[8:]), transpose=-12, vel=0.3, legato=0.9, pan=0.2, rev=0.3)
    for b, ch in enumerate(ARM_CANCION):
        notas = sorted(tones(ch, 74, 86))
        for k, pos in enumerate((0.5, 1.5, 2.5)):
            play(tr, 'marimba', notas[(k + b) % len(notas)], g.t(b, pos), g.unit * 0.5, 0.2, pan=0.4, rev=0.24)
    for b in (0, 8):
        hit(tr, triangle(0.3), g.t(b), pan=0.4, rev=0.4)
    hit(tr, swell(g.bar, 0.2), g.t(15), rev=0.25)
    return tr


SONGS = {'orilla': orilla, 'molino': molino, 'jefe': jefe, 'prologo': prologo, 'epilogo': epilogo}
