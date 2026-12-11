#!/usr/bin/env python3
"""Ricostruisce i dati della Fig. 3 (Data centers in the Milan metropolitan area,
Politecnico di Milano) per la pagina Infografiche.

La mappa del PDF è un'immagine raster: i pallini vengono riconosciuti dal colore, poi
l'immagine viene allineata ai confini comunali ufficiali (ISTAT, via openpolis) per
convertire ogni pallino in longitudine/latitudine. I cerchi sovrapposti del gruppo di
Settimo Milanese sono stati corretti a mano (vedi MANUAL).

Uso:
  python3 tools/estrai-infografica-milano.py infografiche.pdf limits_P_15_municipalities.geojson js/infografiche-data.js

Dipendenze: pymupdf, numpy, pillow, scipy, shapely.
Confini: https://raw.githubusercontent.com/openpolis/geojson-italy/master/geojson/limits_P_15_municipalities.geojson
"""
import json
import math
import sys

import numpy as np
import pymupdf
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.optimize import minimize
from shapely.geometry import Point, shape
from shapely.ops import nearest_points, unary_union

PAGE, XREF = 2, 34              # pagina 175 del PDF, immagine della mappa
LEGEND_Y = 1040                 # sotto questa riga c'è la legenda
INSET = (1325, 850, 1635, 1045)  # riquadro di San Colombano al Lambro (x0, y0, x1, y1)

COLORS = {'active': (72, 190, 255), 'construction': (0, 91, 181), 'planned': (254, 95, 85)}

# Cerchi sovrapposti o coperti da altri segni: (stato, x misurata) -> (x, y, raggio) in px.
MANUAL = {
    ('active', 666.1): (666.5, 479, 8.3), ('active', 673.9): (674, 490, 7.5),
    ('active', 671.0): (670, 512.5, 13.5), ('active', 685.4): (687, 530, 7.5),
    ('active', 719.9): (720, 492, 7.5), ('active', 741.1): (740, 460, 6.7),
    ('active', 748.3): (750, 461.5, 6.7), ('active', 732.1): (732.5, 461.7, 6.7),
    ('active', 739.1): (739, 471, 6.7), ('active', 756.9): (757.5, 466.7, 6.7),
    ('active', 1202.0): (1201, 794, 10),
    ('construction', 678.6): None, ('construction', 686.9): (686.7, 476.7, 13.3),
    ('construction', 706.7): (707.5, 477.5, 14.3), ('construction', 694.3): (695, 499, 14),
    ('construction', 704.5): (704, 517.5, 19.5), ('construction', 724.7): (725, 503, 6.7),
    ('planned', 536.7): (537, 514, 14), ('planned', 1192.2): (1192, 767, 19.5),
}

LAT0 = 45.45
K = math.cos(math.radians(LAT0))


def load_map(pdf):
    pix = pymupdf.Pixmap(pymupdf.open(pdf), XREF)
    if pix.n > 3:
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    return np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, 3).astype(int)


def metro_mask(im):
    spread = im.max(-1) - im.min(-1)
    gray = (spread < 14) & (im.max(-1) > 120) & (im.max(-1) < 236)
    gray[LEGEND_Y:, :] = False
    x0, y0, x1, y1 = INSET
    gray[y0:y1, x0:x1] = False
    mask = ndi.binary_fill_holes(ndi.binary_closing(gray, iterations=6))
    lab, n = ndi.label(mask)
    sizes = ndi.sum(mask, lab, range(1, n + 1))
    return lab == np.argmax(sizes) + 1


def rings_of(feature):
    geom = feature['geometry']
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    return [p[0] for p in polys]


def fit_projection(mask, features):
    """Scala e traslazione che sovrappongono i confini ufficiali alla mappa del PDF."""
    H, W = mask.shape
    main = [f for f in features if f['properties']['name'] != 'San Colombano al Lambro']
    rings = [np.array([(x * K, -y) for x, y in r]) for f in main for r in rings_of(f)]
    pts = np.vstack(rings)
    x0, y0 = pts.min(0)
    x1, y1 = pts.max(0)
    ys, xs = np.nonzero(mask)
    s0 = ((xs.max() - xs.min()) / (x1 - x0) + (ys.max() - ys.min()) / (y1 - y0)) / 2

    def raster(p):
        s, ar, tx, ty = p
        img = Image.new('1', (W, H), 0)
        d = ImageDraw.Draw(img)
        for r in rings:
            d.polygon([((x - x0) * s * ar + tx, (y - y0) * s + ty) for x, y in r], fill=1)
        return np.asarray(img)

    def loss(p):
        m = raster(p)
        return -(m & mask).sum() / (m | mask).sum()

    p0 = [s0, 1.0, xs.min(), ys.min()]
    simplex = [p0, [s0 * 1.01, 1, *p0[2:]], [s0, 1.01, *p0[2:]], [s0, 1, p0[2] + 5, p0[3]], [s0, 1, p0[2], p0[3] + 5]]
    res = minimize(loss, p0, method='Nelder-Mead',
                   options={'xatol': .05, 'fatol': 1e-5, 'maxiter': 600, 'initial_simplex': simplex})
    print(f'Allineamento: IoU {-res.fun:.3f}', file=sys.stderr)
    s, ar, tx, ty = res.x
    return lambda X, Y: (((X - tx) / (s * ar) + x0) / K, -((Y - ty) / s + y0)), s


def detect(im):
    found = []
    crop = im[:LEGEND_Y]
    for status, color in COLORS.items():
        m = ndi.binary_opening(np.abs(crop - np.array(color)).sum(-1) < 40, iterations=1)
        lab, _ = ndi.label(m)
        for i, sl in enumerate(ndi.find_objects(lab), 1):
            part = lab[sl] == i
            area = part.sum()
            if area < 12:
                continue
            ys, xs = np.nonzero(part)
            found.append((status, xs.mean() + sl[1].start, ys.mean() + sl[0].start, (area / math.pi) ** .5 + .8))
    return found


def main(pdf, geojson, out):
    im = load_map(pdf)
    features = json.load(open(geojson))['features']
    to_geo, scale = fit_projection(metro_mask(im), features)
    shapes = {f['properties']['name']: shape(f['geometry']) for f in features}
    area = unary_union(list(shapes.values())).buffer(.004)
    ix0, iy0, ix1, iy1 = INSET

    dots = []
    for status, X, Y, r in detect(im):
        key = (status, round(X, 1))
        if key in MANUAL:
            if MANUAL[key] is None:
                continue
            X, Y, r = MANUAL[key]
        if ix0 < X < ix1 and iy0 < Y < iy1:
            inset_dot = (X, Y)
            continue
        lon, lat = to_geo(X, Y)
        if area.contains(Point(lon, lat)):   # esclude la fascia esterna di 7 km
            dots.append({'status': status, 'lon': lon, 'lat': lat, 'r': r / scale})

    # San Colombano al Lambro (exclave): posizione relativa al suo riquadro.
    sub = im[iy0:iy1, ix0:ix1]
    light = np.abs(sub - 242).max(-1) < 6
    lab, n = ndi.label(light)
    sizes = ndi.sum(light, lab, range(1, n + 1))
    ys, xs = np.nonzero(np.isin(lab, [i + 1 for i, a in enumerate(sizes) if a > 150]))
    u = (inset_dot[0] - ix0 - xs.min()) / (xs.max() - xs.min())
    v = (inset_dot[1] - iy0 - ys.min()) / (ys.max() - ys.min())
    sc = shapes['San Colombano al Lambro']
    gx0, gy0, gx1, gy1 = sc.bounds
    p = Point(gx0 + u * (gx1 - gx0), gy1 - v * (gy1 - gy0))
    if not sc.contains(p):
        p = nearest_points(sc.buffer(-.002), p)[0]
    dots.append({'status': 'planned', 'lon': p.x, 'lat': p.y, 'r': 7 / scale})

    for dot in dots:
        pt = Point(dot['lon'], dot['lat'])
        dot['municipality'] = min(shapes, key=lambda name: shapes[name].distance(pt))
    hosts = {dot['municipality'] for dot in dots}

    municipalities = []
    for f in sorted(features, key=lambda f: f['properties']['name']):
        name = f['properties']['name']
        geom = shape(f['geometry']).simplify(.00018, preserve_topology=True)
        polys = list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]
        rings = [[round(c, 5) for xy in poly.exterior.coords for c in xy] for poly in polys]
        municipalities.append({'name': name, 'rings': rings})

    order = {'active': 0, 'construction': 1, 'planned': 2}
    dots.sort(key=lambda d: (order[d['status']], d['lon']))
    data = {
        'source': 'Politecnico di Milano, Fig. 3 "Data centers in the Milan metropolitan area"; confini ISTAT (openpolis)',
        'center': [9.19, 45.4642],
        'lat0': LAT0,
        'counts': {'active': 33, 'construction': 10, 'planned': 23},
        'municipalities': municipalities,
        'hosts': sorted(hosts),
        'dataCenters': [{**d, 'lon': round(d['lon'], 5), 'lat': round(d['lat'], 5), 'r': round(d['r'], 5)} for d in dots],
    }
    with open(out, 'w') as fh:
        fh.write('// Generato da tools/estrai-infografica-milano.py: non modificare a mano.\n')
        fh.write('// Pallini della Fig. 3 (Politecnico di Milano) e confini dei 133 comuni della Città metropolitana.\n')
        fh.write('const INFOGRAFICA_MILANO = ')
        json.dump(data, fh, separators=(',', ':'), ensure_ascii=False)
        fh.write(';\n')
    counts = {s: sum(d['status'] == s for d in dots) for s in order}
    print(f'{len(municipalities)} comuni, {len(hosts)} con data center, pallini {counts}', file=sys.stderr)


if __name__ == '__main__':
    main(*sys.argv[1:4])
