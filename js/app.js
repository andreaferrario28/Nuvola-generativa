    (function () {
      'use strict';

      /* ======================================================================
         1. DEFINITIONS: EFFECTS, CATEGORIES, SPATIAL LOGICS, FORMATS
         ====================================================================== */

      const SPATIAL_LOGICS = [
        { id: 'urban-blocks',    label: 'Isolati Urbani (Barre)' },
        { id: 'modular-grid',    label: 'Griglia Modulare' },
        { id: 'flow-paths',      label: 'Traiettorie / Flussi' },
        { id: 'tessellation',    label: 'Tassellatura Ortogonale' },
        { id: 'organic-scatter', label: 'Dispersione Periferica' },
        { id: 'dense-patch',     label: 'Macchia Compatta' },
        { id: 'network-lines',   label: 'Rete & Vettori (+)' },
        { id: 'tension-arcs',    label: 'Archi di Tensione' },
        { id: 'accumulation',    label: 'Accumulo Progressivo' },
        { id: 'plume',           label: 'Pennacchio Sottovento' },
        { id: 'heat-island',     label: 'Isola di Calore (Halftone)' },
        { id: 'isophones',       label: 'Isofone / Bande Onda' }
      ];

      const CATEGORIES = [
        { id: 'economia', label: '01 / Economia' },
        { id: 'ambiente', label: '02 / Ambiente' },
        { id: 'energia',  label: '03 / Energia e Servizi' },
        { id: 'salute',   label: '04 / Salute e Vivibilità' }
      ];

      const EFFECTS_CONFIG = [
        // ECONOMIA
        {
          id: 'valore-immobiliare',
          name: 'Valore immobiliare',
          category: 'economia',
          color: STUDIO_EFFECT_COLORS.property,
          shape: 'property-diamond',
          defaultLogic: 'property-grid',
          fixedLogic: true,
          active: true,
          intensity: 62,
          iconSvg: '<path d="M8 1.5 14.5 8 8 14.5 1.5 8Z" fill="none" stroke="currentColor" stroke-width="1.5"/>'
        },
        {
          id: 'posti-di-lavoro',
          name: 'Posti di lavoro',
          category: 'economia',
          color: STUDIO_EFFECT_COLORS.jobs,
          shape: 'job-circle',
          defaultLogic: 'cluster-scatter',
          fixedLogic: true,
          maxDots: 81,
          active: false,
          intensity: 55,
          iconSvg: '<circle cx="8" cy="8" r="5" fill="#fff" stroke="currentColor" stroke-width="2.6"/>'
        },

        {
          id: 'comunita',
          name: 'Movimento della comunità',
          category: 'economia',
          color: STUDIO_EFFECT_COLORS.community,
          shape: 'community-dot',
          defaultLogic: 'community-scatter',
          fixedLogic: true,
          active: false,
          intensity: 95,
          iconSvg: '<circle cx="4" cy="8" r="2.6" fill="currentColor"/><path d="M11 3L12.2 6.4L16 7L13.1 9.2L13.8 13L11 10.8L8.2 13L8.9 9.2L6 7L9.8 6.4Z" fill="currentColor"/>'
        },

        // AMBIENTE
        {
          id: 'consumo-suolo',
          name: 'Consumo di suolo',
          category: 'ambiente',
          shape: 'field-grid',
          defaultLogic: 'field-parcels',
          fixedLogic: true,
          color: STUDIO_EFFECT_COLORS.soil,
          brownfield: 0,
          fieldSpacing: 25,
          fieldGrouping: 'single',
          active: false,
          intensity: 60,
          iconSvg: '<path d="M2 2H14V14H2Z M2 8H14 M8 2V14" fill="none" stroke="currentColor" stroke-width="1.2"/>'
        },
        {
          id: 'flora-fauna',
          name: 'Flora e fauna',
          category: 'ambiente',
          color: STUDIO_EFFECT_COLORS.flora,
          shape: 'flora-dot',
          defaultLogic: 'flora-scatter',
          maxDots: 155,
          active: false,
          intensity: 55,
          iconSvg: '<circle cx="8" cy="8" r="4.8" fill="currentColor"/>'
        },
        {
          id: 'falda',
          name: 'Falda',
          category: 'ambiente',
          color: STUDIO_EFFECT_COLORS.water,
          contamination: 50,
          rivers: 2,
          riverWidth: 50,
          meander: 50,
          courseSeed: 0,
          shape: 'aquifer-ribbon',
          defaultLogic: 'water-traces',
          fixedLogic: true,
          active: false,
          iconSvg: '<rect x="1" y="4.5" width="12" height="2" fill="currentColor"/><rect x="3" y="8" width="12" height="2" fill="' + STUDIO_EFFECT_COLORS.contaminatedWater + '"/>'
        },

        // ENERGIA E SERVIZI
        {
          id: 'tralicci',
          name: 'Tralicci',
          category: 'energia',
          color: STUDIO_EFFECT_COLORS.pylons,
          shape: 'pylon',
          defaultLogic: 'branching-pylons',
          fixedLogic: true,
          active: true,
          intensity: 68
        },
        {
          id: 'pressione-rete',
          name: 'Case e bollette',
          category: 'energia',
          color: STUDIO_EFFECT_COLORS.houses,
          shape: 'house-outline',
          defaultLogic: 'settlements',
          fixedLogic: true,
          active: true,
          intensity: 60,
          iconSvg: '<path d="M2 3h6v2h6v7h-4v2H2z" fill="none" stroke="currentColor" stroke-width="1.5"/>'
        },
        // SALUTE E VIVIBILITÀ
        {
          id: 'emissioni',
          name: 'Emissioni',
          category: 'salute',
          color: STUDIO_EFFECT_COLORS.emissions,
          shape: 'square',
          defaultLogic: 'emission-scatter',
          fixedLogic: true,
          active: true,
          intensity: 72,
          iconSvg: '<rect x="2.5" y="2.5" width="11" height="11" fill="currentColor"/>'
        },
        {
          id: 'calore',
          name: 'Calore',
          category: 'salute',
          color: STUDIO_EFFECT_COLORS.heat,
          shape: 'halftone',
          defaultLogic: 'heat-island',
          fixedLogic: true,
          mergeDots: false,
          active: true,
          intensity: 76,
          iconSvg: '<circle cx="4.5" cy="4.5" r="2.5" fill="currentColor"/><circle cx="11.5" cy="4.5" r="2.5" fill="currentColor"/><circle cx="4.5" cy="11.5" r="2.5" fill="currentColor"/><circle cx="11.5" cy="11.5" r="2.5" fill="currentColor"/>'
        },
        {
          id: 'rumore',
          name: 'Rumore',
          category: 'salute',
          color: STUDIO_EFFECT_COLORS.noise,
          defaultLogic: 'diagonal-bands',
          fixedLogic: true,
          waves: 'none',
          active: false,
          intensity: 62,
          iconSvg: '<path d="M1 8L11 2M2 12L14 5M5 14L15 8" stroke="currentColor"/><path d="M4 11L10 7M8 13L15 8.8" stroke="currentColor" stroke-width="2.4"/>'
        }
      ];

      // Motivi vettoriali nello spazio locale del modulo, condivisi da Canvas e SVG.
      const HOUSE_FOOTPRINTS = [
        'M-.5 -.45H-.04V-.24H.5V.31H.16V.46H-.5Z',
        'M-.48 -.43H.18V-.16H.47V.44H-.48Z',
        'M-.46 -.37H.46V.36H-.46Z',
        'M-.5 -.48H.5V.43H.11V.07H-.11V.43H-.5Z',
        'M-.51 -.27L-.17 -.27V-.47H.34V-.12H.49V.45H-.51Z',
        'M-.46 -.25L-.08 -.48L.45 -.30V.42H-.46Z'
      ].map(d => [{ d, path: new Path2D(d) }]);

      function diamondPath(x, y, radius) {
        return `M${x - radius} ${y} L${x} ${y - radius} ${x + radius} ${y} ${x} ${y + radius}Z`;
      }

      // Moduli del simulatore, applicati alle posizioni generate dallo studio.
      const PYLON_MOTIF = [
        { d: [[-.17, -.17], [.17, .17], [-.17, .17], [.17, -.17]]
          .map(([x, y]) => diamondPath(x, y, .33)).join(' '), fill: STUDIO_EFFECT_COLORS.pylons },
        { d: diamondPath(0, 0, .28), fill: STUDIO_EFFECT_COLORS.pylonCenter }
      ];
      const VECTOR_MOTIFS = {
        pylon: PYLON_MOTIF,
        'property-diamond': [{ d: diamondPath(0, 0, .44) }]
      };
      for (const motif of Object.values(VECTOR_MOTIFS)) {
        for (const stroke of motif) stroke.path = new Path2D(stroke.d);
      }

      function getVectorMotif(item) {
        if (item.house !== undefined) return HOUSE_FOOTPRINTS[item.house];
        return VECTOR_MOTIFS[item.shape];
      }

      function getMotifStrokeWidth(item, part) {
        return item.shape === 'house-outline' ? 0.12 : item.motifStroke ?? part.strokeWidth;
      }

      function getPylonDash(line) {
        return [line.strokeWidth * .78, line.strokeWidth * .54];
      }

      const FORMATS = {
        a4:     { width: 900,  height: 1200, label: '900 × 1200 px (3:4)' },
        poster: { width: 1000, height: 1400, label: '50 × 70 cm (5:7)', printSize: [50, 70] },
        square: { width: 1080, height: 1080, label: '1080 × 1080 px (1:1)' },
        post:   { width: 1080, height: 1350, label: '1080 × 1350 px (4:5)' },
        story:  { width: 720,  height: 1280, label: '720 × 1280 px (9:16)' },
        banner: { width: 1920, height: 1080, label: '1920 × 1080 px (16:9)' },
        custom: { width: 1200, height: 1200, label: '1200 × 1200 px' }
      };

      const TEXT_FONTS = {
        'Regular': 'Regular',
        'Italic': 'Italic',
        'Light': 'Light',
        'LightItalic': 'Light Italic',
        'Medium': 'Medium',
        'MediumItalic': 'Medium Italic',
        'Bold': 'Bold',
        'BoldItalic': 'Bold Italic',
        'Level-02': 'Level −02',
        'Level-01': 'Level −01',
        'Level01': 'Level 01',
        'Level02': 'Level 02',
        'Level03': 'Level 03',
        'LevelAir': 'Level Air'
      };
      const LOGO_PATHS = CLOUD_EDITION_LOGO.paths.map(path => new Path2D(path));
      const HALFTONE_RADIUS_RATIO = 0.52;
      const JOB_STROKE_RATIO = 0.28;
      const JOB_RADIUS_RATIO = (1 - JOB_STROKE_RATIO) / 2;
      const FLORA_RADIUS_RATIO = 0.49;

      /* ======================================================================
         2. APPLICATION STATE
         ====================================================================== */

      const MAX_CATEGORY_SCALE = 5;
      const RENDER_ORDER_IDS = [
        'calore', 'consumo-suolo', 'falda', 'rumore', 'emissioni', 'valore-immobiliare',
        'posti-di-lavoro', 'flora-fauna', 'pressione-rete', 'tralicci', 'comunita'
      ];

      const state = {
        variation: Math.floor(Math.random() * 0x100000000),
        format: 'a4',
        background: 'paper',
        aquiferLevels: new Map(),
        categoryScales: Object.fromEntries(CATEGORIES.map(({ id }) => [id, 1])),
        grid: { visible: false, columns: 5, rows: 5, gap: 1.25, margin: 3 },
        typography: {
          enabled: true,
          color: CLOUD_EDITION_LOGO.color,
          position: 'bottom-left',
          blocks: [{ text: 'EDIZIONE 0', font: 'Regular', size: 14,
            column: 1, row: 5, vertical: 'bottom', align: 'left' }]
        },
        effects: EFFECTS_CONFIG.map(e => ({
          ...e, logic: e.defaultLogic
        })),
        layers: new Map(),
        move: { enabled: false, positions: new Map() },
        // Take bold: poster massimalista con le microgeometrie, alternativo agli effetti.
        bold: { enabled: false, seed: 0, variant: 'auto', palette: 'auto', density: 60, reserve: true, ink: true },
        // Motion engine
        anim: {
          mode: 'effects-preview',     // 'effects-preview' | 'static' | 'in' | 'out' | 'loop' | 'continuous' | 'continuous-paused'
          style: 'simulator',
          motionTime: 0,
          previewTime: 0,
          speed: 1.0,
          progress: 1.0,      // 0..1
          phase: 'hold',      // for loop: 'in' | 'hold' | 'out' | 'pause'
          phaseTimer: 0,
          lastTime: 0,
          isRecording: false
        }
      };

      /* ======================================================================
         3. DETERMINISTIC PRNG & 2D VALUE NOISE
         ====================================================================== */

      function createRNG(seed) {
        let a = seed >>> 0;
        return function () {
          a |= 0;
          a = (a + 0x6D2B79F5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      // Smooth deterministic 2D noise for organic zones & plumes
      function hash2D(ix, iy, seed) {
        let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
        n = (n ^ (n >>> 13)) >>> 0;
        n = Math.imul(n, 1274126177) >>> 0;
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
      }

      function noise2D(x, y, seed) {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const a = hash2D(ix, iy, seed);
        const b = hash2D(ix + 1, iy, seed);
        const c = hash2D(ix, iy + 1, seed);
        const d = hash2D(ix + 1, iy + 1, seed);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
      }

      function fbm2D(x, y, seed) {
        return noise2D(x, y, seed) * 0.65 + noise2D(x * 2.1, y * 2.1, seed + 17) * 0.35;
      }

      /* ======================================================================
         4. COMPOSITION HELPERS
         ====================================================================== */

      function getFreeAnchor(effectIndex) {
        // Gli strati partono da zone diverse e conservano la posizione durante le modifiche.
        const offset = Math.floor(hash2D(12, 91, state.variation) * 12);
        const zone = (effectIndex * 5 + offset) % 12;
        return {
          x: (zone % 3 + 0.10 + hash2D(effectIndex, 53, state.variation) * 0.80) / 3,
          y: (Math.floor(zone / 3) + 0.10 + hash2D(effectIndex, 79, state.variation) * 0.80) / 4
        };
      }

      function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
      }

      function effectLevel(intensity) {
        return clamp(intensity / 200, 0, 1) * 3;
      }

      function scenarioValue(stops, level) {
        const lower = Math.min(2, Math.floor(level));
        return stops[lower] + (stops[lower + 1] - stops[lower]) * (level - lower);
      }

      function settlementAreas(W, H, properties, seed = state.variation) {
        const cellW = W * .30, cellH = H * .30, span = Math.min(W, H);
        const swap = hash2D(0, 71, state.variation) > .5 ? 1 : 0;
        const areas = [];
        for (let index = 0; index < 9; index++) {
          const col = index % 3, row = Math.floor(index / 3);
          // Assegna ogni zona a un solo effetto, mantenendo lo stesso profilo per entrambe le famiglie.
          if (((col + row + swap) % 2 === 1) !== properties) continue;
          const angle = (hash2D(index, 4, seed) - .5) * 1.25;
          areas.push({
            x: W * .05 + cellW * (col + .5 + (hash2D(index, 1, seed) - .5) * .10),
            y: H * .05 + cellH * (row + .5 + (hash2D(index, 2, seed) - .5) * .10),
            hw: cellW * .40, hh: cellH * .40,
            rx: Math.min(cellW * .31, span * .15) * (.8 + .25 * hash2D(index, 3, seed)),
            ry: Math.min(cellH * .31, span * .15) * (.8 + .25 * hash2D(index, 5, seed)),
            angle, cos: Math.cos(angle), sin: Math.sin(angle),
            bend: (hash2D(index, 6, seed) - .5) * .84,
            phase: hash2D(index, 7, seed) * Math.PI * 2,
            rank: hash2D(index, 8, seed)
          });
        }
        return areas.sort((a, b) => a.rank - b.rank);
      }

      function settlementDistance(area, x, y, padding) {
        const dx = x - area.x, dy = y - area.y;
        if (Math.abs(dx) + padding > area.hw || Math.abs(dy) + padding > area.hh) return Infinity;
        const u = (dx * area.cos - dy * area.sin) / area.rx;
        const v = (dx * area.sin + dy * area.cos) / area.ry;
        const theta = Math.atan2(v, u);
        const edge = .94 + Math.sin(theta * 3 + area.phase) * .24 + Math.cos(theta * 5 - area.phase) * .14;
        return Math.hypot(u * .82, (v - area.bend * u * u) * 1.52) / edge;
      }

      function makePropertyGrid(effect, W, H, step, seed) {
        const items = [];
        const level = effectLevel(effect.intensity);
        const radius = scenarioValue([0.13, 0.25, 0.50, 0.50], level);
        const opacity = scenarioValue([1, 0.90, 0.78, 0.66], level);
        const color = effect.color;
        const areas = settlementAreas(W, H, true, effect.level > 1 ? seed : undefined).slice(0, level < 1 ? 3 : 4);
        const originX = effect.level > 1 ? hash2D(0, 53, seed) * step : 0;
        const originY = effect.level > 1 ? hash2D(0, 79, seed) * step : 0;

        function addPass(offset, diamondRadius, passOpacity) {
          const size = step * diamondRadius / .44;
          const padding = step * (diamondRadius + .058);
          for (const [index, area] of areas.entries()) {
            const extent = Math.max(area.rx, area.ry) * 1.6;
            for (let y = Math.ceil((area.y - extent - originY) / step) * step + originY; y <= area.y + extent; y += step) {
              for (let col = Math.ceil((area.x - extent - originX) / step); (col + offset) * step + originX <= area.x + extent; col++) {
                const x = (col + offset) * step + originX;
                const distance = settlementDistance(area, x, y, padding);
                if (distance > 1) continue;
                items.push({ shape: effect.shape, x, y, size, w: size, h: size, color,
                  opacity: passOpacity, motifStroke: step * .058 / size, order: (index + distance) / areas.length });
              }
            }
          }
        }

        addPass(0, radius, opacity);
        if (level > 2) addPass(.5, .5, opacity * (level - 2));
        return items;
      }

      function fieldCrosses(points, w, h, pitch, rot, stroke) {
        const cells = new Set();
        for (let row = Math.ceil(-h / (2 * pitch)); row * pitch <= h / 2; row++) {
          const y = row * pitch / h;
          for (let col = Math.ceil(-w / (2 * pitch)); col * pitch <= w / 2; col++) {
            const x = col * pitch / w;
            let inside = false;
            for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
              const [ax, ay] = points[j], [bx, by] = points[i];
              if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
            }
            if (inside) cells.add(`${col},${row}`);
          }
        }

        // I crocini adiacenti si toccano. Sul perimetro i bracci restano interi e separati.
        const round = value => Number(value.toFixed(3));
        const arm = (col, row) => pitch * (cells.has(`${col},${row}`) ? .501 : .37);
        const c = Math.cos(rot), s = Math.sin(rot);
        const padX = Math.abs(s) * stroke / 2, padY = Math.abs(c) * stroke / 2;
        const bounds = { x: { min: Infinity, max: -Infinity }, y: { min: Infinity, max: -Infinity } };
        const footprint = [];
        function segment(x1, y1, x2, y2, px, py) {
          const ax = x1 * c - y1 * s, bx = x2 * c - y2 * s;
          const ay = x1 * s + y1 * c, by = x2 * s + y2 * c;
          return {
            x: { min: Math.min(ax, bx) - px, max: Math.max(ax, bx) + px },
            y: { min: Math.min(ay, by) - py, max: Math.max(ay, by) + py }
          };
        }
        const grid = [...cells].map(cell => {
          const [col, row] = cell.split(',').map(Number);
          const cx = col * pitch, cy = row * pitch;
          const west = arm(col - 1, row), east = arm(col + 1, row);
          const north = arm(col, row - 1), south = arm(col, row + 1);
          const left = round(cx - west), right = round(cx + east);
          const top = round(cy - north), bottom = round(cy + south);
          const x = round(cx), y = round(cy);
          const horizontal = segment(left, y, right, y, padX, padY);
          const vertical = segment(x, top, x, bottom, padY, padX);
          const cross = {};
          for (const axis of ['x', 'y']) {
            cross[axis] = {
              min: Math.min(horizontal[axis].min, vertical[axis].min),
              max: Math.max(horizontal[axis].max, vertical[axis].max)
            };
            bounds[axis].min = Math.min(bounds[axis].min, cross[axis].min);
            bounds[axis].max = Math.max(bounds[axis].max, cross[axis].max);
          }
          // Sul bordo i due tratti lasciano liberi gli angoli del crocino.
          if (Math.min(west, east, north, south) < pitch / 2) footprint.push(horizontal, vertical);
          else footprint.push(cross);
          return `M${left} ${y}H${right}M${x} ${top}V${bottom}`;
        }).join('');
        return { grid, bounds, footprint };
      }

      function splitFieldGroups(fields, groupCount) {
        if (groupCount <= 1) return [fields];
        const xs = fields.map(field => field.x);
        const ys = fields.map(field => field.y);
        const axis = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys) ? 'x' : 'y';
        const ordered = [...fields].sort((a, b) => a[axis] - b[axis]);
        const leftCount = Math.floor(groupCount / 2);
        const split = Math.round(fields.length * leftCount / groupCount);
        return [
          ...splitFieldGroups(ordered.slice(0, split), leftCount),
          ...splitFieldGroups(ordered.slice(split), groupCount - leftCount)
        ];
      }

      function compactFieldParcels(fields, W, H, spacing, unit, grouping) {
        const innerGap = unit * (.00045 + .03355 * spacing ** 1.5);
        const groupGap = unit * .034;
        const strength = 1 - spacing;
        const groups = grouping === 'multiple' ? splitFieldGroups(fields, Math.round(fields.length / 3.5)) : [fields];
        const targets = new Map();
        const footprints = new Map(fields.map(field => {
          const crosses = field.field.footprint;
          return [field, {
            x: [...crosses].sort((a, b) => a.x.min - b.x.min),
            y: [...crosses].sort((a, b) => a.y.min - b.y.min)
          }];
        }));
        const ordered = groups.flatMap(group => {
          const center = groups.length === 1 ? { x: W / 2, y: H / 2 }
            : {
              x: group.reduce((sum, field) => sum + field.x, 0) / group.length,
              y: group.reduce((sum, field) => sum + field.y, 0) / group.length
            };
          for (const field of group) targets.set(field, center);
          return [...group].sort((a, b) =>
            Math.hypot(a.x - center.x, a.y - center.y) - Math.hypot(b.x - center.x, b.y - center.y));
        });
        // Controlla l'ingombro dei singoli crocini per lasciare libere le rientranze.
        function limitTravel(field, other, axis, across, direction, travel) {
          const along = direction * (other[axis] - field[axis]);
          const offset = other[across] - field[across];
          const leading = direction > 0 ? 'max' : 'min';
          const trailing = direction > 0 ? 'min' : 'max';
          const fixed = footprints.get(other)[across];
          for (const cross of footprints.get(field)[across]) {
            const start = cross[across].min - innerGap;
            const end = cross[across].max + innerGap;
            const front = direction * cross[axis][leading];
            for (const obstacle of fixed) {
              if (obstacle[across].min + offset >= end) break;
              if (obstacle[across].max + offset <= start) continue;
              const distance = along + direction * obstacle[axis][trailing] - front;
              if (distance >= 0) travel = Math.min(travel, Math.max(0, distance - innerGap));
            }
            if (travel === 0) break;
          }
          return travel;
        }

        function slide(field, axis, across, center, extent, maxTravel) {
          const bounds = field.field.bounds;
          const min = field[axis] + bounds[axis].min;
          const max = field[axis] + bounds[axis].max;
          const middle = (min + max) / 2;
          const direction = Math.sign(center - middle);
          let travel = Math.min(Math.abs(center - middle), direction > 0 ? extent - max : min, maxTravel);
          if (travel <= 0) return 0;
          for (const other of ordered) {
            if (other === field) continue;
            const sameGroup = targets.get(field) === targets.get(other);
            const gap = sameGroup ? innerGap : groupGap;
            const edge = other.field.bounds;
            if (field[across] + bounds[across].max + gap <= other[across] + edge[across].min ||
                other[across] + edge[across].max + gap <= field[across] + bounds[across].min) continue;
            const otherMin = other[axis] + edge[axis].min;
            const otherMax = other[axis] + edge[axis].max;
            if (sameGroup) {
              const beyondTravel = direction > 0 ? otherMin >= max + travel + gap : otherMax <= min - travel - gap;
              const behind = direction > 0 ? otherMax <= min : otherMin >= max;
              if (!beyondTravel && !behind) travel = limitTravel(field, other, axis, across, direction, travel);
              continue;
            }
            if (direction > 0 && otherMin >= max) {
              travel = Math.min(travel, otherMin - max - gap);
            } else if (direction < 0 && otherMax <= min) {
              travel = Math.min(travel, min - otherMax - gap);
            }
          }
          const movement = Math.max(0, travel) * strength;
          field[axis] += direction * movement;
          return movement;
        }
        const diagonal = Math.hypot(W, H);
        const step = groups.length === 1 ? Math.max(unit * .075, diagonal / 32)
          : Math.max(unit * .035, diagonal / 55);
        const reach = groups.length === 1 ? diagonal / 2 : Math.max(0, ...fields.map(field => {
          const center = targets.get(field);
          return Math.hypot(center.x - field.x, center.y - field.y);
        }));
        const passes = Math.ceil(reach / step) + 6;
        for (let pass = 0; pass < passes; pass++) {
          let moved = 0;
          for (const field of ordered) {
            const { x, y } = targets.get(field);
            // Alterna gli assi per avvicinare i campi al centro di ogni gruppo senza allinearli.
            const { bounds } = field.field;
            const dx = Math.abs(x - field.x - (bounds.x.min + bounds.x.max) / 2);
            const dy = Math.abs(y - field.y - (bounds.y.min + bounds.y.max) / 2);
            const fraction = Math.min(1, step / Math.hypot(dx, dy));
            if (pass % 2 === 0) {
              moved += slide(field, 'x', 'y', x, W, dx * fraction);
              moved += slide(field, 'y', 'x', y, H, dy * fraction);
            } else {
              moved += slide(field, 'y', 'x', y, H, dy * fraction);
              moved += slide(field, 'x', 'y', x, W, dx * fraction);
            }
          }
          if (moved < .001) break;
        }
      }

      function makeFieldParcels(effect, W, H, baseUnit, rng) {
        const unit = Math.min(W, H);
        const target = 8 + Math.round(effect.intensity * .115);
        const fields = [];
        const pitch = baseUnit * .92;
        const spacing = (effect.fieldSpacing ?? 25) / 100;
        // Parti dalla disposizione a distanza 100 e avvicina le stesse parcelle.
        const gap = unit * .034;
        const maxAttempts = target * 80;
        const stroke = Math.max(.55, pitch * .138);
        for (let attempt = 0; fields.length < target && attempt < maxAttempts; attempt++) {
          const { ratio, points } = STUDIO_FIELD_OUTLINES[Math.floor(rng() * STUDIO_FIELD_OUTLINES.length)];
          const size = unit * (.095 + rng() * .117) * Math.max(.54, 1 - attempt / (target * 76));
          const w = size * Math.sqrt(ratio), h = size / Math.sqrt(ratio);
          const rot = (rng() - .5) * 1.15;
          const c = Math.abs(Math.cos(rot)), v = Math.abs(Math.sin(rot));
          const padding = pitch * .45 * (c + v);
          const hw = (w * c + h * v) / 2 + padding;
          const hh = (w * v + h * c) / 2 + padding;
          if ((hw + gap) * 2 >= W || (hh + gap) * 2 >= H) continue;
          const x = hw + gap + (W - 2 * (hw + gap)) * rng();
          const y = hh + gap + (H - 2 * (hh + gap)) * rng();
          if (fields.some(field => Math.abs(x - field.x) < hw + field.hw + gap &&
            Math.abs(y - field.y) < hh + field.hh + gap)) continue;

          const { grid, bounds, footprint } = fieldCrosses(points, w, h, pitch, rot, stroke);
          if (!grid) continue;
          fields.push({ shape: effect.shape, color: effect.color, x, y, hw, hh, rot,
            size, order: y / H, rank: rng(),
            field: { grid, bounds, footprint, mesh: new Path2D(grid), stroke } });
        }
        if (spacing < 1) compactFieldParcels(fields, W, H, spacing, unit, effect.fieldGrouping);
        for (const item of fields) item.order = item.y / H;
        const count = Math.round(fields.length * effect.brownfield / 100);
        for (const item of [...fields].sort((a, b) => a.rank - b.rank).slice(0, count)) {
          item.color = STUDIO_EFFECT_COLORS.brownfield;
        }
        return fields;
      }

      function makeCommunity(effect, W, H, unit, anchor, rng) {
        const level = effectLevel(effect.intensity);
        const count = Math.round(scenarioValue([140, 170, 230, 320], level));
        const worried = scenarioValue([0, .18, .45, .92], level);
        const amplitude = scenarioValue([0, .35, .55, .94], level);
        const phase = rng() * Math.PI * 2;
        const cx = clamp(anchor.x, .37, .63), cy = clamp(anchor.y, .34, .66);
        const minDistanceSquared = (unit * 1.15) ** 2;
        const items = [];
        while (items.length < count) {
          let x, y, radius;
          for (let attempt = 0; attempt < 8; attempt++) {
            const angle = rng() * Math.PI * 2;
            const edge = .89 + .12 * Math.sin(angle * 3 + phase) + .08 * Math.cos(angle * 5);
            radius = edge * rng() ** .57;
            const dx = Math.cos(angle) * radius * .32;
            x = (cx + dx) * W;
            y = (cy + Math.sin(angle) * radius * .28 + dx * .08) * H;
            if (items.every(item => (x - item.x) ** 2 + (y - item.y) ** 2 >= minDistanceSquared)) break;
          }
          items.push({
            shape: effect.shape, color: effect.color, size: unit * (.72 + rng() * .25),
            x, y, rot: rng() * Math.PI * 2,
            spike: amplitude * smoothMotion((worried - rng()) / .16),
            order: clamp(radius, 0, 1)
          });
        }
        return items;
      }

      const COMMUNITY_ANGLES = Array.from({ length: 70 }, (_, i) => {
        const turn = i / 70;
        const point = n => 1 - Math.abs((turn * n % 1) * 2 - 1);
        return { x: Math.cos(turn * Math.PI * 2), y: Math.sin(turn * Math.PI * 2), five: point(5), seven: point(7) };
      });

      function communityOutline(size, spike) {
        const many = smoothMotion((spike - .6) / .4);
        return COMMUNITY_ANGLES.map(({ x, y, five, seven }) => {
          const star = five + (seven - five) * many;
          const radius = size * .5 * (1 + spike * (.82 + .5 * star * star - 1));
          return [x * radius, y * radius];
        });
      }

      // Campo del calore: macchie organiche che si accendono e crescono con l'intensità.
      // Lo usano sia i pallini del Calore sia le linee del Rumore.
      function heatField(effect, W, H, origin, extent, seed, rng) {
        const cx = origin.x * W, cy = origin.y * H;
        const angle = rng() * Math.PI * 2;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        const level = clamp(effect.intensity / 200, 0, 1);
        const lobes = [
          // Il primo lobo parte quasi da zero: lo slider fa crescere le geometrie gradualmente.
          [-.24, .01, .69, .50, 1.00, -.08],
          [.35, -.27, .61, .47, .83, .06],
          [.69, .32, .48, .34, .70, .31],
          [-.54, .49, .43, .32, .61, .48],
          [.30, .65, .35, .29, .51, .65]
        ].map(([x, y, w, h, strength, starts], index) => {
          const spread = smoothMotion((level - starts) / .40);
          return {
            x: x * (.72 + level * .28) + (rng() - .5) * .20,
            y: y * (.72 + level * .28) + (rng() - .5) * .20,
            w: w * (.34 + .58 * spread), h: h * (.30 + .55 * spread),
            strength: strength * spread, delay: .16 * hash2D(index, 43, seed)
          };
        }).filter(lobe => lobe.strength > 0);

        // Restituisce il calore grezzo (prima della grana), il ritardo di comparsa e la grana.
        return (x, y) => {
          const dx = (x - cx) / extent, dy = (y - cy) / extent;
          const u = dx * cos - dy * sin, v = dx * sin + dy * cos;
          const warpU = u + (fbm2D(u * 3.2 + 8, v * 3.2, seed) - 0.5) * 0.55;
          const warpV = v + (fbm2D(u * 3.2, v * 3.2 + 7, seed + 31) - 0.5) * 0.5;
          const grain = fbm2D(u * 7.2 + 4, v * 7.2 + 9, seed + 17);
          let heat = 0, delay = 0;
          for (const lobe of lobes) {
            const warmth = heatPocketValue(warpU, warpV, lobe);
            if (warmth > heat) {
              heat = warmth;
              delay = lobe.delay;
            }
          }
          return { heat, delay, grain };
        };
      }

      function heatMerging(effect) {
        return effect.mergeDots ? smoothMotion((effect.intensity / 100 - 0.32) / 0.68) : 0;
      }

      function makeHeatPattern(effect, W, H, origin, step, extent, seed, rng) {
        const items = [];
        const cx = origin.x * W, cy = origin.y * H;
        const field = heatField(effect, W, H, origin, extent, seed, rng);
        const merging = heatMerging(effect);
        const span = extent * 1.55;
        const minCol = Math.floor((cx - span) / step), maxCol = Math.ceil((cx + span) / step);
        const minRow = Math.floor((cy - span) / step), maxRow = Math.ceil((cy + span) / step);

        for (const offset of [0, 0.5]) {
          for (let row = minRow; row <= maxRow; row++) {
            for (let col = minCol; col <= maxCol; col++) {
              const x = (col + offset) * step, y = (row + offset) * step;
              let { heat, delay, grain } = field(x, y);
              if (heat <= 0.03) continue;
              heat = clamp(heat + (grain - 0.5) * 0.23, 0, 1);
              if (offset && heat < 0.56) continue;
              if (heat < 0.24 && hash2D(col, row, seed + 41) > heat * 4) continue;

              const fringe = smoothMotion(heat / .55);
              const core = smoothMotion(heat / .93) ** 1.25;
              const diameter = (.23 + .66 * core + merging * core * grain * .42) * fringe;
              const size = step * diameter * (offset ? 0.40 : 1) / (2 * HALFTONE_RADIUS_RATIO);
              if (size < 0.42) continue;
              items.push({ shape: effect.shape, x, y, size, w: size, h: size, color: effect.color,
                order: clamp((1 - heat) * .79 + delay + (grain - .5) * .19, 0, 1) });
            }
          }
        }
        return items;
      }

      // Rumore: tratteggio di linee dritte e parallele sullo stesso campo del calore.
      // Dove il campo è forte le linee si ingrossano, come i pallini. A scelta, onde ferme
      // (concentriche o parallele) ingrossano le linee a fasce.
      // Fattore di spessore delle onde del rumore: 1 senza onde, altrimenti fasce sottili e spesse.
      function noiseWave(kind, cx, cy, extent, seed) {
        if (kind !== 'concentric' && kind !== 'parallel') return () => 1;
        const bands = 5;
        const tilt = Math.PI * .11;
        const ax = Math.cos(tilt), ay = Math.sin(tilt);
        const origin = noise2D(0, 0, seed + 9);
        return (x, y) => {
          const u = (x - cx) / extent, v = (y - cy) / extent;
          const irregular = noise2D(u * 2.6 + 3, v * 2.6 + 5, seed + 9) - origin;
          const position = kind === 'concentric'
            ? Math.hypot(u, v) + .18 * irregular * smoothMotion(Math.hypot(u, v) / .2)
            : u * ax + v * ay + .22 * irregular;
          const crest = smoothMotion((Math.sin(position * Math.PI * 2 * bands) + .75) / 1.6);
          return .4 + 1.05 * crest;
        };
      }

      function makeNoiseHatch(effect, W, H, origin, gap, extent, seed, rng) {
        const lines = [];
        const cx = origin.x * W, cy = origin.y * H;
        const field = heatField(effect, W, H, origin, extent, seed, rng);
        const wave = noiseWave(effect.waves, cx, cy, extent, seed);
        const angle = -Math.PI / 3;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const nx = -dy, ny = dx;
        const span = extent * 1.55;
        const step = gap * .9;
        const rows = Math.ceil(span / gap);

        for (let row = -rows; row <= rows; row++) {
          const ox = cx + nx * row * gap, oy = cy + ny * row * gap;
          let stops = [];
          const flush = () => {
            if (stops.length >= 2) {
              const first = stops[0], last = stops.at(-1);
              const length = last.along - first.along;
              lines.push({
                x1: ox + dx * first.along, y1: oy + dy * first.along,
                x2: ox + dx * last.along, y2: oy + dy * last.along,
                color: effect.color, strokeWidth: gap * Math.max(...stops.map(stop => stop.width)), opacity: 1,
                order: Math.min(...stops.map(stop => stop.order)),
                hatch: { gap, stops: stops.map(({ along, width, order }) => ({ t: (along - first.along) / length, width, order })) }
              });
            }
            stops = [];
          };
          for (let along = -span; along <= span; along += step) {
            let { heat, delay, grain } = field(ox + dx * along, oy + dy * along);
            if (heat <= 0.03) { flush(); continue; }
            heat = clamp(heat + (grain - 0.5) * 0.23, 0, 1);
            const fringe = smoothMotion(heat / .55);
            const core = smoothMotion(heat / .93) ** 1.25;
            const width = (.12 + .5 * core) * fringe * wave(ox + dx * along, oy + dy * along);
            stops.push({ along, width, order: clamp((1 - heat) * .79 + delay + (grain - .5) * .19, 0, 1) });
          }
          flush();
        }
        return lines;
      }

      function heatPocketValue(u, v, pocket) {
        const d = ((u - pocket.x) / pocket.w) ** 2 + ((v - pocket.y) / pocket.h) ** 2;
        return (1 - d) * pocket.strength;
      }

      function getClusterCenters(rng, count, spread, focal) {
        const phase = rng() * Math.PI * 2;
        return Array.from({ length: count }, (_, i) => {
          const angle = phase + i * Math.PI * 2 / count;
          const jitter = (rng() - 0.5) * 0.09;
          const reflect = value => value < 0.018 ? 0.036 - value : value > 0.982 ? 1.964 - value : value;
          const distance = (spread + jitter) * 1.42;
          return { x: reflect(focal.x + Math.cos(angle) * distance), y: reflect(focal.y + Math.sin(angle) * distance) };
        });
      }

      /* ======================================================================
         5. SPATIAL GENERATORS (12 DISTINCT ALGORITHMIC LOGICS)
         ====================================================================== */

      function getEffectColor(effect) {
        return effect.shape === 'house-outline' ? STUDIO_EFFECT_COLORS.bills : effect.color;
      }

      function generateEffectLayer(effect, W, H, effectIndex) {
        const items = [];
        const lines = [];
        const strength = (effect.intensity ?? 60) / 100;
        if (!effect.active || (strength === 0 && effect.logic !== 'settlements')) {
          return { items, lines };
        }

        // Per i pallini, la distribuzione di base è indipendente dal cursore.
        const intensity = effect.maxDots ? 0.55 : strength;
        const dotCapacity = (effect.maxDots ?? 0) * 2;
        const subSeed = (state.variation * 31 + (effectIndex + 1) * 7919) >>> 0;
        const rng = createRNG(subSeed);
        const minDim = Math.min(W, H);
        const baseUnit = (minDim / 90) * state.categoryScales[effect.category];
        const logic = effect.logic;
        const color = getEffectColor(effect);
        const freeAnchor = getFreeAnchor(effectIndex);
        const focalPoint = (spread = 0.14) => ({
          x: clamp(freeAnchor.x + (rng() - 0.5) * spread, 0.018, 0.982),
          y: clamp(freeAnchor.y + (rng() - 0.5) * spread, 0.018, 0.982)
        });

        // ------------------------------------------------------------------
        // 1. URBAN-BLOCKS (clustered vertical bars)
        // ------------------------------------------------------------------
        if (logic === 'urban-blocks') {
          const numClusters = Math.max(1, Math.round(1 + intensity * 3.5));
          for (let c = 0; c < numClusters; c++) {
            const center = focalPoint(0.45);
            const cols = Math.round(7 + intensity * 12);
            const rows = Math.round(2 + intensity * 3);
            const spacingX = baseUnit * 1.15;
            const spacingY = baseUnit * 3.2;
            const rotBlock = (rng() - 0.5) * 0.25;
            const cosR = Math.cos(rotBlock);
            const sinR = Math.sin(rotBlock);

            for (let r = 0; r < rows; r++) {
              for (let k = 0; k < cols; k++) {
                if (rng() < 0.12) continue;
                const lx = (k - (cols - 1) / 2 + (r % 2 ? 0.5 : 0)) * spacingX;
                const ly = (r - rows / 2) * spacingY;
                const x = center.x * W + lx * cosR - ly * sinR;
                const y = center.y * H + lx * sinR + ly * cosR;

                const barH = baseUnit * (1.2 + fbm2D(k * 0.35, r * 0.8, subSeed + c) * 3.6);
                const barW = barH * (6.54 / 34.74);
                const order = clamp((c / numClusters) * 0.4 + (k / cols) * 0.45 + (r / rows) * 0.15, 0, 1);

                items.push({
                  shape: effect.shape,
                  x, y,
                  size: baseUnit,
                  w: barW,
                  h: barH,
                  rot: rotBlock,
                  color,
                  order
                });
              }
            }
          }
        }

        // ------------------------------------------------------------------
        // 2. MODULAR-GRID (structured modular placement)
        // ------------------------------------------------------------------
        else if (logic === 'modular-grid') {
          const stepX = baseUnit * 3.1;
          const stepY = baseUnit * 1.9;
          const numZones = Math.max(1, Math.round(1 + intensity * 2.5));
          const anchors = Array.from({ length: numZones }, () => focalPoint(0.5));

          const radius = 0.12 + intensity * 0.22;
          const startCol = Math.floor((Math.min(...anchors.map(a => a.x)) - radius) * W / stepX);
          const endCol = Math.ceil((Math.max(...anchors.map(a => a.x)) + radius) * W / stepX);
          const startRow = Math.floor((Math.min(...anchors.map(a => a.y)) - radius) * H / stepY);
          const endRow = Math.ceil((Math.max(...anchors.map(a => a.y)) + radius) * H / stepY);
          for (let r = startRow; r <= endRow; r++) {
            for (let c = startCol; c <= endCol; c++) {
              const x = c * stepX;
              const y = r * stepY;
              const nx = x / W, ny = y / H;

              // Check proximity to any modular cluster anchor
              let minD = 99;
              for (const a of anchors) {
                const d = Math.hypot(nx - a.x, ny - a.y);
                if (d < minD) minD = d;
              }
              if (minD > radius) continue;
              if (rng() > (1 - minD / radius) * 0.9 + 0.15) continue;

              const w = baseUnit * (1.5 + Math.floor(rng() * 2) * 0.9);
              const h = baseUnit * 0.65;
              const order = clamp(nx * 0.6 + ny * 0.4, 0, 1);

              items.push({
                shape: effect.shape,
                x, y,
                size: baseUnit * 0.9,
                w, h,
                rot: 0,
                color,
                order
              });
            }
          }
        }

        else if (logic === 'cluster-scatter') {
          const origin = focalPoint(.30);
          const radius = minDim * .36;
          const cx = clamp(origin.x * W, radius * .57, W - radius * .57);
          const cy = clamp(origin.y * H, radius * .57, H - radius * .57);
          const angle = rng() * Math.PI * 2;
          const cos = Math.cos(angle), sin = Math.sin(angle);
          for (let i = 0; items.length < dotCapacity && i < dotCapacity * 30; i++) {
            const u = (rng() - .5) * 2.4, v = (rng() - .5) * 2;
            const irregular = (fbm2D(u * 3.2, v * 3.2, subSeed) - .5) * .55;
            const distance = Math.hypot(u * .77, (v - .29 * Math.sin(u * 3)) * 1.43) + irregular;
            if (distance > 1 || rng() > .83 - Math.max(0, distance) * .45) continue;
            const x = cx + radius * (u * cos - v * sin);
            const y = cy + radius * (u * sin + v * cos);
            if (x < baseUnit || y < baseUnit || x > W - baseUnit || y > H - baseUnit) continue;
            if (items.some(dot => Math.hypot(x - dot.x, y - dot.y) < baseUnit * 1.04)) continue;
            items.push({ shape: effect.shape, x, y, color, order: clamp(distance, 0, 1) });
          }
        }

        else if (logic === 'water-traces') {
          // I corsi d'acqua attraversano il foglio e proseguono oltre i bordi.
          const courses = makeRiverCourses(effect.rivers ?? 2, (effect.meander ?? 50) / 100,
            createRNG(subSeed ^ Math.imul((effect.courseSeed ?? 0) + 1, 2654435761)));
          const pitch = baseUnit * 0.42;
          const width = Math.max(minDim * (.007 + .012 * ((effect.riverWidth ?? 50) / 50) ** 1.6), pitch * 1.2);
          const offsetX = effect.level > 1 ? (freeAnchor.x - .5) * .48 : 0;
          const offsetY = effect.level > 1 ? (freeAnchor.y - .5) * .48 : 0;
          for (const [trace, course] of courses.entries()) {
            const bankSeed = subSeed + trace * 281;
            const phase = rng() * Math.PI * 2;
            const nodes = course.map(([x, y]) => ({
              x: (x - 0.5) * W,
              y: (y - 0.5) * H
            }));
            const upper = [];
            const lower = [];
            for (let i = 0; i < nodes.length - 1; i++) {
              const a = nodes[i], b = nodes[i + 1];
              const before = nodes[i - 1] ?? a;
              const after = nodes[i + 2] ?? b;
              const c1 = { x: a.x + (b.x - before.x) / 6, y: a.y + (b.y - before.y) / 6 };
              const c2 = { x: b.x - (after.x - a.x) / 6, y: b.y - (after.y - a.y) / 6 };
              const steps = Math.max(3, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (pitch * 0.7)));
              for (let j = 0; j < steps + (i === nodes.length - 2 ? 1 : 0); j++) {
                const t = j / steps;
                const point = cubicBezier(a, c1, c2, b, t);
                const tangent = cubicBezierTangent(a, c1, c2, b, t);
                const length = Math.hypot(tangent.x, tangent.y);
                const normalX = -tangent.y / length;
                const normalY = tangent.x / length;
                const progress = (i + t) / (nodes.length - 1);
                const meander = Math.sin(progress * 23 + phase) * width * .23
                  + Math.sin(progress * 43 + phase) * width * .08;
                const taper = Math.min(1, progress * 9, (1 - progress) * 9);
                const left = meander - width * taper * (.46 + noise2D(progress * 8, 3, bankSeed) * .095);
                const right = meander + width * taper * (.46 + noise2D(progress * 8, 7, bankSeed) * .095);
                upper.push({ x: point.x + normalX * left, y: point.y + normalY * left });
                lower.push({ x: point.x + normalX * right, y: point.y + normalY * right });
              }
            }
            const ribbon = createAquiferRibbon(upper, lower, pitch, W, H);
            items.push({
              shape: effect.shape, x: (.5 + offsetX) * W, y: (.5 + offsetY) * H, color, size: width,
              order: trace * 0.26, ribbon
            });
          }
        }

        // 3. FLOW-PATHS (marks aligned along curved trajectories)
        else if (logic === 'flow-paths') {
          const numPaths = Math.max(1, Math.round(1 + intensity * 4.5));
          for (let p = 0; p < numPaths; p++) {
            const horizontal = rng() > 0.48;
            const anchor = focalPoint(0.53);
            const end = clamp((horizontal ? anchor.y : anchor.x) + (rng() - 0.5) * 0.54, 0.006, 0.994);
            const start = clamp((horizontal ? anchor.y : anchor.x) + (rng() - 0.5) * 0.44, 0.006, 0.994);
            const p0 = horizontal ? { x: 0, y: start * H } : { x: start * W, y: 0 };
            const p3 = horizontal ? { x: W, y: end * H } : { x: end * W, y: H };
            const p1 = { x: anchor.x * W, y: clamp(anchor.y + (rng() - 0.5) * 0.35, 0, 1) * H };
            const p2 = { x: clamp(anchor.x + (rng() - 0.5) * 0.35, 0, 1) * W, y: anchor.y * H };

            const steps = Math.round(18 + intensity * 38);
            const reach = Math.min(1.22, 0.57 + intensity * 0.43);
            const startT = rng() > 0.5 ? 1 - reach : 0;
            for (let i = 0; i < steps; i++) {
              const t = i / (steps - 1);
              const along = startT + t * reach;
              const pt = cubicBezier(p0, p1, p2, p3, along);
              const tang = cubicBezierTangent(p0, p1, p2, p3, along);

              const angle = Math.atan2(tang.y, tang.x) + Math.PI / 2;
              items.push({
                shape: effect.shape,
                x: pt.x,
                y: pt.y,
                size: baseUnit * (0.82 + rng() * 0.25),
                w: baseUnit,
                h: baseUnit,
                rot: angle,
                color,
                order: t
              });
            }
          }
        }

        // ------------------------------------------------------------------
        // 4. TESSELLATION (organic polygon filled with an orthogonal grid)
        // ------------------------------------------------------------------
        else if (logic === 'community-scatter') {
          return { items: makeCommunity(effect, W, H, baseUnit, freeAnchor, rng), lines };
        }

        else if (logic === 'field-parcels') {
          return { items: makeFieldParcels(effect, W, H, baseUnit, rng), lines };
        }

        else if (logic === 'tessellation') {
          const anchor = focalPoint(0.35);
          const step = baseUnit * 1.45;
          const radX = (0.10 + intensity * 0.30) * W;
          const radY = (0.10 + intensity * 0.28) * H;
          const cx = anchor.x * W;
          const cy = anchor.y * H;
          const axis = (rng() - 0.5) * 1.3;
          const cos = Math.cos(axis);
          const sin = Math.sin(axis);

          const startX = Math.floor((cx - radX * 1.3) / step) * step;
          const endX   = cx + radX * 1.3;
          const startY = Math.floor((cy - radY * 1.3) / step) * step;
          const endY   = cy + radY * 1.3;

          for (let y = startY; y <= endY; y += step) {
            for (let x = startX; x <= endX; x += step) {
              const nx = x / W, ny = y / H;

              const dx = (x - cx) / radX;
              const dy = (y - cy) / radY;
              const nVal = fbm2D(nx * 5.5, ny * 5.5, subSeed);
              const u = dx * cos - dy * sin;
              const v = dx * sin + dy * cos;
              const dist = Math.max(Math.abs(u), Math.abs(v)) + (nVal - 0.5) * 0.55;
              if (dist > .95) continue;

              const order = clamp(((x - startX) / (endX - startX + 1)) * 0.5 + ((y - startY) / (endY - startY + 1)) * 0.5, 0, 1);
              const item = {
                shape: effect.shape, x, y,
                size: baseUnit * 0.72,
                w: baseUnit * 0.72, h: baseUnit * 0.72, rot: 0, color, order
              };
              items.push(item);
            }
          }
        }

        else if (logic === 'flora-scatter') {
          const focal = freeAnchor;
          const spacing = baseUnit;
          for (let attempt = 0; items.length < dotCapacity && attempt < dotCapacity * 32; attempt++) {
            const margin = 0.004;
            const nx = margin + rng() * (1 - margin * 2);
            const ny = margin + rng() * (1 - margin * 2);
            const distance = Math.hypot(nx - focal.x, ny - focal.y);
            const radial = clamp(distance / 0.51, 0, 1);
            const grain = fbm2D(nx * 7, ny * 7, subSeed);
            if (rng() > (0.12 + radial ** 1.35 * 0.88) * (0.25 + grain * 0.75)) continue;
            const x = nx * W;
            const y = ny * H;
            if (items.some(dot => Math.hypot(x - dot.x, y - dot.y) < spacing)) continue;
            items.push({
              shape: effect.shape, x, y, color, order: radial,
              size: baseUnit, w: baseUnit, h: baseUnit, rot: 0
            });
          }
        }

        // ------------------------------------------------------------------
        // 5. ORGANIC-SCATTER (Flora e fauna)
        // ------------------------------------------------------------------
        else if (logic === 'organic-scatter') {
          const count = dotCapacity || Math.round(25 + intensity * 130);
          const radius = 0.19 + intensity * 0.47;
          const center = focalPoint();
          let attempts = 0;

          const maxAttempts = count * (effect.maxDots ? 24 : 8);
          while (items.length < count && attempts < maxAttempts) {
            attempts++;
            const angle = rng() * Math.PI * 2;
            const distance = Math.sqrt(rng()) * radius;
            const nx = center.x + Math.cos(angle) * distance;
            const ny = center.y + Math.sin(angle) * distance;

            // Prefer clustered organic patches via fbm
            const cluster = fbm2D(nx * 4.5, ny * 4.5, subSeed);
            if (cluster < 0.42 && rng() < 0.75) continue;

            const x = nx * W;
            const y = ny * H;
            if (effect.maxDots && items.some(dot => Math.hypot(x - dot.x, y - dot.y) < baseUnit)) continue;
            const order = clamp(1 - dCenter * 1.15, 0, 1);
            items.push({
              shape: effect.shape,
              x,
              y,
              size: baseUnit * (0.65 + rng() * 0.65),
              w: baseUnit,
              h: baseUnit,
              rot: 0,
              color,
              order
            });
          }
        }

        // ------------------------------------------------------------------
        // 6. DENSE-PATCH (Brownfield: compact irregular high-density patch)
        // ------------------------------------------------------------------
        else if (logic === 'dense-patch') {
          const anchor = focalPoint(0.4);
          const step = baseUnit * 1.15;
          const rad = (0.13 + intensity * 0.19) * minDim;
          const cx = anchor.x * W;
          const cy = anchor.y * H;

          const startX = Math.floor((cx - rad * 1.35) / step) * step;
          const endX   = cx + rad * 1.35;
          const startY = Math.floor((cy - rad * 1.35) / step) * step;
          const endY   = cy + rad * 1.35;

          for (let y = startY; y <= endY; y += step) {
            for (let x = startX; x <= endX; x += step) {
              const nx = x / W, ny = y / H;

              const nVal = fbm2D(nx * 6.5, ny * 6.5, subSeed);
              const dist = Math.hypot(x - cx, y - cy) / rad + (nVal - 0.5) * 0.72;
              // Crisp angular/industrial cutout
              if (dist > 0.88) continue;
              // Occasional internal road slit
              if (Math.abs((x - cx) * 0.7 + (y - cy) * 0.4) < baseUnit * 0.55) continue;

              const order = clamp(dist / 0.9, 0, 1);
              items.push({
                shape: effect.shape,
                x, y,
                size: baseUnit * 0.76,
                w: baseUnit * 0.76,
                h: baseUnit * 0.76,
                rot: 0,
                color,
                order
              });
            }
          }
        }

        // ------------------------------------------------------------------
        // 7. NETWORK-LINES
        // ------------------------------------------------------------------
        else if (logic === 'network-lines') {
          const numLines = Math.max(1, Math.round(1 + intensity * 4));
          for (let l = 0; l < numLines; l++) {
            const edgeA = Math.floor(rng() * 4);
            const ptA = pointOnEdge(edgeA, rng, W, H);
            const ptB = pointOnEdge((edgeA + 2) % 4, rng, W, H);
            const nodes = Math.round(5 + intensity * 9);
            const reach = 0.30 + intensity * 0.70;
            let prev = null;
            for (let i = 0; i <= nodes; i++) {
              const t = 0.5 + (i / nodes - 0.5) * reach;
              const x = ptA.x + (ptB.x - ptA.x) * t;
              const y = ptA.y + (ptB.y - ptA.y) * t;

              if (prev) {
                lines.push({
                  x1: prev.x, y1: prev.y,
                  x2: x, y2: y,
                  color,
                  strokeWidth: Math.max(1.1, baseUnit * 0.14),
                  order: t
                });
              }

              items.push({
                shape: effect.shape,
                x, y,
                size: baseUnit * 1.15,
                w: baseUnit * 1.15,
                h: baseUnit * 1.15,
                rot: 0,
                color,
                order: t
              });
              prev = { x, y };
            }
          }
        }

        else if (logic === 'branching-pylons') {
          const paths = [
            [[0.189, 0.675, false], [0.191, 0.637], [0.194, 0.593], [0.196, 0.564],
              [0.200, 0.524], [0.205, 0.487], [0.209, 0.448], [0.209, 0.410],
              [0.203, 0.377], [0.200, 0.341], [0.228, 0.319], [0.255, 0.299],
              [0.279, 0.279], [0.298, 0.264]],
            [[0.298, 0.264], [0.306, 0.268], [0.320, 0.278], [0.349, 0.301],
              [0.383, 0.331], [0.414, 0.362], [0.441, 0.394], [0.469, 0.425],
              [0.587, 0.539, false], [0.634, 0.608, false], [0.788, 0.696, false],
              [0.811, 0.727, false], [0.862, 0.846, false], [0.907, 0.900, false]]
          ];
          const extraLevel = effect.level > 1;
          const scale = Math.min(W / 0.78, H / 0.69) * (extraLevel ? 1.46 : 1.85);
          // Mantiene visibili la dorsale sinistra e il raccordo superiore.
          const anchor = {
            x: Math.max(W / 2, (0.55 - 0.189) * scale + W * 0.045) + (extraLevel ? W * freeAnchor.x * .27 : 0),
            y: Math.max(H / 2, (0.58 - 0.264) * scale + H * 0.045) + (extraLevel ? H * freeAnchor.y * .20 : 0)
          };
          const nodeSize = baseUnit * 2.65;
          const strokeWidth = Math.max(1.5, baseUnit * 0.57);
          const edges = [];
          const junction = { x: (0.298 - 0.55) * scale + anchor.x,
            y: (0.264 - 0.58) * scale + anchor.y, order: 0.1 };

          function addEdge(a, b) {
            edges.push({ a, b });
            lines.push({
              x1: a.x, y1: a.y, x2: b.x, y2: b.y,
              color, strokeWidth, opacity: 1, order: Math.max(a.order, b.order),
              motionSpan: [a.order, b.order]
            });
          }

          function addNode(point) {
            items.push({
              shape: effect.shape, x: point.x, y: point.y, size: nodeSize,
              w: nodeSize, h: nodeSize, rot: 0, color, order: point.order
            });
          }

          const roots = [];
          for (const [index, path] of paths.entries()) {
            const nodes = path.map(([u, v, marked = true], i) => {
              if (index === 0 ? i === path.length - 1 : i === 0) return junction;
              const point = {
                x: (u - 0.55) * scale + anchor.x,
                y: (v - 0.58) * scale + anchor.y,
                order: 0.12 + (index === 0 ? path.length - 1 - i : i) / path.length * 0.38
              };
              if (marked) {
                addNode(point);
                roots.push(point);
              }
              return point;
            });
            for (let i = 1; i < nodes.length; i++) addEdge(nodes[i - 1], nodes[i]);
          }
          addNode(junction);

          const target = Math.min(8, 1 + Math.floor(intensity * 3.5));
          const usedRoots = new Set();
          for (let attempt = 0; attempt < target * 24 && usedRoots.size < target; attempt++) {
            const root = roots[Math.floor(rng() * roots.length)];
            if (usedRoots.has(root)) continue;
            const angle = rng() * Math.PI * 2;
            const length = scale * (0.035 + rng() * 0.12);
            const tip = {
              x: root.x + Math.cos(angle) * length,
              y: root.y + Math.sin(angle) * length,
              order: 0.57 + rng() * 0.37
            };
            if (edges.some(({ a, b }) => segmentsCross(root, tip, a, b))) continue;
            if (items.some(node => Math.hypot(tip.x - node.x, tip.y - node.y) < nodeSize * 2)) continue;
            addEdge(root, tip);
            addNode(tip);
            usedRoots.add(root);
          }

          // Alla massima intensità anche le nuove diramazioni possono fare da innesto.
          const extra = Math.round(14 * Math.max(0, intensity - 1) ** 1.25);
          const inset = nodeSize * 0.65;
          const inside = point => point.x >= inset && point.x <= W - inset && point.y >= inset && point.y <= H - inset;
          const candidates = edges.flatMap(({ b }) => inside(b) ? [b] : []);
          for (let attempt = 0, created = 0; candidates.length && created < extra && attempt < extra * 90; attempt++) {
            const root = candidates[Math.floor(rng() * candidates.length)];
            const angle = rng() * Math.PI * 2;
            const length = nodeSize * 1.8 + minDim * (0.025 + rng() * 0.095);
            const tip = { x: root.x + Math.cos(angle) * length, y: root.y + Math.sin(angle) * length,
              order: Math.min(0.99, Math.max(root.order, 0.56) + 0.05 + rng() * 0.14) };
            if (!inside(tip) || edges.some(({ a, b }) => segmentsCross(root, tip, a, b))) continue;
            if (items.some(node => Math.hypot(tip.x - node.x, tip.y - node.y) < nodeSize * 1.48)) continue;
            addEdge(root, tip);
            addNode(tip);
            candidates.push(tip);
            created++;
          }
        }

        else if (logic === 'settlements') {
          const areas = settlementAreas(W, H, false, effect.level > 1 ? subSeed : undefined);
          const step = baseUnit * 1.60;
          for (const [village, area] of areas.entries()) {
            const extent = Math.max(area.rx, area.ry) * 1.6;
            const cells = Math.ceil(extent / step);
            for (let row = -cells; row <= cells; row++) {
              for (let col = -cells; col <= cells; col++) {
                const x = area.x + (col + (rng() - .5) * .23) * step;
                const y = area.y + (row + (rng() - .5) * .30) * step;
                const w = baseUnit * (.64 + rng() * .59);
                const h = baseUnit * (.55 + rng() * .66);
                const distance = settlementDistance(area, x, y, Math.hypot(w, h) * .60);
                if (distance > 1 || rng() > .98 - distance * .39) continue;
                const house = Math.floor(rng() * HOUSE_FOOTPRINTS.length);
                const rot = area.angle + (rng() < .22 ? Math.PI / 2 : 0);
                if (hash2D(col + village * 101, row, subSeed) < .4 * strength) continue;
                items.push({
                  shape: effect.shape, house, x, y, w, h, size: Math.max(w, h), rot, color,
                  order: (village + distance) / areas.length
                });
              }
            }
          }
        }

        else if (logic === 'tension-arcs') {
          const anchor = focalPoint(0.2);
          const numArcs = Math.max(2, Math.round(2 + intensity * 6));
          for (let a = 0; a < numArcs; a++) {
            const target = focalPoint(0.75);
            const x1 = anchor.x * W, y1 = anchor.y * H;
            const reach = 0.35 + intensity * 0.65;
            const x2 = x1 + (target.x * W - x1) * reach;
            const y2 = y1 + (target.y * H - y1) * reach;
            const mx = (x1 + x2) / 2 + (rng() - 0.5) * minDim * reach * 0.25;
            const my = (y1 + y2) / 2 + (rng() - 0.5) * minDim * reach * 0.25;

            const steps = Math.round(10 + intensity * 18);
            for (let i = 0; i < steps; i++) {
              const t = i / (steps - 1);
              const inv = 1 - t;
              const x = inv * inv * x1 + 2 * inv * t * mx + t * t * x2;
              const y = inv * inv * y1 + 2 * inv * t * my + t * t * y2;

              const dx = 2 * inv * (mx - x1) + 2 * t * (x2 - mx);
              const dy = 2 * inv * (my - y1) + 2 * t * (y2 - my);
              const rot = Math.atan2(dy, dx);

              items.push({
                shape: effect.shape,
                x, y,
                size: baseUnit * 1.1,
                w: baseUnit * 1.5,
                h: baseUnit * 0.75,
                rot,
                color,
                order: t
              });
            }
          }
        }

        // ------------------------------------------------------------------
        // 9. ACCUMULATION (Bollette: outlines clustered toward a corner or zone)
        // ------------------------------------------------------------------
        else if (logic === 'accumulation') {
          const cornerIdx = Math.floor(rng() * 4);
          const target = [
            { x: 0.82, y: 0.82 },
            { x: 0.18, y: 0.82 },
            { x: 0.82, y: 0.18 },
            { x: 0.18, y: 0.18 }
          ][cornerIdx];

          const count = Math.round(20 + intensity * 110);
          let tries = 0;
          while (items.length < count && tries < count * 6) {
            tries++;
            // Power distribution pulls points tightly toward target
            const r = Math.pow(rng(), 1.8) * (0.35 + intensity * 0.35);
            const ang = rng() * Math.PI * 2;
            const nx = target.x + Math.cos(ang) * r;
            const ny = target.y + Math.sin(ang) * r;

            const distNorm = clamp(r / 0.65, 0, 1);
            const rectScale = 0.7 + (1 - distNorm) * 0.85;
            items.push({
              shape: effect.shape,
              x: nx * W,
              y: ny * H,
              size: baseUnit * rectScale,
              w: baseUnit * 0.9 * rectScale,
              h: baseUnit * 1.35 * rectScale,
              rot: (rng() > 0.75 ? Math.PI / 2 : 0),
              color,
              order: 1 - distNorm
            });
          }
        }

        // ------------------------------------------------------------------
        // 10. PLUME (a pixelated cloud dispersing downwind)
        // ------------------------------------------------------------------
        else if (logic === 'emission-scatter') {
          const cell = Math.max(4, baseUnit * 1.16);
          const side = cell * 0.74;
          const firstX = cell * (0.4 + rng() * 0.25);
          const firstY = cell * (0.4 + rng() * 0.25);
          const range = minDim * (0.055 + intensity * 0.11);
          const sources = getClusterCenters(rng, 5, 0.13 + intensity * 0.12, focalPoint(0.12)).map(center => ({
            ...center, rx: range / W * (0.75 + rng() * 0.68), ry: range / H * (0.72 + rng() * 0.77),
            weight: 0.62 + rng() * 0.38
          }));
          const left = Math.min(...sources.map(source => (source.x - source.rx * 4) * W));
          const right = Math.max(...sources.map(source => (source.x + source.rx * 4) * W));
          const top = Math.min(...sources.map(source => (source.y - source.ry * 4) * H));
          const bottom = Math.max(...sources.map(source => (source.y + source.ry * 4) * H));
          const startCol = Math.floor((left - firstX) / cell);
          const startRow = Math.floor((top - firstY) / cell);
          const occupied = new Map();

          // La probabilità cala gradualmente attorno a ogni sorgente; una trama
          // irregolare lascia vuoti anche nelle zone con più quadratini.
          for (let row = startRow; firstY + row * cell < bottom; row++) {
            for (let col = startCol; firstX + col * cell < right; col++) {
              const px = firstX + col * cell;
              const py = firstY + row * cell;
              const nx = px / W;
              const ny = py / H;
              let density = 0;
              for (const source of sources) {
                const distance = ((nx - source.x) / source.rx) ** 2 + ((ny - source.y) / source.ry) ** 2;
                density = Math.max(density, source.weight / (1 + distance ** 2.4));
              }
              const chance = hash2D(col, row, subSeed + 37);
              const weight = density ** 1.18 * (0.41 + intensity * 0.82);
              if (chance >= Math.min(0.48, weight * 1.08)) continue;
              const grain = fbm2D(nx * 26, ny * 30, subSeed);
              if (chance >= weight * (0.15 + 0.93 * grain ** 1.25)) continue;
              const item = {
                shape: 'square', x: px, y: py, size: side, w: side, h: side, color,
                order: clamp(ny * 0.72 + nx * 0.22, 0, 1)
              };
              items.push(item);
              occupied.set(`${col},${row}`, item);
              const neighbor = occupied.get(`${col - 1},${row}`) ?? occupied.get(`${col},${row - 1}`);
              if (neighbor && hash2D(col, row, subSeed + 59) < 0.48) {
                for (const square of [item, neighbor]) square.size = square.w = square.h = cell;
              }
            }
          }
        }

        else if (logic === 'plume') {
          const origin = focalPoint(0.25);
          const windAngle = -Math.PI * 0.75 + rng() * Math.PI * 1.5;
          const wx = Math.cos(windAngle);
          const wy = Math.sin(windAngle);
          const px = -wy;
          const py = wx;

          const cell = Math.max(7, baseUnit * 1.05);
          const maxLen = (0.32 + intensity * 0.48) * minDim;
          const maxSpread = (0.14 + intensity * 0.22) * minDim;

          const ox = origin.x * W;
          const oy = origin.y * H;

          const reach = maxLen + (baseUnit * 2.2 + maxSpread) * 1.35 + cell * 3;
          for (let y = Math.floor((oy - reach) / cell) * cell; y <= oy + reach; y += cell) {
            for (let x = Math.floor((ox - reach) / cell) * cell; x <= ox + reach; x += cell) {
              const nx = x / W, ny = y / H;

              const dx = x - ox;
              const dy = y - oy;
              // Project along wind axis (u) and perpendicular axis (v)
              const u = dx * wx + dy * wy;
              const v = dx * px + dy * py;

              if (u < -cell * 2.5 || u > maxLen) continue;
              const progressU = clamp((u + cell * 2.5) / (maxLen + cell * 2.5), 0, 1);

              // Gaussian plume width widens downwind
              const localWidth = baseUnit * 2.2 + Math.pow(progressU, 0.8) * maxSpread;
              const distV = Math.abs(v) / localWidth;
              if (distV > 1.35) continue;

              const turb = fbm2D(nx * 7.0, ny * 7.0, subSeed);
              const densityProb = (1 - distV * 0.85) * (1 - progressU * 0.55) * (0.45 + turb * 0.85);
              if (rng() > densityProb) continue;

              items.push({
                shape: effect.shape,
                x, y,
                size: cell * 0.86,
                w: cell * 0.86,
                h: cell * 0.86,
                rot: 0,
                color,
                order: progressU
              });
            }
          }
        }

        // ------------------------------------------------------------------
        // 11. Reticoli del valore immobiliare e campi di calore.
        // ------------------------------------------------------------------
        else if (logic === 'property-grid') {
          return { items: makePropertyGrid(effect, W, H, baseUnit * 2.24, subSeed), lines };
        }

        else if (logic === 'heat-island') {
          const focal = focalPoint(.10);
          const inset = minDim * .20;
          const origin = {
            x: clamp(focal.x, inset / W, 1 - inset / W),
            y: clamp(focal.y, inset / H, 1 - inset / H)
          };
          const extent = minDim * .60;
          return { items: makeHeatPattern(effect, W, H, origin, baseUnit * 1.18, extent, subSeed, rng), lines };
        }

        // ------------------------------------------------------------------
        // 12. RUMORE: tratteggio di linee che segue la logica del calore (vedi makeNoiseHatch).
        // ------------------------------------------------------------------
        else if (logic === 'diagonal-bands') {
          const focal = focalPoint(.10);
          const inset = minDim * .20;
          const origin = {
            x: clamp(focal.x, inset / W, 1 - inset / W),
            y: clamp(focal.y, inset / H, 1 - inset / H)
          };
          return { items, lines: makeNoiseHatch(effect, W, H, origin, Math.max(2.5, baseUnit * .62), minDim * .60, subSeed, rng) };
        }

        else if (logic === 'isophones') {
          const origin = focalPoint(0.3);

          const cx = origin.x * W;
          const cy = origin.y * H;
          const maxR = (0.20 + intensity * 0.36) * minDim;
          const stepY = Math.max(6, baseUnit * 0.75);
          const stepX = Math.max(18, baseUnit * 2.4);

          const startY = Math.floor((cy - maxR * 1.18) / stepY) * stepY;
          const endY = cy + maxR * 1.18;
          const startX = Math.floor((cx - maxR * 1.18) / stepX) * stepX;
          const endX = cx + maxR * 1.18;

          for (let y = startY; y <= endY; y += stepY) {
            for (let x = startX; x <= endX; x += stepX) {
              const nx = x / W, ny = y / H;

              const d = Math.hypot(x - cx, y - cy) / maxR;
              const nVal = fbm2D(nx * 5.0, ny * 5.0, subSeed);
              if (d + (nVal - 0.5) * 0.35 > 1.0) continue;

              // Create ring bands (isophone gaps)
              const ringWave = Math.sin(d * Math.PI * (4 + intensity * 5));
              if (ringWave < -0.25) continue;

              items.push({
                shape: effect.shape,
                x, y,
                size: baseUnit,
                w: stepX * (0.72 + (1 - d) * 0.22),
                h: Math.max(1.6, baseUnit * 0.22),
                rot: 0,
                color,
                order: clamp(d, 0, 1)
              });
            }
          }
        }

        if (effect.maxDots) {
          const count = Math.min(items.length, Math.round(effect.maxDots * strength));
          const size = baseUnit * (effect.shape === 'job-circle' ? 1.23 : 1);
          const ranked = items.map((item, index) => ({
            item, rank: Math.floor(index / effect.maxDots) + hash2D(index, 0, subSeed)
          }));
          ranked.sort((a, b) => a.rank - b.rank);
          const dots = ranked.slice(0, count).map(({ item }) => ({ ...item, size }));
          return { items: dots, lines };
        }

        return { items, lines };
      }

      function cubicBezier(p0, p1, p2, p3, t) {
        const u = 1 - t;
        const tt = t * t, uu = u * u;
        const uuu = uu * u, ttt = tt * t;
        return {
          x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
          y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
        };
      }

      function cubicBezierTangent(p0, p1, p2, p3, t) {
        const u = 1 - t;
        return {
          x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
          y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y)
        };
      }

      function segmentsCross(a, b, c, d) {
        if (a === c || a === d) {
          const other = a === c ? d : c;
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          const otherAngle = Math.atan2(other.y - a.y, other.x - a.x);
          return Math.cos(angle - otherAngle) > 0.91;
        }
        const turn = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
        return Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) <= Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) &&
          Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) <= Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) &&
          turn(a, b, c) * turn(a, b, d) <= 0 && turn(c, d, a) * turn(c, d, b) <= 0;
      }

      function pointOnEdge(edge, rng, W, H) {
        const p = 0.08 + rng() * 0.84;
        if (edge === 0) return { x: p * W, y: 0.03 * H };
        if (edge === 1) return { x: 0.97 * W, y: p * H };
        if (edge === 2) return { x: p * W, y: 0.97 * H };
        return { x: 0.03 * W, y: p * H };
      }

      /* ======================================================================
         6. REBUILD ALL GEOMETRY LAYERS
         ====================================================================== */

      function getPointBounds(points) {
        return {
          left: Math.min(...points.map(point => point.x)),
          right: Math.max(...points.map(point => point.x)),
          top: Math.min(...points.map(point => point.y)),
          bottom: Math.max(...points.map(point => point.y))
        };
      }

      // Percorsi casuali dei corsi d'acqua, in coordinate del foglio (0–1), che escono dai bordi.
      // Scorrono tutti più o meno nella stessa direzione, distribuiti sul foglio.
      function makeRiverCourses(count, meander, random) {
        const baseAngle = random() * Math.PI * 2;
        const amplitude = .03 + meander * .2;
        return Array.from({ length: count }, (_, index) => {
          const angle = baseAngle + (random() - .5) * .3;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const center = ((index + .5) / count - .5) * .78 + (random() - .5) * .3 / count;
          const waves = [1, 2, 3].map(order => ({
            frequency: (2 + random() * 3) * order, phase: random() * Math.PI * 2, weight: 1 / order
          }));
          const nodes = 14;
          let drift = 0;
          return Array.from({ length: nodes + 1 }, (_, i) => {
            const along = -.95 + 1.9 * i / nodes;
            drift += (random() - .5) * amplitude * .45;
            const bend = waves.reduce((sum, wave) => sum + Math.sin(along * wave.frequency + wave.phase) * wave.weight, 0) / 1.83;
            const offset = center + amplitude * bend + drift;
            return [.5 + dx * along - dy * offset, .5 + dy * along + dx * offset];
          });
        });
      }

      // Parte della striscia orizzontale di un mattoncino che cade dentro il corso d'acqua.
      function ribbonRowSpans(edges, y) {
        const crossings = [];
        for (const [a, b] of edges) {
          if ((a.y > y) !== (b.y > y)) crossings.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y));
        }
        crossings.sort((p, q) => p - q);
        const spans = [];
        for (let i = 0; i + 1 < crossings.length; i += 2) spans.push([crossings[i], crossings[i + 1]]);
        return spans;
      }

      function createAquiferRibbon(upper, lower, pitch, W, H) {
        const points = upper.concat(lower.slice().reverse());
        const bounds = getPointBounds(points);
        const f = value => Number(value.toFixed(2));
        const centers = upper.map((u, i) => ({ x: (u.x + lower[i].x) / 2, y: (u.y + lower[i].y) / 2 }));
        const distances = [0];
        let first = Infinity, last = -Infinity;
        for (const [i, point] of centers.entries()) {
          if (i) distances.push(distances[i - 1] + Math.hypot(point.x - centers[i - 1].x, point.y - centers[i - 1].y));
          if (Math.abs(point.x) <= W / 2 && Math.abs(point.y) <= H / 2) {
            first = Math.min(first, distances[i]);
            last = distances[i];
          }
        }
        if (last <= first) {
          first = 0;
          last = distances.at(-1);
        }
        function nearestCenter(x, y) {
          let nearest = 0, minimum = Infinity;
          for (const [i, point] of centers.entries()) {
            const squared = (point.x - x) ** 2 + (point.y - y) ** 2;
            if (squared < minimum) {
              minimum = squared;
              nearest = i;
            }
          }
          return nearest;
        }
        const reachAt = (x, y) => clamp((distances[nearestCenter(x, y)] - first) / (last - first), 0, 1);
        // Posizione lungo tutto il percorso (0–1): serve a far scorrere l'acqua senza maschera.
        const alongAt = (x, y) => distances[nearestCenter(x, y)] / distances.at(-1);
        const block = pitch * 5.1;
        const strips = [];
        const edges = points.map((point, i) => [point, points[(i + 1) % points.length]]);
        const height = pitch * 0.72;
        for (let row = Math.floor(bounds.top / pitch); row * pitch < bounds.bottom; row++) {
          const shift = ((row % 2 + 2) % 2) * block * 0.5;
          const y = row * pitch;
          const rowEdges = edges.filter(([a, b]) => Math.max(a.y, b.y) >= y && Math.min(a.y, b.y) <= y + height);
          if (!rowEdges.length) continue;
          const left = Math.min(...rowEdges.map(([a, b]) => Math.min(a.x, b.x)));
          const right = Math.max(...rowEdges.map(([a, b]) => Math.max(a.x, b.x)));
          // Niente maschera: i mattoncini vengono tagliati sul bordo del fiume con una piccola
          // sporgenza casuale, così il bordo è appena frastagliato ma la forma resta pulita.
          const spans = ribbonRowSpans(rowEdges, y + height / 2);
          for (let col = Math.floor((left - shift) / block); col * block + shift < right; col++) {
            const brickX = col * block + shift;
            const brickWidth = block * 0.88;
            for (const [from, to] of spans) {
              const outLeft = (hash2D(row, col, 11) - .35) * pitch * .9;
              const outRight = (hash2D(row, col, 23) - .35) * pitch * .9;
              const x = Math.max(brickX, from - outLeft);
              const width = Math.min(brickX + brickWidth, to + outRight) - x;
              if (width < pitch * .6) continue;
              strips.push({
                reach: reachAt(x + width / 2, y + height / 2), along: alongAt(x + width / 2, y + height / 2), x, y, width, height,
                d: `M${f(x)} ${f(y)}H${f(x + width)}V${f(y + height)}H${f(x)}Z`
              });
            }
          }
        }
        return { strips };
      }

      function positionLayer(source, position, W, H) {
        const dx = (position?.x ?? 0) * W;
        const dy = (position?.y ?? 0) * H;
        const angle = position?.angle ?? 0;
        let rotation;
        if (angle && (source.items.length || source.lines.length)) {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          function include(x, y) {
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
          }
          for (const { x, y } of source.items) include(x, y);
          for (const { x1, y1, x2, y2 } of source.lines) {
            include(x1, y1);
            include(x2, y2);
          }
          rotation = { angle, x: (minX + maxX) / 2 + dx, y: (minY + maxY) / 2 + dy };
        }
        return {
          rotation,
          items: source.items.map(item => ({ ...item, x: item.x + dx, y: item.y + dy })),
          lines: source.lines.map(line => ({
            ...line, x1: line.x1 + dx, y1: line.y1 + dy, x2: line.x2 + dx, y2: line.y2 + dy
          }))
        };
      }

      const generatedLayers = new Map();

      function effectType(effect) {
        return effect.type ?? effect.id;
      }

      function effectLabel(effect) {
        return effect.level > 1 ? `${effect.name} · Livello ${effect.level}` : effect.name;
      }

      function effectsInRenderOrder() {
        return RENDER_ORDER_IDS.flatMap(id => state.effects.filter(effect => effectType(effect) === id));
      }

      function rebuildGeometry(category) {
        const { width: W, height: H } = FORMATS[state.format];
        if (!category) generatedLayers.clear();

        for (const effect of effectsInRenderOrder()) {
          if (category && effect.category !== category) continue;
          if (!effect.active) {
            generatedLayers.delete(effect.id);
            continue;
          }
          const type = effectType(effect);
          const index = RENDER_ORDER_IDS.indexOf(type) + ((effect.level ?? 1) - 1) * RENDER_ORDER_IDS.length;
          const layer = generateEffectLayer(effect, W, H, index);
          const glitchOrder = createRNG(hash2D(index, 738, state.variation) * 0x100000000);
          const cloudScale = 15 / Math.min(W, H);
          for (const item of layer.items) {
            item.glitchDelay = glitchOrder();
            if (type === 'emissioni') {
              item.cloudX = item.x * cloudScale;
              item.cloudY = item.y * cloudScale;
            }
          }
          for (const line of layer.lines) line.glitchDelay = glitchOrder();
          generatedLayers.set(effect.id, layer);
        }
        if (!category) updateMoveControls();
        renderPositionedLayers();
        updateVideoEffectOptions();
      }

      function renderPositionedLayers() {
        const { width: W, height: H } = FORMATS[state.format];
        state.layers.clear();
        let total = 0;
        for (const { id } of effectsInRenderOrder()) {
          const source = generatedLayers.get(id);
          if (!source) continue;
          const layer = positionLayer(source, state.move.positions.get(id), W, H);
          state.layers.set(id, layer);
          total += layer.items.length + layer.lines.length;
        }

        if (state.bold.enabled) {
          const { width: W, height: H } = FORMATS[state.format];
          total = getBoldComposition(W, H).count;
        }
        document.getElementById('particleCountBadge').textContent = `${total} geometrie`;
        if (state.anim.mode === 'effects-preview') updateEffectsPreviewStatus();
        renderCanvas(state.anim.progress);
      }

      /* ======================================================================
         7. ANIMATION EASING & VISIBILITY EVALUATION
         ====================================================================== */

      function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
      }

      // true = gli elementi compaiono di colpo; false = crescita morbida (versione precedente).
      const DIRECT_APPEAR = true;

      function smoothMotion(value) {
        const t = clamp(value, 0, 1);
        return t * t * (3 - 2 * t);
      }

      function pylonImpulse(rank, time) {
        const pulse = 0.5 + 0.5 * Math.sin((rank * 2.8 - time * 0.60) * Math.PI * 2);
        return smoothMotion((pulse - 0.55) / 0.45) * 0.82;
      }

      function emissionVisibility(item, level, time) {
        const clock = time * 0.12;
        const frame = Math.floor(clock);
        const blend = smoothMotion(clock - frame);
        const seed = state.variation;

        function cloudAt(moment) {
          const coarse = hash2D(moment, 0, seed) * 97;
          const detail = hash2D(moment, 1, seed) * 53;
          return 0.7 * noise2D(item.cloudX + coarse, item.cloudY + coarse, seed)
            + 0.3 * noise2D(item.cloudX * 2.3 + detail, item.cloudY * 2.3 + detail, seed);
        }

        // Il retino resta fermo mentre due campi di densità si scambiano.
        const contrast = Math.hypot(blend, 1 - blend);
        const density = 0.5 + (cloudAt(frame) * (1 - blend) + cloudAt(frame + 1) * blend - 0.5) / contrast;
        const threshold = 0.61 + 0.07 * (1 - level / 3);
        const coverage = 0.9 * smoothMotion((density - threshold + 0.02) / 0.04);
        const tick = Math.floor(time * 0.5 + item.glitchDelay * 9);
        const keep = hash2D(Math.floor(item.glitchDelay * 65536), tick, seed);
        return smoothMotion((coverage - keep) / 0.04);
      }

      function plotterVisible(progress, delay) {
        return progress >= 0.999 || (progress > 0.001 && plotterGlitchProgress(progress, delay) > 0);
      }

      function simulatorItemAnim(item, progress, effect, time) {
        const rank = item.order;
        const type = effectType(effect);
        const revealByPlotter = type !== 'calore' && type !== 'emissioni';
        const alpha = revealByPlotter ? Number(plotterVisible(progress, item.glitchDelay)) : 1;
        const anim = { alpha, scale: 1, dx: 0, dy: 0 };
        if (!alpha) return anim;

        switch (type) {
          case 'calore':
            anim.alpha = progress > 0.87 * rank + .024 ? 0.95 : 0;
            break;
          case 'emissioni': {
            // La timeline accende o spegne ogni quadratino; la nube mantiene il suo movimento.
            const enabled = progress > 0 && (progress >= 1 || item.glitchDelay < progress);
            anim.alpha = enabled ? .72 * emissionVisibility(item, effectLevel(effect.intensity), time) : 0;
            break;
          }
          case 'comunita': {
            anim.spike = item.spike * smoothMotion((progress - .18) / .75);
            const offset = item.glitchDelay * Math.PI * 2;
            const phase = offset + time * .85;
            const distance = item.size * (.35 + item.spike * .25);
            const vibration = item.size * .12 * anim.spike ** 2;
            anim.dx = Math.cos(phase) * distance + Math.sin(time * 47 + offset) * vibration;
            anim.dy = Math.sin(phase * 1.27) * distance + Math.cos(time * 43 + offset * 1.7) * vibration;
            break;
          }
          case 'posti-di-lavoro':
          case 'flora-fauna': {
            const job = type === 'posti-di-lavoro';
            if (!job && item.glitchDelay < 0.5) break;
            const distance = item.size * (job ? 0.33 : 0.38);
            const phase = item.glitchDelay * Math.PI * 2 + time * (job ? 1.2 : 1.65);
            anim.dx = Math.cos(phase) * distance;
            anim.dy = Math.sin(phase * 1.43) * distance;
            break;
          }
          case 'tralicci':
            anim.light = pylonImpulse(rank, time);
            break;
        }
        return anim;
      }

      function motionColor(color, anim) {
        const light = anim.light || 0;
        if (!light) return color;
        const hex = Number.parseInt(color.slice(1), 16);
        const target = [16, 8, 0].map((shift, index) => {
          const value = (hex >> shift) & 255;
          return Math.round(value + ([255, 255, 219][index] - value) * light);
        });
        return `rgb(${target.join(',')})`;
      }

      function isContinuousMode() {
        return state.anim.mode === 'continuous' || state.anim.mode === 'continuous-paused';
      }

      function usesSimulatorMotion() {
        return state.anim.style === 'simulator' || isContinuousMode();
      }

      function computeItemAnim(item, globalProgress, W, H, effect, time, simulatorMotion, style) {
        if (simulatorMotion) return simulatorItemAnim(item, globalProgress, effect, time);
        if (globalProgress >= 0.999) return { alpha: 1, scale: 1, dx: 0, dy: 0 };
        if (globalProgress <= 0.001) return { alpha: 0, scale: 0, dx: 0, dy: 0 };

        let delay = item.order;

        if (style === 'plotter-glitch') {
          delay = item.glitchDelay;
        } else if (style === 'wave') {
          delay = clamp((item.x / W) * 0.65 + (item.y / H) * 0.35, 0, 1);
        } else if (style === 'pop-scale') {
          delay = item.order * 0.7;
        }

        const windowSize = 0.28;
        const localT = style === 'plotter-glitch'
          ? plotterGlitchProgress(globalProgress, delay)
          : clamp((globalProgress * (1 + windowSize) - delay) / windowSize, 0, 1);

        if (localT <= 0) return { alpha: 0, scale: 0, dx: 0, dy: 0 };

        // Comparsa diretta: ogni elemento appare di colpo, intero, senza easing.
        if (DIRECT_APPEAR) return { alpha: 1, scale: 1, dx: 0, dy: 0 };

        if (style === 'plotter-glitch') {
          // Comparsa a scala pulita, senza rimbalzo: ordine casuale e
          // durata diversa per ogni elemento.
          return {
            alpha: Math.min(1, localT * 3),
            scale: easeOutCubic(localT),
            dx: 0, dy: 0
          };
        }

        if (style === 'pop-scale') {
          return {
            alpha: Math.min(1, localT * 1.8),
            scale: easeOutCubic(localT),
            dx: 0, dy: 0
          };
        }

        if (style === 'wave') {
          const e = easeOutCubic(localT);
          return {
            alpha: e,
            scale: 0.4 + 0.6 * e,
            dx: (1 - e) * -12,
            dy: 0
          };
        }

        // Default: 'param-logic'
        const e = easeOutCubic(localT);
        return {
          alpha: e,
          scale: 0.25 + 0.75 * e,
          dx: 0,
          dy: 0
        };
      }

      /* ======================================================================
         8. CANVAS RENDERER (60FPS)
         ====================================================================== */

      const canvas = document.getElementById('identityCanvas');

      // La falda passa dall'acqua sporca a quella pulita con una breve sfumatura; nessun'altra variazione.
      const AQUIFER_COLOR_STEPS = 12;
      const aquiferChannels = [STUDIO_EFFECT_COLORS.water, STUDIO_EFFECT_COLORS.contaminatedWater]
        .map(hex => [1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16)));
      const AQUIFER_COLORS = Array.from({ length: AQUIFER_COLOR_STEPS + 1 }, (_, index) => {
        const color = aquiferChannels[0].map((value, channel) =>
          Math.round(value + (aquiferChannels[1][channel] - value) * index / AQUIFER_COLOR_STEPS));
        return `rgb(${color.join(',')})`;
      });

      function aquiferColor(reach, contamination) {
        const strength = contamination / 100;
        const dirt = strength <= 0 ? 0 : strength >= 1 ? 1
          : smoothMotion((strength - reach + .045) / .09);
        return AQUIFER_COLORS[Math.round(dirt * AQUIFER_COLOR_STEPS)];
      }

      function aquiferFlow(item, progress) {
        const delay = item.order * .38;
        return clamp((progress - delay) / (1 - delay), 0, 1);
      }

      function drawAquiferSimulator(ctx, item, progress, contamination) {
        const flow = aquiferFlow(item, progress);
        if (!flow) return;
        ctx.save();
        ctx.translate(item.x, item.y);
        if (item.rot) ctx.rotate(item.rot);
        for (const strip of item.ribbon.strips) {
          if (strip.along > flow) continue;
          ctx.fillStyle = aquiferColor(strip.reach, contamination);
          ctx.fillRect(strip.x, strip.y, strip.width, strip.height);
        }
        ctx.restore();
      }

      function drawShapeCanvas(ctx, item, anim) {
        if (anim.alpha <= 0.01 || anim.scale <= 0.01) return;

        ctx.save();
        ctx.globalAlpha = anim.alpha * (item.opacity ?? 1);
        ctx.translate(item.x + anim.dx, item.y + anim.dy);
        if (item.rot) ctx.rotate(item.rot);
        ctx.scale(anim.scale, anim.scale);

        const s = item.size;
        ctx.fillStyle = motionColor(item.color, anim);
        ctx.strokeStyle = ctx.fillStyle;

        const motif = getVectorMotif(item);
        if (motif) {
          ctx.scale(item.w, item.h);
          for (const stroke of motif) {
            const strokeWidth = getMotifStrokeWidth(item, stroke);
            if (strokeWidth) {
              ctx.lineWidth = strokeWidth;
              ctx.stroke(stroke.path);
            } else {
              ctx.fillStyle = motionColor(stroke.fill || item.color, anim);
              ctx.fill(stroke.path);
            }
          }
          ctx.restore();
          return;
        }

        switch (item.shape) {
          case 'bar': {
            ctx.fillRect(-item.w / 2, -item.h / 2, item.w, item.h);
            break;
          }
          case 'capsule': {
            const w = item.w, h = item.h, r = h / 2;
            ctx.beginPath();
            ctx.roundRect(-w / 2, -h / 2, w, h, r);
            ctx.fill();
            break;
          }
          case 'triangle': {
            const r = s * 0.62;
            ctx.beginPath();
            ctx.moveTo(0, -r);
            ctx.lineTo(r * 0.86, r * 0.7);
            ctx.lineTo(-r * 0.86, r * 0.7);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'field-grid': {
            const { mesh, stroke } = item.field;
            ctx.lineWidth = stroke;
            ctx.stroke(mesh);
            break;
          }
          case 'community-dot': {
            const spike = anim.spike ?? item.spike;
            ctx.beginPath();
            if (spike <= .001) ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
            else {
              const points = communityOutline(s, spike);
              ctx.moveTo(...points[0]);
              for (const point of points.slice(1)) ctx.lineTo(...point);
              ctx.closePath();
            }
            ctx.fill();
            break;
          }
          case 'job-circle': {
            ctx.lineWidth = s * JOB_STROKE_RATIO;
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(0, 0, s * JOB_RADIUS_RATIO, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            break;
          }
          case 'flora-dot': {
            ctx.beginPath();
            ctx.arc(0, 0, s * FLORA_RADIUS_RATIO, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'hollow-circle': {
            ctx.lineWidth = Math.max(1.6, s * 0.22);
            ctx.beginPath();
            ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
            ctx.stroke();
            break;
          }
          case 'plus': {
            const arm = s * 0.56;
            ctx.lineWidth = Math.max(2.2, s * 0.28);
            ctx.beginPath();
            ctx.moveTo(-arm, 0); ctx.lineTo(arm, 0);
            ctx.moveTo(0, -arm); ctx.lineTo(0, arm);
            ctx.stroke();
            break;
          }
          case 'zigzag': {
            const w = item.w * 0.5, h = item.h * 0.45;
            ctx.lineWidth = Math.max(1.8, s * 0.2);
            ctx.lineJoin = 'miter';
            ctx.beginPath();
            ctx.moveTo(-w, h);
            ctx.lineTo(-w * 0.33, -h);
            ctx.lineTo(w * 0.33, h);
            ctx.lineTo(w, -h);
            ctx.stroke();
            break;
          }
          case 'hollow-rect': {
            ctx.lineWidth = Math.max(1.6, s * 0.18);
            ctx.strokeRect(-item.w / 2, -item.h / 2, item.w, item.h);
            break;
          }
          case 'square': {
            ctx.fillRect(-s / 2, -s / 2, s, s);
            break;
          }
          case 'halftone': {
            ctx.beginPath();
            ctx.arc(0, 0, s * HALFTONE_RADIUS_RATIO, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'wave': {
            ctx.lineWidth = Math.max(1.6, item.h);
            ctx.beginPath();
            const hw = item.w / 2;
            ctx.moveTo(-hw, 0);
            ctx.quadraticCurveTo(-hw * 0.5, -item.h * 1.1, 0, 0);
            ctx.quadraticCurveTo(hw * 0.5, item.h * 1.1, hw, 0);
            ctx.stroke();
            break;
          }
        }
        ctx.restore();
      }

      function getGridMetrics(W, H) {
        return getStudioGridMetrics(W, H, state.grid);
      }

      function updateGridPreview() {
        const { width: W, height: H } = FORMATS[state.format];
        renderStudioGrid(document.getElementById('layoutGrid'), W, H, state.grid);
      }

      function textFont(block) {
        return `${block.size}px "Eiffel-${block.font}", sans-serif`;
      }

      function textOrigin(block, grid, lineCount, column, row) {
        const { inset, gutter, cellWidth, cellHeight } = grid;
        const height = block.size + (lineCount - 1) * block.size * 1.1;
        const offset = block.vertical === 'bottom' ? Math.max(0, cellHeight - height) : 0;
        return {
          x: inset + (column - 1) * (cellWidth + gutter)
            + cellWidth * ({ left: 0, center: .5, right: 1 }[block.align] ?? 0),
          y: inset + (row - 1) * (cellHeight + gutter) + offset + block.size * 0.84
        };
      }

      function getTypographyArtwork(W, H) {
        const { enabled, position, blocks } = state.typography;
        const grid = getGridMetrics(W, H);
        const ratio = CLOUD_EDITION_LOGO.width / CLOUD_EDITION_LOGO.height;
        const width = Math.min(W * (state.format === 'a4' ? 0.52 : 0.47), H * 0.48 * ratio);
        const height = width / ratio;
        const x = position === 'center' ? (W - width) / 2 : grid.inset;
        const y = position === 'center' ? (H - height) / 2
          : position === 'top-left' ? grid.inset : H - grid.inset - height - Math.min(W, H) * 0.045;
        const logo = enabled ? { x, y, width, height, scale: width / CLOUD_EDITION_LOGO.width } : null;

        const lines = blocks.flatMap(block => {
          if (!block.text.trim()) return [];
          const textLines = block.text.split('\n');
          const col = Math.min(block.column, state.grid.columns);
          const row = Math.min(block.row, state.grid.rows);
          const origin = textOrigin(block, grid, textLines.length, col, row);
          return textLines.map((text, i) => ({
            text, x: origin.x, y: origin.y + i * block.size * 1.1,
            font: block.font, size: block.size, align: block.align ?? 'left', color: typographyColor()
          }));
        });
        return { logo, lines };
      }

      function measureTextBlock(ctx, block, lines) {
        ctx.save();
        ctx.font = textFont(block);
        ctx.textAlign = block.align ?? 'left';
        ctx.textBaseline = 'alphabetic';
        const bounds = { left: 0, right: 0, top: 0, bottom: 0 };
        lines.forEach((line, index) => {
          if (!line.trim()) return;
          const metrics = ctx.measureText(line);
          const baseline = index * block.size * 1.1;
          bounds.left = Math.min(bounds.left, -metrics.actualBoundingBoxLeft);
          bounds.right = Math.max(bounds.right, metrics.actualBoundingBoxRight);
          bounds.top = Math.min(bounds.top, baseline - metrics.actualBoundingBoxAscent);
          bounds.bottom = Math.max(bounds.bottom, baseline + metrics.actualBoundingBoxDescent);
        });
        ctx.restore();
        return bounds;
      }

      function placeTextBounds(bounds, origin) {
        return {
          left: bounds.left + origin.x, right: bounds.right + origin.x,
          top: bounds.top + origin.y, bottom: bounds.bottom + origin.y
        };
      }

      function intersects(a, b) {
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      }

      function randomizeTextPositions() {
        const { width: W, height: H } = FORMATS[state.format];
        const grid = getGridMetrics(W, H);
        const { columns, rows } = state.grid;
        const { logo } = getTypographyArtwork(W, H);
        const ctx = canvas.getContext('2d');
        const occupied = logo ? [{
          left: logo.x, right: logo.x + logo.width, top: logo.y, bottom: logo.y + logo.height
        }] : [];

        const placements = state.typography.blocks.filter(block => block.text.trim()).map(block => {
          const lines = block.text.split('\n');
          const bounds = measureTextBlock(ctx, block, lines);
          const candidates = [];
          const currentRow = Math.min(block.row, rows);
          const currentCol = Math.min(block.column, columns);
          for (let row = 1; row <= rows; row++) {
            for (let column = 1; column <= columns; column++) {
              const box = placeTextBounds(bounds, textOrigin(block, grid, lines.length, column, row));
              if (box.left < 0 || box.top < 0 || box.right > W || box.bottom > H) continue;
              if (occupied.some(other => intersects(box, other))) continue;
              candidates.push({ row, column, box, unchanged: row === currentRow && column === currentCol, order: Math.random() });
            }
          }
          candidates.sort((a, b) => Number(a.unchanged) - Number(b.unchanged) || a.order - b.order);
          return { block, candidates };
        }).sort((a, b) => a.candidates.length - b.candidates.length);

        const chosen = [];
        let remaining = 12000;
        function assign(index, allowSameCell) {
          if (index === placements.length) return true;
          for (const candidate of placements[index].candidates) {
            if (--remaining < 0) return false;
            if ((!allowSameCell && candidate.unchanged) || occupied.some(box => intersects(candidate.box, box))) continue;
            occupied.push(candidate.box);
            chosen[index] = candidate;
            if (assign(index + 1, allowSameCell)) return true;
            occupied.pop();
          }
          return false;
        }

        if (!assign(0, false)) {
          remaining = 12000;
          if (!assign(0, true)) return false;
        }
        placements.forEach(({ block }, index) => {
          block.row = chosen[index].row;
          block.column = chosen[index].column;
        });
        return true;
      }

      function getTypographyAlpha(progress) {
        return clamp(progress * 1.4, 0, 1);
      }

      function drawTypographyCanvas(ctx, artwork, progress) {
        const alpha = getTypographyAlpha(progress);
        if (alpha <= 0.01 || (!artwork.logo && !artwork.lines.length)) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textBaseline = 'alphabetic';

        if (artwork.logo) {
          const { x, y, scale } = artwork.logo;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(scale, scale);
          ctx.translate(-CLOUD_EDITION_LOGO.minX, -CLOUD_EDITION_LOGO.minY);
          ctx.fillStyle = typographyColor();
          for (const path of LOGO_PATHS) ctx.fill(path);
          ctx.restore();
        }
        for (const line of artwork.lines) {
          ctx.textAlign = line.align;
          ctx.font = textFont(line);
          ctx.fillStyle = line.color;
          ctx.fillText(line.text, line.x, line.y);
        }
        ctx.restore();
      }

      function getNoiseHatch(line, progress) {
        if (progress === 0) return;
        const { gap, stops } = line.hatch;
        const dx = line.x2 - line.x1, dy = line.y2 - line.y1;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length, ny = dx / length;
        // Comparsa come i pallini del calore: prima le zone più calde, poi i bordi.
        const coordinates = stops.map(({ t, width, order }) => ({
          x: line.x1 + dx * t, y: line.y1 + dy * t,
          halfWidth: gap * width * smoothMotion((progress - order * .73) / .26) / 2
        }));
        if (coordinates.every(point => point.halfWidth <= 0.01)) return;
        const front = coordinates.map(({ x, y, halfWidth }) => [x + nx * halfWidth, y + ny * halfWidth]);
        const back = coordinates.map(({ x, y, halfWidth }) => [x - nx * halfWidth, y - ny * halfWidth]).reverse();
        return [...front, ...back];
      }

      function drawNoiseHatch(ctx, line, progress) {
        const points = getNoiseHatch(line, progress);
        if (!points) return;
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
        ctx.fillStyle = line.color;
        ctx.fill();
      }

      function getConnectorStops(line, time) {
        const [start, end] = line.motionSpan;
        const samples = Math.max(2, Math.ceil(Math.abs(end - start) * 24));
        return Array.from({ length: samples + 1 }, (_, i) => {
          const t = i / samples;
          const light = pylonImpulse(start + (end - start) * t, time);
          return { t, color: motionColor(line.color, { light }) };
        });
      }

      function getConnectorPaint(ctx, line, anim, time, simulatorMotion) {
        if (!simulatorMotion || !line.motionSpan) return motionColor(line.color, anim);
        const gradient = ctx.createLinearGradient(line.x1, line.y1, line.x2, line.y2);
        for (const { t, color } of getConnectorStops(line, time)) {
          gradient.addColorStop(t, color);
        }
        return gradient;
      }

      function connectorAnimation(line, W, H, effect, { progress, time, simulatorMotion, style }) {
        const { x1, y1, x2, y2, order, glitchDelay } = line;
        const mid = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, order, glitchDelay };
        return computeItemAnim(mid, progress, W, H, effect, time, simulatorMotion, style);
      }

      // L'export SVG usa i tempi dell'ultimo disegno sull'anteprima, anche durante la riproduzione.
      let previewFrame;

      function animationFrame(progress, time) {
        const simulatorMotion = usesSimulatorMotion();
        const effectsPreview = state.anim.mode === 'effects-preview';
        return {
          progress, time, simulatorMotion, style: state.anim.style,
          acousticTime: effectsPreview ? state.anim.previewTime : simulatorMotion ? time : null,
          contamination: new Map(state.aquiferLevels)
        };
      }

      const referencePhoto = { image: null, url: null, opacity: .6 };

      function drawReferencePhoto(ctx, W, H) {
        const { image, opacity } = referencePhoto;
        if (!image) return;
        // Adatta la foto al foglio riempiendolo (come background-size: cover).
        const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight);
        const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
        ctx.save();
        ctx.globalAlpha = opacity;
        ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
        ctx.restore();
      }

      function renderCanvas(progress, targetCanvas = canvas, pixelSize, background = state.background,
        time = state.anim.motionTime, frame = animationFrame(progress, time), effectIds) {
        const { width: W, height: H } = FORMATS[state.format];
        const [pixelWidth, pixelHeight] = pixelSize ?? [W, H];
        if (targetCanvas.width !== pixelWidth || targetCanvas.height !== pixelHeight) {
          targetCanvas.width = pixelWidth;
          targetCanvas.height = pixelHeight;
        }

        const ctx = targetCanvas.getContext('2d');
        ctx.setTransform(pixelWidth / W, 0, 0, pixelHeight / H, 0, 0);
        ctx.clearRect(0, 0, W, H);

        const bgInfo = STUDIO_BACKGROUNDS[background];
        if (bgInfo.hex) {
          ctx.fillStyle = bgInfo.hex;
          ctx.fillRect(0, 0, W, H);
        }
        // La foto di riferimento compare solo nell'anteprima, mai nelle esportazioni.
        if (targetCanvas === canvas) drawReferencePhoto(ctx, W, H);

        const { simulatorMotion, contamination, style } = frame;
        if (targetCanvas === canvas) previewFrame = frame;
        if (state.bold.enabled) {
          StudioBold.draw(ctx, getBoldComposition(W, H), { progress, time, motion: simulatorMotion, style });
          drawTypographyCanvas(ctx, getTypographyArtwork(W, H), progress);
          return;
        }
        // Draw all active layers
        state.layers.forEach((layer, effectId) => {
          if (effectIds && !effectIds.has(effectId)) return;
          const effect = state.effects.find(entry => entry.id === effectId);
          if (layer.rotation) {
            const { x, y, angle } = layer.rotation;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle * Math.PI / 180);
            ctx.translate(-x, -y);
          }
          // 1. Connector lines (e.g. Tralicci vectors)
          for (let i = 0; i < layer.lines.length; i++) {
            const ln = layer.lines[i];
            if (ln.hatch) {
              drawNoiseHatch(ctx, ln, progress);
              continue;
            }
            const anim = connectorAnimation(ln, W, H, effect, frame);
            if (anim.alpha <= 0.01) continue;

            ctx.save();
            ctx.globalAlpha = anim.alpha * (ln.opacity ?? 0.85);
            ctx.strokeStyle = getConnectorPaint(ctx, ln, anim, time, simulatorMotion);
            ctx.lineWidth = ln.strokeWidth * (anim.strokeScale ?? 1);
            if (effectType(effect) === 'tralicci') ctx.setLineDash(getPylonDash(ln));
            ctx.beginPath();
            ctx.moveTo(ln.x1, ln.y1);
            const ex = ln.x1 + (ln.x2 - ln.x1) * Math.min(1, anim.scale);
            const ey = ln.y1 + (ln.y2 - ln.y1) * Math.min(1, anim.scale);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            ctx.restore();
          }

          // 2. Micro-geometry items
          for (let i = 0; i < layer.items.length; i++) {
            const item = layer.items[i];
            if (item.ribbon) {
              drawAquiferSimulator(ctx, item, progress, contamination.get(effectId) ?? effect.contamination);
              continue;
            }
            const anim = computeItemAnim(item, progress, W, H, effect, time, simulatorMotion, style);
            drawShapeCanvas(ctx, item, anim);
          }
          if (layer.rotation) ctx.restore();
        });

        // 3. Optional Typography Overlay
        if (!effectIds) drawTypographyCanvas(ctx, getTypographyArtwork(W, H), progress);
      }

      /* ======================================================================
         9. MOTION LOOP (60FPS RAF)
         ====================================================================== */

      const INTRO_SECONDS = 1.8;
      const OUTRO_SECONDS = 1.5;

      function animTick(now) {
        if (!state.anim.lastTime) state.anim.lastTime = now;
        const dt = Math.min(0.05, (now - state.anim.lastTime) / 1000);
        state.anim.lastTime = now;
        if (state.anim.isRecording) {
          requestAnimationFrame(animTick);
          return;
        }

        const speed = state.anim.speed;
        const inDur = INTRO_SECONDS / speed;
        const outDur = OUTRO_SECONDS / speed;
        const holdDur = 1.2 / speed;
        const pauseDur = 0.45 / speed;

        let needsRender = false;
        const simulatorMotion = usesSimulatorMotion();
        if (simulatorMotion && state.anim.mode !== 'static' && state.anim.mode !== 'continuous-paused'
          && state.anim.mode !== 'effects-preview'
          && (state.anim.mode !== 'loop' || state.anim.phase !== 'pause')) {
          state.anim.motionTime += dt * speed;
        }

        if (state.anim.mode === 'continuous') {
          needsRender = true;
        } else if (state.anim.mode === 'in') {
          state.anim.progress = Math.min(1, state.anim.progress + dt / inDur);
          needsRender = true;
          if (state.anim.progress >= 1) {
            state.anim.previewTime = state.anim.motionTime;
            setAnimationMode('effects-preview');
            updateEffectsPreviewStatus();
          }
        } else if (state.anim.mode === 'out') {
          state.anim.progress = Math.max(0, state.anim.progress - dt / outDur);
          needsRender = true;
          if (state.anim.progress <= 0) {
            setAnimationMode('static');
            updateAnimStatusUI('USCITO');
          }
        } else if (state.anim.mode === 'loop') {
          if (state.anim.phase === 'in') {
            state.anim.progress = Math.min(1, state.anim.progress + dt / inDur);
            needsRender = true;
            if (state.anim.progress >= 1) {
              state.anim.phase = 'hold';
              state.anim.phaseTimer = 0;
              updateAnimStatusUI('SOSTA');
            }
          } else if (state.anim.phase === 'hold') {
            state.anim.phaseTimer += dt;
            needsRender = simulatorMotion;
            if (state.anim.phaseTimer >= holdDur) {
              state.anim.phase = 'out';
              updateAnimStatusUI('USCITA');
            }
          } else if (state.anim.phase === 'out') {
            state.anim.progress = Math.max(0, state.anim.progress - dt / outDur);
            needsRender = true;
            if (state.anim.progress <= 0) {
              state.anim.phase = 'pause';
              state.anim.phaseTimer = 0;
              updateAnimStatusUI('PAUSA');
            }
          } else if (state.anim.phase === 'pause') {
            state.anim.phaseTimer += dt;
            if (state.anim.phaseTimer >= pauseDur) {
              state.anim.phase = 'in';
              updateAnimStatusUI('INGRESSO');
            }
          }
        }

        for (const effect of state.effects) {
          if (effect.contamination === undefined) continue;
          const current = state.aquiferLevels.get(effect.id) ?? effect.contamination;
          const delta = effect.contamination - current;
          if (delta) {
            const step = dt * 62;
            state.aquiferLevels.set(effect.id, current + Math.sign(delta) * Math.min(step, Math.abs(delta)));
            needsRender ||= effect.active;
          }
        }

        if (needsRender) {
          renderCanvas(state.anim.progress);
          syncTimelineUI();
        }

        requestAnimationFrame(animTick);
      }

      function setAnimationMode(mode) {
        state.anim.mode = mode;
        document.getElementById('btnAnimContinuous').setAttribute('aria-pressed', String(mode === 'continuous'));
      }

      function syncTimelineUI() {
        const scrubber = document.getElementById('timelineScrubber');
        const pct = document.getElementById('timelinePercent');
        scrubber.value = state.anim.progress.toFixed(3);
        pct.textContent = `${Math.round(state.anim.progress * 100)}%`;
      }

      function updateAnimStatusUI(label) {
        document.getElementById('animStatusLabel').textContent = label;
      }

      function updateEffectsPreviewStatus() {
        updateAnimStatusUI('STATICO');
      }

      /* ======================================================================
         10. EXPORT ENGINE: LAYERED SVG, HIGH-RES PNG, WEBM VIDEO
         ====================================================================== */

      function buildSVGString(frame = previewFrame ?? animationFrame(state.anim.progress, state.anim.motionTime)) {
        const { width: W, height: H, printSize } = FORMATS[state.format];
        const { progress, time, simulatorMotion, contamination, style } = frame;
        const bgInfo = STUDIO_BACKGROUNDS[state.background];
        const r = n => Number(n.toFixed(2));
        const opacity = value => value === 1 ? '' : ` opacity="${value.toFixed(4)}"`;
        const pointsAttr = points => points.map(([x, y]) => `${r(x)},${r(y)}`).join(' ');
        const artwork = getTypographyArtwork(W, H);

        const parts = [];
        function gradient(id, { x: x1, y: y1 }, { x: x2, y: y2 }, stops) {
          parts.push(`    <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}">`);
          for (const { t, color, alpha } of stops) {
            parts.push(`      <stop offset="${t}" stop-color="${color}"${alpha === undefined ? '' : ` stop-opacity="${alpha}"`}/>`);
          }
          parts.push('    </linearGradient></defs>');
          return `url(#${id})`;
        }
        parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
        const [width, height] = printSize ? printSize.map(cm => cm + 'cm') : [W, H];
        parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${width}" height="${height}" overflow="hidden">`);

        if (bgInfo.hex) {
          parts.push(`  <g id="background"><rect width="${W}" height="${H}" fill="${bgInfo.hex}"/></g>`);
        }

        if (state.bold.enabled) {
          parts.push(StudioBold.svg(getBoldComposition(W, H), { progress, time, motion: simulatorMotion, style }));
        }
        if (!state.bold.enabled) state.layers.forEach((layer, effectId) => {
          const eff = state.effects.find(e => e.id === effectId);
          if (layer.items.length === 0 && layer.lines.length === 0) return;
          const groupStart = parts.length;
          const rotation = layer.rotation;
          const transform = rotation ? ` transform="rotate(${rotation.angle} ${r(rotation.x)} ${r(rotation.y)})"` : '';
          parts.push(`  <g id="${effectId}" data-name="${effectLabel(eff)}"${transform}>`);

          // Connector lines
          for (const [index, ln] of layer.lines.entries()) {
            if (ln.hatch) {
              const points = getNoiseHatch(ln, progress);
              if (points) parts.push(`    <polygon points="${pointsAttr(points)}" fill="${ln.color}"/>`);
              continue;
            }
            const anim = connectorAnimation(ln, W, H, eff, frame);
            if (anim.alpha <= 0.01) continue;
            const end = Math.min(1, anim.scale);
            const x2 = ln.x1 + (ln.x2 - ln.x1) * end;
            const y2 = ln.y1 + (ln.y2 - ln.y1) * end;
            const paint = simulatorMotion && ln.motionSpan
              ? gradient(`${effectId}-line-${index}`, { x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 }, getConnectorStops(ln, time))
              : motionColor(ln.color, anim);
            const dash = effectType(eff) === 'tralicci' ? ` stroke-dasharray="${getPylonDash(ln).map(r).join(' ')}"` : '';
            parts.push(`    <line x1="${r(ln.x1)}" y1="${r(ln.y1)}" x2="${r(x2)}" y2="${r(y2)}" stroke="${paint}" stroke-width="${r(ln.strokeWidth * (anim.strokeScale ?? 1))}"${opacity(anim.alpha * (ln.opacity ?? .85))}${dash}/>`);
          }

          // Micro-geometries
          for (const item of layer.items) {
            const s = item.size;
            const rotDeg = item.rot ? r(item.rot * 180 / Math.PI) : 0;
            if (item.ribbon) {
              const flow = aquiferFlow(item, progress);
              if (!flow) continue;
              parts.push(`    <g transform="translate(${r(item.x)},${r(item.y)}) rotate(${rotDeg})">`);
              const bands = new Map();
              for (const strip of item.ribbon.strips) {
                if (strip.along > flow) continue;
                const color = aquiferColor(strip.reach, contamination.get(effectId) ?? eff.contamination);
                bands.set(color, (bands.get(color) ?? '') + strip.d);
              }
              for (const [color, d] of bands) parts.push(`      <path d="${d}" fill="${color}"/>`);
              parts.push('    </g>');
              continue;
            }
            const anim = computeItemAnim(item, progress, W, H, eff, time, simulatorMotion, style);
            if (anim.alpha <= 0.01 || anim.scale <= 0.01) continue;
            const transform = `translate(${r(item.x + anim.dx)},${r(item.y + anim.dy)})`
              + (rotDeg ? ` rotate(${rotDeg})` : '') + (anim.scale === 1 ? '' : ` scale(${anim.scale})`);
            const alpha = opacity(anim.alpha * (item.opacity ?? 1));
            const tf = ` transform="${transform}"${alpha}`;
            const color = motionColor(item.color, anim);
            const motif = getVectorMotif(item);
            if (motif) {
              const scaled = `${transform} scale(${r(item.w)},${r(item.h)})`;
              for (const stroke of motif) {
                const strokeWidth = getMotifStrokeWidth(item, stroke);
                const paint = strokeWidth
                  ? `fill="none" stroke="${color}" stroke-width="${strokeWidth}"`
                  : `fill="${motionColor(stroke.fill || item.color, anim)}"`;
                parts.push(`    <path transform="${scaled}" d="${stroke.d}" ${paint}${alpha}/>`);
              }
              continue;
            }

            switch (item.shape) {
              case 'bar':
                parts.push(`    <rect${tf} x="${r(-item.w/2)}" y="${r(-item.h/2)}" width="${r(item.w)}" height="${r(item.h)}" fill="${color}"/>`);
                break;
              case 'capsule':
                parts.push(`    <rect${tf} x="${r(-item.w/2)}" y="${r(-item.h/2)}" width="${r(item.w)}" height="${r(item.h)}" rx="${r(item.h/2)}" fill="${color}"/>`);
                break;
              case 'triangle': {
                const tr = s * 0.62;
                const pts = `0,${r(-tr)} ${r(tr*0.86)},${r(tr*0.7)} ${r(-tr*0.86)},${r(tr*0.7)}`;
                parts.push(`    <polygon${tf} points="${pts}" fill="${color}"/>`);
                break;
              }
              case 'field-grid': {
                const { grid, stroke } = item.field;
                parts.push(`    <path${tf} d="${grid}" fill="none" stroke="${color}" stroke-width="${r(stroke)}"/>`);
                break;
              }
              case 'community-dot': {
                const spike = anim.spike ?? item.spike;
                if (spike <= .001) parts.push(`    <circle${tf} r="${r(s / 2)}" fill="${color}"/>`);
                else {
                  const pts = pointsAttr(communityOutline(s, spike));
                  parts.push(`    <polygon${tf} points="${pts}" fill="${color}"/>`);
                }
                break;
              }
              case 'job-circle':
                parts.push(`    <circle${tf} r="${r(s * JOB_RADIUS_RATIO)}" fill="#FFFFFF" stroke="${color}" stroke-width="${r(s * JOB_STROKE_RATIO)}"/>`);
                break;
              case 'flora-dot':
                parts.push(`    <circle${tf} r="${r(s * FLORA_RADIUS_RATIO)}" fill="${color}"/>`);
                break;
              case 'hollow-circle': {
                const sw = r(Math.max(1.6, s * 0.22));
                parts.push(`    <circle${tf} r="${r(s*0.45)}" fill="none" stroke="${color}" stroke-width="${sw}"/>`);
                break;
              }
              case 'plus': {
                const arm = r(s * 0.56);
                const sw = r(Math.max(2.2, s * 0.28));
                parts.push(`    <path${tf} d="M${-arm},0 H${arm} M0,${-arm} V${arm}" stroke="${color}" stroke-width="${sw}" fill="none"/>`);
                break;
              }
              case 'zigzag': {
                const w = item.w * 0.5, h = item.h * 0.45;
                const sw = r(Math.max(1.8, s * 0.2));
                const pts = `${r(-w)},${r(h)} ${r(-w*0.33)},${r(-h)} ${r(w*0.33)},${r(h)} ${r(w)},${r(-h)}`;
                parts.push(`    <polyline${tf} points="${pts}" fill="none" stroke="${color}" stroke-width="${sw}"/>`);
                break;
              }
              case 'hollow-rect': {
                const sw = r(Math.max(1.6, s * 0.18));
                parts.push(`    <rect${tf} x="${r(-item.w/2)}" y="${r(-item.h/2)}" width="${r(item.w)}" height="${r(item.h)}" fill="none" stroke="${color}" stroke-width="${sw}"/>`);
                break;
              }
              case 'square':
                parts.push(`    <rect${tf} x="${r(-s/2)}" y="${r(-s/2)}" width="${r(s)}" height="${r(s)}" fill="${color}"/>`);
                break;
              case 'halftone':
                parts.push(`    <circle${tf} r="${r(s * HALFTONE_RADIUS_RATIO)}" fill="${color}"/>`);
                break;
              case 'wave': {
                const hw = item.w / 2;
                const sw = r(Math.max(1.6, item.h));
                const d = `M${r(-hw)},0 Q${r(-hw*0.5)},${r(-item.h*1.1)} 0,0 Q${r(hw*0.5)},${r(item.h*1.1)} ${r(hw)},0`;
                parts.push(`    <path${tf} d="${d}" fill="none" stroke="${color}" stroke-width="${sw}"/>`);
                break;
              }
            }
          }
          if (parts.length === groupStart + 1) parts.pop();
          else parts.push('  </g>');
        });

        const typographyAlpha = getTypographyAlpha(progress);
        if (typographyAlpha > .01 && (artwork.logo || artwork.lines.length)) {
          const esc = str => str.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          parts.push('  <g id="typography-overlay">');
          if (artwork.logo) {
            const { x, y, scale } = artwork.logo;
            parts.push(`    <g id="poster-logo" role="img" aria-label="The Clouded Issue" fill="${typographyColor()}" transform="translate(${r(x)} ${r(y)}) scale(${scale.toFixed(6)}) translate(${-CLOUD_EDITION_LOGO.minX} ${-CLOUD_EDITION_LOGO.minY})">`);
            for (const path of CLOUD_EDITION_LOGO.paths) parts.push(`      <path d="${path}"${opacity(typographyAlpha)}/>`);
            parts.push('    </g>');
          }
          for (const {x, y, font, size, align, color, text} of artwork.lines) {
            const anchor = { left: 'start', center: 'middle', right: 'end' }[align];
            parts.push(`    <text x="${r(x)}" y="${r(y)}" text-anchor="${anchor}" xml:space="preserve" font-family="Eiffel-${font}, sans-serif" font-size="${size}" fill="${color}"${opacity(typographyAlpha)}>${esc(text)}</text>`);
          }
          parts.push('  </g>');
        }

        parts.push(`</svg>`);
        return parts.join('\n');
      }

      function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }

      const fontData = new Map();

      function getSVGFont(font) {
        if (!fontData.has(font)) {
          const data = fetch(`Assets/fonts/BVHEiffelTrial-${font}.otf`).then(response => {
            if (!response.ok) throw new Error(`Font Eiffel ${font}`);
            return response.blob();
          }).then(blob => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          })).catch(error => {
            fontData.delete(font);
            throw error;
          });
          fontData.set(font, data);
        }
        return fontData.get(font);
      }

      async function exportSVG() {
        try {
          const frame = previewFrame ?? animationFrame(state.anim.progress, state.anim.motionTime);
          const svg = buildSVGString(frame);
          const fonts = getTypographyAlpha(frame.progress) <= .01 ? []
            : [...new Set(state.typography.blocks.filter(block => block.text.trim()).map(block => block.font))];
          const sources = await Promise.allSettled(fonts.map(getSVGFont));
          const rules = sources.flatMap((source, index) => source.status === 'fulfilled' ? [
            `@font-face { font-family: 'Eiffel-${fonts[index]}'; src: url('${source.value}') format('opentype'); }`
          ] : []);
          const artwork = svg.replace('</svg>', `<defs><style>${rules.join('\n')}</style></defs>\n</svg>`);
          downloadBlob(new Blob([artwork], { type: 'image/svg+xml;charset=utf-8' }), 'the-clouded-issue.svg');
          showToast(rules.length === fonts.length ? 'SVG a livelli esportato' : 'SVG esportato. Alcuni font non sono stati incorporati.');
        } catch (err) {
          showToast("Errore durante l'esportazione SVG");
        }
      }

      async function exportPNG() {
        try {
          await document.fonts.ready;
          const exportCanvas = document.createElement('canvas');
          const { printSize } = FORMATS[state.format];
          const pixelSize = printSize?.map(cm => Math.round(cm / 2.54 * 300));
          renderCanvas(state.anim.progress, exportCanvas, pixelSize);
          exportCanvas.toBlob(blob => {
            if (!blob) return showToast('Errore esportazione PNG');
            downloadBlob(blob, `the-clouded-issue.png`);
            showToast('PNG ad alta risoluzione scaricato');
          }, 'image/png');
        } catch (err) {
          showToast('Errore durante l\'esportazione PNG');
        }
      }

      const alphaExporterUrl = new URL('video-export.js', document.currentScript.src).href;
      let alphaExporter;

      function loadAlphaExporter() {
        if (!alphaExporter) {
          alphaExporter = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = alphaExporterUrl;
            script.onload = resolve;
            script.onerror = () => {
              script.remove();
              reject(new Error('Esportazione MOV non disponibile'));
            };
            document.head.append(script);
          }).catch(error => {
            alphaExporter = undefined;
            throw error;
          });
        }
        return alphaExporter;
      }

      function showRecordingBadge(format, progress = 0) {
        const badge = document.getElementById('recordingBadge');
        badge.classList.toggle('hidden', !format);
        badge.classList.toggle('inline-flex', Boolean(format));
        if (format) badge.lastChild.textContent = ` ESPORTAZIONE ${format} · ${progress}%`;
      }

      const STUDIO_LOOP_SECONDS = 10;
      const STUDIO_VIDEO_FPS = 30;
      const STUDIO_TRANSITION_HOLD_FRAMES = STUDIO_VIDEO_FPS;

      function getVideoEffectIds() {
        return state.effects.filter(({ id }) => {
          const layer = state.layers.get(id);
          return layer && (layer.items.length || layer.lines.length);
        }).map(({ id }) => id);
      }

      function updateVideoEffectOptions() {
        const select = document.getElementById('videoEffects');
        const previous = select.value;
        const ids = getVideoEffectIds();
        select.replaceChildren(new Option('Tutti gli effetti attivi', ''),
          ...ids.map(id => new Option(effectLabel(state.effects.find(effect => effect.id === id)), id)));
        select.value = ids.includes(previous) ? previous : '';
        select.disabled = !ids.length;
        document.getElementById('btnExportIn').disabled = select.disabled;
        document.getElementById('btnExportOut').disabled = select.disabled;
        updateVideoSequenceControls();
      }

      function getVideoSequence() {
        return {
          in: document.getElementById('videoSequenceIn').checked,
          motion: document.getElementById('videoSequenceMotion').checked,
          out: document.getElementById('videoSequenceOut').checked
        };
      }

      function updateVideoSequenceControls() {
        const sequence = getVideoSequence();
        document.getElementById('videoSequenceSeconds').disabled = !sequence.motion;
        document.getElementById('btnExportSequence').disabled =
          document.getElementById('videoEffects').disabled || !Object.values(sequence).some(Boolean);
      }

      function studioSequenceFrame(index, { inFrames, motionFrames, outFrames }, initial, speed) {
        const outStart = inFrames + motionFrames;
        const progress = index < inFrames ? index / (inFrames - 1)
          : index < outStart ? 1 : 1 - (index - outStart) / (outFrames - 1);
        const time = index * speed / STUDIO_VIDEO_FPS;
        const simulatorMotion = Boolean(motionFrames) || initial.simulatorMotion;
        return { ...initial, progress, time, simulatorMotion, acousticTime: simulatorMotion ? time : null };
      }

      function studioLoopFrame(index, continuous, initial, speed) {
        const last = STUDIO_LOOP_SECONDS * STUDIO_VIDEO_FPS - 1;
        const elapsed = STUDIO_LOOP_SECONDS * index / last;
        if (continuous) {
          const cycle = .5 - .5 * Math.cos(2 * Math.PI * index / last);
          const time = initial.time + cycle * STUDIO_LOOP_SECONDS * speed / Math.PI;
          return { ...initial, progress: 1, time, acousticTime: time };
        }
        const progress = clamp(Math.min(elapsed * speed / INTRO_SECONDS, (STUDIO_LOOP_SECONDS - elapsed) * speed / OUTRO_SECONDS), 0, 1);
        const time = elapsed * speed;
        return { ...initial, progress, time, acousticTime: initial.simulatorMotion ? time : null };
      }

      function studioTransitionFrame(index, motionFrames, kind, initial, duration, speed) {
        const outgoing = kind === 'out';
        const holdStart = outgoing ? 0 : motionFrames;
        const holdEnd = holdStart + STUDIO_TRANSITION_HOLD_FRAMES;
        let progress, time;
        if (index >= holdStart && index < holdEnd) {
          // Entrambi i clip condividono la stessa sosta, con una fase che torna al punto di partenza.
          const fraction = (index - holdStart) / (STUDIO_TRANSITION_HOLD_FRAMES - 1);
          const cycle = .5 - .5 * Math.cos(2 * Math.PI * fraction);
          progress = 1;
          time = INTRO_SECONDS + cycle * speed / Math.PI;
        } else {
          const fraction = (index - (outgoing ? holdEnd : 0)) / (motionFrames - 1);
          progress = outgoing ? 1 - fraction : fraction;
          time = (outgoing ? INTRO_SECONDS : 0) + fraction * duration;
        }
        return {
          ...initial, progress, time,
          acousticTime: initial.simulatorMotion ? time : null
        };
      }

      async function exportStudioVideo(kind) {
        if (state.anim.isRecording) return;
        const format = document.getElementById('videoFormat').value;
        const loop = kind === 'loop';
        const continuous = loop && isContinuousMode();
        const initial = previewFrame ?? animationFrame(state.anim.progress, state.anim.motionTime);
        const selectedEffect = loop ? '' : document.getElementById('videoEffects').value;
        const activeIds = loop ? [] : getVideoEffectIds();
        const effectIds = loop || state.bold.enabled ? undefined
          : new Set(selectedEffect ? activeIds.filter(id => id === selectedEffect) : activeIds);
        if (effectIds?.size === 0) return;
        const duration = kind === 'in' ? INTRO_SECONDS : OUTRO_SECONDS;
        const speed = state.anim.speed;
        const sequence = kind === 'sequence' ? getVideoSequence() : null;
        const seconds = Number(document.getElementById('videoSequenceSeconds').value);
        const fps = STUDIO_VIDEO_FPS;
        const transitionFrames = seconds => Math.max(2, Math.round(seconds * fps / speed));
        const segments = sequence && {
          inFrames: sequence.in ? transitionFrames(INTRO_SECONDS) : 0,
          motionFrames: sequence.motion ? seconds * fps : 0,
          outFrames: sequence.out ? transitionFrames(OUTRO_SECONDS) : 0
        };
        const sequenceFrames = segments && segments.inFrames + segments.motionFrames + segments.outFrames;
        if (sequenceFrames === 0) return;
        const background = state.background;
        const { width, height } = FORMATS[state.format];
        const panels = ['panelEffects', 'panelCanvas', 'panelSettings'].map(id => document.getElementById(id));
        let webm;
        state.anim.isRecording = true;
        panels.forEach(panel => { panel.inert = true; });
        showRecordingBadge(format.toUpperCase());
        try {
          const output = document.createElement('canvas');
          const motionFrames = transitionFrames(duration);
          const holdStart = kind === 'out' ? 0 : motionFrames;
          const frameCount = sequenceFrames ?? (loop ? STUDIO_LOOP_SECONDS * fps : motionFrames + STUDIO_TRANSITION_HOLD_FRAMES);
          const renderedFrames = continuous ? Math.ceil(frameCount / 2) : loop ? frameCount - 1 : frameCount;
          const alpha = background === 'transparent';
          if (format === 'mov') await loadAlphaExporter();
          if (format === 'webm') webm = await StudioWebM.createEncoder(width, height, fps, alpha);
          const encode = webm?.encode ?? encodeCanvasPng;
          const frames = [];
          let previousProgress;
          for (let index = 0; index < renderedFrames; index++) {
            const frame = loop ? studioLoopFrame(index, continuous, initial, speed)
              : segments ? studioSequenceFrame(index, segments, initial, speed)
                : studioTransitionFrame(index, motionFrames, kind, initial, duration, speed);
            if (!loop && !segments && index === holdStart + STUDIO_TRANSITION_HOLD_FRAMES - 1) {
              frames.push(frames[holdStart]);
            } else if (!frame.simulatorMotion && frame.acousticTime === null && frame.progress === previousProgress) {
              frames.push(frames.at(-1));
            } else {
              renderCanvas(frame.progress, output, [width, height], background, frame.time, frame, effectIds);
              frames.push(await encode(output, index));
            }
            previousProgress = frame.progress;
            if (index % 10 === 0) showRecordingBadge(format.toUpperCase(), Math.round(index / renderedFrames * 100));
          }
          // Il movimento continuo ritorna lungo la stessa animazione. Intro/outro condividono il frame iniziale.
          if (continuous) frames.push(...frames.slice(0, frameCount - renderedFrames).reverse());
          else if (loop) frames.push(frames[0]);
          const movie = format === 'mov' ? createAlphaMovie(frames, width, height, fps)
            : StudioWebM.mux(frames, width, height, fps, alpha);
          const sequenceName = sequence && [
            sequence.in && 'in', sequence.motion && `movimento-${seconds}s`, sequence.out && 'out'
          ].filter(Boolean).join('-');
          const name = loop ? 'loop-10s' : `${state.bold.enabled ? 'take-bold' : selectedEffect || 'tutti-gli-effetti'}-${sequenceName || kind}`;
          downloadBlob(movie, `the-clouded-issue-${name}.${format}`);
          const label = loop ? 'Loop di 10 s' : sequence ? 'Sequenza' : kind.toUpperCase();
          showToast(`${label} esportat${sequence ? 'a' : 'o'} in ${format.toUpperCase()}`);
        } catch (error) {
          console.error(error);
          showToast(format === 'webm' ? 'WebM non disponibile. Prova il formato MOV.'
            : 'Impossibile esportare il video in MOV.');
        } finally {
          webm?.close();
          state.anim.isRecording = false;
          panels.forEach(panel => { panel.inert = false; });
          showRecordingBadge();
        }
      }

      /* ======================================================================
         11. RESPONSIVE SHEET SCALING
         ====================================================================== */

      function fitSheetToStage() {
        const stage = document.getElementById('stageContainer');
        const frame = document.getElementById('sheetFrame');
        const { width: W, height: H } = FORMATS[state.format];

        const availW = Math.max(220, stage.clientWidth - 40);
        const availH = Math.max(220, stage.clientHeight - 40);
        const scale = Math.min(availW / W, availH / H);

        frame.style.width = `${Math.floor(W * scale)}px`;
        frame.style.height = `${Math.floor(H * scale)}px`;

        // Checkerboard preview if transparent
        if (state.background === 'transparent') {
          frame.classList.add('checkerboard-bg');
        } else {
          frame.classList.remove('checkerboard-bg');
        }
      }

      /* ======================================================================
         12. UI RENDERING & EVENT BINDINGS
         ====================================================================== */

      function renderEffectsPanel() {
        const container = document.getElementById('effectsContainer');
        const scrollTop = container.scrollTop;
        const focusedToggle = document.activeElement?.closest('.eff-toggle');
        const focusedId = container.contains(focusedToggle) ? focusedToggle.dataset.id : null;
        container.innerHTML = '';

        CATEGORIES.forEach(cat => {
          const groupEffects = state.effects.filter(e => e.category === cat.id);
          const section = document.createElement('div');
          section.className = 'space-y-1.5';

          const header = document.createElement('div');
          header.className = 'font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#666662] px-1 pt-1 flex items-center justify-between';
          header.innerHTML = `<span>${cat.label}</span><span>${groupEffects.filter(e => e.active).length}/${groupEffects.length}</span>`;
          section.appendChild(header);

          const scale = state.categoryScales[cat.id];
          const scaleControl = document.createElement('label');
          scaleControl.className = 'flex items-center gap-2 px-1 pb-1 font-mono-tech text-[10px]';
          scaleControl.innerHTML = `<span>Scala</span><input type="range" min="0.5" max="${MAX_CATEGORY_SCALE}" step="0.05"
            aria-label="Scala micro-geometrie, ${cat.label}" value="${scale}" class="tech-slider flex-1 min-w-0" />
            <output class="w-10 text-right">${scale.toFixed(2)}×</output>`;
          const scaleValue = scaleControl.querySelector('output');
          scaleControl.querySelector('input').addEventListener('input', event => {
            const value = Number(event.target.value);
            state.categoryScales[cat.id] = value;
            scaleValue.textContent = `${value.toFixed(2)}×`;
            rebuildGeometry(cat.id);
          });
          section.appendChild(scaleControl);

          groupEffects.forEach(eff => {
            const type = effectType(eff);
            const card = document.createElement('div');
            card.className = `rounded border transition-colors ${eff.active ? 'bg-white border-[#161616]' : 'bg-[#F1F1EF] border-[#D6D6D2] opacity-80'}`;

            card.setAttribute('data-effect-card', eff.id);
            card.style.setProperty('--effect-color', getEffectColor(eff));
            const intensityHint = eff.maxDots
              ? 'Numero di pallini'
              : type === 'tralicci' ? 'Numero di ramificazioni'
                : type === 'valore-immobiliare' ? 'Dimensione e intreccio dei rombi'
                : type === 'comunita' ? 'Numero di persone e trasformazione dei pallini in stelle'
                : type === 'pressione-rete' ? 'Più intensità, meno case visibili'
                : 'Ampiezza e dispersione sul foglio';
            let optionsControl = '';
            const selectClasses = 'flex-1 bg-[#F8F8F6] border border-[#D6D6D2] rounded px-1.5 py-1 text-[10px] font-mono-tech text-[#161616] focus:outline-none focus:border-[#161616]';

            if (!eff.fixedLogic) {
              const options = eff.defaultLogic === 'flora-scatter'
                ? [{ id: 'flora-scatter', label: 'Dispersione dal centro' }, ...SPATIAL_LOGICS]
                : SPATIAL_LOGICS;
              optionsControl = `
                <label class="flex items-center gap-2">
                  <span class="font-mono-tech text-[9px] uppercase text-[#666662] w-12 shrink-0">Logica</span>
                  <select data-id="${eff.id}" data-choice="logic" class="${selectClasses}">
                    ${options.map(option => `<option value="${option.id}" ${option.id === eff.logic ? 'selected' : ''}>${option.label}</option>`).join('')}
                  </select>
                </label>`;
            }
            if (type === 'pressione-rete') {
              optionsControl = `
                <label class="flex items-center gap-2">
                  <span class="font-mono-tech text-[9px] uppercase text-[#666662]">Resa</span>
                  <select data-id="${eff.id}" data-choice="shape" class="${selectClasses}">
                    <option value="house-outline" ${eff.shape === 'house-outline' ? 'selected' : ''}>Contorno</option>
                    <option value="house-fill" ${eff.shape === 'house-fill' ? 'selected' : ''}>Pieno</option>
                  </select>
                </label>`;
            }
            const mixParameter = eff.brownfield !== undefined ? 'brownfield'
              : eff.contamination !== undefined ? 'contamination' : null;
            const mixControl = mixParameter ? `
              <label class="block">
                <input type="range" min="0" max="100" value="${eff[mixParameter]}" data-id="${eff.id}" data-parameter="${mixParameter}"
                  aria-label="${mixParameter === 'brownfield' ? 'Percentuale di brownfield' : 'Percentuale di falda sporca'}" class="tech-slider w-full" />
                <span class="block font-mono-tech text-[10px] text-[#666662]">${parameterReadout(mixParameter, eff[mixParameter])}</span>
              </label>` : '';

            card.innerHTML = `
              <div class="p-2.5 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="w-5 h-5 rounded-sm border border-black/10 bg-[#F8F8F6] flex items-center justify-center shrink-0" style="color:var(--effect-color)">
                    <svg width="14" height="14" viewBox="0 0 16 16">${eff.shape === 'pylon'
                      ? `<g transform="translate(8 8) scale(14)">${PYLON_MOTIF.map(part => `<path d="${part.d}" fill="${part.fill}"/>`).join('')}</g>`
                      : eff.iconSvg}</svg>
                  </span>
                  <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15" style="background:var(--effect-color)"></span>
                  <span class="text-xs font-semibold text-[#161616] truncate">${effectLabel(eff)}</span>
                </div>
                <label class="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" class="sr-only eff-toggle" data-id="${eff.id}" aria-label="${effectLabel(eff)}" ${eff.active ? 'checked' : ''} />
                  <span class="toggle-pill"></span>
                </label>
              </div>
              <div class="${eff.active ? 'block' : 'hidden'} px-2.5 pb-2.5 pt-1 border-t border-[#ECECE8] space-y-2">
                ${eff.intensity === undefined ? '' : `
                <label class="flex items-center gap-2">
                  <span class="font-mono-tech text-[9px] uppercase text-[#666662] w-20 shrink-0">Intensità</span>
                  <input type="range" min="0" max="200" value="${eff.intensity}" data-id="${eff.id}" data-parameter="intensity" title="${intensityHint}" class="tech-slider eff-intensity flex-1 min-w-0" />
                  <span class="font-mono-tech text-[10px] text-[#161616] w-7 text-right eff-int-val">${eff.intensity}</span>
                </label>`}
                ${optionsControl}
                ${mixControl}
                ${eff.fieldSpacing === undefined ? '' : `
                  <label class="flex items-center gap-2">
                    <span class="font-mono-tech text-[9px] uppercase text-[#666662]">Raggruppamento</span>
                    <select data-id="${eff.id}" data-choice="fieldGrouping" class="${selectClasses}">
                      <option value="single" ${eff.fieldGrouping === 'single' ? 'selected' : ''}>Unico gruppo</option>
                      <option value="multiple" ${eff.fieldGrouping === 'multiple' ? 'selected' : ''}>Più gruppi</option>
                    </select>
                  </label>
                  <label class="flex items-center gap-2">
                    <span class="font-mono-tech text-[9px] uppercase text-[#666662] w-20 shrink-0">Distanza campi</span>
                    <input type="range" min="0" max="100" value="${eff.fieldSpacing}" data-id="${eff.id}" data-parameter="fieldSpacing" class="tech-slider flex-1 min-w-0" />
                    <span class="font-mono-tech text-[10px] w-7 text-right">${eff.fieldSpacing}</span>
                  </label>`}
                ${eff.rivers === undefined ? '' : [
                  ['rivers', "Corsi d'acqua", 1, 5],
                  ['riverWidth', 'Spessore', 0, 100],
                  ['meander', 'Curve', 0, 100]
                ].map(([parameter, label, min, max]) => `
                  <label class="flex items-center gap-2">
                    <span class="font-mono-tech text-[9px] uppercase text-[#666662] w-20 shrink-0">${label}</span>
                    <input type="range" min="${min}" max="${max}" step="1" value="${eff[parameter]}" data-id="${eff.id}" data-parameter="${parameter}" class="tech-slider flex-1 min-w-0" />
                    <span class="font-mono-tech text-[10px] w-7 text-right">${eff[parameter]}</span>
                  </label>`).join('') + `
                  <button type="button" class="layout-button" data-new-course="${eff.id}">Nuovo percorso</button>`}
                ${eff.waves !== undefined ? `
                  <label class="flex items-center gap-2">
                    <span class="font-mono-tech text-[9px] uppercase text-[#666662]">Onde</span>
                    <select data-id="${eff.id}" data-choice="waves" class="${selectClasses}">
                      <option value="none" ${eff.waves === 'none' ? 'selected' : ''}>Nessuna</option>
                      <option value="concentric" ${eff.waves === 'concentric' ? 'selected' : ''}>Concentriche</option>
                      <option value="parallel" ${eff.waves === 'parallel' ? 'selected' : ''}>Parallele</option>
                    </select>
                  </label>` : ''}
                ${eff.mergeDots !== undefined ? `
                  <label class="flex items-center gap-2 text-[11px] text-[#161616] cursor-pointer">
                    <input type="checkbox" data-choice="mergeDots" data-id="${eff.id}" ${eff.mergeDots ? 'checked' : ''} />
                    Forma macchie ad alta intensità
                  </label>` : ''}
              </div>
              <div class="px-2.5 pb-2.5">
                ${eff.level > 1 ? `<button type="button" class="layout-button" data-remove-level="${eff.id}" aria-label="Rimuovi ${effectLabel(eff)}">Rimuovi livello</button>`
                  : `<button type="button" class="layout-button" data-add-level="${eff.id}" aria-label="Aggiungi livello di ${eff.name}">+ Aggiungi livello</button>`}
              </div>
            `;

            section.appendChild(card);
          });

          container.appendChild(section);
        });

        // Update active counter
        const activeCount = state.effects.filter(e => e.active).length;
        document.getElementById('activeCountLabel').textContent = `${activeCount} / ${state.effects.length} effetti attivi`;

        // Attach listeners
        container.querySelectorAll('.eff-toggle').forEach(el => {
          if (el.dataset.id === focusedId) el.focus({ preventScroll: true });
          el.addEventListener('change', (e) => {
            const eff = state.effects.find(x => x.id === e.target.dataset.id);
            if (!eff) return;
            eff.active = e.target.checked;
            renderEffectsPanel();
            rebuildGeometry();
          });
        });

        container.querySelectorAll('input[data-parameter]').forEach(el => {
          el.addEventListener('input', (e) => {
            const { id, parameter } = e.target.dataset;
            const eff = state.effects.find(x => x.id === id);
            if (!eff) return;
            if (parameter === 'contamination' && !state.aquiferLevels.has(id)) state.aquiferLevels.set(id, eff.contamination);
            eff[parameter] = Number(e.target.value);
            e.target.nextElementSibling.textContent = parameterReadout(parameter, eff[parameter]);
            if (parameter !== 'contamination') rebuildGeometry(eff.category);
          });
        });

        for (const control of container.querySelectorAll('[data-choice]')) {
          control.addEventListener('change', () => {
            const effect = state.effects.find(({ id }) => id === control.dataset.id);
            effect[control.dataset.choice] = control.type === 'checkbox' ? control.checked : control.value;
            control.closest('[data-effect-card]').style.setProperty('--effect-color', getEffectColor(effect));
            rebuildGeometry(effect.category);
          });
        }

        for (const button of container.querySelectorAll('[data-new-course]')) {
          button.addEventListener('click', () => {
            const effect = state.effects.find(({ id }) => id === button.dataset.newCourse);
            effect.courseSeed = Math.floor(Math.random() * 0x100000000);
            rebuildGeometry(effect.category);
          });
        }
        for (const button of container.querySelectorAll('[data-add-level]')) {
          button.addEventListener('click', () => addEffectLevel(button.dataset.addLevel));
        }
        for (const button of container.querySelectorAll('[data-remove-level]')) {
          button.addEventListener('click', () => removeEffectLevel(button.dataset.removeLevel));
        }
        container.scrollTop = scrollTop;
      }

      function addEffectLevel(type) {
        const source = state.effects.find(effect => effect.id === type);
        const last = state.effects.findLastIndex(effect => effectType(effect) === type);
        const level = (state.effects[last].level ?? 1) + 1;
        const id = `${type}-${level}`;
        state.effects.splice(last + 1, 0, { ...source, type, id, level, active: true });
        renderEffectsPanel();
        rebuildGeometry(source.category);
        updateMoveControls();
      }

      function removeEffectLevel(id) {
        const index = state.effects.findIndex(effect => effect.id === id && effect.level > 1);
        if (index < 0) return;
        const [effect] = state.effects.splice(index, 1);
        generatedLayers.delete(id);
        state.move.positions.delete(id);
        state.aquiferLevels.delete(id);
        renderEffectsPanel();
        rebuildGeometry(effect.category);
        updateMoveControls();
      }

      function parameterReadout(parameter, value) {
        if (parameter === 'brownfield') return `Greenfield ${100 - value}% / Brownfield ${value}%`;
        if (parameter === 'contamination') return `Pulita ${100 - value}% / Sporca ${value}%`;
        return value;
      }

      function regenerateComposition() {
        state.variation = Math.floor(Math.random() * 0x100000000);
        if (state.bold.enabled) state.bold.seed = Math.floor(Math.random() * 0x100000000);
        rebuildGeometry();
      }

      /* ---- Take bold ---- */

      let boldComposition = null;

      function boldPaletteInfo() {
        return StudioBold.PALETTES[StudioBold.resolve(state.bold).palette];
      }

      function typographyColor() {
        return state.bold.enabled && state.bold.ink ? boldPaletteInfo().ink : state.typography.color;
      }

      // Aree di logo e testi da lasciare libere nella trama.
      function boldReserveBoxes(W, H) {
        if (!state.bold.reserve) return [];
        const artwork = getTypographyArtwork(W, H);
        const boxes = [];
        if (artwork.logo) {
          const { x, y, width, height } = artwork.logo;
          boxes.push({ left: x, top: y, right: x + width, bottom: y + height });
        }
        const ctx = canvas.getContext('2d');
        ctx.save();
        for (const line of artwork.lines) {
          if (!line.text.trim()) continue;
          ctx.font = textFont(line);
          const width = ctx.measureText(line.text).width;
          const left = line.x - width * ({ left: 0, center: .5, right: 1 }[line.align] ?? 0);
          boxes.push({ left, top: line.y - line.size * .86, right: left + width, bottom: line.y + line.size * .24 });
        }
        ctx.restore();
        return boxes;
      }

      function getBoldComposition(W, H) {
        const { seed, variant, palette, density } = state.bold;
        const reserve = boldReserveBoxes(W, H);
        const key = JSON.stringify([W, H, seed, variant, palette, density,
          reserve.map(box => [box.left, box.top, box.right, box.bottom].map(Math.round))]);
        if (boldComposition?.key !== key) {
          boldComposition = StudioBold.generate(W, H, { seed, variant, palette, density: density / 100, reserve });
          boldComposition.key = key;
        }
        return boldComposition;
      }

      function syncBoldControls() {
        const { enabled, variant, palette, density, reserve, ink } = state.bold;
        document.getElementById('boldControls').hidden = !enabled;
        document.getElementById('btnBoldTop').setAttribute('aria-pressed', String(enabled));
        document.getElementById('moveToggle').disabled = enabled;
        document.getElementById('boldVariant').value = variant;
        document.getElementById('boldPalette').value = palette;
        document.getElementById('boldDensity').value = density;
        document.getElementById('boldDensityValue').textContent = density;
        document.getElementById('boldReserve').checked = reserve;
        document.getElementById('boldInk').checked = ink;
        if (enabled) {
          const { width: W, height: H } = FORMATS[state.format];
          const comp = getBoldComposition(W, H);
          document.getElementById('boldTakeLabel').textContent = `Take bold · ${comp.label}`;
          document.getElementById('particleCountBadge').textContent = `${comp.count} geometrie`;
        } else {
          renderPositionedLayers();
        }
      }

      function renderBold() {
        syncBoldControls();
        renderCanvas(state.anim.progress);
      }

      function newBoldTake() {
        state.bold.enabled = true;
        state.bold.seed = Math.floor(Math.random() * 0x100000000);
        if (state.move.enabled) document.getElementById('moveToggle').click();
        renderBold();
        showToast(`Take bold: ${boldComposition.label}`);
      }

      function exitBold() {
        if (!state.bold.enabled) return;
        state.bold.enabled = false;
        syncBoldControls();
      }

      function bindBoldEvents() {
        const variant = document.getElementById('boldVariant');
        const palette = document.getElementById('boldPalette');
        for (const [id, label] of Object.entries(StudioBold.VARIANTS)) variant.append(new Option(label, id));
        for (const [id, { label }] of Object.entries(StudioBold.PALETTES)) palette.append(new Option(label, id));
        document.getElementById('btnBoldTop').addEventListener('click', newBoldTake);
        document.getElementById('boldExit').addEventListener('click', exitBold);
        variant.addEventListener('change', () => { state.bold.variant = variant.value; renderBold(); });
        palette.addEventListener('change', () => { state.bold.palette = palette.value; renderBold(); });
        document.getElementById('boldDensity').addEventListener('input', event => {
          state.bold.density = Number(event.target.value);
          renderBold();
        });
        for (const [id, key] of [['boldReserve', 'reserve'], ['boldInk', 'ink']]) {
          document.getElementById(id).addEventListener('change', event => {
            state.bold[key] = event.target.checked;
            renderBold();
          });
        }
        // Toccare i parametri riporta alla composizione a effetti.
        const effects = document.getElementById('panelEffects');
        for (const type of ['input', 'change']) effects.addEventListener(type, exitBold, true);
        syncBoldControls();
      }

      function mixRandomEffects() {
        state.bold.enabled = false;
        syncBoldControls();
        // Randomly select 3 to 5 effects with balanced intensities
        const targetCount = 3 + Math.floor(Math.random() * 3);
        const indices = state.effects.map((_, index) => index);
        for (let i = indices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [indices[i], indices[j]] = [indices[j], indices[i]];
        }
        const chosen = new Set(indices.slice(0, targetCount));

        state.effects.forEach((eff, idx) => {
          eff.active = chosen.has(idx);
          eff.logic = eff.defaultLogic;
          if (eff.active && eff.intensity !== undefined) {
            eff.intensity = 45 + Math.floor(Math.random() * 45);
          }
        });
        renderEffectsPanel();
        regenerateComposition();
        showToast(`Mix generato: ${targetCount} effetti combinati`);
      }

      let toastTimer = null;
      function showToast(msg) {
        const box = document.getElementById('toastBox');
        document.getElementById('toastMessage').textContent = msg;
        box.classList.remove('opacity-0', 'translate-y-2');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          box.classList.add('opacity-0', 'translate-y-2');
        }, 2800);
      }

      function bindMoveEvents() {
        const frame = document.getElementById('sheetFrame');
        const toggle = document.getElementById('moveToggle');
        const controls = document.getElementById('moveControls');
        const select = document.getElementById('moveEffect');
        const rotation = document.getElementById('effectRotation');
        let drag = null;
        let pendingFrame = 0;

        function schedulePreview() {
          if (pendingFrame) return;
          pendingFrame = requestAnimationFrame(() => {
            pendingFrame = 0;
            renderPositionedLayers();
          });
        }

        toggle.addEventListener('click', () => {
          state.move.enabled = !state.move.enabled;
          toggle.setAttribute('aria-pressed', String(state.move.enabled));
          controls.hidden = !state.move.enabled;
          frame.classList.toggle('moving-layer', state.move.enabled);
          updateStageHint();
        });

        document.getElementById('moveReset').addEventListener('click', () => {
          state.move.positions.delete(select.value);
          syncMoveControls();
          renderPositionedLayers();
        });
        select.addEventListener('change', syncMoveControls);
        rotation.addEventListener('input', () => {
          if (!generatedLayers.has(select.value) || state.anim.isRecording) return;
          const position = state.move.positions.get(select.value) ?? { x: 0, y: 0 };
          state.move.positions.set(select.value, { ...position, angle: Number(rotation.value) });
          syncMoveControls();
          schedulePreview();
        });

        frame.addEventListener('pointerdown', event => {
          const id = select.value;
          if (!state.move.enabled || drag || event.button !== 0 || !generatedLayers.has(id) || state.anim.isRecording) return;
          event.preventDefault();
          frame.setPointerCapture(event.pointerId);
          drag = {
            id, pointerId: event.pointerId, rect: frame.getBoundingClientRect(),
            clientX: event.clientX, clientY: event.clientY,
            position: state.move.positions.get(id) ?? { x: 0, y: 0 }
          };
          frame.classList.add('dragging-layer');
          if (!isContinuousMode()) {
            setAnimationMode('static');
            updateAnimStatusUI('MANUALE');
          }
          state.anim.progress = 1;
          syncTimelineUI();
          schedulePreview();
        });

        function move(event) {
          if (event.pointerId !== drag?.pointerId) return;
          const dx = (event.clientX - drag.clientX) / drag.rect.width;
          const dy = (event.clientY - drag.clientY) / drag.rect.height;
          if (!dx && !dy && !state.move.positions.has(drag.id)) return;
          state.move.positions.set(drag.id, { ...drag.position, x: drag.position.x + dx, y: drag.position.y + dy });
          syncMoveControls();
          schedulePreview();
        }

        function finish(event) {
          if (event.pointerId !== drag?.pointerId) return;
          if (event.type === 'pointerup') move(event);
          drag = null;
          frame.classList.remove('dragging-layer');
          if (pendingFrame) cancelAnimationFrame(pendingFrame);
          pendingFrame = 0;
          renderPositionedLayers();
        }

        frame.addEventListener('pointermove', move);
        frame.addEventListener('pointerup', finish);
        frame.addEventListener('pointercancel', finish);
        frame.addEventListener('lostpointercapture', finish);
      }

      function updateMoveControls() {
        const select = document.getElementById('moveEffect');
        const previous = select.value;
        select.replaceChildren(...state.effects.filter(effect => effect.active)
          .map(effect => new Option(effectLabel(effect), effect.id)));
        if (generatedLayers.has(previous)) select.value = previous;
        select.disabled = !select.options.length;
        syncMoveControls();
      }

      function syncMoveControls() {
        const select = document.getElementById('moveEffect');
        const rotation = document.getElementById('effectRotation');
        const angle = state.move.positions.get(select.value)?.angle ?? 0;
        rotation.value = angle;
        rotation.disabled = select.disabled;
        document.getElementById('effectRotationValue').textContent = `${angle}°`;
        document.getElementById('moveReset').disabled = !state.move.positions.has(select.value);
      }

      function updateStageHint() {
        document.getElementById('moveHint').textContent = state.move.enabled
          ? 'Trascina sul foglio o regola la rotazione' : 'Trascina i testi sulla griglia';
      }

      function renderTextBlocks(focusIndex = -1) {
        const container = document.getElementById('textBlocks');
        const fontOptions = Object.entries(TEXT_FONTS).map(([value, label]) =>
          `<option value="${value}">Eiffel ${label}</option>`).join('');
        const cells = count => Array.from({ length: count }, (_, i) =>
          `<option value="${i + 1}">${i + 1}</option>`).join('');
        container.replaceChildren(...state.typography.blocks.map((block, index) => {
          const card = document.createElement('div');
          card.className = 'text-block-editor';
          card.innerHTML = `
            <div class="flex items-center justify-between">
              <label class="settings-label" for="blockText-${index}">Testo ${index + 1}</label>
              <button class="layout-button" type="button" data-remove>Elimina</button>
            </div>
            <textarea id="blockText-${index}" data-field="text" rows="2" placeholder="Scrivi qui"></textarea>
            <label class="layout-field">Font <select data-field="font">${fontOptions}</select></label>
            <div class="grid grid-cols-2 gap-2">
              <label class="layout-field">Corpo (px) <input type="number" data-field="size" min="6" max="500" /></label>
              <label class="layout-field">Colonna <select data-field="column">${cells(state.grid.columns)}</select></label>
              <label class="layout-field">Riga <select data-field="row">${cells(state.grid.rows)}</select></label>
            </div>
            <label class="layout-field">Allineamento nella riga
              <select data-field="vertical"><option value="top">In alto</option><option value="bottom">In basso</option></select>
            </label>
            <label class="layout-field">Allineamento paragrafo
              <select data-field="align"><option value="left">Sinistra</option><option value="center">Centro</option><option value="right">Destra</option></select>
            </label>`;
          for (const control of card.querySelectorAll('[data-field]')) {
            const field = control.dataset.field;
            const limit = field === 'column' ? state.grid.columns : field === 'row' ? state.grid.rows : Infinity;
            control.value = typeof block[field] === 'number' ? Math.min(block[field], limit) : block[field];
            control.addEventListener(field === 'size' ? 'change' : 'input', () => {
              if (field === 'size') control.value = clamp(Number(control.value) || block.size, 6, 500);
              block[field] = typeof block[field] === 'number' ? Number(control.value) : control.value;
              renderCanvas(state.anim.progress);
            });
          }
          card.querySelector('[data-remove]').addEventListener('click', () => {
            state.typography.blocks.splice(index, 1);
            renderTextBlocks(Math.min(index, state.typography.blocks.length - 1));
            if (!state.typography.blocks.length) document.getElementById('addTextBlock').focus();
            renderCanvas(state.anim.progress);
          });
          return card;
        }));
        if (focusIndex >= 0) container.children[focusIndex].querySelector('textarea').focus();
      }

      function bindTextDrag() {
        const frame = document.getElementById('sheetFrame');
        let drag = null;

        function textUnderPointer(event) {
          const { width: W, height: H } = FORMATS[state.format];
          const rect = canvas.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width * W;
          const y = (event.clientY - rect.top) / rect.height * H;
          const grid = getGridMetrics(W, H);
          const ctx = canvas.getContext('2d');
          return state.typography.blocks.findLast(block => {
            if (!block.text.trim()) return false;
            const lines = block.text.split('\n');
            const origin = textOrigin(block, grid, lines.length,
              Math.min(block.column, state.grid.columns), Math.min(block.row, state.grid.rows));
            const box = placeTextBounds(measureTextBlock(ctx, block, lines), origin);
            return x >= box.left - 5 && x <= box.right + 5 && y >= box.top - 5 && y <= box.bottom + 5;
          });
        }

        frame.addEventListener('pointerdown', event => {
          if (state.move.enabled || state.anim.isRecording || drag || event.button !== 0 || state.anim.progress <= 0.01) return;
          const block = textUnderPointer(event);
          if (!block) return;
          event.preventDefault();
          const { width: W, height: H } = FORMATS[state.format];
          const { gutter, cellWidth, cellHeight } = getGridMetrics(W, H);
          const rect = canvas.getBoundingClientRect();
          drag = {
            block, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
            column: Math.min(block.column, state.grid.columns), row: Math.min(block.row, state.grid.rows),
            columnStep: (cellWidth + gutter) / W * rect.width,
            rowStep: (cellHeight + gutter) / H * rect.height
          };
          frame.setPointerCapture(event.pointerId);
          frame.classList.add('dragging-text');
        });

        function move(event) {
          if (!drag) {
            frame.classList.toggle('text-grab', !state.move.enabled && !state.anim.isRecording &&
              state.anim.progress > 0.01 && Boolean(textUnderPointer(event)));
            return;
          }
          if (event.pointerId !== drag.pointerId) return;
          const { block } = drag;
          const column = clamp(drag.column + Math.round((event.clientX - drag.x) / drag.columnStep), 1, state.grid.columns);
          const row = clamp(drag.row + Math.round((event.clientY - drag.y) / drag.rowStep), 1, state.grid.rows);
          if (column === block.column && row === block.row) return;
          block.column = column;
          block.row = row;
          renderCanvas(state.anim.progress);
        }

        function finish(event) {
          if (event.pointerId !== drag?.pointerId) return;
          if (event.type === 'pointerup') move(event);
          drag = null;
          frame.classList.remove('dragging-text', 'text-grab');
          renderTextBlocks();
        }

        frame.addEventListener('pointermove', move);
        frame.addEventListener('pointerup', finish);
        frame.addEventListener('pointercancel', finish);
        frame.addEventListener('lostpointercapture', finish);
        frame.addEventListener('pointerleave', () => frame.classList.remove('text-grab'));
      }

      function bindTypographyEvents() {
        const color = document.getElementById('typographyColorInput');
        document.getElementById('typographyColorPresets').appendChild(createStudioColorPresets(color, 'Preset per logo e testi'));
        document.getElementById('gridVisible').addEventListener('change', event => {
          state.grid.visible = event.target.checked;
          updateGridPreview();
        });
        for (const [id, key] of [
          ['gridColumns', 'columns'], ['gridRows', 'rows'], ['gridGap', 'gap'], ['gridMargin', 'margin']
        ]) {
          document.getElementById(id).addEventListener('change', event => {
            const field = event.target;
            const number = field.valueAsNumber;
            let value = Number.isFinite(number) ? clamp(number, Number(field.min), Number(field.max)) : state.grid[key];
            if (key === 'columns' || key === 'rows') value = Math.round(value);
            field.value = value;
            state.grid[key] = value;
            updateGridPreview();
            if (key === 'columns' || key === 'rows') renderTextBlocks();
            renderCanvas(state.anim.progress);
          });
        }

        for (const [id, eventName, field, property] of [
          ['typoToggle', 'change', 'checked', 'enabled'],
          ['logoPosition', 'change', 'value', 'position'],
          ['typographyColorInput', 'input', 'value', 'color']
        ]) {
          document.getElementById(id).addEventListener(eventName, event => {
            state.typography[property] = event.target[field];
            renderCanvas(state.anim.progress);
          });
        }
        document.getElementById('addTextBlock').addEventListener('click', () => {
          const blocks = state.typography.blocks;
          const row = (blocks.length - 1 + state.grid.rows) % state.grid.rows + 1;
          blocks.push({ text: '', font: 'Regular', size: 36,
            column: 1, row, vertical: 'top', align: 'left' });
          renderTextBlocks(blocks.length - 1);
        });
      }

      const VISUAL_PRESETS_KEY = 'nuvola-generativa.parametri.presets.v1';
      const CURRENT_VISUAL_KEY = 'nuvola-generativa.parametri.foglio.v1';
      const EFFECT_PRESET_FIELDS = ['active', 'intensity', 'logic', 'shape', 'brownfield',
        'fieldSpacing', 'fieldGrouping', 'contamination', 'mergeDots', 'waves',
        'rivers', 'riverWidth', 'meander', 'courseSeed'];
      const MOTION_STYLES = ['simulator', 'param-logic', 'pop-scale', 'plotter-glitch', 'wave'];

      function readVisualStorage(key) {
        try {
          return JSON.parse(localStorage.getItem(key));
        } catch {
          return null;
        }
      }

      function visualSnapshot() {
        const { variation, format, background, categoryScales, grid, typography, anim } = state;
        return {
          variation, format, background, categoryScales, grid, typography,
          aquiferLevels: [...(previewFrame?.contamination ?? state.aquiferLevels)],
          size: { width: FORMATS[format].width, height: FORMATS[format].height },
          customSize: { width: FORMATS.custom.width, height: FORMATS.custom.height },
          effects: state.effects.map(effect => Object.fromEntries(
            ['id', ...EFFECT_PRESET_FIELDS].filter(key => key in effect).map(key => [key, effect[key]])
          )),
          positions: [...state.move.positions],
          bold: { ...state.bold },
          motion: {
            mode: isContinuousMode() ? 'continuous-paused' : anim.mode === 'effects-preview' ? 'effects-preview' : 'static',
            style: anim.style, progress: anim.progress, speed: anim.speed,
            time: previewFrame?.time ?? anim.motionTime, previewTime: previewFrame?.acousticTime ?? anim.previewTime
          }
        };
      }

      function presetNumber(value, fallback, min, max) {
        return Number.isFinite(value) ? clamp(value, min, max) : fallback;
      }

      function setCustomFormat(width, height) {
        FORMATS.custom = { width, height, label: `${width} × ${height} px` };
      }

      function restoreVisualSnapshot(saved) {
        if (!saved || typeof saved !== 'object' || !Number.isInteger(saved.variation)) return false;
        state.variation = saved.variation >>> 0;
        state.background = Object.hasOwn(STUDIO_BACKGROUNDS, saved.background) ? saved.background : 'paper';
        const format = Object.hasOwn(FORMATS, saved.format) ? saved.format : 'a4';
        const width = Math.round(presetNumber(saved.size?.width, FORMATS[format].width, 64, 4096));
        const height = Math.round(presetNumber(saved.size?.height, FORMATS[format].height, 64, 4096));
        if (width === FORMATS[format].width && height === FORMATS[format].height && format !== 'custom') {
          state.format = format;
          setCustomFormat(Math.round(presetNumber(saved.customSize?.width, 1200, 64, 4096)),
            Math.round(presetNumber(saved.customSize?.height, 1200, 64, 4096)));
        } else {
          state.format = 'custom';
          setCustomFormat(width, height);
        }
        state.grid = {
          visible: saved.grid?.visible === true,
          columns: Math.round(presetNumber(saved.grid?.columns, 5, 1, 12)),
          rows: Math.round(presetNumber(saved.grid?.rows, 5, 1, 12)),
          gap: presetNumber(saved.grid?.gap, 1.25, 0, 5),
          margin: presetNumber(saved.grid?.margin, 3, 0, 15)
        };
        for (const { id } of CATEGORIES) state.categoryScales[id] = presetNumber(saved.categoryScales?.[id], 1, .5, MAX_CATEGORY_SCALE);
        const savedEffects = new Map((Array.isArray(saved.effects) ? saved.effects : [])
          .filter(effect => typeof effect?.id === 'string').map(effect => [effect.id, effect]));
        function restoreEffect(config, settings, level = 1) {
          const effect = { ...config, logic: config.defaultLogic };
          if (!settings) return effect;
          if (level > 1) Object.assign(effect, { id: settings.id, type: config.id, level });
          for (const key of ['intensity', 'brownfield', 'fieldSpacing', 'contamination', 'riverWidth', 'meander']) {
            if (config[key] !== undefined) effect[key] = presetNumber(settings[key], config[key], 0, key === 'intensity' ? 200 : 100);
          }
          if (config.rivers !== undefined) effect.rivers = Math.round(presetNumber(settings.rivers, config.rivers, 1, 5));
          if (config.courseSeed !== undefined) effect.courseSeed = Math.round(presetNumber(settings.courseSeed, 0, 0, 0xFFFFFFFF));
          for (const key of ['active', 'mergeDots']) {
            if (typeof config[key] === 'boolean' && typeof settings[key] === 'boolean') effect[key] = settings[key];
          }
          if (!config.fixedLogic && SPATIAL_LOGICS.some(({ id }) => id === settings.logic)) effect.logic = settings.logic;
          if (config.id === 'pressione-rete' && settings.shape === 'house-fill') effect.shape = 'house-fill';
          if (config.id === 'consumo-suolo' && settings.fieldGrouping === 'multiple') effect.fieldGrouping = 'multiple';
          if (config.waves !== undefined && ['none', 'concentric', 'parallel'].includes(settings.waves)) effect.waves = settings.waves;
          return effect;
        }
        state.effects = EFFECTS_CONFIG.flatMap(config => {
          const prefix = config.id + '-';
          const levels = [...savedEffects.keys()].filter(id => id.startsWith(prefix)).map(id => ({
            id, level: Number(id.slice(prefix.length))
          })).filter(({ id, level }) => Number.isSafeInteger(level) && level > 1 && id === prefix + level);
          levels.sort((a, b) => a.level - b.level);
          return [restoreEffect(config, savedEffects.get(config.id)),
            ...levels.map(({ id, level }) => restoreEffect(config, savedEffects.get(id), level))];
        });
        const savedAquifers = new Map((Array.isArray(saved.aquiferLevels) ? saved.aquiferLevels : []).filter(Array.isArray));
        state.aquiferLevels = new Map(state.effects.filter(effect => effect.contamination !== undefined).map(effect => [
          effect.id, presetNumber(savedAquifers.get(effect.id) ?? (effect.id === 'falda' ? saved.aquiferContamination : undefined),
            effect.contamination, 0, 100)
        ]));
        state.move.positions = new Map((Array.isArray(saved.positions) ? saved.positions : [])
          .filter(entry => Array.isArray(entry) && state.effects.some(({ id }) => id === entry[0]))
          .map(([id, position]) => [id, {
            x: presetNumber(position?.x, 0, -100, 100),
            y: presetNumber(position?.y, 0, -100, 100),
            angle: presetNumber(position?.angle, 0, -180, 180)
          }]));
        const type = saved.typography;
        if (type) {
          state.typography.enabled = type.enabled !== false;
          state.typography.color = /^#[0-9a-f]{6}$/i.test(type.color) ? type.color : CLOUD_EDITION_LOGO.color;
          state.typography.position = ['top-left', 'center', 'bottom-left'].includes(type.position) ? type.position : 'bottom-left';
          if (Array.isArray(type.blocks)) state.typography.blocks = type.blocks.filter(block => typeof block?.text === 'string').map(block => ({
            text: block.text,
            font: Object.hasOwn(TEXT_FONTS, block.font) ? block.font : 'Regular',
            size: presetNumber(block.size, 36, 6, 500),
            column: Math.round(presetNumber(block.column, 1, 1, 12)),
            row: Math.round(presetNumber(block.row, 1, 1, 12)),
            vertical: block.vertical === 'bottom' ? 'bottom' : 'top',
            align: ['left', 'center', 'right'].includes(block.align) ? block.align : 'left'
          }));
        }
        const bold = saved.bold ?? {};
        state.bold = {
          enabled: bold.enabled === true,
          seed: Number.isInteger(bold.seed) ? bold.seed >>> 0 : 0,
          variant: Object.hasOwn(StudioBold.VARIANTS, bold.variant) ? bold.variant : 'auto',
          palette: Object.hasOwn(StudioBold.PALETTES, bold.palette) ? bold.palette : 'auto',
          density: Math.round(presetNumber(bold.density, 60, 0, 100)),
          reserve: bold.reserve !== false,
          ink: bold.ink !== false
        };
        const motion = saved.motion;
        state.anim.style = MOTION_STYLES.includes(motion?.style) ? motion.style : 'simulator';
        state.anim.speed = presetNumber(motion?.speed, 1, .4, 2.5);
        state.anim.progress = presetNumber(motion?.progress, 1, 0, 1);
        state.anim.motionTime = presetNumber(motion?.time, 0, 0, Number.MAX_SAFE_INTEGER);
        state.anim.previewTime = presetNumber(motion?.previewTime, 0, 0, Number.MAX_SAFE_INTEGER);
        setAnimationMode(['effects-preview', 'continuous-paused'].includes(motion?.mode) ? motion.mode : 'static');
        return true;
      }

      function saveCurrentVisual() {
        try {
          const snapshot = JSON.stringify(visualSnapshot());
          if (localStorage.getItem(CURRENT_VISUAL_KEY) !== snapshot) localStorage.setItem(CURRENT_VISUAL_KEY, snapshot);
        } catch {
          // Il foglio rimane utilizzabile anche quando il browser blocca il salvataggio locale.
        }
      }

      function bindVisualPresets() {
        const list = document.getElementById('visualPresetList');
        const name = document.getElementById('visualPresetName');
        const load = document.getElementById('loadVisualPreset');
        const storedPresets = () => {
          const entries = readVisualStorage(VISUAL_PRESETS_KEY);
          return Array.isArray(entries) ? entries.filter(entry => typeof entry?.name === 'string' && entry.snapshot) : [];
        };
        function refreshList(selected) {
          const presets = storedPresets();
          list.replaceChildren(new Option(presets.length ? 'Seleziona un preset' : 'Nessun preset salvato', ''),
            ...presets.map(preset => new Option(preset.name, preset.name)));
          list.value = selected ?? '';
          list.disabled = !presets.length;
          load.disabled = !list.value;
        }
        list.addEventListener('change', () => {
          load.disabled = !list.value;
        });
        load.addEventListener('click', () => {
          const preset = storedPresets().find(entry => entry.name === list.value);
          if (!preset || !restoreVisualSnapshot(preset.snapshot)) {
            refreshList();
            showToast('Preset non disponibile');
            return;
          }
          name.value = preset.name;
          renderCompositionSettings();
          saveCurrentVisual();
          showToast('Preset caricato');
        });
        document.getElementById('visualPresetForm').addEventListener('submit', event => {
          event.preventDefault();
          const title = name.value.trim();
          if (!title) return;
          try {
            const presets = storedPresets();
            const previous = presets.findIndex(preset => preset.name === title);
            const entry = { name: title, snapshot: visualSnapshot() };
            if (previous < 0) presets.push(entry);
            else presets[previous] = entry;
            localStorage.setItem(VISUAL_PRESETS_KEY, JSON.stringify(presets));
            refreshList(title);
            saveCurrentVisual();
            showToast(previous < 0 ? 'Preset salvato' : 'Preset aggiornato');
          } catch {
            showToast('Salvataggio locale non disponibile');
          }
        });
        refreshList();
        let pending;
        function scheduleSave() {
          clearTimeout(pending);
          pending = setTimeout(saveCurrentVisual, 250);
        }
        for (const id of ['panelEffects', 'panelCanvas', 'panelSettings']) {
          const panel = document.getElementById(id);
          for (const type of ['input', 'change', 'click', 'pointerup', 'pointercancel']) {
            panel.addEventListener(type, scheduleSave, true);
          }
        }
        window.addEventListener('pagehide', saveCurrentVisual);
      }

      function syncSheetFormat() {
        for (const button of document.querySelectorAll('.format-btn')) {
          const active = button.dataset.format === state.format;
          button.className = active
            ? 'format-btn px-2.5 py-2 rounded border border-[#161616] bg-[#161616] text-white text-left transition-colors cursor-pointer'
            : 'format-btn px-2.5 py-2 rounded border border-[#D6D6D2] bg-white text-[#161616] hover:border-[#161616] text-left transition-colors cursor-pointer';
          button.querySelector('div:last-child').className = active
            ? 'font-mono-tech text-[10px] opacity-75'
            : 'font-mono-tech text-[10px] opacity-60';
          button.setAttribute('aria-pressed', String(active));
        }
        document.getElementById('customFormat').setAttribute('aria-pressed', String(state.format === 'custom'));
        document.getElementById('sheetDimBadge').textContent = FORMATS[state.format].label;
      }

      function selectSheetFormat(format) {
        state.format = format;
        if (format === 'custom') {
          document.getElementById('customWidth').value = FORMATS.custom.width;
          document.getElementById('customHeight').value = FORMATS.custom.height;
        }
        syncSheetFormat();
        fitSheetToStage();
        updateGridPreview();
        rebuildGeometry();
      }

      function bindReferencePhotoEvents() {
        const input = document.getElementById('referencePhotoInput');
        const clear = document.getElementById('referencePhotoClear');
        const opacityRow = document.getElementById('referencePhotoOpacityRow');
        const opacity = document.getElementById('referencePhotoOpacity');
        const opacityValue = document.getElementById('referencePhotoOpacityValue');
        const sync = () => {
          clear.hidden = opacityRow.hidden = !referencePhoto.image;
          renderCanvas(state.anim.progress);
        };
        const release = () => {
          if (referencePhoto.url) URL.revokeObjectURL(referencePhoto.url);
          referencePhoto.image = referencePhoto.url = null;
        };

        document.getElementById('referencePhotoLoad').addEventListener('click', () => input.click());
        input.addEventListener('change', () => {
          const file = input.files[0];
          input.value = '';
          if (!file) return;
          const url = URL.createObjectURL(file);
          const image = new Image();
          image.onload = () => {
            release();
            Object.assign(referencePhoto, { image, url });
            sync();
          };
          image.onerror = () => URL.revokeObjectURL(url);
          image.src = url;
        });
        clear.addEventListener('click', () => {
          release();
          sync();
        });
        opacity.addEventListener('input', () => {
          referencePhoto.opacity = opacity.value / 100;
          opacityValue.textContent = `${opacity.value}%`;
          renderCanvas(state.anim.progress);
        });
      }

      function syncBackgroundButtons() {
        for (const button of document.querySelectorAll('.bg-btn')) {
          const active = button.dataset.bg === state.background;
          button.classList.toggle('border-[#161616]', active);
          button.classList.toggle('border-[#D6D6D2]', !active);
        }
      }

      function renderCompositionSettings() {
        document.getElementById('customWidth').value = FORMATS.custom.width;
        document.getElementById('customHeight').value = FORMATS.custom.height;
        document.getElementById('gridVisible').checked = state.grid.visible;
        document.getElementById('typoToggle').checked = state.typography.enabled;
        for (const [id, value] of [
          ['gridColumns', state.grid.columns], ['gridRows', state.grid.rows],
          ['gridGap', state.grid.gap], ['gridMargin', state.grid.margin],
          ['logoPosition', state.typography.position], ['typographyColorInput', state.typography.color],
          ['animStyleSelect', state.anim.style], ['animSpeedSlider', state.anim.speed]
        ]) document.getElementById(id).value = value;
        document.getElementById('animSpeedVal').textContent = `${state.anim.speed.toFixed(1)}×`;
        syncTimelineUI();
        if (state.anim.mode === 'continuous-paused') updateAnimStatusUI('PAUSA');
        if (state.anim.mode === 'static') updateAnimStatusUI('MANUALE');
        syncBackgroundButtons();
        renderEffectsPanel();
        renderTextBlocks();
        syncBoldControls();
        selectSheetFormat(state.format);
      }

      function bindEvents() {
        bindMoveEvents();
        bindTextDrag();
        updateStageHint();
        // Top randomize & mix
        document.getElementById('btnRandomizeTop').addEventListener('click', async event => {
          const button = event.currentTarget;
          button.disabled = true;
          try {
            await document.fonts.ready;
            const fits = randomizeTextPositions();
            regenerateComposition();
            if (fits) renderTextBlocks();
            saveCurrentVisual();
            showToast(fits ? 'Nuova composizione generata' : 'Effetti rigenerati. La griglia non ha spazio per tutti i testi.');
          } finally {
            button.disabled = false;
          }
        });
        document.getElementById('btnMixTop').addEventListener('click', mixRandomEffects);

        // Reset / All On
        document.getElementById('btnAllOff').addEventListener('click', () => {
          exitBold();
          state.effects.forEach(e => { e.active = false; });
          renderEffectsPanel();
          rebuildGeometry();
        });
        document.getElementById('btnAllOn').addEventListener('click', () => {
          exitBold();
          state.effects.forEach(e => { e.active = true; });
          renderEffectsPanel();
          rebuildGeometry();
        });

        // Formato e sfondo del foglio
        const customWidth = document.getElementById('customWidth');
        const customHeight = document.getElementById('customHeight');
        for (const button of document.querySelectorAll('.format-btn')) {
          button.addEventListener('click', () => selectSheetFormat(button.dataset.format));
        }
        document.getElementById('customFormat').addEventListener('click', () => {
          const { width, height } = readStudioSize(customWidth, customHeight, FORMATS.custom);
          setCustomFormat(width, height);
          selectSheetFormat('custom');
        });

        for (const button of document.querySelectorAll('.bg-btn')) {
          const hex = STUDIO_BACKGROUNDS[button.dataset.bg].hex;
          if (hex) button.firstElementChild.style.backgroundColor = hex;
          button.addEventListener('click', () => {
            state.background = button.dataset.bg;
            syncBackgroundButtons();
            fitSheetToStage();
            renderCanvas(state.anim.progress);
          });
        }

        bindReferencePhotoEvents();
        bindTypographyEvents();

        // Motion Playback Controls
        document.getElementById('btnAnimIn').addEventListener('click', () => {
          if (state.anim.isRecording) return;
          setAnimationMode('in');
          state.anim.motionTime = 0;
          state.anim.progress = 0;
          updateAnimStatusUI('INGRESSO');
          renderCanvas(0);
        });

        document.getElementById('btnAnimOut').addEventListener('click', () => {
          if (state.anim.isRecording) return;
          setAnimationMode('out');
          state.anim.progress = 1;
          updateAnimStatusUI('USCITA');
          renderCanvas(1);
        });

        document.getElementById('btnAnimLoop').addEventListener('click', () => {
          if (state.anim.isRecording) return;
          if (state.anim.mode === 'loop') {
            setAnimationMode('static');
            updateAnimStatusUI('PAUSA');
          } else {
            setAnimationMode('loop');
            state.anim.motionTime = 0;
            state.anim.phase = 'in';
            state.anim.progress = 0;
            updateAnimStatusUI('INGRESSO');
          }
        });

        document.getElementById('btnAnimContinuous').addEventListener('click', () => {
          if (state.anim.isRecording) return;
          if (state.anim.mode === 'continuous') {
            setAnimationMode('continuous-paused');
            updateAnimStatusUI('PAUSA');
            return;
          }
          if (state.anim.mode === 'effects-preview') state.anim.motionTime = state.anim.previewTime;
          setAnimationMode('continuous');
          state.anim.progress = 1;
          updateAnimStatusUI('MOVIMENTO');
          syncTimelineUI();
          renderCanvas(1);
        });

        document.getElementById('animStyleSelect').addEventListener('change', (e) => {
          state.anim.style = e.target.value;
          if (isContinuousMode() || state.anim.isRecording) return;
          state.anim.motionTime = 0;
          renderCanvas(state.anim.progress);
          if (state.anim.mode === 'static' || state.anim.mode === 'effects-preview') {
            setAnimationMode('in');
            state.anim.progress = 0;
            updateAnimStatusUI('INGRESSO');
          }
        });

        document.getElementById('animSpeedSlider').addEventListener('input', (e) => {
          state.anim.speed = Number(e.target.value);
          document.getElementById('animSpeedVal').textContent = `${state.anim.speed.toFixed(1)}×`;
        });

        document.getElementById('timelineScrubber').addEventListener('input', (e) => {
          if (state.anim.isRecording) {
            syncTimelineUI();
            return;
          }
          setAnimationMode('static');
          state.anim.progress = Number(e.target.value);
          updateAnimStatusUI('MANUALE');
          renderCanvas(state.anim.progress);
          syncTimelineUI();
        });

        // Export Buttons
        document.getElementById('btnExportSVG').addEventListener('click', exportSVG);
        document.getElementById('btnExportPNG').addEventListener('click', exportPNG);
        document.getElementById('btnExportLoop').addEventListener('click', () => exportStudioVideo('loop'));
        document.getElementById('btnExportIn').addEventListener('click', () => exportStudioVideo('in'));
        document.getElementById('btnExportOut').addEventListener('click', () => exportStudioVideo('out'));
        document.getElementById('videoSequence').addEventListener('change', updateVideoSequenceControls);
        document.getElementById('btnExportSequence').addEventListener('click', () => exportStudioVideo('sequence'));

        // Mobile Tab Switching
        document.querySelectorAll('.mobile-tab-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const tab = btn.dataset.mobileTab;
            document.querySelectorAll('.mobile-tab-btn').forEach(b => {
              const active = b.dataset.mobileTab === tab;
              b.classList.toggle('border-[color:var(--accent)]', active);
              b.classList.toggle('text-[#161616]', active);
              b.classList.toggle('font-semibold', active);
              b.classList.toggle('border-transparent', !active);
              b.classList.toggle('text-[#666662]', !active);
            });

            const pEffects = document.getElementById('panelEffects');
            const pCanvas = document.getElementById('panelCanvas');
            const pSettings = document.getElementById('panelSettings');

            pEffects.classList.toggle('hidden', tab !== 'effects');
            pEffects.classList.toggle('flex', tab === 'effects');
            pCanvas.classList.toggle('hidden', tab !== 'canvas');
            pCanvas.classList.toggle('flex', tab === 'canvas');
            pSettings.classList.toggle('hidden', tab !== 'settings');
            pSettings.classList.toggle('flex', tab === 'settings');

            if (tab === 'canvas') {
              setTimeout(fitSheetToStage, 30);
            }
          });
        });

        window.addEventListener('resize', fitSheetToStage);
        document.fonts?.addEventListener('loadingdone', () => renderCanvas(state.anim.progress));
      }

      /* ======================================================================
         13. INITIALIZATION
         ====================================================================== */

      window.addEventListener('load', () => {
        restoreVisualSnapshot(readVisualStorage(CURRENT_VISUAL_KEY));
        bindEvents();
        bindBoldEvents();
        bindVisualPresets();
        renderCompositionSettings();
        saveCurrentVisual();
        requestAnimationFrame(animTick);
      });
    })();
