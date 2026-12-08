// Motore dell'animazione "costruzione" del logo The Clouded Issue.
//
// Le forme sono quelle degli SVG disegnati a mano in Assets/logo-build/ (LogoSVGGeometry).
// Nessun movimento: le lettere stanno ferme, cambia solo la loro struttura.
//
//   Fase 1 – costruzione: dai nodi del reticolo partono le linee (aste interne e contorno)
//            e crescono a velocità costante fino a disegnare tutta la struttura, già con lo
//            spessore di Level 01.
//   Fase 2 – riempimento: nelle lettere che nel file finale sono piene (The, Issue) i
//            triangoli si accendono uno alla volta, in ordine casuale, con una breve
//            intermittenza (solo acceso/spento, mai opacità intermedie). La parte del
//            reticolo che sporge dalla forma finale (la "ragnatela" della T) non si riempie:
//            intanto le sue aste rientrano verso i punti in cui si attaccano alla lettera.
//            Clouded resta in Level 01.
//   Outro – le lettere si spengono e riaccendono ognuna per conto suo, poi si
//            sincronizzano e infine spariscono tutte insieme, di colpo. Quando una lettera
//            si spegne può lasciarsi dietro qualche sprazzo di micro-geometry
//            (Assets/micro-geometry), come una nuvola di fumo che dura un attimo.
//
// Diviso in due parti indipendenti dall'interfaccia, riusabili anche nel sito:
//   - LogoAnimation.prepare(params) / LogoAnimation.frame(plan, t): funzioni pure e
//     deterministiche (seed fisso) che descrivono un fotogramma in unità della tavola SVG;
//   - LogoAnimation.draw(ctx, frame, style): disegno del fotogramma su un Canvas 2D.
//
// Richiede LOGO_SVG_DATA e LogoSVGGeometry; MICRO_GEOMETRY è facoltativo.
const LogoAnimation = (() => {
  'use strict';

  const G = LogoSVGGeometry;

  const DEFAULTS = {
    build: 2.0,                      // costruzione delle linee (s, per la lettera più lunga)
    pens: 2,                         // quante linee crescono insieme (fattore)
    hold: 0.25,                       // pausa prima del riempimento (s)
    fill: 1.8,                       // riempimento dei triangoli di una lettera (s)
    flicker: 0.25,                    // intermittenza all'accensione dei triangoli (0…1)
    morphAt: 0.1,                    // inizio del rientro della ragnatela / passaggio alla forma finale (frazione del riempimento)
    morph: 0.75,                      // durata del rientro / passaggio alla forma finale (s)
    stagger: 2.0,                    // ritardo fra la prima e l'ultima lettera (s)
    order: 'random',                    // 'ltr' | 'line' | 'bottom' | 'center' | 'random'
    finalHold: 1.0,                  // sosta sul logo completo (s)
    outro: 1.0,                      // outro a intermittenze, poi tutto spento (s, 0 = nessuno)
    micro: false,                     // sprazzi di micro-geometry nell'outro
    microCount: 40,                  // quante in tutto
    microCluster: 0.5,               // quanto sono ammucchiate (0 sparse sulla lettera … 1 tutte insieme)
    microLife: 0.35,                 // quanto resta accesa ognuna (s)
    microOrder: 0.2,                 // 0 casuali (taglia, rotazione, posizione) … 1 ordinate su griglia
    microSize: 1,                    // dimensione (fattore; 1 ≈ un triangolo del reticolo)
    microAlpha: 0.5,                 // trasparenza (0 tutte piene … 1 molto trasparenti)
    seed: 67
  };

  const PEN_LENGTH = 1500;           // lunghezza di linea per ogni penna (unità della tavola, pens = 1)
  const JUMP = 12;                   // pausa di una penna che riparte da un altro nodo (unità)
  const STRAIGHT = .55;              // probabilità di proseguire dritto a un nodo
  const MARGIN = 0.9;                // margine della maschera delle aste della ragnatela (unità)
  const EDGE_AA = 0.08;              // margine delle linee di costruzione per l'antialiasing (unità)
  const MICRO_BASE = 48;             // lato di una micro-geometry con microSize = 1 (unità della tavola)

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

  /* ======================================================================
     Fase 1: percorso delle penne sul grafo delle linee di costruzione
     ====================================================================== */

  // Ogni penna parte da un nodo e percorre aste non ancora disegnate, a velocità costante;
  // quando non ne trova più riparte da un altro nodo (di preferenza già costruito).
  // Restituisce per ogni asta { from, to, t0, t1 } (in unità di lunghezza percorsa),
  // l'istante in cui ogni nodo compare e la fine della costruzione.
  function planStrokes(graph, rand, pens) {
    const { nodes, edges } = graph;
    const adj = nodes.map(() => []);
    edges.forEach((e, i) => { adj[e.a].push(i); adj[e.b].push(i); });
    const free = new Int32Array(nodes.length);
    edges.forEach(e => { free[e.a]++; free[e.b]++; });
    const total = edges.reduce((s, e) => s + e.len, 0);
    const count = Math.max(1, Math.min(nodes.length, Math.round(pens * total / PEN_LENGTH)));

    const done = new Uint8Array(edges.length);
    const lit = new Float64Array(nodes.length).fill(Infinity);
    const strokes = new Array(edges.length);
    let left = edges.length, end = 0;

    const order = nodes.map((_, i) => i).filter(i => free[i] > 0);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const penList = order.slice(0, count).map(node => {
      const time = rand() * JUMP * 4;
      lit[node] = Math.min(lit[node], time);
      return { node, time, dir: null };
    });

    while (left > 0 && penList.length) {
      let pen = penList[0];
      for (const p of penList) if (p.time < pen.time) pen = p;
      const options = adj[pen.node].filter(i => !done[i]);
      if (!options.length) {
        const all = [], built = [];
        for (let n = 0; n < nodes.length; n++) {
          if (free[n] > 0) { all.push(n); if (lit[n] <= pen.time) built.push(n); }
        }
        const pool = built.length && rand() < .75 ? built : all;
        pen.node = pool[Math.floor(rand() * pool.length)];
        pen.time += JUMP;
        pen.dir = null;
        lit[pen.node] = Math.min(lit[pen.node], pen.time);
        continue;
      }
      let pick = options[Math.floor(rand() * options.length)];
      const [px, py] = nodes[pen.node];
      if (pen.dir && rand() < STRAIGHT) {
        let best = -2;
        for (const i of options) {
          const e = edges[i], o = nodes[e.a === pen.node ? e.b : e.a];
          const d = ((o[0] - px) * pen.dir[0] + (o[1] - py) * pen.dir[1]) / (e.len || 1);
          if (d > best) { best = d; pick = i; }
        }
      }
      const e = edges[pick];
      const to = e.a === pen.node ? e.b : e.a;
      done[pick] = 1; left--; free[e.a]--; free[e.b]--;
      strokes[pick] = { from: pen.node, to, t0: pen.time, t1: pen.time + e.len };
      lit[to] = Math.min(lit[to], pen.time + e.len);
      pen.dir = [(nodes[to][0] - px) / (e.len || 1), (nodes[to][1] - py) / (e.len || 1)];
      pen.node = to;
      pen.time += e.len;
      end = Math.max(end, pen.time);
    }
    return { strokes, lit, end };
  }

  /* ======================================================================
     Preparazione: lettere, tempi, sfasamento
     ====================================================================== */

  // Calcola tutto ciò che non dipende dal tempo. Restituisce il "piano" dell'animazione.
  function prepare(input = {}) {
    const params = { ...DEFAULTS, ...input };
    const rand = mulberry32(params.seed * 9973 + 1);
    const noise = createSimplex3(params.seed);

    const lineLength = [];
    G.letters.forEach(L => { lineLength[L.li] = (lineLength[L.li] || 0) + 1; });

    const letters = G.letters.map(L => ({
      geo: L, li: L.li, ci: L.ci, ch: L.ch, seed: L.index + 1,
      hint: { x: L.center[0], y: L.center[1] },
      build: planStrokes(L.graph, mulberry32(params.seed * 7919 + L.index + 1), params.pens)
    }));

    // Quando chiudere ogni incrocio (disco del nodo): solo quando tutte le linee che ci arrivano
    // sono già lì e quelle che ne partono sono andate oltre il raggio del disco, così il disco
    // aggiunge solo gli angoli dell'incrocio e non scopre mai pezzi di aste non ancora disegnate.
    for (const l of letters) {
      const { edges, nodeR } = l.geo.graph;
      const close = new Float64Array(nodeR.length).fill(-Infinity);
      l.build.strokes.forEach((st, i) => {
        if (!st) return;
        const e = edges[i];
        for (const n of [e.a, e.b]) {
          const at = st.from === n ? Math.min(st.t1, st.t0 + nodeR[n]) : st.t1;
          close[n] = Math.max(close[n], at);
        }
      });
      for (let n = 0; n < close.length; n++) if (close[n] === -Infinity) close[n] = Infinity;
      l.build.close = close;
      // Dove la stessa penna prosegue su un'altra asta, raccordo fra le due strisce.
      const strokes = l.build.strokes;
      const byEnd = new Map();
      strokes.forEach((st, i) => { if (st) byEnd.set(st.to + ':' + st.t1, i); });
      l.build.joins = [];
      strokes.forEach((st, i) => {
        if (!st) return;
        const prev = byEnd.get(st.from + ':' + st.t0);
        if (prev !== undefined) l.build.joins.push([prev, i]);
      });
    }

    // Rango di sfasamento in [0, 1] secondo l'ordine scelto.
    const xs = letters.map(l => l.hint.x), ys = letters.map(l => l.hint.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const rankBy = {
      ltr: l => l.hint.x,
      line: l => l.li + .35 * (l.ci / Math.max(1, lineLength[l.li] - 1)),
      bottom: l => -l.hint.y + l.hint.x * .02,
      center: l => Math.hypot(l.hint.x - cx, (l.hint.y - cy) * 1.3),
      random: () => rand()
    }[params.order] || (l => l.hint.x);
    const raw = letters.map(rankBy);
    const lo = Math.min(...raw), hi = Math.max(...raw);
    letters.forEach((l, i) => { l.rank = hi > lo ? (raw[i] - lo) / (hi - lo) : 0; });

    // Stessa velocità di crescita per tutte le linee del logo: la lettera più lunga
    // da costruire impiega `build` secondi, le altre finiscono un po' prima.
    const speed = Math.max(...letters.map(l => l.build.end)) / Math.max(.05, params.build);

    let introEnd = 0;
    const phase = { built: 0, fillStart: Infinity, full: 0 };
    for (const l of letters) {
      l.offset = l.rank * params.stagger;
      l.buildEnd = l.build.end / speed;
      l.end = l.buildEnd;
      phase.built = Math.max(phase.built, l.offset + l.buildEnd);
    }

    // Fase 2: parte in tutte le lettere nello stesso istante, quando l'ultima linea è finita
    // (più la pausa). Per ogni triangolo: istante di accensione (ordine casuale con un po'
    // di coerenza nello spazio, a ritmo regolare) e intermittenze, mai prima dell'inizio.
    const fillAt = phase.built + params.hold;
    for (const l of letters) {
      const L = l.geo;
      l.cells = null;
      if (L.fills) {
        const r = mulberry32(params.seed * 104729 + l.seed);
        l.fillStart = fillAt - l.offset;          // nel tempo della lettera
        const holes = L.holeList.filter(h => !h.counter && !(L.web && L.web.holes.has(h.index))).map(h => ({
          index: h.index,
          key: .7 * r() + .3 * (.5 + .5 * noise(h.center[0] / 160, h.center[1] / 160, l.seed * 1.7))
        }));
        holes.sort((a, b) => a.key - b.key);
        l.cells = new Map();
        holes.forEach((h, i) => {
          const on = l.fillStart + params.fill * (holes.length > 1 ? i / (holes.length - 1) : 0);
          const blinks = [];
          const n = Math.round(params.flicker * (1 + 2 * r()));
          let c = on;
          for (let b = 0; b < n; b++) {
            c -= .05 + .07 * r();                 // spento
            const stop = c;
            c -= .03 + .05 * r();                 // acceso
            if (c < l.fillStart) break;
            blinks.push([c, stop]);
          }
          l.cells.set(h.index, { on, blinks });
        });
        l.morphStart = l.fillStart + params.fill * params.morphAt;
        l.end = Math.max(l.fillStart + params.fill, l.morphStart + params.morph);
        phase.fillStart = Math.min(phase.fillStart, l.offset + l.fillStart);
        phase.full = Math.max(phase.full, l.offset + l.end);
      }
      introEnd = Math.max(introEnd, l.offset + l.end);
    }
    introEnd += .4;

    const holdEnd = introEnd + params.finalHold;
    const outro = planOutro(letters.length, params.outro, params.seed);
    const micro = planMicro(letters, outro, params);
    const tail = micro ? Math.max(0, micro.end - params.outro) : 0;
    const marks = [{ label: 'Linee', time: phase.built }];
    if (phase.fillStart < Infinity) {
      marks.push({ label: 'Riempimento', time: phase.fillStart }, { label: 'Pieno', time: phase.full });
    }
    return {
      params, letters, speed, phase,
      bounds: G.logoBounds,
      introEnd, holdEnd, outro, micro,
      duration: holdEnd + Math.max(0, params.outro) + tail,
      milestones: marks.sort((a, b) => a.time - b.time)
    };
  }

  /* ======================================================================
     Outro: intermittenze delle lettere
     ====================================================================== */

  // Intervalli di spegnimento fra from e to, sempre più fitti (pause da gapStart a gapEnd s).
  function blinksIn(r, from, to, gapStart, gapEnd) {
    const out = [];
    let t = from;
    while (t < to) {
      const k = (t - from) / (to - from || 1);
      const off = .035 + .08 * r();
      out.push([t, Math.min(to, t + off)]);
      t += off + (gapStart + (gapEnd - gapStart) * k) * (.5 + r());
    }
    return out;
  }

  // Ogni lettera prima fa le sue intermittenze, poi (a un istante suo) si aggancia a quelle
  // comuni; al taglio si spengono tutte insieme.
  function planOutro(count, duration, seed) {
    if (!(duration > 0)) return null;
    const r = mulberry32(seed * 31337 + 5);
    const cut = duration * .92;
    const common = blinksIn(r, duration * .38, cut, .2, .06);
    const own = Array.from({ length: count }, () => blinksIn(r, duration * (.04 + .12 * r()), cut, .42, .12));
    const join = Array.from({ length: count }, () => duration * (.36 + .3 * r()));
    return { cut, common, own, join };
  }

  function outroVisible(o, i, time) {
    if (time >= o.cut) return false;
    const list = time < o.join[i] ? o.own[i] : o.common;
    for (const [a, b] of list) if (time >= a && time < b) return false;
    return true;
  }

  /* ======================================================================
     Outro: sprazzi di micro-geometry
     ====================================================================== */

  // Ogni volta che una lettera si spegne (intermittenze e taglio finale) può lasciare dietro
  // di sé un gruppetto di micro-geometry dentro la propria forma. Sono accese o spente,
  // senza dissolvenze; l'opacità di ognuna è fissa.
  function planMicro(letters, outro, p) {
    const kinds = typeof MICRO_GEOMETRY !== 'undefined' ? MICRO_GEOMETRY : [];
    const count = Math.round(p.microCount);
    if (!p.micro || !outro || !kinds.length || count <= 0) return null;
    const r = mulberry32(p.seed * 7331 + 11);
    const cluster = clamp01(p.microCluster), order = clamp01(p.microOrder), loose = 1 - order;

    // Momenti in cui una lettera si spegne; il taglio finale pesa di più.
    const events = [];
    letters.forEach((l, i) => {
      const pts = l.geo.holeList.map(h => h.center);
      if (!pts.length) return;
      const offs = outro.own[i].filter(([a]) => a < outro.join[i])
        .concat(outro.common.filter(([a]) => a >= outro.join[i] && a < outro.cut));
      for (const [a] of offs) events.push({ time: a, weight: 1, pts });
      events.push({ time: outro.cut, weight: 4, pts });
    });
    const total = events.reduce((sum, e) => sum + e.weight, 0);
    const pickEvent = () => {
      let k = r() * total;
      for (const e of events) if ((k -= e.weight) <= 0) return e;
      return events[events.length - 1];
    };

    // Gruppi: più sono ammucchiate, meno gruppi e più vicini al loro centro.
    const groups = Array.from({ length: Math.max(1, Math.round(count * (1 - .92 * cluster))) }, () => {
      const e = pickEvent();
      return { e, center: e.pts[Math.floor(r() * e.pts.length)] };
    });

    const items = [];
    let end = 0;
    for (let n = 0; n < count; n++) {
      const g = groups[Math.floor(r() * groups.length)];
      const scale = 1 + (r() - .5) * 1.2 * loose;
      const size = MICRO_BASE * p.microSize * scale;
      const q = g.e.pts[Math.floor(r() * g.e.pts.length)];
      let x = g.center[0] + (q[0] - g.center[0]) * (1 - cluster) + (r() - .5) * size * 1.2 * cluster;
      let y = g.center[1] + (q[1] - g.center[1]) * (1 - cluster) + (r() - .5) * size * 1.2 * cluster;
      // Ordinate: posizioni sulla griglia (passo = una micro-geometry), stessa taglia, nessuna rotazione.
      const step = MICRO_BASE * p.microSize * 1.15;
      x += (Math.round(x / step) * step - x) * order;
      y += (Math.round(y / step) * step - y) * order;
      const start = g.e.time + r() * (.04 + .2 * loose);
      const life = Math.max(.04, p.microLife * (1 + (r() - .5) * .9 * loose));
      // Qualcuna fa un'intermittenza a metà.
      const gap = r() < .35 ? [start + life * (.35 + .2 * r()), 0] : null;
      if (gap) gap[1] = gap[0] + Math.min(.06, life * .25);
      items.push({
        kind: Math.floor(r() * kinds.length),
        x, y, size,
        rot: (r() - .5) * Math.PI * loose * loose,
        alpha: 1 - clamp01(p.microAlpha) * .85 * r(),
        start, end: start + life, gap
      });
      end = Math.max(end, start + life);
    }
    return { items, end };
  }

  function microVisible(micro, time) {
    return micro.items.filter(m => time >= m.start && time < m.end && !(m.gap && time >= m.gap[0] && time < m.gap[1]));
  }

  /* ======================================================================
     Fotogramma
     ====================================================================== */


  // Descrive il fotogramma al tempo t (secondi), in unità della tavola SVG (y verso il basso).
  function frame(plan, t) {
    // Outro: il logo completo, con le lettere accese o spente secondo le intermittenze.
    let outroTime = -1;
    if (t > plan.holdEnd && plan.outro) {
      outroTime = t - plan.holdEnd;
      t = plan.introEnd;
    }
    const { params, letters } = plan;
    const out = [];

    for (const l of letters) {
      const L = l.geo;
      const tau = t - l.offset;
      if (tau <= 0 || (outroTime >= 0 && !outroVisible(plan.outro, letters.indexOf(l), outroTime))) {
        out.push({ visible: false });
        continue;
      }

      // Spessore: sempre Level 01, fin dalle prime linee.
      const level = 3;

      // Fase 2: triangoli accesi (sì o no) e passaggio alla forma finale.
      let filled = null, morph = 0;
      if (l.cells && tau > l.fillStart - .7) {
        const state = new Map();
        for (const [index, c] of l.cells) {
          let on = tau >= c.on;
          if (!on) for (const [a, b] of c.blinks) if (tau >= a && tau < b) { on = true; break; }
          state.set(index, on);
        }
        // I buchi fuori dal riempimento (ragnatela della T) si chiudono solo sulla forma finale.
        filled = index => state.has(index) ? state.get(index) : morph >= 1;
        morph = easeInOutCubic(clamp01((tau - l.morphStart) / Math.max(.05, params.morph)));
      }

      // Ragnatela: finché rientra, la lettera resta in 01 dentro la forma finale e le aste
      // che sporgono si accorciano a velocità costante verso i punti d'attacco.
      let web = null;
      if (L.web && morph > 0) {
        const p = clamp01((tau - l.morphStart) / Math.max(.05, params.morph));
        if (p < 1) {
          morph = 0;
          const cut = L.web.reach * (1 - p);       // fin dove arrivano ancora le aste
          const half = G.AIR_HALF + G.strutOffset(3) + MARGIN;
          const segments = [];
          for (const piece of L.web.pieces) {
            const len = Math.min(piece.len, cut - piece.depth);
            if (len <= 0) continue;
            const [x, y] = piece.from;
            segments.push([x, y, x + piece.dir[0] * len, y + piece.dir[1] * len]);
          }
          const discs = L.web.nodes.filter(n => n.depth < cut)
            .map(n => [n.p[0], n.p[1], Math.max(half, L.graph.req01[n.i] + .8)]);
          web = { shape: G.shapeAt(L, { level: 3 }), mask: { segments, discs, half }, clip: L.web.outline };
        }
      }

      const shape = G.shapeAt(L, { level, morph, filled });

      // Fase 1: maschera delle linee già disegnate (aste e nodi), finché la costruzione non è finita.
      let mask = null;
      const u = tau * plan.speed;                   // lunghezza percorsa da ogni penna
      if (u < l.build.end) {
        // Ogni linea è una striscia dritta, con l'estremità tagliata di netto e larga quanto
        // l'asta su ciascun lato (più un filo per l'antialiasing).
        const { nodes, edges, sides, nodeR } = L.graph;
        const quads = [];
        l.build.strokes.forEach((st, i) => {
          if (!st || u <= st.t0) return;
          const p = Math.min(1, (u - st.t0) / (st.t1 - st.t0));
          const a = nodes[st.from], b = nodes[st.to];
          const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const fwd = st.from === edges[i].a;
          const left = sides[2 * i + (fwd ? 0 : 1)] + EDGE_AA, right = sides[2 * i + (fwd ? 1 : 0)] + EDGE_AA;
          const tx = a[0] + dx * p, ty = a[1] + dy * p;
          quads.push([
            a[0] + nx * left, a[1] + ny * left, tx + nx * left, ty + ny * left,
            tx - nx * right, ty - ny * right, a[0] - nx * right, a[1] - ny * right
          ]);
        });
        // Raccordi (smusso) dove una penna gira da un'asta all'altra: niente tacche sulla curva.
        // Bordo sinistro o destro (nel verso in cui la penna disegna) della striscia i nel nodo n.
        const sideOf = (i, n, left) => {
          const st = l.build.strokes[i];
          const a = nodes[st.from], b = nodes[st.to];
          const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
          const fwd = st.from === edges[i].a;
          const w = sides[2 * i + (left === fwd ? 0 : 1)] + EDGE_AA;
          const k = left ? w / len : -w / len;
          return [nodes[n][0] - dy * k, nodes[n][1] + dx * k];
        };
        for (const [i, j] of l.build.joins) {
          const st = l.build.strokes[j];
          if (u <= st.t0) continue;
          const n = st.from, c = nodes[n];
          for (const left of [true, false]) {
            const p = sideOf(i, n, left), q = sideOf(j, n, left);
            quads.push([c[0], c[1], p[0], p[1], q[0], q[1], c[0], c[1]]);
          }
        }
        const discs = [];
        nodes.forEach(([x, y], n) => { if (u >= l.build.close[n]) discs.push([x, y, nodeR[n]]); });
        mask = { quads, discs };
      }

      out.push({ visible: true, outers: shape.outers, holes: shape.holes, bounds: shape.bounds, mask, web });
    }

    const micro = outroTime >= 0 && plan.micro ? microVisible(plan.micro, outroTime) : null;
    return { t, letters: out, micro, bounds: plan.bounds };
  }

  // Nome della fase al tempo t (per l'interfaccia).
  function phaseAt(plan, t) {
    if (t > plan.holdEnd && plan.outro) return 'Outro';
    if (t >= plan.introEnd) return 'Logo completo';
    if (t < plan.phase.built) return 'Costruzione';
    if (t < plan.phase.fillStart) return 'Linee complete';
    return 'Riempimento';
  }

  /* ======================================================================
     Disegno su Canvas 2D
     ====================================================================== */

  // Trasformazione dalla tavola SVG ai pixel di una tela width × height, con margine (frazione):
  // pixel = (x · scale + x, y · scale + y).
  function fitView(bounds, width, height, margin = .12) {
    const bw = bounds.x1 - bounds.x0, bh = bounds.y1 - bounds.y0;
    const scale = Math.min(width * (1 - 2 * margin) / bw, height * (1 - 2 * margin) / bh);
    return {
      scale,
      x: (width - bw * scale) / 2 - bounds.x0 * scale,
      y: (height - bh * scale) / 2 - bounds.y0 * scale
    };
  }

  const scratch = { a: null, b: null, c: null, d: null };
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
    const view = style.view || fitView(fr.bounds, width, height, style.margin ?? .12);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    if (style.background) { ctx.fillStyle = style.background; ctx.fillRect(0, 0, width, height); }

    const s = view.scale;
    if (fr.micro && fr.micro.length) drawMicro(ctx, fr.micro, view, style.microColor === 'logo' ? color : null);

    const pad = 20;                                   // margine attorno alla lettera (unità della tavola)
    for (const L of fr.letters) {
      if (!L.visible || !L.bounds) continue;
      const b = L.bounds;
      const bx = Math.floor(view.x + (b.x0 - pad) * s);
      const by = Math.floor(view.y + (b.y0 - pad) * s);
      const bw = Math.ceil((b.x1 - b.x0 + 2 * pad) * s) + 2;
      const bh = Math.ceil((b.y1 - b.y0 + 2 * pad) * s) + 2;
      if (bw <= 0 || bh <= 0) continue;

      // Dalla tavola SVG ai pixel del livello di lavoro.
      const ox = view.x - bx, oy = view.y - by;
      const trace = (c, contours) => {
        for (const pts of contours) {
          c.moveTo(ox + pts[0][0] * s, oy + pts[0][1] * s);
          for (let i = 1; i < pts.length; i++) c.lineTo(ox + pts[i][0] * s, oy + pts[i][1] * s);
          c.closePath();
        }
      };

      // Pieno del contorno esterno, poi i buchi sottratti.
      const fillShape = (g, outers, holes) => {
        g.fillStyle = color;
        g.beginPath(); trace(g, outers); g.fill('nonzero');
        if (holes.length) {
          g.globalCompositeOperation = 'destination-out';
          g.beginPath(); trace(g, holes); g.fill('nonzero');
          g.globalCompositeOperation = 'source-over';
        }
      };
      // Tiene solo ciò che le linee raggiungono: aste (tratti con estremi arrotondati) e nodi.
      const keepLines = (g, mask) => {
        const { c: mc, ctx: m } = layer('b', bw, bh);
        m.strokeStyle = m.fillStyle = '#000';
        if (mask.quads) {                              // strisce delle linee di costruzione
          m.beginPath();
          // Tutti i poligoni nello stesso verso: con "nonzero" le sovrapposizioni restano piene.
          for (const q of mask.quads) {
            let area = 0;
            for (let k = 0; k < 8; k += 2) area += q[k] * q[(k + 3) % 8] - q[(k + 2) % 8] * q[k + 1];
            const order = area >= 0 ? [0, 2, 4, 6] : [6, 4, 2, 0];
            m.moveTo(ox + q[order[0]] * s, oy + q[order[0] + 1] * s);
            for (let k = 1; k < 4; k++) m.lineTo(ox + q[order[k]] * s, oy + q[order[k] + 1] * s);
            m.closePath();
          }
          m.fill('nonzero');
        }
        if (mask.segments) {                           // aste della ragnatela che rientrano
          m.lineCap = 'butt';
          m.lineWidth = 2 * mask.half * s;
          m.beginPath();
          for (const [ax, ay, cx, cy] of mask.segments) {
            m.moveTo(ox + ax * s, oy + ay * s);
            m.lineTo(ox + cx * s, oy + cy * s);
          }
          m.stroke();
        }
        m.beginPath();
        for (const [x, y, r] of mask.discs) {
          if (r <= 0) continue;
          m.moveTo(ox + x * s + r * s, oy + y * s);
          m.arc(ox + x * s, oy + y * s, r * s, 0, Math.PI * 2);
        }
        m.fill();
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(mc, 0, 0, bw, bh, 0, 0, bw, bh);
        g.globalCompositeOperation = 'source-over';
      };

      const { c: lc, ctx: g } = layer('a', bw, bh);
      fillShape(g, L.outers, L.holes);

      // Costruzione: resta solo ciò che le linee hanno già raggiunto.
      if (L.mask) keepLines(g, L.mask);

      // Ragnatela: la lettera dentro la forma finale, più le aste che sporgono e rientrano.
      if (L.web) {
        g.globalCompositeOperation = 'destination-in';
        g.beginPath(); trace(g, [L.web.clip]); g.fill('nonzero');
        g.globalCompositeOperation = 'source-over';
        const { c: wc, ctx: w } = layer('c', bw, bh);
        fillShape(w, L.web.shape.outers, L.web.shape.holes);
        keepLines(w, L.web.mask);
        g.drawImage(wc, 0, 0, bw, bh, 0, 0, bw, bh);
      }

      ctx.drawImage(lc, 0, 0, bw, bh, bx, by, bw, bh);
    }
    ctx.restore();
  }

  // Micro-geometry, dietro le lettere. Ognuna è disegnata piena su un livello a parte e poi
  // posata con la sua opacità, così le parti che si sovrappongono non diventano più scure.
  const microPaths = new Map();
  function drawMicro(ctx, items, view, tint) {
    for (const m of items) {
      const kind = MICRO_GEOMETRY[m.kind];
      if (!microPaths.has(kind)) microPaths.set(kind, kind.shapes.map(sh => ({ ...sh, path: new Path2D(sh.d) })));
      const [, , w, h] = kind.box;
      const px = m.size * view.scale;                 // lato in pixel
      if (px < .5) continue;
      const k = px / Math.max(w, h);
      const side = Math.ceil(px * 1.5) + 4;          // spazio per la rotazione e i contorni
      const { c, ctx: g } = layer('d', side, side);
      g.translate(side / 2, side / 2);
      g.rotate(m.rot);
      g.scale(k, k);
      g.translate(-w / 2, -h / 2);
      for (const sh of microPaths.get(kind)) {
        if (sh.fill) { g.fillStyle = tint || sh.fill; g.fill(sh.path); }
        if (sh.stroke) { g.strokeStyle = tint || sh.stroke; g.lineWidth = sh.width; g.stroke(sh.path); }
      }
      ctx.globalAlpha = m.alpha;
      ctx.drawImage(c, 0, 0, side, side,
        Math.round(view.x + m.x * view.scale - side / 2), Math.round(view.y + m.y * view.scale - side / 2), side, side);
      ctx.globalAlpha = 1;
    }
  }

  return {
    DEFAULTS,
    prepare, frame, draw, fitView, phaseAt,
    createSimplex3, mulberry32
  };
})();
