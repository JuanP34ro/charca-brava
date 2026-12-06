"""Genera los iconos de Charca Brava a partir de las ilustraciones del juego.

Uso (necesita Pillow, solo para desarrollo):  python3 tools/make_icons.py
Crea assets/icons/: apple-touch-icon (180), 192, 512, maskable-512 y favicon-64.
El iPhone rellena de negro las zonas transparentes de un icono, por eso todos
llevan el fondo de la charca.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
OUT = ASSETS / 'icons'


def background(size: int) -> Image.Image:
    pond = Image.open(ASSETS / 'pond.webp').convert('RGB')
    w, h = pond.size
    side = int(h * 0.56)
    cx, cy = int(w * 0.5), int(h * 0.52)
    crop = pond.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2))
    crop = crop.resize((size, size), Image.LANCZOS).convert('RGBA')
    # Viñeta oscura para que las ranas destaquen.
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).ellipse((-size * 0.15, -size * 0.1, size * 1.15, size * 1.2), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(size * 0.12))
    dark = Image.new('RGBA', (size, size), (4, 22, 30, 255))
    return Image.composite(crop, dark, mask)


def icon(size: int, scale: float, dy: float = 0.04) -> Image.Image:
    base = background(size)
    frogs = Image.open(ASSETS / 'frogs-clang.png').convert('RGBA')
    bbox = frogs.getbbox()
    frogs = frogs.crop(bbox)
    target = int(size * scale)
    ratio = target / max(frogs.size)
    frogs = frogs.resize((max(1, int(frogs.width * ratio)), max(1, int(frogs.height * ratio))), Image.LANCZOS)
    # Sombra suave bajo las ranas.
    shadow = Image.new('RGBA', base.size, (0, 0, 0, 0))
    sw, sh = int(frogs.width * 0.8), int(frogs.height * 0.12)
    sx = (size - sw) // 2
    sy = int((size + frogs.height) / 2 + size * dy - sh * 0.7)
    ImageDraw.Draw(shadow).ellipse((sx, sy, sx + sw, sy + sh), fill=(0, 18, 20, 150))
    base = Image.alpha_composite(base, shadow.filter(ImageFilter.GaussianBlur(size * 0.02)))
    x = (size - frogs.width) // 2
    y = int((size - frogs.height) / 2 + size * dy)
    base.alpha_composite(frogs, (x, y))
    return base.convert('RGB')


def main() -> None:
    OUT.mkdir(exist_ok=True)
    icon(180, 0.86).save(OUT / 'apple-touch-icon.png', optimize=True)
    icon(192, 0.86).save(OUT / 'icon-192.png', optimize=True)
    icon(512, 0.86).save(OUT / 'icon-512.png', optimize=True)
    icon(512, 0.66, 0.03).save(OUT / 'maskable-512.png', optimize=True)
    icon(64, 0.92, 0.02).save(OUT / 'favicon-64.png', optimize=True)
    for f in sorted(OUT.iterdir()):
        print(f.relative_to(ROOT), f.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
