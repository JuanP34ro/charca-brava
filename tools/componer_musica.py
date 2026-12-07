"""Compone y graba la banda sonora de Charca Brava en assets/audio/*.m4a.

Uso (solo para desarrollo; necesita numpy, scipy y ffmpeg):
    python3 tools/componer_musica.py            # todas las pistas
    python3 tools/componer_musica.py menu jefe  # solo esas

Todo sale de tools/musica: los instrumentos (sintes.py), la mezcla (mezcla.py) y las partituras
(canciones.py). No hay muestras grabadas ni música de terceros. El resultado es siempre el mismo
(azar sembrado), así que solo cambia un .m4a si cambia su partitura.

Al terminar imprime, por pista: duración, sonoridad (LUFS), pico y, en los bucles, cuánto se nota
la costura (≈1 = nada). Si cambias una pista, sube la versión `charca-brava-…` de sw.js.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools' / 'musica'))

from canciones import SONGS  # noqa: E402
from mezcla import SR, decode, encode, lufs, seam  # noqa: E402

OUT = ROOT / 'assets' / 'audio'


def main(names):
    for name in names or SONGS:
        track = SONGS[name]()
        audio = track.render()
        path = encode(audio, OUT / f'{name}.m4a')
        back = decode(path)
        info = f'{name:15s} {audio.shape[1] / SR:6.2f} s  {lufs(audio):6.1f} LUFS  pico {20 * __import__("numpy").log10(abs(audio).max()):5.1f} dB'
        info += f'  {path.stat().st_size // 1024:4d} KB  {track.notes:4d} notas'
        if track.loop:
            info += f'  bucle (costura {seam(back[:, :audio.shape[1]]):.2f}, {back.shape[1] - audio.shape[1]:+d} muestras)'
        print(info, flush=True)


if __name__ == '__main__':
    unknown = [n for n in sys.argv[1:] if n not in SONGS]
    if unknown:
        sys.exit(f'No conozco {", ".join(unknown)}. Pistas: {", ".join(SONGS)}')
    main(sys.argv[1:])
