"""Compone y graba la música de la aventura en aventura/audio/*.m4a.

Uso (solo para desarrollo; necesita numpy, scipy y ffmpeg):
    python3 tools/componer_aventura.py             # todas las pistas
    python3 tools/componer_aventura.py jefe        # solo esa

Los instrumentos y la mezcla (tools/musica/sintes.py, mezcla.py, partitura.py) son los mismos que los del
juego clásico; las partituras de la aventura están en tools/musica/aventura.py. Todo es sintetizado y el azar
va sembrado: el resultado es siempre el mismo.
"""
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools' / 'musica'))

from aventura import SONGS  # noqa: E402
from mezcla import SR, decode, encode, lufs, seam  # noqa: E402

OUT = ROOT / 'aventura' / 'audio'


def main(names):
    OUT.mkdir(parents=True, exist_ok=True)
    for name in names or SONGS:
        track = SONGS[name]()
        audio = track.render()
        path = encode(audio, OUT / f'{name}.m4a')
        back = decode(path)
        info = f'{name:10s} {audio.shape[1] / SR:6.2f} s  {lufs(audio):6.1f} LUFS  pico {20 * np.log10(abs(audio).max()):5.1f} dB'
        info += f'  {path.stat().st_size // 1024:4d} KB  {track.notes:4d} notas'
        if track.loop:
            info += f'  bucle (costura {seam(back[:, :audio.shape[1]]):.2f})'
        print(info, flush=True)


if __name__ == '__main__':
    unknown = [n for n in sys.argv[1:] if n not in SONGS]
    if unknown:
        sys.exit(f'No conozco {", ".join(unknown)}. Pistas: {", ".join(SONGS)}')
    main(sys.argv[1:])
