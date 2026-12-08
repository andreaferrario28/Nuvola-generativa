#!/usr/bin/env python3
"""Copia le micro-geometry (Assets/micro-geometry/*.svg) in js/logo-build/logo-micro-data.js.

Ogni forma (rect, circle, path) diventa un tracciato SVG con il suo colore di riempimento
o di contorno, così la pagina Logo le disegna come vettori e può ricolorarle.

Uso: python3 tools/estrai-micro-geometry.py
"""
import json
import pathlib
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'Assets' / 'micro-geometry'
TARGET = ROOT / 'js' / 'logo-build' / 'logo-micro-data.js'
NS = '{http://www.w3.org/2000/svg}'


def num(value, default=0.0):
    return float(value) if value not in (None, '') else default


def fmt(value):
    return f'{value:.3f}'.rstrip('0').rstrip('.')


def shape_path(el):
    tag = el.tag.replace(NS, '')
    if tag == 'path':
        return el.get('d')
    if tag == 'rect':
        x, y = num(el.get('x')), num(el.get('y'))
        w, h = num(el.get('width')), num(el.get('height'))
        return f'M{fmt(x)} {fmt(y)}H{fmt(x + w)}V{fmt(y + h)}H{fmt(x)}Z'
    if tag == 'circle':
        cx, cy, r = num(el.get('cx')), num(el.get('cy')), num(el.get('r'))
        return (f'M{fmt(cx - r)} {fmt(cy)}A{fmt(r)} {fmt(r)} 0 1 0 {fmt(cx + r)} {fmt(cy)}'
                f'A{fmt(r)} {fmt(r)} 0 1 0 {fmt(cx - r)} {fmt(cy)}Z')
    return None


def main():
    items = []
    for file in sorted(SOURCE.glob('*.svg')):
        root = ET.parse(file).getroot()
        box = [float(v) for v in root.get('viewBox').split()]
        shapes = []
        for el in root.iter():
            d = shape_path(el)
            if not d:
                continue
            fill, stroke = el.get('fill'), el.get('stroke')
            shape = {'d': d}
            if fill and fill != 'none':
                shape['fill'] = fill
            if stroke and stroke != 'none':
                shape['stroke'] = stroke
                shape['width'] = num(el.get('stroke-width'), 1)
            if 'fill' in shape or 'stroke' in shape:
                shapes.append(shape)
        if shapes:
            items.append({'name': file.stem, 'box': box, 'shapes': shapes})

    body = json.dumps(items, ensure_ascii=False, separators=(',', ':'))
    TARGET.write_text(
        '// Generato da tools/estrai-micro-geometry.py da Assets/micro-geometry: non modificare a mano.\n'
        f'const MICRO_GEOMETRY = {body};\n', encoding='utf-8')
    print(f'{len(items)} micro-geometry → {TARGET.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
