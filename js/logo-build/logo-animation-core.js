// Motore dell'animazione "costruzione" del logo The Clouded Issue.
//
// Il testo nasce in Level Air, si costruisce, e passa per 03, 02, 01 fino a Regular
// (o al peso finale scelto per ogni parola). Le architetture interne oscillano finché
// la struttura è leggera e si assestano man mano che si ispessisce.
//
// Diviso in due parti indipendenti dall'interfaccia, riusabili anche nel sito:
//   - LogoAnimation.prepare(params) / LogoAnimation.frame(plan, t): funzioni pure e
//     deterministiche (seed fisso) che descrivono un fotogramma in unità font;
//   - LogoAnimation.draw(ctx, frame, style): disegno del fotogramma su un Canvas 2D.
//
// Richiede EIFFEL_GLYPHS e EiffelGeometry.
const LogoAnimation = (() => {
  'use strict';

  const G = EiffelGeometry;
  const U = G.UNITS;                 // 2400 unità per em
  const FULL = 4;                    // livello del peso Regular (0 = Air … 3 = 01)

  /* ======================================================================
     Disposizione di riferimento (misurata su LOGO.svg, 3668 × 2324)
     ====================================================================== */

  // Nel file SVG 1 em = 1159,02 unità. Lì "The" e "Issue" sono in Light e "Clouded" in Level 01,
  // tutte alla stessa dimensione; spaziatura −0,05 em (−120 unità) più il kerning del font.
  // Le origini delle righe restano valide col peso pieno Regular usato nell'animazione.
  // x e baseline sono in em, misurati dall'angolo in alto a sinistra del riquadro del logo.
  const REFERENCE_LAYOUT = {
    width: 3.16474,
    height: 2.00514,
    tracking: -120,
    lines: [
      { text: 'The',     x: 0.41954,  baseline: 0.70833, target: FULL },
      { text: 'Clouded', x: -0.01629, baseline: 1.27922, target: 3 },
      { text: 'Issue',   x: 1.42070,  baseline: 1.93211, target: FULL }
    ]
  };

  const DEFAULTS = {
    layout: REFERENCE_LAYOUT,
    weights: [0, 1, 2, 3, 4],        // pesi attraversati (Air, 03, 02, 01, Regular)
    build: 1.6,                      // durata della costruzione iniziale di ogni lettera (s)
    buildMode: 'modules',            // 'modules' (dal basso, per moduli) | 'triangles'
    step: 0.9,                       // durata del passaggio fra due pesi (s)
    hold: 0.35,                      // sosta su ogni peso (s)
    finalHold: 1.5,                  // sosta sul logo completo (s)
    outro: 1.8,                      // smontaggio finale: l'animazione si riavvolge (s, 0 = nessuno)
    stagger: 0.8,                    // ritardo fra la prima e l'ultima lettera (s)
    order: 'ltr',                    // 'ltr' | 'line' | 'bottom' | 'center' | 'random'
    noiseAmp: 1,                     // ampiezza del movimento (0 = fermo)
    noiseFreq: 0.45,                 // frequenza del movimento (Hz)
    settle: 1,                       // intensità dell'assestamento all'arrivo
    seed: 7
  };

  /* ======================================================================
     Numeri casuali e rumore simplex con seed
     ====================================================================== */

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Rumore simplex 3D (Gustavson), permutazione derivata dal seed. Valori circa in [−1, 1].
  function createSimplex3(seed) {
    const rand = mulberry32(seed);
    const p = new Uint8Array(256).map((_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    const perm = new Uint8Array(512), mod12 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; mod12[i] = perm[i] % 12; }
    const g = [1,1,0, -1,1,0, 1,-1,0, -1,-1,0, 1,0,1, -1,0,1, 1,0,-1, -1,0,-1, 0,1,1, 0,-1,1, 0,1,-1, 0,-1,-1];
    const F3 = 1 / 3, G3 = 1 / 6;
    const corner = (gi, x, y, z) => {
      let t = 0.6 - x * x - y * y - z * z;
      if (t < 0) return 0;
      t *= t;
      return t * t * (g[gi] * x + g[gi + 1] * y + g[gi + 2] * z);
    };
    return (x, y, z) => {
      const s = (x + y + z) * F3;
      const i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
      const t = (i + j + k) * G3;
      const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
      let i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) {
        if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
        else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
      } else if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
      else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
      else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      const ii = i & 255, jj = j & 255, kk = k & 255;
      return 32 * (
        corner(mod12[ii + perm[jj + perm[kk]]] * 3, x0, y0, z0) +
        corner(mod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3, x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3) +
        corner(mod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3, x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3) +
        corner(mod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3, x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3));
    };
  }

  /* ======================================================================
     Easing
     ====================================================================== */

  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const easeInOutCubic = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const easeOutCubic = t => 1 - (1 - t) ** 3;
  const easeOutBack = t => { const c = 1.4; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
  const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Suddivide i lati più lunghi di maxLen: serve prima di deformare, perché un lato con due
  // soli vertici resterebbe dritto mentre i triangoli vicini si piegano col campo.
  function densify(pts, maxLen) {
    const out = [];
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      out.push(p);
      const k = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1]) / maxLen);
      for (let j = 1; j <= k; j++) {
        const t = j / (k + 1);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  }

  /* ======================================================================
     Preparazione: lettere, tempi, sfasamento
     ====================================================================== */

  // Calcola tutto ciò che non dipende dal tempo. Restituisce il "piano" dell'animazione.
  function prepare(input = {}) {
    const params = { ...DEFAULTS, ...input };
    const layout = params.layout;
    const rand = mulberry32(params.seed * 9973 + 1);
    const weights = [...new Set(params.weights)].filter(w => w >= 0 && w <= FULL).sort((a, b) => a - b);
    if (!weights.length) weights.push(0);

    const letters = [];
    layout.lines.forEach((line, li) => {
      // Posizione indicativa (pesi Level) solo per ordinare lo sfasamento.
      let x = 0;
      [...line.text].forEach((ch, ci) => {
        const glyph = G.airGlyph(ch);
        const adv = glyph ? glyph.adv : U / 4;
        if (glyph && ch !== ' ') {
          const target = line.target ?? FULL;
          // Percorso dei pesi della lettera: i pesi inclusi fino al suo peso finale.
          let path = weights.filter(w => w <= target);
          if (!path.length || path.at(-1) !== target) path = [...path, target];
          letters.push({
            li, ci, ch, target, path, seed: letters.length + 1,
            hint: { x: line.x * U + x + adv / 2, y: line.baseline * U - 900 }
          });
        }
        x += adv + layout.tracking;
      });
    });

    // Rango di sfasamento in [0, 1] secondo l'ordine scelto.
    const xs = letters.map(l => l.hint.x), ys = letters.map(l => l.hint.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const lineCount = layout.lines.length;
    const rankBy = {
      ltr: l => l.hint.x,
      line: l => l.li + .35 * (l.ci / Math.max(1, layout.lines[l.li].text.length - 1)),
      bottom: l => -l.hint.y + l.hint.x * .02,
      center: l => Math.hypot(l.hint.x - cx, (l.hint.y - cy) * 1.3),
      random: () => rand()
    }[params.order] || (l => l.hint.x);
    const raw = letters.map(rankBy);
    const lo = Math.min(...raw), hi = Math.max(...raw);
    letters.forEach((l, i) => { l.rank = hi > lo ? (raw[i] - lo) / (hi - lo) : 0; });
    void lineCount;

    // Tempi di ogni lettera.
    let end = 0;
    for (const l of letters) {
      l.offset = l.rank * params.stagger;
      // Tappe: [inizio passaggio, fine passaggio, livello di partenza, livello di arrivo]
      l.steps = [];
      let c = params.build + params.hold;
      for (let j = 1; j < l.path.length; j++) {
        l.steps.push({ start: c, end: c + params.step, from: l.path[j - 1], to: l.path[j] });
        c += params.step + (j < l.path.length - 1 ? params.hold : 0);
      }
      l.arrival = l.path.length > 1 ? c : params.build;
      end = Math.max(end, l.offset + l.arrival);
    }

    // Ordine di comparsa dei triangoli per la costruzione "triangoli": per ogni lettera,
    // un ritardo casuale (seed) con una leggera prevalenza dal basso verso l'alto.
    for (const l of letters) {
      const glyph = G.airGlyph(l.ch);
      const r = mulberry32(params.seed * 7919 + l.seed);
      const h = glyph.bounds.y1 - glyph.bounds.y0 || 1;
      l.cellDelay = glyph.holes.map(hole => .78 * (.55 * r() + .45 * (hole.center[1] - glyph.bounds.y0) / h));
    }

    // Segmenti: costruzione e pesi [0, introEnd] · sosta [introEnd, holdEnd] · smontaggio [holdEnd, duration].
    const introEnd = end + 0.9;                     // 0,9 s: assestamento dopo l'ultimo arrivo
    const holdEnd = introEnd + params.finalHold;
    return {
      params, layout, letters,
      noise: createSimplex3(params.seed),
      introEnd, holdEnd,
      duration: holdEnd + Math.max(0, params.outro),
      milestones: milestones(letters, params)
    };
  }

  // Istanti in cui la maggior parte delle lettere arriva su ogni peso (per la timeline).
  function milestones(letters, params) {
    const marks = new Map();
    for (const l of letters) {
      marks.set(l.path[0], Math.max(marks.get(l.path[0]) ?? 0, l.offset + params.build));
      for (const s of l.steps) marks.set(s.to, Math.max(marks.get(s.to) ?? 0, l.offset + s.end));
    }
    return [...marks].sort((a, b) => a[0] - b[0]).map(([level, time]) => ({ level, time }));
  }

  /* ======================================================================
     Fotogramma
     ====================================================================== */

  // Livello continuo della lettera al tempo locale tau.
  function levelAt(l, tau) {
    let level = l.path[0];
    for (const s of l.steps) {
      if (tau <= s.start) break;
      level = s.from + (s.to - s.from) * easeInOutCubic(clamp01((tau - s.start) / (s.end - s.start)));
    }
    return level;
  }

  // Descrive il fotogramma al tempo t (secondi). Tutto in unità font, y verso l'alto,
  // origine in alto a sinistra del riquadro del logo (asse y del riquadro verso il basso:
  // ogni lettera ha la sua linea di base `baseline`).
  function frame(plan, t) {
    // Smontaggio: l'animazione si riavvolge fino al foglio vuoto.
    if (t > plan.holdEnd && plan.params.outro > 0) {
      const u = clamp01((t - plan.holdEnd) / plan.params.outro);
      t = plan.introEnd * (1 - easeInOutCubic(u));
    }
    const { params, layout, letters, noise } = plan;
    const amp = params.noiseAmp;
    const f = params.noiseFreq;
    const out = [];

    // Avanzamento orizzontale lettera per lettera: le larghezze cambiano col peso.
    const cursor = layout.lines.map(line => line.x * U);
    const lettersByLine = layout.lines.map(() => []);
    letters.forEach(l => lettersByLine[l.li].push(l));

    layout.lines.forEach((line, li) => {
      let x = cursor[li];
      const chars = [...line.text];
      let k = 0;
      chars.forEach((ch, ci) => {
        const l = lettersByLine[li][k]?.ci === ci ? lettersByLine[li][k++] : null;
        if (!l) {                                   // spazio o carattere senza glifo
          x += (G.metrics.air.glyphs[ch]?.adv ?? U / 4) + layout.tracking;
          return;
        }
        const tau = t - l.offset;
        const level = tau < 0 ? l.path[0] : levelAt(l, tau);
        const close = G.closingAt(level);
        const sinceArrival = tau - l.arrival;
        const baseline = line.baseline * U;

        // Movimento: massimo in Air, nullo in Regular, e si spegne dopo l'arrivo sul peso finale.
        const settleMotion = 1 - smoothstep(0, 0.9, sinceArrival);
        const motion = amp * Math.pow(1 - Math.min(level, FULL) / FULL, 1.4) * settleMotion;
        const time = t * f;
        const A = 14 * motion;                     // oscillazione d'insieme (unità font)
        const A2 = 7 * motion;                     // movimento interno dei nodi del reticolo
        const fs = 1 / 1100, fs2 = 1 / 320;        // scale spaziali dei due livelli di rumore
        const sway = 22 * motion * noise(l.seed * 3.17, 0.5, time * 0.6);

        // Campo di deformazione continuo, applicato a OGNI vertice (contorni e triangoli).
        // In Air le aste sono spesse 1 unità su 2400: qualunque spostamento rigido di un
        // triangolo rispetto ai vicini le spezzerebbe. Una deformazione continua del piano
        // invece le piega senza romperle: il reticolo oscilla e "respira" come un'impalcatura.
        //   - livello ampio: la struttura ondeggia, di più verso l'alto (ancorata alla base);
        //   - livello fitto: i nodi si muovono gli uni rispetto agli altri.
        const deform = motion > 1e-4 ? ([px, py]) => {
          const gx = x + px, gy = baseline - py;
          return [
            px + A * noise(gx * fs, gy * fs, time) + A2 * noise(gx * fs2 + 5.2, gy * fs2, time * 1.6) + sway * (py / 1800),
            py + A * .6 * noise(gx * fs + 19.1, gy * fs + 7.3, time) + A2 * noise(gx * fs2 - 8.7, gy * fs2 + 3.3, time * 1.6)
          ];
        } : null;

        // Movimento proprio dei triangoli (rotazione e deriva), solo dove c'è spazio:
        //   - proporzionale allo spessore guadagnato rispetto ad Air (nullo in Air);
        //   - più ampio mentre i triangoli si chiudono verso Regular (lo spazio cresce
        //     col restringersi del buco), poi si annulla all'arrivo.
        const settleOff = 1 - smoothstep(0, 0.9, sinceArrival);
        const relBase = 0.7 * G.thicknessAt(level) * motion;
        const closeSpin = amp * 0.6 * close * Math.sin(Math.PI * close) * settleOff;

        const options = deform || relBase > 1e-3 || closeSpin > 1e-3 ? {
          outerTransform: deform ? pts => densify(pts, 22).map(deform) : undefined,
          holeTransform: (hole, index, pts, [hx, hy]) => {
            const rel = relBase + closeSpin * hole.inradius;   // spostamento relativo massimo
            if (rel > 1e-3) {
              const radius = Math.max(8, hole.inradius * 2);
              const th = (rel * .7 / radius) * noise(index * .37 + l.seed * 5.3, 3.1, time * 1.3);
              const ox = rel * .45 * noise(index * .71, 11 + l.seed, time);
              const oy = rel * .45 * noise(index * .71, 23 + l.seed, time);
              const c = Math.cos(th), s = Math.sin(th);
              pts = pts.map(([px, py]) => {
                const rx = px - hx, ry = py - hy;
                return [hx + rx * c - ry * s + ox, hy + rx * s + ry * c + oy];
              });
            }
            return deform ? densify(pts, 26).map(deform) : pts;
          }
        } : {};

        const shape = G.shapeAt(ch, level, options);

        // Dissolvenza verso il glifo Regular vero, nell'ultimo tratto della chiusura.
        const fullAlpha = smoothstep(.72, 1, close);

        // Assestamento all'arrivo: piccola oscillazione smorzata in altezza, ancorata alla linea di base.
        const bounce = sinceArrival > 0
          ? params.settle * 0.018 * Math.exp(-sinceArrival / 0.16) * Math.sin(sinceArrival * Math.PI * 2 / 0.34)
          : 0;

        // Costruzione iniziale.
        let build = null;
        if (tau < params.build) {
          const p = clamp01(tau / params.build);
          const b = shape.bounds;
          if (params.buildMode === 'triangles') {
            const cells = [];
            shape.holes.forEach((pts, i) => {
              const delay = l.cellDelay[shape.holeIndex[i]];
              const c = clamp01((p - delay) / .22);
              if (c <= 0) return;
              // La cella è il triangolo allargato quanto basta a includere le sue aste.
              const grown = G.offsetContour(pts, -16);
              if (!grown) return;
              const center = grown.reduce((a, q) => [a[0] + q[0] / grown.length, a[1] + q[1] / grown.length], [0, 0]);
              cells.push(G.scaleAbout(grown, center, easeOutBack(c)));
            });
            build = { mode: 'triangles', cells, outerAlpha: smoothstep(.8, 1, p) };
          } else {
            // Dal basso verso l'alto, un modulo (circa 100 unità) alla volta.
            const h = b.y1 - b.y0 + 40;
            const n = Math.max(1, Math.ceil(h / 100));
            const u = p * n, m = Math.floor(u);
            const front = b.y0 - 20 + Math.min(n, m + easeOutCubic(clamp01((u - m) / .7))) * (h / n);
            build = { mode: 'modules', front };
          }
        }

        out.push({
          ch, level, x, baseline, scaleY: 1 + bounce, visible: tau >= 0,
          outers: shape.outers, holes: shape.holes,
          latticeAlpha: 1 - fullAlpha,
          full: fullAlpha > 0 ? G.fullShape(ch).contours : null,
          fullAlpha, build, bounds: shape.bounds
        });

        // Larghezza: interpolata col passaggio a Regular, più kerning e spaziatura.
        const next = chars[ci + 1];
        const kern = next ? (G.metrics.air.kern[ch + next] || 0) * (1 - close) +
          (G.metrics.full.kern[ch + next] || 0) * G.FULL_SCALE * close : 0;
        x += shape.adv + kern + layout.tracking;
      });
    });

    return { t, letters: out, layout };
  }

  // Nome della fase al tempo t (per l'interfaccia).
  function phaseAt(plan, t) {
    if (t > plan.holdEnd && plan.params.outro > 0) return 'Smontaggio';
    if (t >= plan.introEnd) return 'Logo completo';
    const built = plan.letters.every(l => t - l.offset >= plan.params.build);
    return built ? 'Ispessimento' : 'Costruzione';
  }

  // Disposizione per un testo qualsiasi su più righe, con origini e linee di base del
  // logo di riferimento; larghezza del riquadro calcolata sulle righe vere.
  function layoutFor(texts, targets, base = REFERENCE_LAYOUT) {
    const lines = base.lines.map((line, i) => ({ ...line, text: texts[i] ?? line.text, target: targets[i] ?? line.target }));
    let width = 0, left = 0;
    for (const line of lines) {
      let wLevel = 0, wFull = 0;
      [...line.text].forEach((ch, i) => {
        const air = G.metrics.air.glyphs[ch], full = G.metrics.full.glyphs[ch];
        wLevel += (air ? air.adv : U / 4) + (i ? base.tracking : 0);
        wFull += (full ? full.adv * G.FULL_SCALE : U / 4) + (i ? base.tracking : 0);
      });
      width = Math.max(width, line.x + Math.max(wLevel, wFull) / U);
      left = Math.min(left, line.x);
    }
    const sameAsReference = lines.every((l, i) => l.text === base.lines[i]?.text);
    return { ...base, lines, width: sameAsReference ? base.width : width - left };
  }

  /* ======================================================================
     Disegno su Canvas 2D
     ====================================================================== */

  // Riquadro in pixel del logo dentro una tela width × height, con margine (frazione).
  function fitView(layout, width, height, margin = .12) {
    const em = Math.min(width * (1 - 2 * margin) / layout.width, height * (1 - 2 * margin) / layout.height);
    return {
      scale: em / U,                               // pixel per unità font
      x: (width - layout.width * em) / 2,
      y: (height - layout.height * em) / 2
    };
  }

  const scratch = { a: null, b: null };
  function layer(name, w, h) {
    let c = scratch[name];
    if (!c) c = scratch[name] = (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    return { c, ctx };
  }

  // style: { color, background (null = trasparente), margin }
  function draw(ctx, fr, style = {}) {
    const { width, height } = ctx.canvas;
    const color = style.color || '#FF3319';
    const view = style.view || fitView(fr.layout, width, height, style.margin ?? .12);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    if (style.background) { ctx.fillStyle = style.background; ctx.fillRect(0, 0, width, height); }

    const s = view.scale;
    for (const L of fr.letters) {
      if (!L.visible || !L.bounds) continue;
      // Riquadro della lettera in pixel (con margine per il movimento).
      const pad = 80;
      const bx = Math.floor(view.x + (L.x + L.bounds.x0 - pad) * s);
      const by = Math.floor(view.y + (L.baseline - (L.bounds.y1 + 120) * L.scaleY - pad) * s);
      const bw = Math.ceil((L.bounds.x1 - L.bounds.x0 + pad * 2 + 200) * s);
      const bh = Math.ceil(((L.bounds.y1 - L.bounds.y0 + 120) * L.scaleY + pad * 2 + 60) * s);
      if (bw <= 0 || bh <= 0) continue;

      // Da unità font (y in alto) a pixel del livello di lavoro.
      const ox = view.x + L.x * s - bx, oy = view.y + L.baseline * s - by;
      const trace = (c, contours) => {
        for (const pts of contours) {
          c.moveTo(ox + pts[0][0] * s, oy - pts[0][1] * s * L.scaleY);
          for (let i = 1; i < pts.length; i++) c.lineTo(ox + pts[i][0] * s, oy - pts[i][1] * s * L.scaleY);
          c.closePath();
        }
      };

      const { c: lc, ctx: g } = layer('a', bw, bh);
      g.fillStyle = color;

      // Reticolo: pieno del contorno esterno, poi i buchi sottratti
      // (così buchi sovrapposti o in movimento non creano macchie).
      if (L.latticeAlpha > 0) {
        g.globalAlpha = L.latticeAlpha;
        g.beginPath(); trace(g, L.outers); g.fill('nonzero');
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'destination-out';
        g.beginPath(); trace(g, L.holes); g.fill('nonzero');
      }
      // Dissolvenza incrociata col Regular vero: somma delle opacità, nessuno schiarimento.
      if (L.full) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = L.fullAlpha;
        g.beginPath(); trace(g, L.full); g.fill('nonzero');
      }

      // Maschera della costruzione iniziale.
      if (L.build) {
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'destination-in';
        if (L.build.mode === 'modules') {
          const fy = oy - L.build.front * s * L.scaleY;
          g.fillRect(0, Math.max(0, fy), bw, bh);
          if (fy > bh) g.clearRect(0, 0, bw, bh);
        } else {
          const { c: mc, ctx: m } = layer('b', bw, bh);
          m.fillStyle = '#000';
          m.beginPath(); trace(m, L.build.cells); m.fill('nonzero');
          if (L.build.outerAlpha > 0) {
            m.globalAlpha = L.build.outerAlpha;
            m.beginPath(); trace(m, L.outers); m.fill('nonzero');
          }
          g.drawImage(mc, 0, 0, bw, bh, 0, 0, bw, bh);
        }
      }

      ctx.drawImage(lc, 0, 0, bw, bh, bx, by, bw, bh);
    }
    ctx.restore();
  }

  return {
    REFERENCE_LAYOUT, DEFAULTS, FULL,
    prepare, frame, draw, fitView, phaseAt, layoutFor,
    createSimplex3, mulberry32
  };
})();
