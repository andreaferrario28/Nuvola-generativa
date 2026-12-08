// Geometria del logo The Clouded Issue a partire dagli SVG disegnati a mano (uno per peso).
//
// Funzioni pure, senza DOM. Richiede LOGO_SVG_DATA (js/logo-build/logo-svg-data.js,
// generato da tools/estrai-logo-svg.py da Assets/logo-build/*.svg).
//
// Modello:
//   - ogni peso (Air, 03, 02, 01, finale) è lo stesso logo nella stessa tavola:
//     le lettere hanno già la loro posizione, non c'è impaginazione da calcolare;
//   - una lettera è un contorno esterno meno i buchi (triangoli del reticolo e contro-forma);
//   - i buchi di Air sono abbinati a quelli di 03, 02 e 01 per vicinanza: fra due pesi ogni
//     buco passa dalla sua forma nell'uno a quella nell'altro (morph punto a punto);
//   - il file finale dice cosa diventa pieno: i buchi che lì non ci sono si riempiono
//     (The, Issue), quelli che restano sono contro-forma (occhielli delle e) o il reticolo
//     di Clouded, che resta in Level 01; il contorno esterno passa a quello del finale;
//   - il reticolo Air è anche un grafo di nodi e aste (constructionGraph), da cui partono
//     le linee della costruzione.
//
// Coordinate: quelle degli SVG (unità della tavola, y verso il basso).
const LogoSVGGeometry = (() => {
  'use strict';

  const DATA = LOGO_SVG_DATA;
  const LEVEL_KEYS = ['air', '03', '02', '01', 'final'];
  const WEIGHTS = ['Air', '03', '02', '01', 'Pieno'];
  const FULL = 4;
  const TEXT = ['The', 'Clouded', 'Issue'];

  // Unità della tavola per unità font di Eiffel (2400 per em): altezza della T, 870 su 1800.
  const FONT = 870 / 1800;
  // Spessore guadagnato dalle aste rispetto ad Air (misurato sui font, in unità della tavola).
  const THICKNESS = [0, 0.7, 3.1, 5.5].map(v => v * FONT);

  /* ---------- Lettura dei tracciati ---------- */

  // Tracciato SVG (assoluto o relativo: M L H V C S Q T Z) → contorni chiusi di punti.
  function parsePath(d, tolerance = 4) {
    const tokens = d.match(/[MmLlHhVvCcSsQqTtZzAa]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    const contours = [];
    let i = 0, cmd = null, pts = null;
    let cx = 0, cy = 0, sx = 0, sy = 0, lastCtrl = null, lastCmd = '';
    const num = () => Number(tokens[i++]);
    const isCmd = tok => /[A-Za-z]/.test(tok);
    const close = () => { if (pts && pts.length >= 3) contours.push(dedupe(pts)); pts = null; };
    const curve = ctrl => {
      let len = 0;
      for (let k = 1; k < ctrl.length; k++) len += Math.hypot(ctrl[k][0] - ctrl[k - 1][0], ctrl[k][1] - ctrl[k - 1][1]);
      const n = Math.max(2, Math.min(24, Math.ceil(len / tolerance)));
      for (let k = 1; k <= n; k++) pts.push(bezier(ctrl, k / n));
    };
    while (i < tokens.length) {
      if (isCmd(tokens[i])) cmd = tokens[i++];
      else if (cmd === null) { i++; continue; }
      const rel = cmd === cmd.toLowerCase();
      const C = cmd.toUpperCase();
      const ox = rel ? cx : 0, oy = rel ? cy : 0;
      if (C === 'Z') {
        close();
        cx = sx; cy = sy;
        lastCtrl = null; lastCmd = 'Z';
        cmd = null;
        continue;
      }
      if (C === 'M') {
        close();
        cx = ox + num(); cy = oy + num();
        sx = cx; sy = cy;
        pts = [[cx, cy]];
        cmd = rel ? 'l' : 'L';                       // coppie successive: lineto implicito
        lastCtrl = null; lastCmd = 'M';
        continue;
      }
      if (!pts) pts = [[cx, cy]];
      if (C === 'L') { cx = ox + num(); cy = oy + num(); pts.push([cx, cy]); lastCtrl = null; }
      else if (C === 'H') { cx = (rel ? cx : 0) + num(); pts.push([cx, cy]); lastCtrl = null; }
      else if (C === 'V') { cy = (rel ? cy : 0) + num(); pts.push([cx, cy]); lastCtrl = null; }
      else if (C === 'C' || C === 'S') {
        let c1;
        if (C === 'S') c1 = lastCtrl && /[CS]/.test(lastCmd) ? [2 * cx - lastCtrl[0], 2 * cy - lastCtrl[1]] : [cx, cy];
        else c1 = [ox + num(), oy + num()];
        const c2 = [ox + num(), oy + num()];
        const p = [ox + num(), oy + num()];
        curve([[cx, cy], c1, c2, p]);
        lastCtrl = c2; [cx, cy] = p;
      } else if (C === 'Q' || C === 'T') {
        let c1;
        if (C === 'T') c1 = lastCtrl && /[QT]/.test(lastCmd) ? [2 * cx - lastCtrl[0], 2 * cy - lastCtrl[1]] : [cx, cy];
        else c1 = [ox + num(), oy + num()];
        const p = [ox + num(), oy + num()];
        curve([[cx, cy], c1, p]);
        lastCtrl = c1; [cx, cy] = p;
      } else if (C === 'A') {
        // Archi: non usati dagli export del logo; approssimati con un segmento.
        i += 5;
        cx = ox + num(); cy = oy + num();
        pts.push([cx, cy]);
        lastCtrl = null;
      }
      lastCmd = C;
    }
    close();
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

  // Elimina punti ripetuti (compreso l'ultimo uguale al primo).
  function dedupe(pts) {
    const out = [];
    for (const p of pts) {
      const q = out[out.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02) out.push(p);
    }
    while (out.length > 1 && Math.hypot(out[0][0] - out.at(-1)[0], out[0][1] - out.at(-1)[1]) <= 0.02) out.pop();
    return out;
  }

  /* ---------- Misure ---------- */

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

  // Centro di un buco: incentro per i triangoli (centro dell'ispessimento), baricentro altrimenti.
  function holeCenter(pts) {
    if (pts.length !== 3) return areaCentroid(pts);
    const [a, b, c] = pts;
    const la = Math.hypot(b[0] - c[0], b[1] - c[1]);
    const lb = Math.hypot(a[0] - c[0], a[1] - c[1]);
    const lc = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const s = la + lb + lc || 1;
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

  const inBox = ([x, y], b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;

  function pointInPolygon([x, y], pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function overlap(a, b) {
    const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (w <= 0 || h <= 0) return 0;
    const i = w * h;
    return i / ((a.x1 - a.x0) * (a.y1 - a.y0) + (b.x1 - b.x0) * (b.y1 - b.y0) - i);
  }

  function scaleAbout(pts, [cx, cy], s) {
    return pts.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]);
  }

  /* ---------- Corrispondenza dei punti fra due pesi ---------- */

  // Rotazione ciclica di b che la avvicina di più ad a (stesso numero di punti).
  function align(a, b) {
    const n = a.length;
    const cost = (k, stride) => {
      let c = 0;
      for (let i = 0; i < n; i += stride) {
        const q = b[(i + k) % n];
        c += (a[i][0] - q[0]) ** 2 + (a[i][1] - q[1]) ** 2;
      }
      return c;
    };
    const coarse = n > 64 ? Math.ceil(n / 64) : 1;
    let best = 0, bestCost = Infinity;
    for (let k = 0; k < n; k += coarse) {
      const c = cost(k, coarse);
      if (c < bestCost) { bestCost = c; best = k; }
    }
    if (coarse > 1) {
      const around = best;
      bestCost = Infinity;
      for (let k = around - coarse; k <= around + coarse; k++) {
        const kk = (k + n) % n, c = cost(kk, 1);
        if (c < bestCost) { bestCost = c; best = kk; }
      }
    }
    return a.map((_, i) => b[(i + best) % n]);
  }

  // Stessa forma in più pesi → stesso numero di punti, corrispondenti e nello stesso verso.
  // Se i poligoni hanno già gli stessi vertici (i triangoli del reticolo) li usa così come sono.
  // Suddivide i lati più lunghi di step (i vertici originali restano).
  function densifyClosed(pts, step) {
    const out = [];
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      out.push(p);
      const k = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / step);
      for (let j = 1; j <= k; j++) {
        const t = j / (k + 1);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  }

  // Corrispondenza punto a punto fra due contorni chiusi dello stesso verso, che segue la
  // forma (allineamento dinamico in una banda): i tratti uguali restano fermi, i vertici
  // originali di entrambi i contorni sono compresi, i punti non scivolano attorno agli spigoli.
  function correspond(a, b) {
    const A = densifyClosed(a, 2), B0 = densifyClosed(b, 2);
    let k0 = 0, near = Infinity;
    B0.forEach(([x, y], i) => { const d = (x - A[0][0]) ** 2 + (y - A[0][1]) ** 2; if (d < near) { near = d; k0 = i; } });
    const B = B0.slice(k0).concat(B0.slice(0, k0));
    const n = A.length, m = B.length;
    const W = Math.max(40, Math.round(.03 * Math.max(n, m))), width = 2 * W + 1;
    const center = i => Math.round(i * (m - 1) / Math.max(1, n - 1));
    const D = new Float64Array(n * width).fill(Infinity), dir = new Uint8Array(n * width);
    const at = (i, j) => {
      const o = j - center(i) + W;
      return i < 0 || j < 0 || o < 0 || o >= width ? -1 : i * width + o;
    };
    for (let i = 0; i < n; i++) {
      const c = center(i);
      for (let j = Math.max(0, c - W); j <= Math.min(m - 1, c + W); j++) {
        const cost = (A[i][0] - B[j][0]) ** 2 + (A[i][1] - B[j][1]) ** 2;
        const here = at(i, j);
        if (!i && !j) { D[here] = cost; continue; }
        let best = Infinity, d = 0;
        const p1 = at(i - 1, j), p2 = at(i, j - 1), p3 = at(i - 1, j - 1);
        if (p3 >= 0 && D[p3] < best) { best = D[p3]; d = 3; }
        if (p1 >= 0 && D[p1] < best) { best = D[p1]; d = 1; }
        if (p2 >= 0 && D[p2] < best) { best = D[p2]; d = 2; }
        D[here] = cost + best;
        dir[here] = d;
      }
    }
    const from = [], to = [];
    let i = n - 1, j = m - 1;
    while (i >= 0 && j >= 0) {
      from.push(A[i]); to.push(B[j]);
      const d = dir[at(i, j)];
      if (!d) break;
      if (d !== 2) i--;
      if (d !== 1) j--;
    }
    return { from: from.reverse(), to: to.reverse() };
  }

  // Stessa forma in più pesi: contorni originali (stesso verso) e, per ogni coppia di pesi
  // consecutivi, la corrispondenza dei punti per passare dall'uno all'altro.
  // I triangoli del reticolo hanno gli stessi vertici in ogni peso: si abbinano vertice a vertice.
  function chain(input) {
    const sign = Math.sign(signedArea(input[0]));
    const shapes = input.map(s => Math.sign(signedArea(s)) === sign ? s : [...s].reverse());
    const pairs = [];
    const sameCount = shapes.every(s => s.length === shapes[0].length) && shapes[0].length <= 8;
    if (sameCount) {
      for (let k = 1; k < shapes.length; k++) shapes[k] = align(shapes[k - 1], shapes[k]);
      for (let k = 1; k < shapes.length; k++) pairs.push({ from: shapes[k - 1], to: shapes[k] });
    } else {
      for (let k = 1; k < shapes.length; k++) pairs.push(correspond(shapes[k - 1], shapes[k]));
    }
    return { shapes, pairs };
  }

  const lerpPair = (p, t) => p.from.map(([x, y], i) => [x + (p.to[i][0] - x) * t, y + (p.to[i][1] - y) * t]);

  /* ---------- Contorni di un peso ---------- */

  // Esterni (non contenuti in nessun altro contorno) e buchi, ciascuno col suo esterno.
  function levelContours(paths) {
    const all = paths.flatMap(d => parsePath(d)).map(pts => {
      const area = signedArea(pts);
      return { pts, area: Math.abs(area), sign: Math.sign(area), box: bounds([pts]), centroid: areaCentroid(pts) };
    }).sort((a, b) => b.area - a.area);
    const outers = [], holes = [];
    for (const c of all) {
      const parent = outers.find(o => o.area > c.area && inBox(c.centroid, o.box) && pointInPolygon(c.centroid, o.pts));
      if (parent) { c.parent = parent; holes.push(c); }
      else outers.push(c);
    }
    return { outers, holes };
  }

  // Abbina ogni elemento di `from` al più vicino di `to` (per centro), uno a uno,
  // entro la distanza massima. Restituisce per ogni elemento di from l'indice in to o -1.
  function matchByCenter(from, to, maxDist, key = 'centroid') {
    const pairs = [];
    from.forEach((a, i) => to.forEach((b, j) => {
      const d = Math.hypot(a[key][0] - b[key][0], a[key][1] - b[key][1]);
      if (d <= maxDist) pairs.push([d, i, j]);
    }));
    pairs.sort((p, q) => p[0] - q[0]);
    const out = new Array(from.length).fill(-1), used = new Set();
    for (const [, i, j] of pairs) {
      if (out[i] !== -1 || used.has(j)) continue;
      out[i] = j; used.add(j);
    }
    return out;
  }

  /* ---------- Lettere ---------- */

  const warnings = [];
  const raw = LEVEL_KEYS.map(k => DATA.levels[k] ? levelContours(DATA.levels[k]) : null);
  const hasFinal = !!raw[FULL];

  // Lettere: gli esterni di Air, divisi in righe per linea di base e ordinati da sinistra.
  const airOuters = raw[0].outers;
  const lines = [];
  for (const o of [...airOuters].sort((a, b) => a.box.y1 - b.box.y1)) {
    const line = lines.find(l => Math.abs(l.baseline - o.box.y1) < 60);
    if (line) line.outers.push(o); else lines.push({ baseline: o.box.y1, outers: [o] });
  }
  lines.forEach(l => l.outers.sort((a, b) => a.box.x0 - b.box.x0));

  const letters = [];
  lines.forEach((line, li) => line.outers.forEach((o, ci) => {
    const text = TEXT[li] && TEXT[li].length === line.outers.length ? TEXT[li] : null;
    letters.push({
      index: letters.length, li, ci, ch: text ? text[ci] : '?',
      baseline: line.baseline, air: o,
      outers: new Array(5).fill(null), holes: new Array(5).fill(null)
    });
  }));

  // Per ogni peso: esterno della lettera (massima sovrapposizione con Air) e suoi buchi.
  raw.forEach((lv, k) => {
    if (!lv) return;
    const byOuter = new Map();
    for (const o of lv.outers) {
      let best = null, score = 0;
      for (const L of letters) {
        const s = overlap(L.air.box, o.box);
        if (s > score) { score = s; best = L; }
      }
      if (!best || score < .3) { warnings.push(`${LEVEL_KEYS[k]}: contorno senza lettera`); continue; }
      if (best.outers[k]) {
        warnings.push(`${LEVEL_KEYS[k]}: più contorni esterni per "${best.ch}", tengo il più grande`);
        continue;
      }
      best.outers[k] = o;
      best.holes[k] = [];
      byOuter.set(o, best);
    }
    for (const h of lv.holes) {
      const L = byOuter.get(h.parent);
      if (L) L.holes[k].push(h);
    }
  });

  // Allineamento fra i file. Una parola può essere spostata in blocco rispetto ad Air:
  //  - in 03, 02, 01 Issue cresce solo verso destra (a sinistra resta ferma), cioè è spostata a
  //    destra di ~0,45 / 1,4 / 2,6 unità: il bordo destro delle aste uscirebbe dalla maschera
  //    di costruzione e comparirebbe di colpo a fine costruzione, più spesso;
  //  - nel file finale Issue è ~4,6 unità più a sinistra e un po' più in alto di Level 01.
  // Ogni livello viene centrato sul precedente riferimento (03, 02, 01 su Air; il finale su
  // 01), parola per parola, con la mediana degli spostamenti delle sue lettere. Così le
  // lettere crescono in modo simmetrico e non si muovono mai.
  const alignWord = (li, k, ref) => {
    const own = letters.filter(L => L.li === li && L.outers[k] && L.outers[ref]);
    if (!own.length) return;
    const mid = (box, a) => (box[a + '0'] + box[a + '1']) / 2;
    const median = v => [...v].sort((a, b) => a - b)[v.length >> 1];
    const dx = median(own.map(L => mid(L.outers[k].box, 'x') - mid(L.outers[ref].box, 'x')));
    const dy = median(own.map(L => mid(L.outers[k].box, 'y') - mid(L.outers[ref].box, 'y')));
    if (Math.hypot(dx, dy) < .4) return;               // differenze minime: forma, non posizione
    const move = c => {
      c.pts = c.pts.map(([x, y]) => [x - dx, y - dy]);
      c.box = { x0: c.box.x0 - dx, y0: c.box.y0 - dy, x1: c.box.x1 - dx, y1: c.box.y1 - dy };
      c.centroid = [c.centroid[0] - dx, c.centroid[1] - dy];
    };
    for (const L of own) {
      move(L.outers[k]);
      (L.holes[k] || []).forEach(move);
    }
  };
  lines.forEach((line, li) => {
    for (let k = 1; k < 4; k++) alignWord(li, k, 0);
    if (hasFinal) alignWord(li, FULL, 3);
  });

  for (const L of letters) {
    for (let k = 0; k < 4; k++) if (!L.outers[k]) throw new Error(`Logo: manca "${L.ch}" nel peso ${WEIGHTS[k]}`);
    if (!L.outers[FULL]) {
      if (hasFinal) warnings.push(`finale: manca "${L.ch}", uso Level 01 chiuso`);
      L.outers[FULL] = L.outers[3];
      L.holes[FULL] = null;
    }

    // Buchi di Air abbinati a 03, 02, 01. Un buco senza corrispondenza si chiude dove sparisce.
    const airHoles = L.holes[0];
    airHoles.forEach(h => { h.center = holeCenter(h.pts); });
    const per = [airHoles.map(h => h.pts)];
    for (let k = 1; k < 4; k++) {
      L.holes[k].forEach(h => { h.center = holeCenter(h.pts); });
      const m = matchByCenter(airHoles, L.holes[k], 20, 'center');
      const missing = m.filter(j => j < 0).length;
      if (missing) warnings.push(`${WEIGHTS[k]}: ${missing} buchi di "${L.ch}" senza corrispondenza`);
      per.push(m.map((j, i) => j >= 0 ? L.holes[k][j].pts : scaleAbout(per[k - 1][i], holeCenter(per[k - 1][i]), 0.001)));
    }

    // Contro-forma: i buchi che esistono anche nel peso pieno.
    const medianArea = [...airHoles].map(h => h.area).sort((a, b) => a - b)[airHoles.length >> 1] || 0;
    const counterOf = new Map();              // indice buco Air → contorno nel peso pieno
    const extra = [];                         // buchi del peso pieno senza corrispondenza in Air
    if (L.holes[FULL]) {
      const finals = L.holes[FULL];
      for (const f of finals) {
        const host = airHoles
          .map((h, i) => ({ h, i }))
          .filter(({ h, i }) => !counterOf.has(i) && inBox(f.centroid, h.box) && pointInPolygon(f.centroid, h.pts))
          .sort((a, b) => b.h.area - a.h.area)[0];
        if (host) counterOf.set(host.i, f.pts);
        else extra.push(f.pts);
      }
    } else {
      airHoles.forEach((h, i) => { if (h.area > 8 * medianArea) counterOf.set(i, per[3][i]); });
    }

    L.holeList = airHoles.map((h, i) => {
      const pts = [per[0][i], per[1][i], per[2][i], per[3][i]];
      const counter = counterOf.has(i);
      const c = chain(counter ? [...pts, counterOf.get(i)] : pts);
      const centers = c.shapes.map(holeCenter);
      return {
        index: i, counter, chain: c, pts: c.shapes, centers, air: h.pts,
        inradius: 2 * h.area / perimeter(h.pts),
        center: h.center
      };
    });
    L.extraHoles = extra.map(pts => ({ pts, center: holeCenter(pts) }));
    L.outerChain = chain(L.outers.map(o => o.pts));
    L.native = L.outers.map(o => o.pts);
    L.bounds = bounds(L.outers.map(o => o.pts));
    // Spostamento d'insieme fra 01 e finale (Issue nel file finale è un po' più a sinistra):
    // i triangoli non ancora riempiti lo seguono durante il passaggio.
    const b3 = bounds([L.outers[3].pts]), b4 = bounds([L.outers[FULL].pts]);
    L.shift = [((b4.x0 + b4.x1) - (b3.x0 + b3.x1)) / 2, ((b4.y0 + b4.y1) - (b3.y0 + b3.y1)) / 2];
    L.center = [(L.bounds.x0 + L.bounds.x1) / 2, (L.bounds.y0 + L.bounds.y1) / 2];
  }

  const logoBounds = bounds(letters.flatMap(L => L.outers.map(o => o.pts)));
  const VIEWBOX = DATA.viewBox || [0, 0, logoBounds.x1, logoBounds.y1];

  /* ---------- Spessore delle aste ---------- */

  // Quanto ogni lato di un'asta si sposta rispetto ad Air, misurato sui triangoli abbinati
  // (mediana della riduzione dell'inraggio), per Air, 03, 02, 01.
  const OFFSETS = [0, 1, 2, 3].map(k => {
    if (!k) return 0;
    const d = [];
    for (const L of letters) for (const h of L.holeList) {
      if (h.pts[0].length === 3) d.push(inradius(h.pts[0]) - inradius(h.pts[k]));
    }
    d.sort((a, b) => a - b);
    return d.length ? d[d.length >> 1] : 0;
  });
  // Metà spessore di un'asta in Air (unità della tavola).
  const AIR_HALF = 0.45;

  function inradius(pts) {
    return 2 * Math.abs(signedArea(pts)) / (perimeter(pts) || 1);
  }

  // level: 0 = Air, 1 = 03, 2 = 02, 3 = 01 (valori intermedi ammessi).
  function strutOffset(level) {
    const l = Math.max(0, Math.min(3, level));
    const i = Math.min(2, Math.floor(l));
    return OFFSETS[i] + (OFFSETS[i + 1] - OFFSETS[i]) * (l - i);
  }

  /* ---------- Grafo delle linee di costruzione ---------- */

  // Le aste del reticolo Air come grafo: i nodi sono i punti in cui le aste si incontrano
  // (i vertici dei triangoli vicini, riuniti), gli archi sono le aste fra due nodi,
  // contorno esterno compreso. Serve all'animazione per far crescere le linee dai nodi.
  function constructionGraph(L, tol = 2.5) {
    const contours = [{ pts: L.native[0], outer: true }, ...L.holeList.map(h => ({ pts: h.air, outer: false }))];
    const verts = [];
    contours.forEach(c => c.pts.forEach(([x, y]) => verts.push({ x, y, outer: c.outer, node: -1 })));

    // Vertici vicini → stesso nodo (unione per vicinanza, su griglia).
    const parent = verts.map((_, i) => i);
    const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const grid = new Map();
    const key = (gx, gy) => gx * 65536 + gy;
    verts.forEach((v, i) => {
      const gx = Math.floor(v.x / tol), gy = Math.floor(v.y / tol);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        for (const j of grid.get(key(gx + dx, gy + dy)) || []) {
          if (Math.hypot(verts[j].x - v.x, verts[j].y - v.y) <= tol) parent[find(i)] = find(j);
        }
      }
      const k = key(gx, gy);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    });
    const nodeOf = new Map(), sums = [];
    verts.forEach((v, i) => {
      const r = find(i);
      if (!nodeOf.has(r)) { nodeOf.set(r, sums.length); sums.push([0, 0, 0]); }
      v.node = nodeOf.get(r);
      const s = sums[v.node];
      s[0] += v.x; s[1] += v.y; s[2]++;
    });
    const nodes = sums.map(([x, y, n]) => [x / n, y / n]);

    // Archi: lati dei contorni fra due nodi diversi, spezzati nei nodi che toccano a metà.
    const edges = new Map();
    const add = (a, b, outer) => {
      if (a === b) return;
      const k = a < b ? a * 65536 + b : b * 65536 + a;
      const e = edges.get(k);
      if (e) { e.outer = e.outer || outer; return; }
      edges.set(k, { a, b, outer, len: Math.hypot(nodes[b][0] - nodes[a][0], nodes[b][1] - nodes[a][1]) });
    };
    let base = 0;
    for (const c of contours) {
      const n = c.pts.length;
      for (let k = 0; k < n; k++) {
        const a = verts[base + k].node, b = verts[base + (k + 1) % n].node;
        if (a === b) continue;
        const [ax, ay] = nodes[a], [bx, by] = nodes[b];
        const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, len = Math.sqrt(len2);
        const mids = [];
        nodes.forEach(([px, py], m) => {
          if (m === a || m === b) return;
          if (px < Math.min(ax, bx) - 2 || px > Math.max(ax, bx) + 2 || py < Math.min(ay, by) - 2 || py > Math.max(ay, by) + 2) return;
          const t = ((px - ax) * dx + (py - ay) * dy) / len2;
          if (t <= .02 || t >= .98) return;
          if (Math.abs((px - ax) * dy - (py - ay) * dx) / len < 1.5) mids.push([t, m]);
        });
        mids.sort((p, q) => p[0] - q[0]);
        let prev = a;
        for (const [, m] of mids) { add(prev, m, c.outer); prev = m; }
        add(prev, b, c.outer);
      }
      base += n;
    }

    // Raggio che un nodo deve coprire per includere gli spigoli del contorno esterno
    // (in Air e in 01, dove il contorno si è allargato).
    const reqAir = new Float64Array(nodes.length), req01 = new Float64Array(nodes.length);
    verts.forEach(v => {
      if (v.outer) reqAir[v.node] = Math.max(reqAir[v.node], Math.hypot(v.x - nodes[v.node][0], v.y - nodes[v.node][1]));
    });
    for (const [x, y] of L.native[3]) {
      let best = -1, dist = 7;
      nodes.forEach(([nx, ny], j) => { const d = Math.hypot(nx - x, ny - y); if (d < dist) { dist = d; best = j; } });
      if (best >= 0) req01[best] = Math.max(req01[best], dist);
    }
    return { nodes, edges: [...edges.values()], reqAir, req01 };
  }

  /* ---------- Ragnatela: la parte del reticolo che sporge dalla forma finale ---------- */

  function distToSegment([px, py], [ax, ay], [bx, by]) {
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    return Math.hypot(px - ax - dx * t, py - ay - dy * t);
  }

  function distToPolygon(p, pts) {
    let d = Infinity;
    for (let i = 0; i < pts.length; i++) d = Math.min(d, distToSegment(p, pts[i], pts[(i + 1) % pts.length]));
    return d;
  }

  // Aste e triangoli del reticolo che restano fuori dalla forma finale (la struttura
  // sporgente della T). Le aste rientrano verso i punti in cui si attaccano alla lettera:
  // per ognuna si calcola la distanza, lungo la ragnatela, dal punto d'attacco più vicino.
  // Restituisce null se la lettera non sporge (oltre una tolleranza: Issue nel finale è
  // solo spostata di poche unità).
  function webOf(L, tol = 3) {
    const fin = L.outers[FULL].pts, g = L.graph;
    const outside = p => !pointInPolygon(p, fin) && distToPolygon(p, fin) > tol;
    const nodeOut = g.nodes.map(outside);
    const edges = [];
    g.edges.forEach(e => {
      const a = g.nodes[e.a], b = g.nodes[e.b];
      const mid = [.25, .5, .75].some(t => outside([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]));
      if (nodeOut[e.a] || nodeOut[e.b] || mid) edges.push(e);
    });
    if (!edges.length) return null;

    // Distanza di ogni nodo dalla lettera, lungo le aste della ragnatela.
    const depth = g.nodes.map((p, i) => nodeOut[i] ? Infinity : 0);
    for (let changed = true; changed;) {
      changed = false;
      for (const e of edges) {
        if (depth[e.a] + e.len < depth[e.b] - 1e-9) { depth[e.b] = depth[e.a] + e.len; changed = true; }
        if (depth[e.b] + e.len < depth[e.a] - 1e-9) { depth[e.a] = depth[e.b] + e.len; changed = true; }
      }
    }

    // Ogni asta diventa uno o due tratti che rientrano verso il loro punto d'attacco
    // (due se è raggiungibile da entrambi i lati: rientra dal punto più lontano).
    const pieces = [];
    for (const e of edges) {
      const a = g.nodes[e.a], b = g.nodes[e.b], da = depth[e.a], db = depth[e.b];
      if (da === Infinity && db === Infinity) continue;
      const s = da === Infinity ? 0 : db === Infinity ? e.len : Math.max(0, Math.min(e.len, (db - da + e.len) / 2));
      const ux = (b[0] - a[0]) / (e.len || 1), uy = (b[1] - a[1]) / (e.len || 1);
      if (s > .01) pieces.push({ from: a, dir: [ux, uy], len: s, depth: da });
      if (e.len - s > .01) pieces.push({ from: b, dir: [-ux, -uy], len: e.len - s, depth: db });
    }
    const reach = Math.max(...pieces.map(p => p.depth + p.len));
    const nodes = g.nodes.map((p, i) => ({ i, p, depth: depth[i] })).filter(n => nodeOut[n.i] && n.depth < Infinity);
    // Triangoli della ragnatela: non si riempiono, spariscono con le aste.
    const holes = new Set(L.holeList.filter(h => !h.counter && !pointInPolygon(h.center, fin)).map(h => h.index));
    return { pieces, reach, nodes, holes, outline: fin };
  }

  for (const L of letters) {
    L.graph = constructionGraph(L);
    // Lettere che nel file finale diventano piene: i buchi che non restano si riempiono.
    L.fills = L.holeList.some(h => !h.counter);
    L.web = L.fills ? webOf(L) : null;
  }

  /* ---------- Forma della lettera ---------- */

  // Forma della lettera in uno stato dell'animazione:
  //   level   spessore del reticolo, 0 = Air … 3 = 01 (valori intermedi ammessi);
  //   morph   passaggio da 01 alla forma del file finale (0…1): contorno esterno e contro-forma;
  //   filled  (index) → true se il buco index di letter.holeList è già riempito.
  // Restituisce { outers, holes, holeIndex, bounds }: i buchi vanno disegnati in sottrazione.
  function shapeAt(L, state = {}) {
    const level = Math.max(0, Math.min(3, state.level ?? 3));
    const morph = Math.max(0, Math.min(1, state.morph ?? 0));
    const filled = state.filled;
    const i = Math.min(2, Math.floor(level));
    const f = level - i;
    const pick = c => {
      if (morph > 0) return morph >= 1 ? c.shapes[4] : lerpPair(c.pairs[3], morph);
      if (f === 0) return c.shapes[i];
      if (f === 1) return c.shapes[i + 1];
      return lerpPair(c.pairs[i], f);
    };

    const outer = pick(L.outerChain);
    const holes = [], holeIndex = [];
    for (const h of L.holeList) {
      // Un buco che il file finale non ha sparisce quando il suo triangolo si accende
      // (filled); senza filled, sparisce sulla forma finale.
      if (!h.counter && (filled ? filled(h.index) : morph >= 1)) continue;
      // I buchi che non esistono nel finale restano in 01 e seguono lo spostamento d'insieme.
      const pts = h.counter || morph === 0 ? pick(h.chain)
        : h.pts[3].map(([x, y]) => [x + L.shift[0] * morph, y + L.shift[1] * morph]);
      holes.push(pts);
      holeIndex.push(h.index);
    }
    return { outers: [outer], holes, holeIndex, bounds: L.bounds };
  }

  // Ingombro esatto delle aste in Level 01, per rivelarle durante la costruzione come strisce
  // pulite (niente pezzi delle aste vicine): per ogni asta quanto si estende la geometria a
  // sinistra (sides[2i], verso la normale (-dy, dx) da a verso b) e a destra (sides[2i+1]);
  // per ogni nodo il raggio che chiude l'incrocio (angoli esterni compresi).
  function edgeSides(L) {
    const { nodes, edges, req01 } = L.graph;
    const base = AIR_HALF + strutOffset(3);
    const nodeR = Float64Array.from(req01, r => Math.max(base, r + .8));
    // Il disco di un incrocio non deve arrivare alle aste degli incroci vicini.
    const cap = new Float64Array(nodes.length).fill(Infinity);
    edges.forEach(e => { cap[e.a] = Math.min(cap[e.a], e.len * .6); cap[e.b] = Math.min(cap[e.b], e.len * .6); });
    for (let j = 0; j < nodes.length; j++) cap[j] = Math.max(cap[j], nodeR[j]);
    const shape = shapeAt(L, { level: 3 });
    const STEP = 1.5;
    const samples = [];                              // [lato, distanza, nodo più vicino, distanza dal nodo]
    const perSide = edges.map(() => [[], []]);
    // Griglia spaziale: per ogni punto si guardano solo nodi e aste vicini.
    const CELL = 16, REACH = 12;
    const grid = new Map();
    const key = (cx, cy) => cx * 100003 + cy;
    const addBox = (x0, y0, x1, y1, item) => {
      for (let cx = Math.floor((x0 - REACH) / CELL); cx <= Math.floor((x1 + REACH) / CELL); cx++) {
        for (let cy = Math.floor((y0 - REACH) / CELL); cy <= Math.floor((y1 + REACH) / CELL); cy++) {
          const k = key(cx, cy);
          if (!grid.has(k)) grid.set(k, { nodes: [], edges: [] });
          grid.get(k)[item[0]].push(item[1]);
        }
      }
    };
    nodes.forEach(([x, y], j) => addBox(x, y, x, y, ['nodes', j]));
    edges.forEach((e, ei) => {
      const a = nodes[e.a], b = nodes[e.b];
      addBox(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), ['edges', ei]);
    });
    const EMPTY = { nodes: [], edges: [] };
    const near = p => grid.get(key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL))) || EMPTY;
    const nearestNode = (p, cell) => {
      let j = -1, d = Infinity;
      for (const k of cell.nodes) {
        const dx = p[0] - nodes[k][0], dy = p[1] - nodes[k][1], v = Math.sqrt(dx * dx + dy * dy);
        if (v < d) { d = v; j = k; }
      }
      return [j, d];
    };
    for (const c of shape.outers.concat(shape.holes)) {
      for (let i = 0; i < c.length; i++) {
        const a = c[i], b = c[(i + 1) % c.length];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
        for (let k = 0; k < n; k++) {
          const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
          const cell = near(p);
          const [j, dj] = nearestNode(p, cell);      // j = -1: nessun nodo entro la portata
          if (j >= 0 && dj <= req01[j] + .8) continue;  // dentro il disco del nodo
          let best = -1, bestD = Infinity;
          for (const ei of cell.edges) {
            const e = edges[ei];
            const d = distToSegment(p, nodes[e.a], nodes[e.b]);
            if (d < bestD) { bestD = d; best = ei; }
          }
          if (best < 0 || bestD > 10) continue;
          const e = edges[best], A = nodes[e.a], B = nodes[e.b];
          const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1;
          const t = ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / (len * len);
          if (t < 0 || t > 1) {
            const k = t < 0 ? e.a : e.b, dk = Math.hypot(p[0] - nodes[k][0], p[1] - nodes[k][1]);
            nodeR[k] = Math.min(cap[k], Math.max(nodeR[k], dk + .2));
            continue;
          }
          const cross = (dx * (p[1] - A[1]) - dy * (p[0] - A[0])) / len;
          const side = 2 * best + (cross > 0 ? 0 : 1);
          perSide[best][cross > 0 ? 0 : 1].push(Math.abs(cross));
          samples.push([side, Math.abs(cross), j, j >= 0 ? dj : Infinity]);
        }
      }
    }
    // Larghezza di ogni lato: quella tipica dell'asta (non il massimo, che includerebbe gli
    // angoli dei triangoli vicini e farebbe vedere pezzetti delle altre aste).
    const sides = new Float64Array(edges.length * 2).fill(base);
    perSide.forEach((pair, ei) => pair.forEach((list, k) => {
      if (!list.length) return;
      list.sort((x, y) => x - y);
      sides[2 * ei + k] = Math.max(base - .3, list[Math.floor((list.length - 1) * .5)]);
    }));
    // Ciò che resta fuori (angoli dei triangoli presso un incrocio) lo copre il disco del nodo,
    // che si chiude a fine incrocio; lontano dai nodi invece si allarga la striscia.
    for (const [side, d, j, dj] of samples) {
      if (d <= sides[side] + .1) continue;
      if (j >= 0 && dj + .2 <= cap[j]) nodeR[j] = Math.max(nodeR[j], dj + .2);
      else sides[side] = d;
    }
    return { sides, nodeR };
  }
  for (const L of letters) Object.assign(L.graph, edgeSides(L));

  if (warnings.length) console.warn('Logo SVG:', warnings);

  return {
    WEIGHTS, FULL, FONT, VIEWBOX, AIR_HALF, OFFSETS, hasFinal, warnings,
    letters, lines: TEXT, logoBounds,
    strutOffset, shapeAt,
    parsePath, signedArea, scaleAbout, holeCenter
  };
})();
