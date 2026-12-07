"""Monta las poses dibujadas del Eclipse en los archivos que usa el juego.

Uso (necesita Pillow, solo para desarrollo):
    python3 tools/montar_poses.py CARPETA [OTRA_CARPETA…]

Entre las carpetas deben estar los 15 PNG con fondo transparente que pide docs/DIBUJOS.md:
    solar-01-guardia, solar-02-preparacion, solar-03-estocada, solar-04-recuperacion,
    solar-05-golpeada, solar-06-victoria, lunar-01-… (las mismas seis), frog-01-tumbada,
    frog-02-arrodillada y frog-ascend.

Crea en assets/:
    solar-poses-up.webp y lunar-poses-up.webp: tiras de 6 casillas de 645×540. Cada rana a la escala
        de las poses antiguas y con los pies en la misma línea.
    frog-fallen.webp, frog-kneel.webp y frog-ascend.webp: las ranas de la historia, a la escala de
        frog-actions-v2.png.
Y reescribe POSE_RIG y STORY_RIG en duel-rig.mjs. Son los puntos de los pies, la empuñadura y la punta
de cada pose, en fracciones de la casilla o de la imagen.
"""
import json
import re
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
CELL_W, CELL_H = 645, 540           # 1,5 × el ancho de la casilla antigua; más alta para las espadas en alto
GROUND = 0.984                      # fila de la casilla donde apoyan los dedos
FOOT_Y = 0.9676                     # punto de apoyo (un poco por encima de los dedos), como antes
# Escala dibujo → casilla: el cuerpo (cabeza a pies) mide lo mismo que en las poses antiguas.
SCALE = {'solar': 0.3375, 'lunar': 0.3405}
# Algunas poses vinieron dibujadas más pequeñas: corrección para que la cabeza mida lo mismo en todas.
SCALE_FIX = {('solar', 5): 1.06, ('lunar', 5): 1.24}
# Punta de la hoja medida a mano cuando la automática se confundiría (p. ej., con la bufanda).
TIP = {('lunar', 4): (.045, .86)}
# Cruz de la espada en cada dibujo (fracciones de la imagen original), medida a ojo con rejilla.
HILT = {
    'solar': [(.705, .435), (.275, .235), (.775, .335), (.695, .455), (.660, .395), (.765, .310)],
    'lunar': [(.675, .425), (.315, .560), (.815, .315), (.680, .440), (.310, .650), (.700, .260)],
}
POSES = ['01-guardia', '02-preparacion', '03-estocada', '04-recuperacion', '05-golpeada', '06-victoria']
# Ranas de la historia: escala respecto a frog-actions-v2.png y puntos (fracciones de la imagen original):
# ground = apoyo en el nenúfar (o pies, si flota), chest = pecho, donde llega el rayo de luz.
STORY = {
    'fallen': ('frog-01-tumbada', 0.31, (.45, .78), (.45, .48)),
    'kneel': ('frog-02-arrodillada', 0.32, (.50, .85), (.52, .55)),
    'ascend': ('frog-ascend', 0.33, (.50, .88), (.52, .48)),
}


def alpha_box(img, cut=128):
    return img.getchannel('A').point(lambda v: 255 if v > cut else 0).getbbox()


def feet(img):
    """Centro entre los pies: zona más baja del dibujo (la espada nunca baja de los pies)."""
    a = img.getchannel('A').point(lambda v: 255 if v > 128 else 0)
    x0, y0, x1, y1 = a.getbbox()
    band = a.crop((0, int(y1 - img.height * 0.09), img.width, y1)).getbbox()
    return (band[0] + band[2]) / 2, y1


def tip(img, hilt, left=False):
    """Punta de la hoja: lo más alto a la derecha de la cruz (o lo más a la izquierda si va atrás)."""
    a = img.getchannel('A').point(lambda v: 255 if v > 128 else 0)
    w, h = img.size
    if left:
        part = a.crop((0, 0, int(hilt[0] * w), h))
        x0, _, _, _ = part.getbbox()
        col = part.crop((x0, 0, x0 + 3, h)).getbbox()
        return x0 + 1, (col[1] + col[3]) / 2
    part = a.crop((int(hilt[0] * w), 0, w, int(hilt[1] * h)))
    _, y0, _, _ = part.getbbox()
    row = part.crop((0, y0, part.width, y0 + 3)).getbbox()
    return int(hilt[0] * w) + (row[0] + row[2]) / 2, y0 + 1


def find(folders, name):
    for folder in folders:
        if (folder / name).exists():
            return folder / name
    raise SystemExit(f'Falta {name} en las carpetas indicadas')


def sheet(folders, who):
    out = Image.new('RGBA', (CELL_W * len(POSES), CELL_H), (0, 0, 0, 0))
    rig = []
    for i, pose in enumerate(POSES):
        k = SCALE[who] * SCALE_FIX.get((who, i), 1)
        img = Image.open(find(folders, f'{who}-{pose}.png')).convert('RGBA')
        w, h = img.size
        fx, fy = feet(img)
        hx, hy = HILT[who][i][0] * w, HILT[who][i][1] * h
        if (who, i) in TIP:
            tx, ty = TIP[(who, i)][0] * w, TIP[(who, i)][1] * h
        else:
            tx, ty = tip(img, HILT[who][i], left=(who == 'lunar' and i == 1))
        x0, y0, x1, y1 = alpha_box(img, 8)
        # Colocación: los dedos en GROUND y el dibujo entero dentro de la casilla.
        left, right = (fx - x0) * k + 4, (x1 - fx) * k + 4
        ax = min(max(0.48 * CELL_W, left), CELL_W - right)
        ay = GROUND * CELL_H
        if (fy - y0) * k > ay:
            raise SystemExit(f'{who}-{pose}: no cabe de alto en la casilla')
        small = img.resize((round(w * k), round(h * k)), Image.LANCZOS)
        ox, oy = round(ax - fx * k), round(ay - fy * k)
        cell = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
        cell.alpha_composite(small, (max(0, ox), max(0, oy)), (max(0, -ox), max(0, -oy)))
        out.alpha_composite(cell, (i * CELL_W, 0))
        to = lambda x, y: [round((ox + x * k) / CELL_W, 6), round((oy + y * k) / CELL_H, 6)]
        rig.append({'aspect': CELL_H / CELL_W, 'foot': [round(ax / CELL_W, 6), FOOT_Y],
                    'tip': to(tx, ty), 'hilt': to(hx, hy)})
    out.save(ASSETS / f'{who}-poses-up.webp', 'WEBP', quality=90, method=6)
    return rig


def story_sprite(folders, key):
    name, k, ground, chest = STORY[key]
    img = Image.open(find(folders, f'{name}.png')).convert('RGBA')
    w, h = img.size
    x0, y0, x1, y1 = alpha_box(img, 8)
    crop = img.crop((x0, y0, x1, y1))
    small = crop.resize((round(crop.width * k), round(crop.height * k)), Image.LANCZOS)
    small.save(ASSETS / f'frog-{key}.webp', 'WEBP', quality=90, method=6)
    rel = lambda p: [round((p[0] * w - x0) / crop.width, 4), round((p[1] * h - y0) / crop.height, 4)]
    # size: ancho del dibujo en «casillas» de frog-actions-v2.png (443 px), para escalar con drawSize.
    return {'size': round(small.width / 443, 4), 'aspect': round(small.height / small.width, 4),
            'ground': rel(ground), 'chest': rel(chest)}


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    folders = [Path(arg) for arg in sys.argv[1:]]
    pose_rig = [sheet(folders, 'solar'), sheet(folders, 'lunar')]
    story_rig = {key: story_sprite(folders, key) for key in STORY}
    rig_file = ROOT / 'duel-rig.mjs'
    text = rig_file.read_text()
    text = re.sub(r'^export const POSE_RIG=.*$', 'export const POSE_RIG=' + json.dumps(pose_rig) + ';', text, flags=re.M)
    line = 'export const STORY_RIG=' + json.dumps(story_rig) + ';'
    text = re.sub(r'^export const STORY_RIG=.*$', line, text, flags=re.M) if 'STORY_RIG' in text else text.rstrip('\n') + '\n' + line + '\n'
    rig_file.write_text(text)
    print(json.dumps({'POSE_RIG': pose_rig, 'STORY_RIG': story_rig}, indent=1))


if __name__ == '__main__':
    main()
