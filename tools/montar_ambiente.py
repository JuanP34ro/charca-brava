"""Prepara los dibujos del escenario (cuarta tanda de docs/DIBUJOS.md) para el juego.

Uso (necesita Pillow, solo para desarrollo):
    python3 tools/montar_ambiente.py CARPETA

En CARPETA deben estar, con fondo transparente:
    menu-moon, cosmos-sun, cosmos-moon, front-left, front-right, lotus-closed, lotus-half y lotus-open
    (.webp o .png).

Recorta el margen vacío y los reduce al tamaño al que se dibujan en un iPhone (hasta 3× de densidad),
para que pesen y ocupen poca memoria. Las tres flores de loto se recortan con la misma caja, así no
saltan al pasar de una a otra. Escribe los .webp en assets/ e imprime las medidas que usa el código
(radio del disco, punto de flotación de la flor y base de las plantas); si cambias un dibujo, copia
esas medidas en ambient.mjs y menu-scene.mjs.
"""
import math
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
ROUND = 384          # sol y lunas: cuadrados de 384 px
LOTUS_W = 256        # flores: 256 px de ancho
PLANT_H = 768        # plantas: 768 px de alto


def load(folder, name):
    for ext in ('.webp', '.png'):
        path = folder / (name + ext)
        if path.exists():
            return Image.open(path).convert('RGBA')
    sys.exit(f'Falta {name}.webp o {name}.png en {folder}')


def save(img, name):
    img.save(ASSETS / name, 'WEBP', quality=86, method=6)
    print(f'  assets/{name}: {img.width}×{img.height}')


def square(img):
    """Recorte cuadrado centrado en lo dibujado, con un pequeño margen."""
    l, t, r, b = img.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    cx, cy, half = (l + r) / 2, (t + b) / 2, max(r - l, b - t) / 2 + 6
    return img.crop((round(cx - half), round(cy - half), round(cx + half), round(cy + half))).resize((ROUND, ROUND), Image.LANCZOS)


def solid_radius(img, threshold=250, angles=48):
    """Radio (fracción de medio lado) hasta donde el dibujo es opaco desde el centro, mediana en varias direcciones."""
    a, n = img.getchannel('A').load(), img.width
    c, found = (n - 1) / 2, []
    for k in range(angles):
        ang = k * 2 * math.pi / angles
        r = 0
        while r < c and a[int(c + math.cos(ang) * r), int(c + math.sin(ang) * r)] >= threshold:
            r += 1
        found.append(r)
    found.sort()
    return found[len(found) // 2] / c


def main(folder):
    folder = Path(folder)
    print('Sol y lunas:')
    moon = square(load(folder, 'menu-moon'))
    save(moon, 'menu-moon.webp')
    print(f'    disco de la luna llena: {solid_radius(moon):.3f} del medio lado')
    sun = square(load(folder, 'cosmos-sun'))
    save(sun, 'cosmos-sun.webp')
    print(f'    disco del sol (sin rayos): {solid_radius(sun):.3f} del medio lado')
    save(square(load(folder, 'cosmos-moon')), 'cosmos-moon.webp')

    print('Flores de loto (misma caja para las tres):')
    lotus = {k: load(folder, f'lotus-{k}') for k in ('closed', 'half', 'open')}
    boxes = [im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox() for im in lotus.values()]
    box = (min(b[0] for b in boxes) - 6, min(b[1] for b in boxes) - 6, max(b[2] for b in boxes) + 6, max(b[3] for b in boxes) + 6)
    height = round(LOTUS_W * (box[3] - box[1]) / (box[2] - box[0]))
    for key, im in lotus.items():
        save(im.crop(box).resize((LOTUS_W, height), Image.LANCZOS), f'lotus-{key}.webp')
    # Punto de flotación: el centro de la hoja (los píxeles verdes) del capullo.
    crop = lotus['closed'].crop(box)
    px, ys = crop.load(), []
    for y in range(crop.height):
        for x in range(0, crop.width, 2):
            r, g, b, a = px[x, y]
            if a > 200 and g > r + 20 and g > b:
                ys.append(y)
    print(f'    la hoja flota a {sum(ys) / len(ys) / crop.height:.3f} del alto')

    print('Plantas en primer plano:')
    for side in ('left', 'right'):
        im = load(folder, f'front-{side}')
        l, t, r, b = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
        im = im.crop((max(0, l - 4), max(0, t - 4), min(im.width, r + 4), im.height))
        im = im.resize((round(im.width * PLANT_H / im.height), PLANT_H), Image.LANCZOS)
        save(im, f'front-{side}.webp')
        a = im.getchannel('A').load()
        xs = [x for y in range(im.height - 10, im.height) for x in range(im.width) if a[x, y] > 128]
        print(f'    base de los tallos ({side}): x = {sum(xs) / len(xs) / im.width:.3f} del ancho')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
