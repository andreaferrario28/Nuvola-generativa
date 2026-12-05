// Geometria dei pesi di BVH Eiffel per l'animazione del logo.
//
// Funzioni pure, senza DOM: si possono riusare anche nel sito.
// Richiede EIFFEL_GLYPHS (js/logo-build/eiffel-glyphs.js).
//
// Modello (misurato sui font, vedi tools/estrai-glifi.py):
//   - Level 03, 02 e 01 sono il reticolo di Level Air con le aste ispessite di una
//     quantità costante d su ogni lato (0,7 / 3,1 / 5,5 unità su 2400 per em).
//     Ogni contorno si sposta quindi di d verso il vuoto: il contorno esterno si allarga,
//     i triangoli-buco si restringono (per un triangolo è un'omotetia attorno all'incentro).
//   - Il peso pieno finale è Regular (chiave `full` nei dati): ha le aste larghe quanto il
//     contorno dei pesi Level, ma maiuscole e ascendenti più basse. Nel passaggio 01 → Regular
//     i triangoli del reticolo si chiudono (scala → 0 attorno al loro centro), il contorno
//     esterno e i contro-forma (pancia di d, o, e) si trasformano in quelli di Regular per
//     ricampionamento, e l'animazione chiude con una breve dissolvenza verso il glifo vero.
//
// Coordinate: unità del font Level (2400 per em), asse y verso l'alto, origine sulla
// linea di base. Regular (1200 per em) viene riportato alla stessa scala.
const EiffelGeometry = (() => {
  'use strict';

  const DATA = EIFFEL_GLYPHS;
  const UNITS = DATA.air.upm;                       // unità di riferimento per em
  const FULL_SCALE = UNITS / DATA.full.upm;        // Regular → unità Level

  // Pesi in ordine, dal più leggero al pieno. `level` è la posizione continua.
  const WEIGHTS = ['Air', '03', '02', '01', 'Regular'];
  const THICKNESS = WEIGHTS.slice(0, 4).map(w => DATA.thickness[w]);

  /* ---------- Lettura dei tracciati ---------- */

  // Divide un tracciato SVG assoluto (M L C Q Z) in contorni chiusi di punti,
  // spezzando le curve in segmenti brevi (tolleranza in unità font).
  function flattenPath(d, step = 10) {
    const tokens = d.match(/[MLCQZ]|-?\d*\.?\d+/g) || [];
    const contours = [];
    let pts = null, cur = [0, 0], i = 0, cmd = null;
    const num = () => Number(tokens[i++]);
    while (i < tokens.length) {
      if (/[MLCQZ]/.test(tokens[i])) cmd = tokens[i++];
      if (cmd === 'M') {
        cur = [num(), num()];
        pts = [cur];
        cmd = 'L';                                     // coordinate implicite dopo M
      } else if (cmd === 'L') {
        cur = [num(), num()];
        pts.push(cur);
      } else if (cmd === 'C' || cmd === 'Q') {
        const ctrl = cmd === 'C' ? [cur, [num(), num()], [num(), num()], [num(), num()]]
          : [cur, [num(), num()], [num(), num()]];
        let len = 0;
        for (let k = 1; k < ctrl.length; k++) len += Math.hypot(ctrl[k][0] - ctrl[k - 1][0], ctrl[k][1] - ctrl[k - 1][1]);
        const n = Math.max(2, Math.min(32, Math.ceil(len / step)));
        for (let k = 1; k <= n; k++) pts.push(bezier(ctrl, k / n));
        cur = ctrl[ctrl.length - 1];
      } else if (cmd === 'Z') {
        contours.push(dedupe(pts));
        pts = null;
        cmd = null;
      }
    }
    return contours.filter(c => c.length >= 3);
  }

  function bezier(c, t) {
    const u = 1 - t;
    if (c.length === 3) {
      return [u * u * c[0][0] + 2 * u * t * c[1][0] + t * t * c[2][0],
              u * u * c[0][1] + 2 * u * t * c[1][1] + t * t * c[2][1]];
    }
    const a = u * u * u, b = 3 * u * u * t, e = 3 * u * t * t, f = t * t * t;
    return [a * c[0][0] + b * c[1][0] + e * c[2][0] + f * c[3][0],
            a * c[0][1] + b * c[1][1] + e * c[2][1] + f * c[3][1]];
  }

  // Elimina punti ripetuti e allineati (lasciati dalle curve molto corte).
  function dedupe(pts) {
    const out = [];
    for (const p of pts) {
      const q = out[out.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) out.push(p);
    }
    if (out.length > 1 && Math.hypot(out[0][0] - out.at(-1)[0], out[0][1] - out.at(-1)[1]) <= 0.05) out.pop();
    return out;
  }

  /* ---------- Misure dei contorni ---------- */

  // Area con segno: positiva = antiorario (contorno esterno), negativa = buco.
  function signedArea(pts) {
    let a = 0;
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  function areaCentroid(pts) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      const cr = p[0] * q[1] - q[0] * p[1];
      a += cr; cx += (p[0] + q[0]) * cr; cy += (p[1] + q[1]) * cr;
    }
    return a ? [cx / (3 * a), cy / (3 * a)] : pts[0];
  }

  function perimeter(pts) {
    let l = 0;
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      l += Math.hypot(q[0] - p[0], q[1] - p[1]);
    }
    return l;
  }

  // Centro del buco: incentro per i triangoli (centro dell'omotetia dell'ispessimento),
  // baricentro dell'area per gli altri poligoni.
  function holeCenter(pts) {
    if (pts.length !== 3) return areaCentroid(pts);
    const [a, b, c] = pts;
    const la = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const lb = Math.hypot(a[0] - c[0], a[1] - c[1]);
    const lc = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const s = la + lb + lc;
    return [(la * a[0] + lb * b[0] + lc * c[0]) / s, (la * a[1] + lb * b[1] + lc * c[1]) / s];
  }

  function bounds(contours) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of contours) for (const [x, y] of c) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { x0, y0, x1, y1 };
  }

  /* ---------- Ispessimento ---------- */

  // Sposta ogni lato di d verso il vuoto (a destra del verso di percorrenza, y in alto)
  // e interseca i lati consecutivi (giunzione a spigolo vivo, come nel font).
  // Restituisce null se il contorno si chiude (il buco sparisce).
  function offsetContour(pts, d) {
    if (!d) return pts;
    const n = pts.length;
    const lines = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len, ny = -dx / len;
      lines[i] = { x: p[0] + nx * d, y: p[1] + ny * d, dx, dy, nx, ny };
    }
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = lines[(i + n - 1) % n], b = lines[i];
      const den = a.dx * b.dy - a.dy * b.dx;
      const lenA = Math.hypot(a.dx, a.dy), lenB = Math.hypot(b.dx, b.dy);
      if (Math.abs(den) < 1e-6 * lenA * lenB) {
        out[i] = [b.x, b.y];                            // lati allineati
      } else {
        const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / den;
        out[i] = [a.x + a.dx * t, a.y + a.dy * t];
      }
    }
    const before = signedArea(pts), after = signedArea(out);
    if (Math.sign(before) !== Math.sign(after) || Math.abs(after) < 1e-3) return null;
    return out;
  }

  function scaleAbout(pts, [cx, cy], s) {
    return pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]);
  }

  /* ---------- Glifi preparati ---------- */

  const cache = new Map();

  // Glifo Air preparato: contorni esterni e buchi con centro e inraggio.
  function airGlyph(ch) {
    const key = 'air:' + ch;
    if (cache.has(key)) return cache.get(key);
    const raw = DATA.air.glyphs[ch];
    if (!raw) return null;
    const contours = flattenPath(raw.d);
    const outers = [], holes = [];
    for (const pts of contours) {
      const area = signedArea(pts);
      if (area > 0) outers.push({ pts, area });
      else holes.push({ pts, area, center: holeCenter(pts), inradius: 2 * Math.abs(area) / perimeter(pts) });
    }
    // I contro-forma (la pancia di d, o, e…) esistono anche in Regular: non vanno chiusi.
    // Per ogni contro-forma di Regular si marca il buco di Air più grande che ne contiene il centro.
    const full = fullGlyph(ch);
    if (full) {
      for (const pts of full.contours) {
        if (signedArea(pts) >= 0) continue;
        const c = areaCentroid(pts);
        const host = holes.filter(h => pointInPolygon(c, h.pts)).sort((a, b) => a.area - b.area)[0];
        if (host) host.counter = true;
      }
    }
    const glyph = { ch, adv: raw.adv, outers, holes, bounds: bounds(outers.map(o => o.pts)) };
    cache.set(key, glyph);
    return glyph;
  }

  function pointInPolygon([x, y], pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  // Glifo Regular riportato in unità Level.
  function fullGlyph(ch) {
    const key = 'full:' + ch;
    if (cache.has(key)) return cache.get(key);
    const raw = DATA.full.glyphs[ch];
    if (!raw) return null;
    const contours = flattenPath(raw.d, 5).map(c => c.map(([x, y]) => [x * FULL_SCALE, y * FULL_SCALE]));
    const glyph = { ch, adv: raw.adv * FULL_SCALE, contours, bounds: bounds(contours) };
    cache.set(key, glyph);
    return glyph;
  }

  /* ---------- Peso continuo ---------- */

  // level: 0 = Air, 1 = 03, 2 = 02, 3 = 01, 4 = Regular (valori intermedi ammessi).
  function thicknessAt(level) {
    const l = Math.max(0, Math.min(3, level));
    const i = Math.min(2, Math.floor(l));
    return THICKNESS[i] + (THICKNESS[i + 1] - THICKNESS[i]) * (l - i);
  }

  // Avanzamento nel tratto 01 → Regular (0 fino a 01, 1 su Regular).
  function closingAt(level) {
    return Math.max(0, Math.min(1, level - 3));
  }

  // Mappa l'ingombro del glifo Level verso quello di Regular (t = 0…1).
  function morphToFull(air, full, t) {
    if (!t || !full) return p => p;
    const a = air.bounds, b = full.bounds;
    const lerp = (u, v) => u + (v - u) * t;
    const tx0 = lerp(a.x0, b.x0), tx1 = lerp(a.x1, b.x1);
    const ty0 = lerp(a.y0, b.y0), ty1 = lerp(a.y1, b.y1);
    const sx = (tx1 - tx0) / (a.x1 - a.x0 || 1), sy = (ty1 - ty0) / (a.y1 - a.y0 || 1);
    return ([x, y]) => [tx0 + (x - a.x0) * sx, ty0 + (y - a.y0) * sy];
  }

  /* ---------- Morph 01 → Regular ---------- */

  // Ricampiona un contorno chiuso in n punti equidistanti lungo il perimetro.
  function resample(pts, n) {
    const m = pts.length, cum = [0];
    for (let i = 0; i < m; i++) {
      const p = pts[i], q = pts[(i + 1) % m];
      cum.push(cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1]));
    }
    const total = cum[m], out = [];
    let seg = 0;
    for (let k = 0; k < n; k++) {
      const s = total * k / n;
      while (cum[seg + 1] < s) seg++;
      const p = pts[seg], q = pts[(seg + 1) % m];
      const t = (s - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
    return out;
  }

  // Coppia di contorni con lo stesso numero di punti, allineati sul punto di partenza
  // che minimizza lo spostamento complessivo (stesso verso di percorrenza garantito dal font).
  function morphPair(src, dst) {
    const n = Math.max(128, Math.min(720, Math.round(Math.max(perimeter(src), perimeter(dst)) / 8)));
    const a = resample(src, n), b = resample(dst, n);
    let best = 0, bestCost = Infinity;
    for (let k = 0; k < n; k++) {
      let cost = 0;
      for (let i = 0; i < n && cost < bestCost; i += 2) {
        const q = b[(i + k) % n];
        cost += (a[i][0] - q[0]) ** 2 + (a[i][1] - q[1]) ** 2;
      }
      if (cost < bestCost) { bestCost = cost; best = k; }
    }
    return { from: a, to: a.map((_, i) => b[(i + best) % n]) };
  }

  // Abbina (una sola volta per glifo) contorni esterni e contro-forma di 01 ai contorni di Regular.
  function fullMorphs(air) {
    if (air.morphs !== undefined) return air.morphs;
    const full = fullGlyph(air.ch);
    air.morphs = null;
    if (!full) return null;
    const d = THICKNESS[3];
    const fullOuters = full.contours.filter(c => signedArea(c) > 0);
    const fullCounters = full.contours.filter(c => signedArea(c) < 0);
    const nearest = (pts, list) => {
      const c = areaCentroid(pts);
      return list.map(l => ({ l, dist: Math.hypot(...areaCentroid(l).map((v, i) => v - c[i])) }))
        .sort((x, y) => x.dist - y.dist)[0]?.l;
    };
    const outers = air.outers.map(o => {
      const src = offsetContour(o.pts, d);
      const dst = air.outers.length === fullOuters.length ? nearest(src, fullOuters) : null;
      return src && dst ? morphPair(src, dst) : null;
    });
    const counters = new Map();
    for (const h of air.holes) {
      if (!h.counter) continue;
      const src = offsetContour(h.pts, d);
      const dst = nearest(h.pts, fullCounters);
      if (src && dst) counters.set(h, morphPair(src, dst));
    }
    air.morphs = { outers, counters };
    return air.morphs;
  }

  const lerpContour = (m, t) => m.from.map(([x, y], i) => [x + (m.to[i][0] - x) * t, y + (m.to[i][1] - y) * t]);

  // Forma approssimata di un carattere a un peso continuo.
  // Restituisce { outers, holes, holeIndex, contours, adv, bounds }:
  //   outers / holes  contorni esterni e buchi, separati (per disegnare i buchi “in sottrazione”),
  //   holeIndex       indice in airGlyph(ch).holes di ogni buco restituito,
  //   contours        tutti insieme, pronti da riempire con la regola nonzero.
  // Opzioni per l'animazione (applicate dopo ispessimento e morph, in unità font):
  //   outerTransform(pts)                    deforma i contorni esterni,
  //   holeTransform(hole, index, pts, center) muove un buco (center = suo centro attuale).
  function shapeAt(ch, level, options = {}) {
    const air = airGlyph(ch);
    if (!air) return { outers: [], holes: [], holeIndex: [], contours: [], adv: (DATA.air.glyphs[' ']?.adv) || UNITS / 4, bounds: null };
    const d = thicknessAt(level);
    const close = closingAt(level);
    const full = close ? fullGlyph(ch) : null;
    const morph = morphToFull(air, full, close);
    const morphs = close ? fullMorphs(air) : null;
    const outers = [], holes = [], holeIndex = [];

    air.outers.forEach((o, i) => {
      // Contorno esterno: morph vero verso Regular se abbinato, altrimenti adattamento dell'ingombro.
      let pts = morphs?.outers[i] ? lerpContour(morphs.outers[i], close) : offsetContour(o.pts, d)?.map(morph);
      if (pts && options.outerTransform) pts = options.outerTransform(pts);
      if (pts) outers.push(pts);
    });

    air.holes.forEach((hole, index) => {
      let pts;
      if (morphs?.counters.has(hole)) {
        pts = lerpContour(morphs.counters.get(hole), close);
      } else {
        pts = offsetContour(hole.pts, d);
        if (!pts) return;
        // Nel tratto 01 → Regular si chiudono i triangoli del reticolo; i contro-forma restano.
        if (close && !hole.counter) {
          if (close >= 1) return;
          pts = scaleAbout(pts, hole.center, 1 - close);
        }
        pts = pts.map(morph);
      }
      if (options.holeTransform) pts = options.holeTransform(hole, index, pts, morph(hole.center));
      if (!pts) return;
      holes.push(pts);
      holeIndex.push(index);
    });

    const adv = full ? air.adv + (full.adv - air.adv) * close : air.adv;
    return { outers, holes, holeIndex, contours: outers.concat(holes), adv, bounds: air.bounds };
  }

  // Contorni reali di Regular (per la dissolvenza finale e per il peso statico).
  function fullShape(ch) {
    const g = fullGlyph(ch);
    return g ? { contours: g.contours, adv: g.adv } : { contours: [], adv: DATA.full.glyphs[' ']?.adv * FULL_SCALE || UNITS / 4 };
  }

  /* ---------- Disegno ---------- */

  // Aggiunge i contorni a un tracciato Canvas (ctx o Path2D), da unità font a pixel.
  // x, y: posizione della linea di base in pixel; scale: pixel per unità font.
  function traceContours(target, contours, x, y, scale) {
    for (const pts of contours) {
      target.moveTo(x + pts[0][0] * scale, y - pts[0][1] * scale);
      for (let i = 1; i < pts.length; i++) target.lineTo(x + pts[i][0] * scale, y - pts[i][1] * scale);
      target.closePath();
    }
  }

  // Stessi contorni come attributo d di un <path> SVG.
  function contoursToSVG(contours, x, y, scale, digits = 2) {
    const f = v => Number(v.toFixed(digits));
    return contours.map(pts => 'M' + pts.map(([px, py]) => `${f(x + px * scale)} ${f(y - py * scale)}`).join('L') + 'Z').join('');
  }

  return {
    UNITS, WEIGHTS, THICKNESS, FULL_SCALE, metrics: { air: DATA.air, full: DATA.full },
    flattenPath, signedArea, offsetContour, scaleAbout,
    airGlyph, fullGlyph, thicknessAt, closingAt, shapeAt, fullShape,
    traceContours, contoursToSVG
  };
})();
