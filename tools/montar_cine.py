"""Prepara las viñetas del prólogo y el epílogo (docs/DIBUJOS.md, quinta tanda) para el juego.

Uso (necesita Pillow, solo para desarrollo):
    python3 tools/montar_cine.py CARPETA

En CARPETA deben estar cine-1-zumbon-llega, cine-2-ranas, cine-3-fiesta y cine-4-zumbon-se-va
(.png o .webp), verticales (2:3), con fondo.

Las deja a 1024×1536 (el lienzo del juego tiene como mucho 2× de densidad, así que bastan) y las guarda
como .webp en assets/. Si cambias una, sube también la versión `?v=cine-…` en film.mjs y sw.js.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
SIZE = (1024, 1536)
NAMES = ['cine-1-zumbon-llega', 'cine-2-ranas', 'cine-3-fiesta', 'cine-4-zumbon-se-va']


def load(folder, name):
    for ext in ('.png', '.webp', '.jpg'):
        path = folder / (name + ext)
        if path.exists():
            return Image.open(path).convert('RGB')
    sys.exit(f'Falta {name}.png en {folder}')


def main(folder):
    folder = Path(folder)
    for name in NAMES:
        img = load(folder, name)
        # Recorte centrado a 2:3 por si llega con otra proporción.
        w, h = img.size
        target = SIZE[0] / SIZE[1]
        if abs(w / h - target) > 0.01:
            if w / h > target:
                nw = round(h * target); img = img.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
            else:
                nh = round(w / target); img = img.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
        img = img.resize(SIZE, Image.LANCZOS)
        out = ASSETS / (name + '.webp')
        img.save(out, 'WEBP', quality=80, method=6)
        print(f'assets/{out.name}: {img.width}×{img.height}, {out.stat().st_size // 1024} KB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
