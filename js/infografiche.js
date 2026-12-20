// Infografica animata: data center nell'area metropolitana di Milano.
// Dati in js/infografiche-data.js (generato da tools/estrai-infografica-milano.py).
(() => {
  'use strict';

  const DATA = INFOGRAFICA_MILANO;
  const $ = id => document.getElementById(id);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const status = $('status');
  const scrub = $('scrub');
  const play = $('play');
  const exportButtons = ['export-png', 'export-mp4', 'export-mov'].map($);
  const controls = Array.from(document.querySelectorAll('.tool-settings input, .tool-settings select'));

  const STATUSES = [
    { key: 'active', label: 'Attivi', color: 'color-active', count: 'count-active' },
    { key: 'construction', label: 'In costruzione', color: 'color-construction', count: 'count-construction' },
    { key: 'planned', label: 'Pianificati', color: 'color-planned', count: 'count-planned' }
  ];

  // Colori della mappa per ogni sfondo.
  const THEMES = {
    white: { bg: STUDIO_BACKGROUNDS.white.hex, fill: '#E3E3E0', host: '#CBCBC6', border: '#FFFFFF', line: '#B4B4AE', outer: '#8E8E88', ink: '#161616', muted: '#6E6E69', label: '#8E8E88', dotStroke: '#FFFFFF' },
    paper: { bg: STUDIO_BACKGROUNDS.paper.hex, fill: '#DEDEDB', host: '#C6C6C1', border: '#F1F1F1', line: '#B0B0AA', outer: '#8A8A84', ink: '#161616', muted: '#6A6A65', label: '#8A8A84', dotStroke: '#F1F1F1' },
    dark: { bg: STUDIO_BACKGROUNDS.dark.hex, fill: '#626262', host: '#787878', border: '#535353', line: '#7A7A7A', outer: '#A8A8A8', ink: '#ECEDE8', muted: '#C4C4C0', label: '#A8A8A8', dotStroke: '#535353' },
    black: { bg: '#000000', fill: '#1C1C1C', host: '#2F2F2F', border: '#000000', line: '#3A3A3A', outer: '#6A6A6A', ink: '#FFFFFF', muted: '#A9A9A9', label: '#6A6A6A', dotStroke: '#000000' }
  };
  THEMES.transparent = { ...THEMES.white, bg: null };

  const K = Math.cos(DATA.lat0 * Math.PI / 180);
  const project = (lon, lat) => [lon * K, -lat];

  // Geometria proiettata una sola volta.
  const municipalities = DATA.municipalities.map(m => {
    const rings = m.rings.map(flat => {
      const pts = [];
      for (let i = 0; i < flat.length; i += 2) pts.push(project(flat[i], flat[i + 1]));
      return pts;
    });
    let sx = 0, sy = 0, n = 0;
    for (const ring of rings) for (const [x, y] of ring) { sx += x; sy += y; n++; }
    return { name: m.name, rings, centroid: [sx / n, sy / n], host: DATA.hosts.includes(m.name) };
  });
  const bounds = municipalities.flatMap(m => m.rings.flat()).reduce((b, [x, y]) => ({
    x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), y0: Math.min(b.y0, y), y1: Math.max(b.y1, y)
  }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });
  const milan = municipalities.find(m => m.name === 'Milano');
  const center = project(...DATA.center);
  const maxDistance = Math.max(...municipalities.map(m => Math.hypot(m.centroid[0] - center[0], m.centroid[1] - center[1])));
  const dots = DATA.dataCenters.map((d, index) => {
    const [x, y] = project(d.lon, d.lat);
    return { ...d, x, y, index };
  });

  // Dei due punti di Lacchiarella, il campus è quello più grande nella figura originale.
  const campus = dots.find(d => d.municipality === 'Lacchiarella' && d.lon === 9.15478);
  const markerSize = d => d === campus ? 2.4 : 1;

  let layout;
  let playing = false;
  let animation;
  let startedAt = 0;
  let busy = false;

  function hash(index, salt) {
    const noise = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
    return noise - Math.floor(noise);
  }

  const clamp01 = v => Math.max(0, Math.min(1, v));
  const easeOutCubic = p => 1 - (1 - p) ** 3;
  const easeInOut = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
  const easeOutBack = p => {
    const c1 = 1.9, c3 = c1 + 1;
    return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
  };

  function settings() {
    const [width, height] = $('format').value.split('x').map(Number);
    return {
      width, height,
      duration: Number($('duration').value),
      fps: Number($('fps').value),
      theme: THEMES[$('background').value],
      background: $('background').value,
      territory: $('territory').value,
      hosts: $('hosts').checked,
      milanLabel: $('milan-label').checked,
      reveal: $('reveal').value,
      dotScale: Number($('dot-scale').value),
      order: $('order').value,
      ripple: $('ripple').checked,
      dotStroke: $('dot-stroke').checked,
      legend: $('show-legend').checked,
      title: $('title').value.trim(),
      source: $('show-source').checked,
      colors: Object.fromEntries(STATUSES.map(s => [s.key, $(s.color).value])),
      counts: Object.fromEntries(STATUSES.map(s => [s.key, Math.max(0, Math.round(Number($(s.count).value) || 0))]))
    };
  }

  // Tempi (in secondi) di comparsa di territorio, pallini e contatori.
  function timeline(s) {
    const T = s.duration;
    const revealEnd = s.reveal === 'none' ? 0 : T * .12;
    const lead = s.reveal === 'none' ? T * .04 : revealEnd;
    const span = T * .84 - lead;
    const phases = {
      active: [lead, lead + span * .36],
      construction: [lead + span * .4, lead + span * .62],
      planned: [lead + span * .66, lead + span]
    };
    const appear = new Map();
    for (const { key } of STATUSES) {
      const [a, b] = phases[key];
      const list = dots.filter(d => d.status === key);
      const sortKey = {
        random: d => hash(d.index, 7),
        west: d => d.x,
        center: d => Math.hypot(d.x - center[0], d.y - center[1]),
        size: d => markerSize(d) + hash(d.index, 3) * 1e-4
      }[s.order];
      list.sort((p, q) => sortKey(p) - sortKey(q));
      const pop = key === 'planned' ? Math.min(1.1, (b - a) * .3) : Math.min(.6, (b - a) * .25);
      const window = Math.max(0, b - a - pop);
      list.forEach((d, i) => appear.set(d, { start: a + window * (list.length > 1 ? i / (list.length - 1) : 0), pop }));
    }
    const hostTimes = new Map();
    for (const d of dots) {
      const t = appear.get(d).start;
      if (!hostTimes.has(d.municipality) || hostTimes.get(d.municipality) > t) hostTimes.set(d.municipality, t);
    }
    return { revealEnd, phases, appear, hostTimes };
  }

  function wrapText(c, text, maxWidth) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const test = line ? line + ' ' + word : word;
      if (line && c.measureText(test).width > maxWidth) { lines.push(line); line = word; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Posizione di mappa e testi per formato e opzioni.
  function computeLayout(s) {
    const { width: w, height: h } = s;
    const u = Math.min(w, h) / 100;
    const margin = 6 * u;
    const landscape = w / h >= 1.2;
    const hasText = s.legend || s.title || s.source;
    let rect;
    let text;
    if (!hasText) {
      rect = { x: margin, y: margin, w: w - 2 * margin, h: h - 2 * margin };
    } else if (landscape) {
      const side = Math.max(29 * u, (w - (h - 2 * margin) * (bounds.x1 - bounds.x0) / (bounds.y1 - bounds.y0)) / 2);
      text = { x: side - 27 * u, y: margin, w: 26 * u, bottom: h - margin, legendX: side - 27 * u + .15 * (w - 2 * side), legendBottom: h * .79, mode: 'column' };
      rect = { x: side, y: margin, w: w - 2 * side, h: h - 2 * margin };
    } else {
      // Verticale: titolo, mappa e legenda in un unico blocco centrato.
      const k = 1.4;
      const titleH = s.title ? 17 * u : 0;
      const legendH = s.legend ? 3 * 6.2 * u * k + 4 * u : 0;
      const sourceH = s.source ? 6 * u : 0;
      const mapW = w - 2 * margin;
      const mapH = Math.min((bounds.y1 - bounds.y0) / (bounds.x1 - bounds.x0) * mapW, h - 2 * margin - titleH - legendH - sourceH);
      const top = Math.max(margin, (h - titleH - mapH - legendH - sourceH) / 2);
      text = { x: margin, y: top, w: w - 2 * margin, bottom: h - margin, legendBottom: top + titleH + mapH + legendH, mode: 'stack', k };
      rect = { x: margin, y: top + titleH, w: mapW, h: mapH };
    }
    const bw = bounds.x1 - bounds.x0, bh = bounds.y1 - bounds.y0;
    const scale = Math.min(rect.w / bw, rect.h / bh);
    const ox = rect.x + (rect.w - bw * scale) / 2 - bounds.x0 * scale;
    const oy = rect.y + (rect.h - bh * scale) / 2 - bounds.y0 * scale;
    const toCanvas = ([x, y]) => [ox + x * scale, oy + y * scale];
    const paths = municipalities.map(m => {
      const path = new Path2D();
      for (const ring of m.rings) {
        ring.forEach((pt, i) => {
          const [x, y] = toCanvas(pt);
          if (i) path.lineTo(x, y); else path.moveTo(x, y);
        });
        path.closePath();
      }
      return path;
    });
    const all = new Path2D();
    for (const path of paths) all.addPath(path);
    return { u, scale, toCanvas, paths, all, text, landscape };
  }

  function drawMap(c, s, t, tl) {
    const { u, paths, all } = layout;
    const th = s.theme;
    const filled = s.territory === 'fill';

    // Confine esterno della Città metropolitana: tratto spesso, poi si cancella la metà interna
    // (il livello è ancora vuoto), così resta solo il bordo verso l'esterno.
    const outerAlpha = s.reveal === 'none' || !tl.revealEnd ? 1 : easeInOut(clamp01((t - tl.revealEnd * .4) / (tl.revealEnd * .6)));
    if (outerAlpha > 0) {
      c.save();
      c.globalAlpha = outerAlpha;
      c.strokeStyle = th.outer;
      c.lineWidth = .44 * u;
      c.stroke(all);
      c.globalCompositeOperation = 'destination-out';
      c.globalAlpha = 1;
      c.fill(all);
      c.restore();
    }
    for (const [i, m] of municipalities.entries()) {
      let alpha = 1;
      if (s.reveal === 'ripple' && tl.revealEnd) {
        const d = Math.hypot(m.centroid[0] - center[0], m.centroid[1] - center[1]) / maxDistance;
        alpha = easeOutCubic(clamp01((t - d * tl.revealEnd * .65) / (tl.revealEnd * .35)));
      } else if (s.reveal === 'fade' && tl.revealEnd) {
        alpha = easeInOut(clamp01(t / tl.revealEnd));
      }
      if (alpha <= 0) continue;
      m.alpha = alpha;
      let hostMix = 0;
      if (s.hosts && tl.hostTimes.has(m.name)) {
        hostMix = easeOutCubic(clamp01((t - tl.hostTimes.get(m.name)) / .5));
      }
      c.globalAlpha = alpha;
      if (filled) {
        c.fillStyle = th.fill;
        c.fill(paths[i]);
        if (hostMix > 0) {
          c.globalAlpha = alpha * hostMix;
          c.fillStyle = th.host;
          c.fill(paths[i]);
        }
      } else if (hostMix > 0) {
        c.globalAlpha = alpha * hostMix * .55;
        c.fillStyle = th.host;
        c.fill(paths[i]);
      }
    }

    // Confini comunali.
    c.lineJoin = 'round';
    for (const [i, m] of municipalities.entries()) {
      if (!m.alpha) continue;
      c.globalAlpha = m.alpha;
      c.strokeStyle = filled ? th.border : th.line;
      c.lineWidth = filled ? .16 * u : .1 * u;
      c.stroke(paths[i]);
    }
    c.globalAlpha = 1;
    for (const m of municipalities) m.alpha = 0;

    if (s.milanLabel) {
      const alpha = tl.revealEnd ? clamp01((t - tl.revealEnd * .5) / (tl.revealEnd * .5)) : 1;
      const [x, y] = layout.toCanvas(milan.centroid);
      c.globalAlpha = alpha;
      c.fillStyle = th.label;
      c.font = `400 ${2.2 * u}px Eiffel, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.letterSpacing = `${.4 * u}px`;
      c.fillText('MILANO', x, y + 4.5 * u);
      c.letterSpacing = '0px';
      c.globalAlpha = 1;
    }
  }

  function drawMapLayer(c, s, t, tl) {
    // La mappa va in un livello a parte: il bordo esterno usa destination-out.
    const layer = drawMapLayer.layer ??= document.createElement('canvas');
    if (layer.width !== c.canvas.width || layer.height !== c.canvas.height) {
      layer.width = c.canvas.width;
      layer.height = c.canvas.height;
    }
    const l = layer.getContext('2d');
    l.clearRect(0, 0, layer.width, layer.height);
    drawMap(l, s, t, tl);
    c.drawImage(layer, 0, 0);
  }

  function drawDots(c, s, t, tl) {
    const { u, scale, toCanvas } = layout;
    const visible = [];
    for (const d of dots) {
      const { start, pop } = tl.appear.get(d);
      if (t < start) continue;
      const p = clamp01((t - start) / pop);
      const grow = d.status === 'planned' ? easeOutCubic(p) * (1 + .06 * Math.sin(p * Math.PI)) : easeOutBack(p);
      visible.push({ d, grow, since: t - start });
    }
    visible.sort((a, b) => markerSize(a.d) - markerSize(b.d));
    const radius = d => .0035 * scale * s.dotScale * markerSize(d);

    if (s.ripple) {
      for (const { d, since } of visible) {
        const p = since / 1.1;
        if (p >= 1) continue;
        const [x, y] = toCanvas([d.x, d.y]);
        const r = Math.max(radius(d), .5 * u);
        c.globalAlpha = (1 - p) ** 1.5 * .7;
        c.strokeStyle = s.colors[d.status];
        c.lineWidth = .28 * u;
        c.beginPath();
        c.arc(x, y, r + (r * 1.6 + 3 * u) * easeOutCubic(p), 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    for (const { d, grow } of visible) {
      const [x, y] = toCanvas([d.x, d.y]);
      const r = Math.max(0, radius(d) * grow);
      if (r <= 0) continue;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = s.colors[d.status];
      c.fill();
      if (s.dotStroke) {
        c.strokeStyle = s.theme.dotStroke;
        c.lineWidth = Math.min(.16 * u, r * .25);
        c.stroke();
      }
      if (d === campus) {
        const unit = Math.min(u, scale * .005);
        const endY = y + r + 11 * unit;
        c.save();
        c.globalAlpha = clamp01(grow);
        c.strokeStyle = c.fillStyle = s.theme.ink;
        c.lineWidth = .16 * unit;
        c.beginPath();
        c.moveTo(x, y + r);
        c.lineTo(x, endY);
        c.lineTo(x + 3 * unit, endY);
        c.stroke();
        c.font = `700 ${3 * unit}px Eiffel, sans-serif`;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText('Apto Campus Lacchiarella', x + 4 * unit, endY);
        c.restore();
      }
    }
  }

  function drawText(c, s, t, tl) {
    const { u, text } = layout;
    if (!text) return;
    const th = s.theme;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const intro = clamp01(t / Math.max(.4, tl.revealEnd || s.duration * .06));

    if (s.title) {
      c.globalAlpha = easeOutCubic(intro);
      c.fillStyle = th.ink;
      const size = (text.mode === 'column' ? 3.9 : 6) * u;
      c.font = `700 ${size}px Eiffel, sans-serif`;
      wrapText(c, s.title, text.w).forEach((line, i) => c.fillText(line, text.x, text.y + size * (.9 + i * 1.08)));
      c.globalAlpha = 1;
    }

    let y = text.bottom;
    if (s.source) {
      c.globalAlpha = easeOutCubic(intro);
      c.fillStyle = th.muted;
      const size = 1.35 * u * (text.k || 1);
      c.font = `400 ${size}px Eiffel, sans-serif`;
      const lines = wrapText(c, 'Fonte: Politecnico di Milano, Osservatorio Data Center. Confini comunali ISTAT.', text.w);
      lines.reverse().forEach((line, i) => c.fillText(line, text.x, y - i * size * 1.3));
      y -= lines.length * size * 1.3 + 2.6 * u;
      c.globalAlpha = 1;
    }

    if (s.legend) {
      const legendX = text.legendX ?? text.x;
      const k = text.k || 1;
      const size = 2.7 * u * k;
      const row = 6.2 * u * k;
      const rows = STATUSES.length;
      const top = (text.legendBottom ?? y) - rows * row + row * .5;
      STATUSES.forEach(({ key, label }, i) => {
        const [a, b] = tl.phases[key];
        const active = t >= a - .25;
        const alpha = active ? 1 : .3;
        const ry = top + i * row;
        c.globalAlpha = alpha;
        c.fillStyle = s.colors[key];
        c.beginPath();
        c.arc(legendX + 1.3 * u * k, ry - size * .34, 1.3 * u * k, 0, Math.PI * 2);
        c.fill();
        const target = s.counts[key];
        const value = Math.round(target * easeOutCubic(clamp01((t - a) / Math.max(.1, b - a))));
        c.fillStyle = th.ink;
        c.font = `700 ${size * 1.35}px Eiffel, sans-serif`;
        c.fillText(String(value), legendX + 4 * u * k, ry);
        const numberWidth = c.measureText(String(target)).width;
        c.font = `400 ${size}px Eiffel, sans-serif`;
        c.fillStyle = active ? th.ink : th.muted;
        c.fillText(label, legendX + 5.5 * u * k + numberWidth, ry);
      });
      c.globalAlpha = 1;
    }
  }

  function render(c, s, t, { background = true } = {}) {
    const tl = timeline(s);
    c.clearRect(0, 0, s.width, s.height);
    if (background && s.theme.bg) {
      c.fillStyle = s.theme.bg;
      c.fillRect(0, 0, s.width, s.height);
    }
    drawMapLayer(c, s, t, tl);
    drawDots(c, s, t, tl);
    drawText(c, s, t, tl);
  }

  // Anteprima.
  function currentTime(s) { return Number(scrub.value) * s.duration; }

  function updateTimeLabel(s, t) {
    const fmt = v => v.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    $('time').value = `${fmt(t)} / ${fmt(s.duration)} s`;
  }

  function refresh() {
    const s = settings();
    if (canvas.width !== s.width || canvas.height !== s.height) {
      canvas.width = s.width;
      canvas.height = s.height;
    }
    $('frame').style.setProperty('--ratio', s.width / s.height);
    $('dimensions').textContent = `${s.width} × ${s.height} px · ${s.duration} s · ${s.fps} fps`;
    $('duration-value').value = s.duration + ' s';
    $('dot-scale-value').value = Math.round(s.dotScale * 100) + '%';
    layout = computeLayout(s);
    const t = currentTime(s);
    render(ctx, s, t);
    updateTimeLabel(s, t);
  }

  function stop() {
    playing = false;
    cancelAnimationFrame(animation);
    play.textContent = 'Riproduci';
  }

  function start() {
    const s = settings();
    if (Number(scrub.value) >= 1) scrub.value = 0;
    playing = true;
    play.textContent = 'Pausa';
    startedAt = performance.now() - currentTime(s) * 1000;
    const frame = now => {
      if (!playing) return;
      const st = settings();
      const t = Math.min(st.duration, (now - startedAt) / 1000);
      scrub.value = t / st.duration;
      render(ctx, st, t);
      updateTimeLabel(st, t);
      if (t < st.duration) animation = requestAnimationFrame(frame);
      else stop();
    };
    animation = requestAnimationFrame(frame);
  }

  function setBusy(value) {
    busy = value;
    for (const control of [play, ...exportButtons, ...controls, scrub]) control.disabled = value;
  }

  async function runExport(kind) {
    if (busy) return;
    stop();
    const s = settings();
    setBusy(true);
    const output = document.createElement('canvas');
    output.width = s.width;
    output.height = s.height;
    const out = output.getContext('2d', { willReadFrequently: true });
    const frames = Math.round(s.duration * s.fps) + 1;
    const name = `clouded-issue-infografica-milano-${s.width}x${s.height}`;
    const onProgress = (i, n) => { status.textContent = `Esportazione · ${i} / ${n}`; };
    try {
      if (kind === 'png') {
        render(out, s, currentTime(s), { background: s.background !== 'transparent' });
        saveStudioBlob(await studioEncodeCanvasPng(output), `${name}-${currentTime(s).toFixed(1)}s.png`);
        status.textContent = 'PNG esportato.';
      } else if (kind === 'mp4') {
        const opaque = s.theme.bg ? s : { ...s, theme: { ...s.theme, bg: STUDIO_BACKGROUNDS.white.hex } };
        status.textContent = await exportStudioMp4({
          width: s.width, height: s.height, fps: s.fps, frames, onProgress, name: `${name}-${s.fps}fps.mp4`,
          draw: i => { render(out, opaque, Math.min(s.duration, i / s.fps)); return output; }
        });
      } else {
        status.textContent = await exportStudioProRes({
          width: s.width, height: s.height, fps: s.fps, frames, alpha: true, onProgress,
          name: `${name}-${s.fps}fps-prores4444-alpha.mov`,
          draw: i => { render(out, s, Math.min(s.duration, i / s.fps), { background: false }); return output; }
        });
      }
    } catch (error) {
      console.warn('Esportazione:', error);
      status.textContent = 'Esportazione non riuscita: ' + (error.message || 'riprova con un formato più piccolo.');
    } finally {
      setBusy(false);
      refresh();
    }
  }

  async function initialize() {
    try {
      await Promise.all([
        document.fonts.load('400 40px Eiffel'),
        document.fonts.load('700 40px Eiffel')
      ]);
    } catch { /* si usa il font di riserva */ }
    for (const control of controls) {
      control.addEventListener('input', () => { if (!playing) refresh(); else layout = computeLayout(settings()); });
      control.addEventListener('change', () => { if (!playing) refresh(); else layout = computeLayout(settings()); });
    }
    scrub.addEventListener('input', () => { stop(); refresh(); });
    play.addEventListener('click', () => playing ? stop() : start());
    $('export-png').addEventListener('click', () => runExport('png'));
    $('export-mp4').addEventListener('click', () => runExport('mp4'));
    $('export-mov').addEventListener('click', () => runExport('mov'));
    refresh();
    status.textContent = `${dots.length} pallini nei ${municipalities.length} comuni della Città metropolitana.`;
  }

  initialize();
})();
