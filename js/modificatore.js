// Modificatore: immagini e video trasformati nel traliccio dei font Eiffel Level
// o scomposti nelle microgeometrie, solo sul soggetto scelto.
//
// Ogni fotogramma: sorgente → copia ridotta di lavoro → maschera del soggetto (0…1)
// → contorni (marching squares) → traliccio o celle di microgeometrie a piena risoluzione.
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const overlay = $('overlay');
  const octx = overlay.getContext('2d');
  const frame = $('frame');
  const status = $('status');
  const scrub = $('scrub');
  const play = $('play');
  const exportButtons = ['export-png', 'export-mp4', 'export-mov'].map($);
  const settingControls = Array.from(document.querySelectorAll('.tool-settings input, .tool-settings select'));

  const GEOMETRIES = [
    ['edificio1', 'Edificio 1'], ['edificio2', 'Edificio 2'], ['edificio3', 'Edificio 3'],
    ['traliccio', 'Traliccio'], ['emissione', 'Emissione'], ['calore', 'Calore'],
    ['rumore', 'Rumore'], ['falda', 'Falda'], ['fauna e flora', 'Fauna e flora'],
    ['greenfield', 'Greenfield'], ['brownfield', 'Brownfield'], ['lavoro', 'Lavoro'],
    ['valore immobiliare', 'Valore immobiliare'], ['civili', 'Civili'],
    ['civili preoccuapati', 'Civili preoccupati'], ['civili incazzati', 'Civili arrabbiati']
  ];
  const DEFAULT_GEOMETRIES = new Set(['edificio1', 'edificio2', 'edificio3', 'traliccio', 'emissione', 'calore', 'rumore']);

  // Spessore e intensità delle linee, come i quattro pesi dei font Level (riferimento 1080 px).
  const WEIGHTS = {
    level01: { width: 2.6, alpha: 1 },
    level02: { width: 1.6, alpha: 1 },
    level03: { width: 1.05, alpha: .78 },
    air: { width: .7, alpha: .5 }
  };
  const SOLID_BACKDROPS = { white: '#FFFFFF', paper: STUDIO_BACKGROUNDS.paper.hex, black: '#000000' };
  const MASK_HINTS = {
    all: 'Il traliccio segue le curve di luminosità di tutta l\'immagine; le microgeometrie coprono tutto.',
    dark: 'Regola la soglia finché il soggetto è coperto. “Mostra la maschera” aiuta a vederlo.',
    light: 'Regola la soglia finché il soggetto è coperto. “Mostra la maschera” aiuta a vederlo.',
    color: 'Clicca sull\'anteprima per prendere il colore del soggetto, poi regola la tolleranza.',
    person: 'Riconosce le persone in ogni fotogramma. La prima volta scarica il modello (circa 30 MB, serve internet).',
    object: 'Clicca sul soggetto: edificio, oggetto o persona. Nei video il punto resta fisso, quindi funziona meglio con inquadrature ferme. La prima volta scarica il modello.'
  };

  // Stato.
  let source = null;            // { kind: 'demo'|'image'|'video', el, width, height, duration, name }
  let effect = 'truss';
  let objectPoint = null;       // punto normalizzato per "Un oggetto"
  let previousMask = null;      // per la stabilità nei video
  let lastMask = null;          // per mostrare la maschera
  let playing = false;
  let animation = 0;
  let imageTime = 0;
  let playStart = 0;
  let busy = false;
  let pendingRender = 0;
  let tool = null;              // 'paint' | 'erase' | null
  let painting = false;
  let areaPainted = false;
  let areaVersion = 0;
  let areaCache = null;

  const frameCanvas = document.createElement('canvas');
  const frameCtx = frameCanvas.getContext('2d');
  const work = document.createElement('canvas');
  const workCtx = work.getContext('2d', { willReadFrequently: true });
  const area = document.createElement('canvas');
  const areaCtx = area.getContext('2d', { willReadFrequently: true });
  const scratch = document.createElement('canvas');
  const scratchCtx = scratch.getContext('2d');
  const maskView = document.createElement('canvas');
  const maskViewCtx = maskView.getContext('2d');

  // ---------- Utilità ----------

  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  function hash(index, salt) {
    const noise = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
    return noise - Math.floor(noise);
  }
  const fmtSeconds = v => v.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  function settings() {
    return {
      maskMode: $('mask-mode').value,
      threshold: Number($('threshold').value),
      keyColor: hexToRgb($('key-color').value),
      tolerance: Number($('tolerance').value),
      softness: Number($('softness').value),
      invert: $('invert').checked,
      stability: Number($('stability').value),
      brush: Number($('brush').value),
      showMask: $('show-mask').checked,
      weight: WEIGHTS[$('weight').value],
      negative: $('negative').checked,
      structure: $('structure').value,
      band: Number($('band').value),
      panel: Number($('panel').value),
      facet: Number($('facet').value),
      levels: Number($('levels').value),
      midline: $('midline').checked,
      detail: Number($('detail').value),
      lineColor: $('line-color').value,
      trussMotion: $('truss-motion').value,
      cell: Number($('cell').value),
      amount: Number($('amount').value),
      geoScale: Number($('geo-scale').value),
      scatter: Number($('scatter').value),
      geoColors: $('geo-colors').value,
      geoColor: $('geo-color').value,
      lumaSize: $('luma-size').checked,
      rotate: $('rotate').checked,
      hollow: $('hollow').checked,
      voidColor: $('void-color').value,
      geoMotion: $('geo-motion').value,
      geometries: geometries.filter(g => g.input.checked && g.canvas),
      backdrop: $('backdrop').value,
      format: $('format').value,
      fps: Number($('fps').value),
      imageDuration: Math.max(1, Math.min(60, Number($('duration').value) || 6))
    };
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }

  function duration(s) {
    return source && source.kind === 'video' ? source.duration : s.imageDuration;
  }

  function outputSize(s) {
    if (s.format !== 'source') return s.format.split('x').map(Number);
    const scale = Math.min(1, 3840 / Math.max(source.width, source.height));
    return [Math.max(2, Math.round(source.width * scale / 2) * 2), Math.max(2, Math.round(source.height * scale / 2) * 2)];
  }

  function drawCover(c, el, sw, sh, W, H) {
    const scale = Math.max(W / sw, H / sh);
    const w = sw * scale, h = sh * scale;
    c.drawImage(el, (W - w) / 2, (H - h) / 2, w, h);
  }

  // ---------- Immagine di prova ----------

  function demoScene() {
    const W = 1600, H = 1000;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#96B9EB');
    sky.addColorStop(1, '#E6EEF5');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    let x = 60, i = 0;
    while (x < W - 100) {
      const w = 110 + hash(i, 1) * 110, h = 250 + hash(i, 2) * 370, v = 40 + hash(i, 3) * 55;
      g.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
      g.fillRect(x, H - h, w, h);
      for (let wy = H - h + 25; wy < H - 30; wy += 46) {
        for (let wx = x + 16; wx < x + w - 26; wx += 34) {
          g.fillStyle = hash(wx * 3 + wy, 4) < .3 ? '#D2C88C' : `rgb(${v + 25},${v + 28},${v + 35})`;
          g.fillRect(wx, wy, 14, 22);
        }
      }
      x += w + 15 + hash(i, 5) * 45;
      i++;
    }
    const cx = 1050, cy = 640;
    g.fillStyle = '#191414';
    g.beginPath(); g.ellipse(cx, cy - 195, 55, 55, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#C82828';
    g.beginPath(); g.roundRect(cx - 95, cy - 140, 190, 280, 40); g.fill();
    g.fillStyle = '#1E1E3C';
    g.fillRect(cx - 80, cy + 140, 65, 220);
    g.fillRect(cx + 15, cy + 140, 65, 220);
    return { kind: 'demo', el: c, width: W, height: H, name: 'Immagine di prova' };
  }

  // ---------- Microgeometrie ----------

  const geometries = GEOMETRIES.map(([file, label]) => ({ file, label }));

  async function loadGeometries() {
    const holder = $('geometries');
    await Promise.all(geometries.map(async g => {
      const img = new Image();
      img.src = 'Assets/micro-geometry/' + encodeURIComponent(g.file) + '.svg';
      try { await img.decode(); } catch { return; }
      const size = 256;
      const scale = size / Math.max(img.naturalWidth, img.naturalHeight);
      g.canvas = document.createElement('canvas');
      g.canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      g.canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      g.canvas.getContext('2d').drawImage(img, 0, 0, g.canvas.width, g.canvas.height);
      g.src = img.src;
    }));
    for (const g of geometries) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = DEFAULT_GEOMETRIES.has(g.file);
      input.disabled = !g.canvas;
      g.input = input;
      const thumb = document.createElement('img');
      thumb.alt = '';
      if (g.src) thumb.src = g.src;
      label.append(input, thumb, g.label);
      holder.append(label);
      input.addEventListener('change', () => {
        if (!geometries.some(o => o.input.checked)) input.checked = true;
        requestRender();
      });
    }
  }

  // ---------- Maschera del soggetto ----------

  function boxBlur(src, w, h, r) {
    if (r < 1) return src;
    const tmp = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    const pass = (from, to, horizontal) => {
      const len = horizontal ? w : h, lines = horizontal ? h : w;
      const stride = horizontal ? 1 : w, step = horizontal ? w : 1;
      for (let l = 0; l < lines; l++) {
        const base = l * step;
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += from[base + Math.min(len - 1, Math.max(0, k)) * stride];
        for (let k = 0; k < len; k++) {
          to[base + k * stride] = sum / (2 * r + 1);
          sum += from[base + Math.min(len - 1, k + r + 1) * stride] - from[base + Math.max(0, k - r) * stride];
        }
      }
    };
    pass(src, tmp, true);
    pass(tmp, out, false);
    return out;
  }

  function areaMask(ww, wh) {
    if (!areaPainted) return null;
    if (areaCache && areaCache.version === areaVersion && areaCache.ww === ww && areaCache.wh === wh) return areaCache.data;
    scratch.width = ww;
    scratch.height = wh;
    scratchCtx.clearRect(0, 0, ww, wh);
    scratchCtx.drawImage(area, 0, 0, ww, wh);
    const px = scratchCtx.getImageData(0, 0, ww, wh).data;
    const data = new Float32Array(ww * wh);
    for (let i = 0; i < data.length; i++) data[i] = px[i * 4 + 3] / 255;
    areaCache = { version: areaVersion, ww, wh, data };
    return data;
  }

  // Restituisce { mask, dark } alla risoluzione di lavoro: mask = soggetto (0…1), dark = 1 − luminosità.
  function computeMask(s, px, ww, wh, temporal) {
    const n = ww * wh;
    const dark = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      dark[i] = 1 - (.2126 * px[i * 4] + .7152 * px[i * 4 + 1] + .0722 * px[i * 4 + 2]) / 255;
    }
    let mask = new Float32Array(n);
    const soft = .06;
    let missing = '';
    switch (s.maskMode) {
      case 'all':
        mask.fill(1);
        break;
      case 'dark':
        for (let i = 0; i < n; i++) mask[i] = clamp01((dark[i] - (1 - s.threshold)) / (2 * soft) + .5);
        break;
      case 'light':
        for (let i = 0; i < n; i++) mask[i] = clamp01(((1 - dark[i]) - s.threshold) / (2 * soft) + .5);
        break;
      case 'color': {
        const [kr, kg, kb] = s.keyColor;
        const tol = s.tolerance * 441.7;
        for (let i = 0; i < n; i++) {
          const d = Math.hypot(px[i * 4] - kr, px[i * 4 + 1] - kg, px[i * 4 + 2] - kb);
          mask[i] = clamp01((tol - d) / 40 + .5);
        }
        break;
      }
      case 'person':
      case 'object': {
        const result = StudioSegmentation.isReady(s.maskMode)
          ? StudioSegmentation.segment(s.maskMode, work, objectPoint)
          : null;
        if (result) mask = result;
        else missing = s.maskMode === 'object' && !objectPoint ? 'Clicca sul soggetto nell\'anteprima.' : 'Scarico il modello di riconoscimento…';
        break;
      }
    }
    if (s.invert) {
      if (s.maskMode === 'all') for (let i = 0; i < n; i++) dark[i] = 1 - dark[i];
      else for (let i = 0; i < n; i++) mask[i] = 1 - mask[i];
    }
    const painted = areaMask(ww, wh);
    if (painted) for (let i = 0; i < n; i++) mask[i] *= painted[i];
    const r = Math.round(s.softness * ww / 340);
    if (r >= 1 && s.maskMode !== 'all') mask = boxBlur(boxBlur(mask, ww, wh, r), ww, wh, r);
    const darkSmooth = boxBlur(dark, ww, wh, Math.max(1, Math.round(ww / 340 * (1 + s.softness * .6))));
    if (temporal && previousMask && previousMask.length === n && s.stability > 0) {
      for (let i = 0; i < n; i++) mask[i] = previousMask[i] * s.stability + mask[i] * (1 - s.stability);
    }
    previousMask = temporal ? mask : null;
    return { mask, dark: darkSmooth, missing };
  }

  // ---------- Contorni (marching squares) ----------

  // Linee di livello di `field` (ww × wh). pad: fuori dall'immagine vale 0 (forme chiuse).
  // valid(i): se presente, le celle con un vertice non valido vengono saltate.
  function contours(field, ww, wh, level, { pad = false, valid = null } = {}) {
    const stride = ww + 2;
    const get = (x, y) => {
      if (x < 0 || y < 0 || x >= ww || y >= wh) return pad ? 0 : NaN;
      const i = y * ww + x;
      if (valid && !valid(i)) return NaN;
      return field[i];
    };
    const points = new Map();
    const links = new Map();
    const segments = [];
    const edgePoint = (key, ax, ay, a, bx, by, b) => {
      if (!points.has(key)) {
        const t = (level - a) / (b - a);
        points.set(key, [ax + (bx - ax) * t, ay + (by - ay) * t]);
      }
      return key;
    };
    const lo = pad ? -1 : 0;
    for (let y = lo; y < wh - (pad ? 0 : 1); y++) {
      for (let x = lo; x < ww - (pad ? 0 : 1); x++) {
        const tl = get(x, y), tr = get(x + 1, y), br = get(x + 1, y + 1), bl = get(x, y + 1);
        if (tl !== tl || tr !== tr || br !== br || bl !== bl) continue;   // NaN
        const code = (tl >= level ? 8 : 0) | (tr >= level ? 4 : 0) | (br >= level ? 2 : 0) | (bl >= level ? 1 : 0);
        if (code === 0 || code === 15) continue;
        const kx = x + 1, ky = y + 1;
        const T = () => edgePoint((ky * stride + kx) * 2, x, y, tl, x + 1, y, tr);
        const B = () => edgePoint(((ky + 1) * stride + kx) * 2, x, y + 1, bl, x + 1, y + 1, br);
        const L = () => edgePoint((ky * stride + kx) * 2 + 1, x, y, tl, x, y + 1, bl);
        const R = () => edgePoint((ky * stride + kx + 1) * 2 + 1, x + 1, y, tr, x + 1, y + 1, br);
        const add = (a, b) => segments.push([a, b]);
        const center = (tl + tr + br + bl) / 4 >= level;
        switch (code) {
          case 1: case 14: add(L(), B()); break;
          case 2: case 13: add(B(), R()); break;
          case 3: case 12: add(L(), R()); break;
          case 4: case 11: add(T(), R()); break;
          case 6: case 9: add(T(), B()); break;
          case 7: case 8: add(L(), T()); break;
          case 5: if (center) { add(L(), T()); add(B(), R()); } else { add(L(), B()); add(T(), R()); } break;
          case 10: if (center) { add(T(), R()); add(L(), B()); } else { add(L(), T()); add(B(), R()); } break;
        }
      }
    }
    segments.forEach(([a, b], i) => {
      for (const k of [a, b]) {
        const list = links.get(k);
        if (list) list.push(i); else links.set(k, [i]);
      }
    });
    const used = new Uint8Array(segments.length);
    const lines = [];
    const follow = (startKey, fromSeg, keys) => {
      let key = startKey, seg = fromSeg;
      for (;;) {
        const next = (links.get(key) || []).find(j => j !== seg && !used[j]);
        if (next === undefined) return;
        used[next] = 1;
        const [a, b] = segments[next];
        key = a === key ? b : a;
        seg = next;
        keys.push(key);
      }
    };
    for (let i = 0; i < segments.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const [a, b] = segments[i];
      const forward = [a, b];
      follow(b, i, forward);
      const closed = forward[forward.length - 1] === a && forward.length > 2;
      let keys = forward;
      if (!closed) {
        const backward = [];
        follow(a, i, backward);
        keys = backward.reverse().concat(forward);
      } else keys.pop();
      lines.push({ points: keys.map(k => points.get(k)), closed });
    }
    return lines;
  }

  function simplify(points, tolerance) {
    if (points.length < 3) return points.slice();
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]];
    const tol2 = tolerance * tolerance;
    while (stack.length) {
      const [a, b] = stack.pop();
      const [ax, ay] = points[a], [bx, by] = points[b];
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy || 1e-9;
      let best = -1, bestD = tol2;
      for (let i = a + 1; i < b; i++) {
        const [px, py] = points[i];
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        const d = (ax + t * dx - px) ** 2 + (ay + t * dy - py) ** 2;
        if (d > bestD) { bestD = d; best = i; }
      }
      if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
    }
    return points.filter((_, i) => keep[i]);
  }

  // Contorni in coordinate di uscita, sfaccettati come i glifi Level.
  function outputContours(lines, sx, sy, facet, minLength, ww, wh) {
    const out = [];
    for (const line of lines) {
      // Terzo valore: il punto è sul bordo dell'inquadratura (con margine per compressione e sfocatura).
      let pts = line.points.map(([x, y]) => [(x + .5) * sx, (y + .5) * sy, x < 1.5 || y < 1.5 || x > ww - 2.5 || y > wh - 2.5]);
      let length = 0;
      for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (length < minLength) continue;
      if (line.closed) {
        const simplified = simplify(pts.concat([pts[0]]), facet);
        simplified.pop();
        pts = simplified;
      } else pts = simplify(pts, facet);
      if (pts.length >= 2) out.push({ points: pts, closed: line.closed });
    }
    return out;
  }

  function sampleField(field, ww, wh, x, y) {
    x = Math.max(0, Math.min(ww - 1.001, x));
    y = Math.max(0, Math.min(wh - 1.001, y));
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const i = y0 * ww + x0;
    return (field[i] * (1 - fx) + field[i + 1] * fx) * (1 - fy) + (field[i + ww] * (1 - fx) + field[i + ww + 1] * fx) * fy;
  }

  // ---------- Traliccio ----------

  // Moduli lungo un contorno: correnti esterna (P) e interna (Q), larghezza limitata dallo spessore della forma.
  function buildTruss(contour, field, level, ww, wh, sx, sy, band, panel) {
    const src = contour.points;
    const n = src.length;
    const segCount = contour.closed ? n : n - 1;
    const P = [], N = [], border = [];
    for (let s = 0; s < segCount; s++) {
      const a = src[s], b = src[(s + 1) % n];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1e-6) continue;
      const parts = Math.max(1, Math.round(len / panel));
      const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      for (let k = 0; k < parts; k++) {
        const t = k / parts;
        P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        N.push([nx, ny, k === 0]);
        border.push(k === 0 ? a[2] : a[2] && b[2]);
      }
    }
    if (!contour.closed) {
      const last = src[n - 1];
      P.push([last[0], last[1]]);
      N.push([...N[N.length - 1].slice(0, 2), true]);
      border.push(last[2]);
    }
    const count = P.length;
    if (count < 2) return null;

    // Ai vertici: normale media (giunto a ugnatura, limitato).
    const normals = N.map(([nx, ny, vertex], i) => {
      if (!vertex) return [nx, ny, 1];
      const prev = N[(i - 1 + count) % count];
      if (!contour.closed && i === 0) return [nx, ny, 1];
      let mx = nx + prev[0], my = ny + prev[1];
      const ml = Math.hypot(mx, my);
      if (ml < 1e-4) return [nx, ny, 1];
      mx /= ml; my /= ml;
      return [mx, my, Math.min(2, 1 / Math.max(.5, mx * nx + my * ny))];
    });

    // Verso l'interno della forma (dove il campo supera il livello).
    let vote = 0;
    const eps = 1.5;
    for (let i = 0; i < count; i += Math.max(1, Math.floor(count / 40))) {
      const [x, y] = P[i], [nx, ny] = normals[i];
      vote += sampleField(field, ww, wh, (x + nx * eps * sx) / sx - .5, (y + ny * eps * sy) / sy - .5)
        - sampleField(field, ww, wh, (x - nx * eps * sx) / sx - .5, (y - ny * eps * sy) / sy - .5);
    }
    const dir = vote >= 0 ? 1 : -1;

    const widths = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const [x, y] = P[i], [nx, ny] = normals[i];
      let thickness = band * 2;
      for (let k = 1; k <= 8; k++) {
        const d = band * 2 * k / 8;
        const v = sampleField(field, ww, wh, (x + nx * dir * d) / sx - .5, (y + ny * dir * d) / sy - .5);
        if (v < level) { thickness = d; break; }
      }
      widths[i] = Math.max(Math.min(band, thickness * .5), Math.min(band, 2));
    }
    for (let pass = 0; pass < 2; pass++) {
      const copy = widths.slice();
      for (let i = 0; i < count; i++) {
        const a = contour.closed ? copy[(i - 1 + count) % count] : copy[Math.max(0, i - 1)];
        const b = contour.closed ? copy[(i + 1) % count] : copy[Math.min(count - 1, i + 1)];
        widths[i] = Math.min(copy[i], (a + 2 * copy[i] + b) / 4);
      }
    }
    const Q = P.map(([x, y], i) => {
      const [nx, ny, miter] = normals[i];
      const w = widths[i] * miter * dir;
      return [x + nx * w, y + ny * w];
    });
    return { P, Q, border, closed: contour.closed };
  }

  function trussPaths(trusses, s, t, total, k) {
    const lines = new Path2D();
    const fill = new Path2D();
    const drawProgress = s.trussMotion === 'draw' ? clamp01(t / Math.max(.1, total * .8)) : 1;
    const tick = Math.floor(t * 12);
    for (const [index, truss] of trusses.entries()) {
      let { P, Q } = truss;
      const { border, closed } = truss;
      const count = P.length;
      if (s.trussMotion === 'jitter') {
        const amp = s.band * k * .18;
        const wobble = (p, i, salt) => [p[0] + (hash(i + index * 997, tick + salt) - .5) * amp, p[1] + (hash(i + index * 991, tick + salt + 50) - .5) * amp];
        P = P.map((p, i) => wobble(p, i, 1));
        Q = Q.map((p, i) => wobble(p, i, 2));
      }
      const panels = closed ? count : count - 1;
      const limit = Math.floor(panels * clamp01(drawProgress * 1.15 - hash(index, 9) * .15));
      for (let i = 0; i < limit; i++) {
        const j = (i + 1) % count;
        if (border[i] && border[j]) continue;      // lati sul bordo dell'inquadratura
        const p0 = P[i], p1 = P[j], q0 = Q[i], q1 = Q[j];
        lines.moveTo(p0[0], p0[1]); lines.lineTo(p1[0], p1[1]);
        lines.moveTo(q0[0], q0[1]); lines.lineTo(q1[0], q1[1]);
        lines.moveTo(p0[0], p0[1]); lines.lineTo(q0[0], q0[1]);
        lines.moveTo(p0[0], p0[1]); lines.lineTo(q1[0], q1[1]);
        lines.moveTo(q0[0], q0[1]); lines.lineTo(p1[0], p1[1]);
        if (s.midline) {
          lines.moveTo((p0[0] + q0[0]) / 2, (p0[1] + q0[1]) / 2);
          lines.lineTo((p1[0] + q1[0]) / 2, (p1[1] + q1[1]) / 2);
        }
        if (i === limit - 1 || (!closed && j === count - 1)) { lines.moveTo(p1[0], p1[1]); lines.lineTo(q1[0], q1[1]); }
        fill.moveTo(p0[0], p0[1]); fill.lineTo(p1[0], p1[1]); fill.lineTo(q1[0], q1[1]); fill.lineTo(q0[0], q0[1]); fill.closePath();
      }
    }
    return { lines, fill };
  }

  // Reticolo a triangoli (montanti, traversi e diagonali) dentro la sagoma.
  function latticePath(bounds, panel, t, total, motion) {
    const path = new Path2D();
    const w = panel, h = panel * 1.6;
    const x0 = Math.floor(bounds.x0 / w) * w, y0 = Math.floor(bounds.y0 / h) * h;
    const grow = motion === 'draw' ? clamp01(t / Math.max(.1, total * .8)) : 1;
    const yLimit = y0 + (bounds.y1 - y0 + h) * grow;
    for (let y = y0; y < Math.min(bounds.y1, yLimit); y += h) {
      path.moveTo(bounds.x0, y); path.lineTo(bounds.x1, y);
      for (let x = x0; x < bounds.x1; x += w) {
        path.moveTo(x, y); path.lineTo(x, y + h);
        path.moveTo(x, y); path.lineTo(x + w, y + h);
        path.moveTo(x + w, y); path.lineTo(x, y + h);
      }
    }
    return path;
  }

  function renderTruss(c, s, m, W, H, ww, wh, t, total) {
    const k = Math.min(W, H) / 1080;
    const sx = W / ww, sy = H / wh;
    const band = s.band * k, panel = s.panel * k, facet = s.facet * k;
    const minLength = panel * 3;
    const all = s.maskMode === 'all';
    const outlineField = all ? m.dark : m.mask;

    const outlineLevels = all ? (s.levels ? Array.from({ length: s.levels + 1 }, (_, i) => (i + 1) / (s.levels + 2)) : [.5]) : [.5];
    const trusses = [];
    const closedOutlines = [];
    for (const level of outlineLevels) {
      const lines = contours(outlineField, ww, wh, level, { pad: !all });
      for (const contour of outputContours(lines, sx, sy, facet, minLength, ww, wh)) {
        if (level === .5 || outlineLevels.length === 1 || level === outlineLevels[0]) closedOutlines.push(contour);
        const truss = buildTruss(contour, outlineField, level, ww, wh, sx, sy, band, panel);
        if (truss) trusses.push(truss);
      }
    }
    // Linee interne: curve di luminosità dentro il soggetto.
    if (!all && s.levels > 0) {
      const inside = i => m.mask[i] >= .5;
      for (let l = 1; l <= s.levels; l++) {
        const level = l / (s.levels + 1);
        const lines = contours(m.dark, ww, wh, level, { valid: inside });
        for (const contour of outputContours(lines, sx, sy, facet, minLength, ww, wh)) {
          const truss = buildTruss(contour, m.dark, level, ww, wh, sx, sy, band * .7, panel);
          if (truss) trusses.push(truss);
        }
      }
    }

    const lineWidth = s.weight.width * k;
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.lineWidth = lineWidth;
    c.globalAlpha = s.weight.alpha;
    const negativeInk = SOLID_BACKDROPS[s.backdrop] && s.backdrop !== 'black' ? SOLID_BACKDROPS[s.backdrop] : (s.backdrop === 'black' ? '#000000' : '#FFFFFF');

    if (s.structure !== 'band' && closedOutlines.length) {
      const region = new Path2D();
      const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
      for (const { points, closed } of closedOutlines) {
        if (!closed) continue;
        points.forEach(([x, y], i) => {
          if (i) region.lineTo(x, y); else region.moveTo(x, y);
          b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y);
        });
        region.closePath();
      }
      if (b.x1 > b.x0) {
        c.save();
        c.clip(region, 'evenodd');
        if (s.negative) {
          c.fillStyle = s.lineColor;
          c.fill(region, 'evenodd');
          c.strokeStyle = negativeInk;
          if (s.backdrop === 'transparent') c.globalCompositeOperation = 'destination-out';
        } else c.strokeStyle = s.lineColor;
        c.stroke(latticePath(b, panel, t, total, s.trussMotion));
        c.restore();
        if (s.structure === 'fill') {
          c.strokeStyle = s.lineColor;
          c.stroke(region);
        }
      }
    }

    if (s.structure !== 'fill') {
      const { lines, fill } = trussPaths(trusses, s, t, total, k);
      if (s.negative) {
        c.fillStyle = s.lineColor;
        c.fill(fill);
        c.strokeStyle = negativeInk;
        if (s.backdrop === 'transparent') c.globalCompositeOperation = 'destination-out';
        c.globalAlpha = 1;
      } else c.strokeStyle = s.lineColor;
      c.stroke(lines);
    }
    c.restore();
    return trusses.length;
  }

  // ---------- Microgeometrie ----------

  function renderGeometry(c, s, m, px, W, H, ww, wh, t, total) {
    const list = s.geometries;
    if (!list.length) return 0;
    const k = Math.min(W, H) / 1080;
    const cell = Math.max(4, s.cell * k);
    const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
    const ox = (W - cols * cell) / 2, oy = (H - rows * cell) / 2;
    const progress = clamp01(t / Math.max(.1, total * .85));
    const tick = Math.floor(t * 10);
    const visible = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const cx = ox + (col + .5) * cell, cy = oy + (row + .5) * cell;
        const wx = cx / W * ww - .5, wy = cy / H * wh - .5;
        const subject = sampleField(m.mask, ww, wh, wx, wy);
        if (subject < .5) continue;
        const idx = row * 7919 + col;
        const seed = hash(idx, 1);
        if (seed >= s.amount) continue;
        let grow = 1;
        if (s.geoMotion === 'grow') {
          grow = plotterGlitchProgress(progress, seed / Math.max(.01, s.amount));
          if (grow <= 0) continue;
        } else if (s.geoMotion === 'glitch') {
          if (hash(idx, tick + 3) > .55 + .45 * subject) continue;
        }
        const pi = (Math.min(wh - 1, Math.max(0, Math.round(wy))) * ww + Math.min(ww - 1, Math.max(0, Math.round(wx)))) * 4;
        visible.push({ idx, cx, cy, grow, r: px[pi], g: px[pi + 1], b: px[pi + 2] });
      }
    }

    if (s.hollow) {
      c.save();
      if (s.backdrop === 'transparent') c.globalCompositeOperation = 'destination-out';
      c.fillStyle = s.backdrop === 'transparent' ? '#000' : (SOLID_BACKDROPS[s.backdrop] || s.voidColor);
      for (const v of visible) c.fillRect(v.cx - cell / 2 - .5, v.cy - cell / 2 - .5, cell + 1, cell + 1);
      c.restore();
    }

    for (const v of visible) {
      const g = list[Math.floor(hash(v.idx, 5) * list.length)];
      const lum = (.2126 * v.r + .7152 * v.g + .0722 * v.b) / 255;
      const size = cell * s.geoScale * (s.lumaSize ? .5 + .8 * (1 - lum) : 1) * (.85 + .3 * hash(v.idx, 2)) * v.grow;
      if (size < .5) continue;
      const scale = size / Math.max(g.canvas.width, g.canvas.height);
      const w = g.canvas.width * scale, h = g.canvas.height * scale;
      const x = v.cx + (hash(v.idx, 3) - .5) * 2 * s.scatter * cell;
      const y = v.cy + (hash(v.idx, 4) - .5) * 2 * s.scatter * cell;
      let image = g.canvas;
      if (s.geoColors !== 'original') {
        const sw = Math.max(1, Math.ceil(w)), sh = Math.max(1, Math.ceil(h));
        if (scratch.width < sw || scratch.height < sh) { scratch.width = Math.max(scratch.width, sw); scratch.height = Math.max(scratch.height, sh); }
        scratchCtx.globalCompositeOperation = 'copy';
        scratchCtx.drawImage(g.canvas, 0, 0, sw, sh);
        scratchCtx.globalCompositeOperation = 'source-in';
        scratchCtx.fillStyle = s.geoColors === 'solid' ? s.geoColor : `rgb(${v.r},${v.g},${v.b})`;
        scratchCtx.fillRect(0, 0, sw, sh);
        scratchCtx.globalCompositeOperation = 'source-over';
        c.save();
        c.translate(x, y);
        if (s.rotate) c.rotate(Math.floor(hash(v.idx, 6) * 4) * Math.PI / 2);
        c.drawImage(scratch, 0, 0, sw, sh, -w / 2, -h / 2, w, h);
        c.restore();
        continue;
      }
      c.save();
      c.translate(x, y);
      if (s.rotate) c.rotate(Math.floor(hash(v.idx, 6) * 4) * Math.PI / 2);
      c.drawImage(image, -w / 2, -h / 2, w, h);
      c.restore();
    }
    return visible.length;
  }

  // ---------- Fotogramma ----------

  function drawBackdrop(c, s, W, H) {
    c.clearRect(0, 0, W, H);
    if (s.backdrop === 'image') c.drawImage(frameCanvas, 0, 0);
    else if (s.backdrop === 'faded') {
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, W, H);
      c.save();
      c.globalAlpha = .3;
      c.filter = 'grayscale(1)';
      c.drawImage(frameCanvas, 0, 0);
      c.restore();
    } else if (SOLID_BACKDROPS[s.backdrop]) {
      c.fillStyle = SOLID_BACKDROPS[s.backdrop];
      c.fillRect(0, 0, W, H);
    }
  }

  // Disegna il fotogramma al tempo t (s) in `target`. La sorgente video deve essere già al tempo giusto.
  function renderFrame(target, t, { temporal = false, opaque = false } = {}) {
    const s = settings();
    const [W, H] = outputSize(s);
    if (frameCanvas.width !== W || frameCanvas.height !== H) { frameCanvas.width = W; frameCanvas.height = H; }
    frameCtx.clearRect(0, 0, W, H);
    const el = source.el;
    drawCover(frameCtx, el, source.width, source.height, W, H);

    const detail = effect === 'geometry' ? Math.min(s.detail, 340) : s.detail;
    const ww = Math.max(16, Math.round(W >= H ? detail : detail * W / H));
    const wh = Math.max(16, Math.round(W >= H ? detail * H / W : detail));
    if (work.width !== ww || work.height !== wh) { work.width = ww; work.height = wh; previousMask = null; }
    workCtx.drawImage(frameCanvas, 0, 0, ww, wh);
    const px = workCtx.getImageData(0, 0, ww, wh).data;
    const m = computeMask(s, px, ww, wh, temporal);
    lastMask = { mask: m.mask, ww, wh };

    if (target.width !== W || target.height !== H) { target.width = W; target.height = H; }
    const c = target.getContext('2d');
    drawBackdrop(c, s, W, H);
    const total = duration(s);
    const count = effect === 'truss'
      ? renderTruss(c, s, m, W, H, ww, wh, t, total)
      : renderGeometry(c, s, m, px, W, H, ww, wh, t, total);
    if (opaque && s.backdrop === 'transparent') {
      c.save();
      c.globalCompositeOperation = 'destination-over';
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, W, H);
      c.restore();
    }
    return { W, H, count, missing: m.missing };
  }

  function drawOverlay() {
    const s = settings();
    if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
      overlay.width = canvas.width;
      overlay.height = canvas.height;
    }
    octx.clearRect(0, 0, overlay.width, overlay.height);
    if ((s.showMask || tool) && lastMask) {
      const { mask, ww, wh } = lastMask;
      maskView.width = ww;
      maskView.height = wh;
      const img = maskViewCtx.createImageData(ww, wh);
      for (let i = 0; i < mask.length; i++) {
        img.data[i * 4] = 255; img.data[i * 4 + 1] = 48; img.data[i * 4 + 2] = 25;
        img.data[i * 4 + 3] = mask[i] * 120;
      }
      maskViewCtx.putImageData(img, 0, 0);
      octx.imageSmoothingEnabled = true;
      octx.drawImage(maskView, 0, 0, overlay.width, overlay.height);
    }
    if (tool && areaPainted) {
      octx.save();
      octx.globalAlpha = .35;
      octx.drawImage(area, 0, 0, overlay.width, overlay.height);
      octx.restore();
    }
    if (s.maskMode === 'object' && objectPoint) {
      const x = objectPoint.x * overlay.width, y = objectPoint.y * overlay.height;
      const r = Math.min(overlay.width, overlay.height) * .018;
      octx.strokeStyle = '#FFFFFF';
      octx.lineWidth = r * .35;
      octx.beginPath(); octx.arc(x, y, r, 0, Math.PI * 2); octx.stroke();
      octx.strokeStyle = '#FF3019';
      octx.lineWidth = r * .18;
      octx.stroke();
    }
  }

  function currentTime() {
    if (source.kind === 'video') return source.el.currentTime;
    return imageTime;
  }

  function renderPreview(temporal = false) {
    if (!source) return;
    const s = settings();
    const t = currentTime();
    const info = renderFrame(canvas, t, { temporal });
    drawOverlay();
    frame.style.setProperty('--ratio', info.W / info.H);
    const total = duration(s);
    $('dimensions').textContent = `${info.W} × ${info.H} px · ${source.name}`;
    $('time').value = `${fmtSeconds(t)} / ${fmtSeconds(total)} s`;
    if (!playing) scrub.value = total ? t / total : 0;
    if (!busy && status.dataset.auto !== 'off') {
      if (info.missing) status.textContent = info.missing;
      else if (!info.count && !playing) status.textContent = effect === 'truss' ? 'Nessun contorno trovato: cambia soggetto o soglia.' : 'Nessuna cella nel soggetto: cambia soggetto o soglia.';
      else if (!playing) status.textContent = '';
    }
  }

  function requestRender() {
    if (pendingRender || playing) return;
    pendingRender = requestAnimationFrame(() => {
      pendingRender = 0;
      renderPreview(false);
    });
  }

  // ---------- Riproduzione ----------

  function stop() {
    playing = false;
    cancelAnimationFrame(animation);
    if (source && source.kind === 'video') source.el.pause();
    play.textContent = 'Riproduci';
    renderPreview(false);
  }

  function start() {
    if (!source || busy) return;
    const s = settings();
    playing = true;
    play.textContent = 'Pausa';
    previousMask = null;
    if (source.kind === 'video') {
      const video = source.el;
      if (video.ended || video.currentTime >= video.duration - .05) video.currentTime = 0;
      video.play().catch(() => stop());
      const step = () => {
        if (!playing) return;
        renderPreview(true);
        scrub.value = video.currentTime / source.duration;
        if (video.ended) { stop(); return; }
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(step);
        else animation = requestAnimationFrame(step);
      };
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(step);
      else animation = requestAnimationFrame(step);
    } else {
      const total = duration(s);
      if (imageTime >= total - .01) imageTime = 0;
      playStart = performance.now() - imageTime * 1000;
      const step = now => {
        if (!playing) return;
        imageTime = Math.min(total, (now - playStart) / 1000);
        renderPreview(false);
        scrub.value = imageTime / total;
        if (imageTime >= total) { stop(); return; }
        animation = requestAnimationFrame(step);
      };
      animation = requestAnimationFrame(step);
    }
  }

  function seekVideo(video, t) {
    return new Promise(resolve => {
      if (Math.abs(video.currentTime - t) < 1e-4) { resolve(); return; }
      const done = () => { video.removeEventListener('seeked', done); resolve(); };
      video.addEventListener('seeked', done);
      video.currentTime = t;
    });
  }

  // ---------- Esportazione ----------

  function setBusy(value) {
    busy = value;
    for (const control of [play, ...exportButtons, ...settingControls, scrub, $('paint'), $('erase'), $('clear-area')]) control.disabled = value;
    for (const g of geometries) if (g.input) g.input.disabled = value || !g.canvas;
  }

  async function runExport(kind) {
    if (busy || !source) return;
    if (playing) stop();
    const s = settings();
    const [W, H] = outputSize(s);
    const total = duration(s);
    const fps = s.fps;
    const frames = Math.max(1, Math.floor(total * fps));
    const output = document.createElement('canvas');
    output.width = W;
    output.height = H;
    output.getContext('2d', { willReadFrequently: true });
    const base = `clouded-issue-${effect === 'truss' ? 'traliccio' : 'microgeometrie'}-${W}x${H}`;
    const video = source.kind === 'video' ? source.el : null;
    const resumeAt = currentTime();
    setBusy(true);
    status.dataset.auto = 'off';
    const onProgress = (i, n) => { status.textContent = `Esportazione · ${i} / ${n}`; };
    const draw = async i => {
      const t = Math.min(total, i / fps);
      if (video) await seekVideo(video, Math.min(video.duration - .001, t + .5 / fps));
      else imageTime = t;
      renderFrame(output, t, { temporal: Boolean(video), opaque: kind === 'mp4' });
      return output;
    };
    previousMask = null;
    try {
      if (kind === 'png') {
        renderFrame(output, resumeAt);
        saveStudioBlob(await studioEncodeCanvasPng(output), `${base}.png`);
        status.textContent = 'PNG esportato.';
      } else if (kind === 'mp4') {
        status.textContent = await exportStudioMp4({ width: W, height: H, fps, frames, draw, onProgress, name: `${base}-${fps}fps.mp4` });
      } else {
        const alpha = s.backdrop === 'transparent';
        status.textContent = await exportStudioProRes({
          width: W, height: H, fps, frames, draw, alpha, onProgress,
          name: `${base}-${fps}fps-prores4444${alpha ? '-alpha' : ''}.mov`
        });
      }
    } catch (error) {
      console.warn('Esportazione:', error);
      status.textContent = 'Esportazione non riuscita: ' + (error.message || 'prova un formato più piccolo.');
    } finally {
      previousMask = null;
      if (video) await seekVideo(video, resumeAt);
      else imageTime = resumeAt;
      setBusy(false);
      renderPreview(false);
      delete status.dataset.auto;
    }
  }

  // ---------- Sorgente ----------

  async function loadFile(file) {
    if (!file) return;
    if (playing) stop();
    const url = URL.createObjectURL(file);
    try {
      if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.src = url;
        await new Promise((resolve, reject) => {
          video.addEventListener('loadeddata', resolve, { once: true });
          video.addEventListener('error', () => reject(new Error('Video non leggibile dal browser')), { once: true });
        });
        await seekVideo(video, 0);
        setSource({ kind: 'video', el: video, width: video.videoWidth, height: video.videoHeight, duration: video.duration, name: file.name, url });
      } else {
        const img = new Image();
        img.src = url;
        await img.decode();
        setSource({ kind: 'image', el: img, width: img.naturalWidth, height: img.naturalHeight, name: file.name, url });
      }
    } catch (error) {
      URL.revokeObjectURL(url);
      status.textContent = 'File non caricato: ' + error.message + '. Prova MP4 (H.264), MOV, JPG o PNG.';
    }
  }

  function setSource(next) {
    if (source && source.url) URL.revokeObjectURL(source.url);
    source = next;
    imageTime = 0;
    previousMask = null;
    objectPoint = null;
    clearArea();
    const info = source.kind === 'video'
      ? `Video ${source.width} × ${source.height}, ${fmtSeconds(source.duration)} s.`
      : source.kind === 'image' ? `Immagine ${source.width} × ${source.height}.` : 'Nessun file caricato: c\'è un\'immagine di prova.';
    $('source-info').textContent = info;
    updateVisibility();
    renderPreview(false);
  }

  function clearArea() {
    const s = settings();
    const [W, H] = source ? outputSize(s) : [1600, 1000];
    const long = 512;
    area.width = W >= H ? long : Math.round(long * W / H);
    area.height = W >= H ? Math.round(long * H / W) : long;
    areaCtx.clearRect(0, 0, area.width, area.height);
    areaPainted = false;
    areaVersion++;
  }

  // ---------- Interfaccia ----------

  function updateVisibility() {
    const s = settings();
    document.querySelectorAll('[data-for]').forEach(el => { el.hidden = !el.dataset.for.split(' ').includes(s.maskMode); });
    document.querySelectorAll('[data-video]').forEach(el => { el.hidden = !source || source.kind !== 'video'; });
    document.querySelectorAll('[data-image]').forEach(el => { el.hidden = source && source.kind === 'video'; });
    document.querySelectorAll('[data-for-colors]').forEach(el => { el.hidden = s.geoColors !== el.dataset.forColors; });
    document.querySelectorAll('[data-for-hollow]').forEach(el => { el.hidden = !s.hollow || Boolean(SOLID_BACKDROPS[s.backdrop]) || s.backdrop === 'transparent'; });
    $('truss-settings').hidden = effect !== 'truss';
    $('geometry-settings').hidden = effect !== 'geometry';
    $('mask-hint').textContent = MASK_HINTS[s.maskMode];
    frame.classList.toggle('painting', Boolean(tool));
    frame.classList.toggle('picking', !tool && (s.maskMode === 'color' || s.maskMode === 'object'));
    const outputs = {
      'threshold-value': Math.round(s.threshold * 100) + '%',
      'tolerance-value': Math.round(s.tolerance * 100) + '%',
      'softness-value': String(s.softness),
      'stability-value': Math.round(s.stability * 100) + '%',
      'brush-value': Math.round(s.brush * 100) + '%',
      'band-value': s.band + ' px',
      'panel-value': s.panel + ' px',
      'facet-value': s.facet + ' px',
      'levels-value': String(s.levels),
      'cell-value': s.cell + ' px',
      'amount-value': Math.round(s.amount * 100) + '%',
      'scale-value': Math.round(s.geoScale * 100) + '%',
      'scatter-value': Math.round(s.scatter * 100) + '%'
    };
    for (const [id, value] of Object.entries(outputs)) $(id).value = value;
  }

  async function ensureModel() {
    const mode = $('mask-mode').value;
    if (mode !== 'person' && mode !== 'object') return;
    if (StudioSegmentation.isReady(mode)) return;
    status.dataset.auto = 'off';
    status.textContent = 'Scarico il modello di riconoscimento…';
    try {
      await StudioSegmentation.load(mode);
      status.textContent = mode === 'object' && !objectPoint ? 'Modello pronto: clicca sul soggetto nell\'anteprima.' : 'Modello pronto.';
    } catch (error) {
      console.warn('Modello:', error);
      status.textContent = 'Modello non disponibile: serve una connessione a internet (jsDelivr e Google Storage).';
    }
    delete status.dataset.auto;
    requestRender();
  }

  function pointerPosition(event) {
    const rect = frame.getBoundingClientRect();
    return { x: clamp01((event.clientX - rect.left) / rect.width), y: clamp01((event.clientY - rect.top) / rect.height) };
  }

  function paintAt(p) {
    const s = settings();
    areaCtx.save();
    areaCtx.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
    areaCtx.fillStyle = '#FFFFFF';
    areaCtx.beginPath();
    areaCtx.arc(p.x * area.width, p.y * area.height, s.brush * Math.max(area.width, area.height) / 2, 0, Math.PI * 2);
    areaCtx.fill();
    areaCtx.restore();
    areaPainted = true;
    areaVersion++;
    requestRender();
  }

  function setTool(next) {
    tool = tool === next ? null : next;
    $('paint').setAttribute('aria-pressed', String(tool === 'paint'));
    $('erase').setAttribute('aria-pressed', String(tool === 'erase'));
    updateVisibility();
    drawOverlay();
  }

  function bindEvents() {
    for (const control of settingControls) {
      if (control.id === 'source') continue;
      const handler = () => {
        updateVisibility();
        if (control.id === 'mask-mode') { previousMask = null; ensureModel(); }
        if (control.id === 'format') clearArea();
        if (control.id === 'duration' && source && source.kind !== 'video') imageTime = Math.min(imageTime, duration(settings()));
        if (!playing) requestRender();
      };
      control.addEventListener('input', handler);
      control.addEventListener('change', handler);
    }
    $('source').addEventListener('change', event => loadFile(event.target.files[0]));
    document.querySelectorAll('[data-effect]').forEach(button => button.addEventListener('click', () => {
      effect = button.dataset.effect;
      document.querySelectorAll('[data-effect]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      updateVisibility();
      requestRender();
    }));
    $('paint').addEventListener('click', () => setTool('paint'));
    $('erase').addEventListener('click', () => setTool('erase'));
    $('clear-area').addEventListener('click', () => { clearArea(); requestRender(); });
    play.addEventListener('click', () => playing ? stop() : start());
    scrub.addEventListener('input', async () => {
      if (!source) return;
      if (playing) stop();
      const total = duration(settings());
      if (source.kind === 'video') {
        await seekVideo(source.el, Number(scrub.value) * total);
        previousMask = null;
      } else imageTime = Number(scrub.value) * total;
      requestRender();
    });
    $('export-png').addEventListener('click', () => runExport('png'));
    $('export-mp4').addEventListener('click', () => runExport('mp4'));
    $('export-mov').addEventListener('click', () => runExport('mov'));

    frame.addEventListener('pointerdown', event => {
      if (busy || !source) return;
      const p = pointerPosition(event);
      if (tool) {
        painting = true;
        frame.setPointerCapture(event.pointerId);
        paintAt(p);
        return;
      }
      const mode = $('mask-mode').value;
      if (mode === 'color') {
        const x = Math.min(frameCanvas.width - 1, Math.floor(p.x * frameCanvas.width));
        const y = Math.min(frameCanvas.height - 1, Math.floor(p.y * frameCanvas.height));
        const [r, g, b] = frameCtx.getImageData(x, y, 1, 1).data;
        $('key-color').value = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
        requestRender();
      } else if (mode === 'object') {
        objectPoint = p;
        previousMask = null;
        ensureModel();
        requestRender();
      }
    });
    frame.addEventListener('pointermove', event => { if (painting) paintAt(pointerPosition(event)); });
    const endPaint = () => { painting = false; };
    frame.addEventListener('pointerup', endPaint);
    frame.addEventListener('pointercancel', endPaint);

    const stage = $('stage');
    stage.addEventListener('dragover', event => { event.preventDefault(); stage.classList.add('tool-drop'); });
    stage.addEventListener('dragleave', () => stage.classList.remove('tool-drop'));
    stage.addEventListener('drop', event => {
      event.preventDefault();
      stage.classList.remove('tool-drop');
      loadFile(event.dataTransfer.files[0]);
    });
  }

  async function initialize() {
    status.textContent = 'Caricamento delle microgeometrie…';
    await loadGeometries();
    bindEvents();
    setSource(demoScene());
    status.textContent = '';
  }

  initialize();
})();
