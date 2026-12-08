"""
Raccoglie i tracciati degli SVG del logo disegnati a mano (uno per peso) e li scrive in
js/logo-build/logo-svg-data.js (variabile globale LOGO_SVG_DATA), così la pagina Logo
funziona anche aperta direttamente da file, senza server.

File letti, in Assets/logo-build/ (stessa tavola 5665 × 3837 per tutti):
    air.svg      Level Air
    level03.svg  Level 03
    level02.svg  Level 02
    level01.svg  Level 01
    finale.svg   peso pieno finale (Level riempito a mano); facoltativo: se manca,
                 l'animazione usa Level 01 col reticolo chiuso.

Lo script non interpreta la geometria: copia solo gli attributi d dei <path>.
Separazione delle lettere, abbinamento dei triangoli fra i pesi e morph sono in
js/logo-build/logo-svg-geometry.js.

Uso:
    python3 tools/estrai-logo-svg.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'Assets', 'logo-build')
OUT = os.path.join(ROOT, 'js', 'logo-build', 'logo-svg-data.js')
FILES = [('air', 'air.svg'), ('03', 'level03.svg'), ('02', 'level02.svg'),
         ('01', 'level01.svg'), ('final', 'finale.svg')]


def read(name):
    path = os.path.join(SRC, name)
    if not os.path.exists(path):
        return None
    svg = open(path, encoding='utf-8').read()
    box = re.search(r'viewBox="([^"]+)"', svg)
    view = [float(v) for v in box.group(1).replace(',', ' ').split()] if box else None
    if re.search(r'<(g|path)[^>]*\btransform=', svg):
        raise SystemExit(f'{name}: i tracciati hanno trasformazioni, esporta con le trasformazioni applicate')
    # Solo i <path> pieni (il <rect> di sfondo resta fuori).
    paths = re.findall(r'<path\b[^>]*?\sd="([^"]+)"', svg)
    return {'viewBox': view, 'paths': paths}


def main():
    data = {'note': 'Generato da tools/estrai-logo-svg.py da Assets/logo-build/*.svg: non modificare a mano.',
            'levels': {}}
    for key, name in FILES:
        res = read(name)
        if res is None:
            if key != 'final':
                raise SystemExit(f'Manca Assets/logo-build/{name}')
            print(f'{name}: assente, il peso finale sarà Level 01 col reticolo chiuso')
            data['levels'][key] = None
            continue
        data.setdefault('viewBox', res['viewBox'])
        if res['viewBox'] != data['viewBox']:
            print(f'Attenzione: {name} ha viewBox {res["viewBox"]}, diverso da {data["viewBox"]}')
        data['levels'][key] = res['paths']
        print(f'{name}: {len(res["paths"])} tracciati')
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// File generato da tools/estrai-logo-svg.py: non modificare a mano.\n')
        f.write('// Tracciati degli SVG del logo in Assets/logo-build/ (uno per peso).\n')
        f.write('const LOGO_SVG_DATA = ')
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print('Scritto', os.path.relpath(OUT, ROOT), f'({os.path.getsize(OUT) // 1024} KB)')


if __name__ == '__main__':
    main()
