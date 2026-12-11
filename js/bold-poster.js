// Take "bold": poster massimalisti a griglia frattale costruiti con le microgeometrie del progetto.
// Ogni take è deterministica: stesso seme, formato e opzioni producono la stessa composizione.
const StudioBold = (() => {
  'use strict';

  const GEOMETRIES = STUDIO_MICRO_GEOMETRIES.map(geo => {
    const tones = [];
    const parts = geo.parts.map(part => {
      const color = part.fill ?? part.stroke;
      if (!tones.includes(color)) tones.push(color);
      return { ...part, color, tone: Math.min(1, tones.indexOf(color)), path: new Path2D(part.d) };
    });
    return { ...geo, parts, size: Math.max(geo.w, geo.h), shape: geo.parts.map(part => part.d).join('|') };
  });
  const GEOMETRY_INDEX = new Map(GEOMETRIES.map((geo, index) => [geo.id, index]));
  // Forme piene: tengono insieme i campi di colore come i quadrati del riferimento.
  const SOLID_IDS = ['emissione', 'calore', 'civili', 'fauna-e-flora'];
  // Forme riconoscibili, adatte a uscire fuori scala.
  const HERO_IDS = ['civili-incazzati', 'traliccio', 'edificio1', 'edificio2', 'edificio3', 'valore-immobiliare',
    'falda', 'civili-preoccupati', 'lavoro', 'rumore', 'brownfield'];

  const PALETTES = {
    fuoco:     { label: 'Fuoco', colors: ['#FF3019', '#FFA4E3', '#006EAB', '#E2FF18'], ground: '#FF3019', ink: '#E2FF18' },
    elettrico: { label: 'Elettrico', colors: ['#8416F4', '#E2FF18', '#FFA4E3', '#161616'], ground: '#8416F4', ink: '#E2FF18' },
    rete:      { label: 'Rete', colors: ['#527FF8', '#FAE035', '#FF5C40', '#006CA6'], ground: '#527FF8', ink: '#FAE035' },
    calore:    { label: 'Calore', colors: ['#FF5C40', '#9C226F', '#FFA4E3', '#FAE035'], ground: '#9C226F', ink: '#FAE035' },
    suolo:     { label: 'Suolo', colors: ['#61C37B', '#653D3F', '#FAE035', '#FF5C40'], ground: '#653D3F', ink: '#61C37B' },
    acqua:     { label: 'Acqua', colors: ['#26BFC2', '#006CA6', '#7A400F', '#E2FF18'], ground: '#006CA6', ink: '#E2FF18' },
    notte:     { label: 'Notte', colors: ['#161616', '#FF3019', '#E2FF18', '#527FF8'], ground: '#161616', ink: '#FF3019' },
    originali: { label: 'Colori originali', colors: ['#161616', '#F1F1F1', '#FF3019'], ground: '#161616', ink: '#F1F1F1', native: true }
  };

  const VARIANTS = {
    frattale: 'Griglia frattale',
    campi: 'Campi',
    gigante: 'Fuori scala',
    bande: 'Bande'
  };

  // Figure dei figli quando una cella si divide: true = geometria, false = campo pieno.
  const PATTERNS = {
    all: () => true,
    checker: (a, b) => (a + b) % 2 === 0,
    inverse: (a, b) => (a + b) % 2 === 1,
    plus: (a, b, d) => d % 2 ? a === (d - 1) / 2 || b === (d - 1) / 2 : a === b,
    x: (a, b, d) => a === b || a + b === d - 1,
    ring: (a, b, d) => d < 3 ? a !== b : a === 0 || b === 0 || a === d - 1 || b === d - 1,
    corners: (a, b, d) => (a === 0 || a === d - 1) && (b === 0 || b === d - 1)
  };
  const PATTERN_IDS = Object.keys(PATTERNS);

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

  function luminance(hex) {
    const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  }

  function contrast(a, b) {
    const [la, lb] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (la + .05) / (lb + .05);
  }
  const lerp = (a, b, t) => a + (b - a) * t;

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(a, b, c) {
    let h = (Math.imul(a | 0, 0x27D4EB2D) ^ Math.imul(b | 0, 0x165667B1) ^ Math.imul(c | 0, 0x9E3779B1)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x85EBCA6B);
    h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function noise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed);
    const c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }

  function fbm(x, y, seed) {
    const value = noise(x, y, seed) * .6 + noise(x * 2.1 + 5.2, y * 2.1, seed + 7) * .28
      + noise(x * 4.3, y * 4.3 + 1.7, seed + 13) * .12;
    return clamp((value - .5) * 2.1 + .5);
  }

  function resolve({ seed, variant, palette }) {
    const random = rng((seed ^ 0xB01D) >>> 0);
    const variantIds = Object.keys(VARIANTS);
    const paletteIds = Object.keys(PALETTES);
    const pickedVariant = variantIds[Math.floor(random() * variantIds.length)];
    const pickedPalette = paletteIds[Math.floor(random() * paletteIds.length)];
    return {
      variant: VARIANTS[variant] ? variant : pickedVariant,
      palette: PALETTES[palette] ? palette : pickedPalette
    };
  }

  function pickGeometries(random, native) {
    const pool = [...GEOMETRIES.keys()];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const count = 3 + Math.floor(random() * 3);
    const chosen = [];
    const shapes = new Set();
    for (const index of pool) {
      const geo = GEOMETRIES[index];
      if (!native && shapes.has(geo.shape)) continue;
      shapes.add(geo.shape);
      chosen.push(index);
      if (chosen.length === count) break;
    }
    if (!chosen.some(index => SOLID_IDS.includes(GEOMETRIES[index].id))) {
      chosen[chosen.length - 1] = GEOMETRY_INDEX.get(SOLID_IDS[Math.floor(random() * 2)]);
    }
    return chosen;
  }

  function generate(W, H, options) {
    const seed = options.seed >>> 0;
    const random = rng(seed);
    const { variant, palette: paletteId } = resolve(options);
    const palette = PALETTES[paletteId];
    const density = clamp(options.density ?? .6);
    const reserve = options.reserve ?? [];

    const colors = [...palette.colors];
    for (let i = colors.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [colors[i], colors[j]] = [colors[j], colors[i]];
    }
    const n = colors.length;
    // Per ogni campo, le figure prendono i colori più contrastati: la trama fine resta leggibile.
    const inks = colors.map(bg => {
      const others = colors.filter(color => color !== bg).sort((a, b) => contrast(b, bg) - contrast(a, bg));
      const swap = others.length > 2 && contrast(others[1], bg) > 2.4 && random() < .4;
      return swap ? [others[1], others[0]] : [others[0], others[1] ?? others[0]];
    });
    const geometries = pickGeometries(random, palette.native);
    const solids = geometries.filter(index => SOLID_IDS.includes(GEOMETRIES[index].id));
    const zoneGeometry = colors.map((_, k) => geometries[(k + Math.floor(random() * 3)) % geometries.length]);

    const short = Math.min(W, H);
    const across = Math.round(lerp(3.5, 7.5, density) + random() * 1.5);
    const base = short / across;
    const div = random() < .6 ? 3 : 2;
    const minCell = short * lerp(.027, .012, density);
    let maxDepth = 0;
    while (maxDepth < 3 && base / div ** (maxDepth + 1) >= minCell) maxDepth++;
    const cols = Math.ceil(W / base - 1e-6);
    const rows = Math.ceil(H / base - 1e-6);
    const ox = (W - cols * base) / 2;
    const oy = 0;

    const fill = [.78, .86, .92, 1][Math.floor(random() * 4)];
    const rotation = random() < .45 ? 'none' : random() < .7 ? 'quarter' : 'zone';
    const invertRate = random() * .22;
    const angle = random() * Math.PI * 2;
    const zoneAngle = angle + Math.PI * (.35 + random() * .5);
    const sweepAngle = random() * Math.PI * 2;
    const patternWeights = PATTERN_IDS.map(() => random() ** 2);
    patternWeights[0] += .8;
    const totalWeight = patternWeights.reduce((sum, value) => sum + value, 0);
    function patternFor(value) {
      let threshold = value * totalWeight;
      for (let i = 0; i < PATTERN_IDS.length; i++) {
        threshold -= patternWeights[i];
        if (threshold <= 0) return PATTERN_IDS[i];
      }
      return 'all';
    }

    const gradient = (u, v, a) => clamp(.5 + ((u - .5) * Math.cos(a) + (v - .5) * Math.sin(a)) * 1.15);
    const depthBias = (density - .5) * .45 + (variant === 'gigante' ? .2 : 0);
    function fieldDepth(u, v) {
      const value = gradient(u, v, angle) * .7 + (fbm(u * 2.3 * W / short, v * 2.3 * H / short, seed + 11) - .5) * 1.1
        + .15 + depthBias;
      return Math.floor(clamp(value) * (maxDepth + .999));
    }
    function fieldZone(u, v, jitter) {
      const value = gradient(u, v, zoneAngle) * .55 + (fbm(u * 1.7 * W / short + 3, v * 1.7 * H / short, seed + 29) - .5) * 1.5
        + .225 + jitter;
      return Math.min(n - 1, Math.floor(clamp(value) * n));
    }

    // Regioni a proprietà costanti per "campi" e "bande".
    function makeRegion() {
      return {
        depth: Math.floor(random() * (maxDepth + 1)),
        zone: Math.floor(random() * n),
        geometry: geometries[Math.floor(random() * geometries.length)],
        pattern: patternFor(random()),
        rotation: Math.floor(random() * 4)
      };
    }
    let regionAt = null;
    if (variant === 'campi') {
      const seeds = Array.from({ length: 4 + Math.floor(random() * 5) }, () => ({
        i: random() * cols, j: random() * rows, region: makeRegion()
      }));
      regionAt = (i, j) => {
        let best = seeds[0], bestDistance = Infinity;
        for (const entry of seeds) {
          const distance = Math.abs(i + .5 - entry.i) + Math.abs(j + .5 - entry.j) + hash(i, j, seed + 3) * .9;
          if (distance < bestDistance) { best = entry; bestDistance = distance; }
        }
        return best.region;
      };
    } else if (variant === 'bande') {
      const vertical = random() < .35;
      const span = vertical ? cols : rows;
      const bands = [];
      for (let index = 0; index < span;) {
        const size = 1 + Math.floor(random() * Math.min(3, Math.max(1, span / 3)));
        const region = makeRegion();
        for (let k = 0; k < size && index < span; k++) bands[index++] = region;
      }
      regionAt = (i, j) => bands[vertical ? i : j];
    }

    const reservePad = minCell * .5;
    const reserved = reserve.map(box => ({
      left: box.left - reservePad, top: box.top - reservePad,
      right: box.right + reservePad, bottom: box.bottom + reservePad
    }));
    function overlap(x, y, s) {
      let state = 0;
      for (const box of reserved) {
        if (x >= box.right || x + s <= box.left || y >= box.bottom || y + s <= box.top) continue;
        if (x >= box.left && x + s <= box.right && y >= box.top && y + s <= box.bottom) return 2;
        state = 1;
      }
      return state;
    }

    const cells = [];
    let id = 0;
    const sweep = (u, v) => clamp(.5 + ((u - .5) * Math.cos(sweepAngle) + (v - .5) * Math.sin(sweepAngle)) * .9);

    function push(x, y, s, level, props) {
      const u = (x + s / 2) / W, v = (y + s / 2) / H;
      const h = hash(id, seed, 77);
      cells.push({ id: id++, x, y, s, level, h, order: sweep(u, v) * .72 + level * .07 + h * .16, ...props });
    }

    function leaf(x, y, s, level, region, figure) {
      const u = (x + s / 2) / W, v = (y + s / 2) / H;
      const ix = Math.round(x / minCell * 2), iy = Math.round(y / minCell * 2);
      const zone = region ? region.zone : fieldZone(u, v, (hash(ix, iy, seed + 5) - .5) * .16);
      let bg = colors[zone];
      let [fg, fg2] = inks[zone];
      if (!figure) return push(x, y, s, level, { bg, fg, fg2, geo: -1, alt: -1, rot: 0 });
      const roll = hash(ix, iy, seed + 9);
      let geo = region ? region.geometry : zoneGeometry[zone];
      if (!region && roll < .28) geo = geometries[Math.floor(hash(ix, iy, seed + 15) * geometries.length)];
      if (level === maxDepth && solids.length && roll > .55) geo = solids[Math.floor(roll * 97) % solids.length];
      if (hash(ix, iy, seed + 21) < invertRate) [bg, fg] = [fg, bg];
      const alt = geometries[(geometries.indexOf(geo) + 1) % geometries.length];
      const rot = rotation === 'none' ? 0 : rotation === 'zone' ? (region ? region.rotation : zone % 4)
        : Math.floor(hash(ix, iy, seed + 33) * 4);
      push(x, y, s, level, { bg, fg, fg2, geo, alt, rot });
    }

    function node(x, y, s, level, region, figure, i, j) {
      if (x >= W || y >= H || x + s <= 0 || y + s <= 0) return;
      const hit = reserved.length ? overlap(x, y, s) : 0;
      if (hit === 2) return push(x, y, s, level, { bg: palette.ground, geo: -1, alt: -1, rot: 0, reserved: true });
      const canSplit = s / div >= minCell * .99;
      const u = (x + s / 2) / W, v = (y + s / 2) / H;
      const target = region ? region.depth : fieldDepth(u, v);
      if (hit === 1 && canSplit) {
        for (let b = 0; b < div; b++) for (let a = 0; a < div; a++) {
          node(x + a * s / div, y + b * s / div, s / div, level + 1, region, true, i, j);
        }
        return;
      }
      if (hit === 1) return push(x, y, s, level, { bg: palette.ground, geo: -1, alt: -1, rot: 0, reserved: true });
      if (!figure || level >= target || !canSplit) return leaf(x, y, s, level, region, figure);
      const pattern = PATTERNS[region && level === 0 ? region.pattern
        : patternFor(hash(Math.round(x), Math.round(y), seed + 41 + level))];
      for (let b = 0; b < div; b++) for (let a = 0; a < div; a++) {
        node(x + a * s / div, y + b * s / div, s / div, level + 1, region, pattern(a, b, div), i, j);
      }
    }

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const region = regionAt?.(i, j);
        node(ox + i * base, oy + j * base, base, 0, region, true, i, j);
      }
    }

    // Fuori scala: poche geometrie enormi sopra la trama, tagliate dai bordi.
    const giants = [];
    if (variant === 'gigante') {
      const heroes = HERO_IDS.map(key => GEOMETRY_INDEX.get(key));
      const count = 1 + Math.floor(random() * 3);
      for (let g = 0; g < count; g++) {
        // Le geometrie fuori scala non coprono logo e testi: si cerca un posto libero, altrimenti si rinuncia.
        let span = 0, s = 0, i = 0, j = 0;
        for (let attempt = 0; attempt < 24; attempt++) {
          const tryspan = Math.max(2, Math.round(lerp(2, Math.min(cols, rows) * .8, random()) * (1 - attempt / 30)));
          const ti = Math.floor(random() * (cols - tryspan + 2)) - 1;
          const tj = Math.floor(random() * (rows - tryspan + 2)) - (g === 0 ? 0 : 1);
          if (overlap(ox + ti * base, oy + tj * base, tryspan * base)) continue;
          [span, i, j] = [tryspan, ti, tj];
          s = span * base;
          break;
        }
        if (!span) continue;
        const k = Math.floor(random() * n);
        giants.push({
          id: id++, x: ox + i * base, y: oy + j * base, s, level: -1, h: random(),
          order: .55 + g * .08, bg: colors[k],
          fg: inks[k][0], fg2: inks[k][1],
          geo: heroes[Math.floor(random() * heroes.length)], alt: -1, rot: Math.floor(random() * 4), giant: true
        });
      }
    }

    const all = [...cells, ...giants];
    const maxOrder = Math.max(...all.map(cell => cell.order), 1e-6);
    for (const cell of all) cell.order /= maxOrder;

    return {
      W, H, seed, variant, palette: paletteId, native: Boolean(palette.native),
      label: `${VARIANTS[variant]} · ${palette.label}`, ink: palette.ink, ground: palette.ground,
      fill, cells: all, count: all.filter(cell => cell.geo >= 0).length
    };
  }

  function easeOutCubic(t) {
    return 1 - (1 - t) ** 3;
  }

  function easeOutBack(t) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  }

  // Scala di blocco e geometria per un fotogramma, più l'eventuale scambio del movimento continuo.
  function cellFrame(cell, comp, { progress = 1, time = 0, motion = false, style = 'simulator' }) {
    const t = clamp((progress - cell.order * .62) / .38);
    let block, figure;
    if (t >= 1) {
      block = figure = 1;
    } else if (t <= 0) {
      block = figure = 0;
    } else if (style === 'plotter-glitch') {
      block = figure = hash(cell.id, Math.floor(progress * 48), comp.seed) < t ? 1 : 0;
    } else if (style === 'pop-scale') {
      block = easeOutCubic(clamp(t * 1.8));
      figure = Math.max(0, easeOutBack(clamp(t * 1.6 - .5)));
    } else {
      block = easeOutCubic(clamp(t * 2));
      figure = easeOutCubic(clamp(t * 1.5 - .4));
    }
    const swap = motion && !cell.giant && cell.geo >= 0
      && hash(cell.id, Math.floor(time * 2 + cell.h * 7), comp.seed + 1) < .08;
    return { block, figure, swap };
  }

  function geometryTransform(cell, comp, figure) {
    const geo = GEOMETRIES[cell.geo];
    const size = cell.s * (cell.giant ? 1 : comp.fill) * figure;
    return { geo, k: size / geo.size, cx: cell.x + cell.s / 2, cy: cell.y + cell.s / 2 };
  }

  function partColor(part, comp, fg, fg2) {
    return comp.native ? part.color : part.tone ? fg2 : fg;
  }

  function draw(ctx, comp, frame = {}) {
    // Mezzo pixel di sovrapposizione evita le giunture tra campi dello stesso colore.
    const seam = .35;
    for (const cell of comp.cells) {
      const { block, figure, swap } = cellFrame(cell, comp, frame);
      if (block <= 0) continue;
      const bg = swap ? cell.fg : cell.bg;
      const fg = swap ? cell.bg : cell.fg;
      if (bg) {
        const s = cell.s * block;
        const pad = block >= 1 && !cell.giant ? seam : 0;
        ctx.fillStyle = bg;
        ctx.fillRect(cell.x + (cell.s - s) / 2 - pad, cell.y + (cell.s - s) / 2 - pad, s + pad * 2, s + pad * 2);
      }
      const index = swap && cell.alt >= 0 ? cell.alt : cell.geo;
      if (index < 0 || figure <= 0) continue;
      const { geo, k, cx, cy } = geometryTransform({ ...cell, geo: index }, comp, figure);
      ctx.save();
      ctx.translate(cx, cy);
      if (cell.rot) ctx.rotate(cell.rot * Math.PI / 2);
      ctx.scale(k, k);
      ctx.translate(-geo.w / 2, -geo.h / 2);
      for (const part of geo.parts) {
        const color = partColor(part, comp, fg, cell.fg2);
        if (part.fill) {
          ctx.fillStyle = color;
          ctx.fill(part.path);
        }
        if (part.stroke) {
          ctx.strokeStyle = color;
          ctx.lineWidth = part.width;
          ctx.stroke(part.path);
        }
      }
      ctx.restore();
    }
  }

  function svg(comp, frame = {}) {
    const r = value => Number(value.toFixed(2));
    const blocks = new Map();
    const figures = [];
    const giants = [];
    for (const cell of comp.cells) {
      const { block, figure, swap } = cellFrame(cell, comp, frame);
      if (block <= 0) continue;
      const bg = swap ? cell.fg : cell.bg;
      const fg = swap ? cell.bg : cell.fg;
      const target = cell.giant ? giants : figures;
      if (bg) {
        const s = cell.s * block;
        const x = cell.x + (cell.s - s) / 2, y = cell.y + (cell.s - s) / 2;
        if (cell.giant) {
          giants.push(`    <rect x="${r(x)}" y="${r(y)}" width="${r(s)}" height="${r(s)}" fill="${bg}"/>`);
        } else {
          const list = blocks.get(bg) ?? [];
          list.push(`M${r(x)} ${r(y)}h${r(s)}v${r(s)}h${r(-s)}Z`);
          blocks.set(bg, list);
        }
      }
      const index = swap && cell.alt >= 0 ? cell.alt : cell.geo;
      if (index < 0 || figure <= 0) continue;
      const { geo, k, cx, cy } = geometryTransform({ ...cell, geo: index }, comp, figure);
      const rotate = cell.rot ? ` rotate(${cell.rot * 90})` : '';
      const paths = geo.parts.map(part => {
        const color = partColor(part, comp, fg, cell.fg2);
        return part.fill ? `<path d="${part.d}" fill="${color}"/>`
          : `<path d="${part.d}" fill="none" stroke="${color}" stroke-width="${part.width}"/>`;
      }).join('');
      target.push(`    <g data-name="${geo.name}" transform="translate(${r(cx)} ${r(cy)})${rotate} scale(${k.toFixed(5)}) translate(${-geo.w / 2} ${-geo.h / 2})">${paths}</g>`);
    }
    const parts = [`  <g id="bold-campi" data-name="Campi">`];
    for (const [color, list] of blocks) parts.push(`    <path fill="${color}" d="${list.join('')}"/>`);
    parts.push('  </g>', `  <g id="bold-microgeometrie" data-name="Microgeometrie">`, ...figures, '  </g>');
    if (giants.length) parts.push(`  <g id="bold-fuori-scala" data-name="Fuori scala">`, ...giants, '  </g>');
    return parts.join('\n');
  }

  return { PALETTES, VARIANTS, GEOMETRIES, resolve, generate, draw, svg };
})();
