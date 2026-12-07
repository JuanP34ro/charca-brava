"""Prepara los dibujos de Don Zumbón golpeado, derrotado y renace (docs/DIBUJOS.md, 11, 12 y 5).

Uso (necesita Pillow, solo para desarrollo):
    python3 tools/montar_zumbon.py CARPETA

En CARPETA deben estar zumbon-golpeado, zumbon-derrotado y zumbon-renace (.png o .webp), con fondo
transparente y a 1536×1024 como los generó el prompt.

Los deja a la misma escala que assets/eclipse-beetle.webp, con el doble de detalle (`UNIT` px del
dibujo por cada px del original, así se ven nítidos en un iPhone), recortados con los pies en el borde
de abajo y el cuerpo centrado, igual que el original. Escribe eclipse-hurt.webp, eclipse-defeated.webp
y eclipse-rebirth.webp en assets/. Si cambias un dibujo, vuelve a medir sus alas (RIGS en
eclipse-scene.mjs) sobre el .webp nuevo.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
SOURCE_UNIT = 2.3   # en los dibujos de 1536 px, 2,3 px equivalen a 1 px de eclipse-beetle.webp (medido a ojo: cuerno, alas y cuerpo)
UNIT = 1.5          # px de los .webp del juego por cada px del original
NAMES = {'zumbon-golpeado': 'eclipse-hurt.webp', 'zumbon-derrotado': 'eclipse-defeated.webp', 'zumbon-renace': 'eclipse-rebirth.webp'}


def load(folder, name):
    for ext in ('.png', '.webp'):
        path = folder / (name + ext)
        if path.exists():
            return Image.open(path).convert('RGBA')
    sys.exit(f'Falta {name}.png o {name}.webp en {folder}')


def main(folder):
    folder = Path(folder)
    for name, out in NAMES.items():
        img = load(folder, name)
        factor = UNIT / SOURCE_UNIT * 1536 / img.width
        l, t, r, b = img.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
        cx = (l + r) / 2
        half = max(cx - l, r - cx) + 8
        box = (round(cx - half), max(0, t - 8), round(cx + half), b)
        crop = img.crop(box)
        crop = crop.resize((round(crop.width * factor), round(crop.height * factor)), Image.LANCZOS)
        crop.save(ASSETS / out, 'WEBP', quality=88, method=6)
        print(f'assets/{out}: {crop.width}×{crop.height} (pies abajo, cuerpo centrado; {UNIT} px por px del original)')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
