"""
Estrae dai font BVH Eiffel i dati necessari all'animazione del logo e li scrive in
js/logo-build/eiffel-glyphs.js (variabile globale EIFFEL_GLYPHS).

Servono solo due pesi:
  - Level Air: il reticolo di base. I pesi 03, 02 e 01 sono lo stesso reticolo con le aste
    ispessite di una quantità costante; lo script la misura confrontando i triangoli di Air
    con quelli dei pesi veri e la salva in `thickness`.
  - Regular: il peso pieno finale (chiave `full`). Ha le aste larghe quanto il contorno dei
    pesi Level, quindi il passaggio dal reticolo al pieno cambia poco la lettera.

Uso (richiede fontTools: pip install fonttools):
    python3 tools/estrai-glifi.py

Nota licenza: i font sono versioni trial di bvh type. Il file generato contiene i contorni
dei glifi: non pubblicarlo fuori dagli usi consentiti dall'EULA (www.bvhtype.com/legal).
"""
import json, math, os, statistics
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(ROOT, 'Assets', 'fonts')
OUT = os.path.join(ROOT, 'js', 'logo-build', 'eiffel-glyphs.js')

CHARS = ('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
         ' .,;:!?\'’-&àèéìòùÀÈÉÌÒÙ')
MEASURED = {'03': 'Level03', '02': 'Level02', '01': 'Level01'}
FULL = 'Regular'                     # peso pieno finale


def load(name):
    return TTFont(os.path.join(FONTS, f'BVHEiffelTrial-{name}.otf'))


def fmt(v):
    # Coordinate con al massimo una cifra decimale: precisione ben sotto il pixel.
    v = round(v, 1)
    return str(int(v)) if v == int(v) else str(v)


def glyph_path(glyphset, name):
    """Contorni del glifo come stringa SVG assoluta (M/L/C/Q/Z), unità font, y verso l'alto."""
    pen = RecordingPen()
    glyphset[name].draw(pen)
    out = []
    for op, args in pen.value:
        pts = ' '.join(f'{fmt(x)} {fmt(y)}' for x, y in args)
        if op == 'moveTo': out.append('M' + pts)
        elif op == 'lineTo': out.append('L' + pts)
        elif op == 'curveTo': out.append('C' + pts)
        elif op == 'qCurveTo': out.append('Q' + pts)
        elif op in ('closePath', 'endPath'): out.append('Z')
    return ''.join(out)


def polygons(glyphset, name):
    pen = RecordingPen()
    glyphset[name].draw(pen)
    res, cur = [], None
    for op, args in pen.value:
        if op == 'moveTo': cur = [args[0]]
        elif op in ('closePath', 'endPath'):
            if cur[0] == cur[-1]: cur = cur[:-1]
            res.append(cur)
        else: cur.extend(args)
    return res


def area(p):
    return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2


def centroid(p):
    return (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p))


def inradius(p):
    per = sum(math.dist(p[i], p[(i + 1) % len(p)]) for i in range(len(p)))
    return 2 * abs(area(p)) / per


def measure_thickness(air, other):
    """Spessore aggiunto per lato: differenza fra gli inraggi dei triangoli corrispondenti."""
    ga, gb = air.getGlyphSet(), other.getGlyphSet()
    ca, cb = air.getBestCmap(), other.getBestCmap()
    deltas = []
    for ch in 'TheCloudIs':
        ta = [p for p in polygons(ga, ca[ord(ch)]) if len(p) == 3 and area(p) < 0]
        tb = [p for p in polygons(gb, cb[ord(ch)]) if len(p) == 3 and area(p) < 0]
        for t in ta:
            m = min(tb, key=lambda k: math.dist(centroid(k), centroid(t)))
            deltas.append(inradius(t) - inradius(m))
    return round(statistics.median(deltas), 2)


def kerning(font, glyph_names):
    """Coppie di kerning (PairPos formato 1 e 2) limitate ai glifi estratti."""
    wanted = set(glyph_names)
    pairs = {}
    for lookup in font['GPOS'].table.LookupList.Lookup:
        for sub in lookup.SubTable:
            if lookup.LookupType == 9: sub = sub.ExtSubTable
            if getattr(sub, 'LookupType', lookup.LookupType) != 2: continue
            cov = sub.Coverage.glyphs
            if sub.Format == 1:
                for i, first in enumerate(cov):
                    if first not in wanted: continue
                    for rec in sub.PairSet[i].PairValueRecord:
                        v = getattr(rec.Value1, 'XAdvance', 0) if rec.Value1 else 0
                        if v and rec.SecondGlyph in wanted:
                            pairs.setdefault((first, rec.SecondGlyph), v)
            elif sub.Format == 2:
                c1, c2 = sub.ClassDef1.classDefs, sub.ClassDef2.classDefs
                for first in cov:
                    if first not in wanted: continue
                    row = sub.Class1Record[c1.get(first, 0)]
                    for second in wanted:
                        rec = row.Class2Record[c2.get(second, 0)]
                        v = getattr(rec.Value1, 'XAdvance', 0) if rec.Value1 else 0
                        if v: pairs.setdefault((first, second), v)
    return pairs


def export_font(font, label):
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    os2, hhea = font['OS/2'], font['hhea']
    glyphs, names = {}, {}
    for ch in CHARS:
        name = cmap.get(ord(ch))
        if not name: continue
        names[name] = ch
        glyphs[ch] = {'adv': font['hmtx'][name][0], 'd': glyph_path(gs, name)}
    kern = {a_ch + b_ch: v for (a, b), v in kerning(font, names).items()
            for a_ch, b_ch in [(names[a], names[b])]}
    return {
        'name': label,
        'upm': font['head'].unitsPerEm,
        'ascender': hhea.ascent, 'descender': hhea.descent,
        'capHeight': os2.sCapHeight, 'xHeight': os2.sxHeight,
        'glyphs': glyphs, 'kern': kern,
    }


def main():
    air = load('LevelAir')
    thickness = {'Air': 0}
    for key, file in MEASURED.items():
        thickness[key] = measure_thickness(air, load(file))
        print(f'Spessore aggiunto {key}: {thickness[key]} unità')
    data = {
        'note': 'Generato da tools/estrai-glifi.py. Font trial bvh type: vedi www.bvhtype.com/legal.',
        'thickness': thickness,
        'air': export_font(air, 'Level Air'),
        'full': export_font(load(FULL), FULL),
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f:
        f.write('// File generato da tools/estrai-glifi.py: non modificare a mano.\n')
        f.write('// Contorni di BVH Eiffel Trial (Level Air e Regular). Font trial: vedi www.bvhtype.com/legal.\n')
        f.write('const EIFFEL_GLYPHS = ')
        json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
        f.write(';\n')
    print(f'Scritto {OUT} ({os.path.getsize(OUT) // 1024} KB)')


if __name__ == '__main__':
    main()
