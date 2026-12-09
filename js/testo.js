(() => {
  'use strict';

  const effects = [
    { id: 'emissioni', name: 'Emissioni', files: ['emissione'], terms: String.raw`inquinamento atmosferico|gas di scarico|particolato|anidride carbonica|fuliggine|ossidi di azoto|fumo|atmosferic\p{L}*|inquin\p{L}*|aria|emission\p{L}*|smog|co[₂2]|gas serra|fumi|polveri sottili` },
    { id: 'falda', name: 'Falda', files: ['falda'], terms: String.raw`inquinamento (?:idrico|dell[’\x27]acqua|delle falde)|(?:contamin|inquin)\p{L}* (?:l[’\x27]acqua|le falde|dell[’\x27]acqua|delle falde)|risorse idriche|prosciug\p{L}*|irrig\p{L}*|potabil\p{L}*|sorgent[ei]|fium[ei]|fognatur\p{L}*|acqu\p{L}*|idric\p{L}*|fald[ae]|siccità|pozzi?|raffreddamento ad acqua` },
    { id: 'suolo', name: 'Consumo di suolo', files: ['greenfield', 'brownfield'], terms: String.raw`perdita di terreno agricolo|terreno agricolo|are[ae] agricol[ae]|impermeabilizz\p{L}*|asfalt\p{L}*|edificabil\p{L}*|brownfield|urbanizz\p{L}*|suolo|cementific\p{L}*|terren\p{L}*|campi|consumo di territorio` },
    { id: 'fauna', name: 'Flora e fauna', files: ['fauna e flora'], terms: String.raw`specie (?:protette|selvatiche)|ecosistem\p{L}*|uccell[oi]|insett[oi]|impollinator\p{L}*|nidific\p{L}*|deforest\p{L}*|albero|bosch[io]|forest[ae]|flora|fauna|biodiversità|habitat|animali|vegetazione|alberi` },
    { id: 'energia', name: 'Tralicci', files: ['traliccio'], terms: String.raw`consumo di corrente|alta tensione|rete elettrica|cavi elettrici|cabina elettrica|sottostazion\p{L}*|chilowat\p{L}*|kilowat\p{L}*|megawat\p{L}*|gigawat\p{L}*|kwh|mwh|energia|elettric\p{L}*|energetic\p{L}*|tralicc\p{L}*|megawatt|elettrodott\p{L}*` },
    { id: 'case', name: 'Pressione sulle case', files: ['edificio1', 'edificio2', 'edificio3'], terms: String.raw`salta la corrente|manca la corrente|rete (?:al collasso|satura)|servizi (?:saturi|sotto pressione)|disserviz\p{L}*|cal[oi] di tensione|interruzion\p{L}* del servizio|blackout|pressione sulle case|pressione sulla rete|sovraccaric\p{L}*|interruzion\p{L}* di corrente` },
    { id: 'bollette', name: 'Bollette', terms: String.raw`(?:costo|prezzo) (?:dell[’\x27](?:energia|elettricità)|della (?:luce|corrente))|costi energetici|spese per la luce|caro[- ]?(?:bollett\p{L}*|energia)|bollett\p{L}*|tariff\p{L}*|costo dell[’\x27]energia|rincar\p{L}*` },
    { id: 'immobili', name: 'Valore immobiliare', files: ['valore immobiliare'], terms: String.raw`valore degli immobili|prezz[oi] degli immobili|mercato immobiliare|affitt\p{L}*|svalut\p{L}*|quotazion\p{L}* immobiliari|immobiliar\p{L}*|affitti?|mutui?|valore delle case|prezzi? delle case` },
    { id: 'lavoro', name: 'Posti di lavoro', files: ['lavoro'], terms: String.raw`assum\p{L}*|impieg\p{L}*|disoccup\p{L}*|licenzi\p{L}*|manodopera|opportunità professional\p{L}*|lavor\p{L}*|occupazion\p{L}*|assunzion\p{L}*|impiegh\p{L}*` },
    { id: 'calore', name: 'Calore', files: ['calore'], terms: String.raw`ondate? di caldo|cald[oaie]|scald\p{L}*|riscald\p{L}*|rovent[ei]|bollent[ei]|afa|afos\p{L}*|termic\p{L}*|arrovent\p{L}*|canicol[ae]|calore|surriscald\p{L}*|temperatur\p{L}*|caldo|isole? di calore` },
    { id: 'rumore', name: 'Rumore', files: ['rumore'], terms: String.raw`inquinamento acustico|disturbo acustico|ronz\p{L}*|frastuon\p{L}*|vibran[ot]\p{L}*|baccano|fracass\p{L}*|assord\p{L}*|fischi\p{L}*|insonorizz\p{L}*|rumor\p{L}*|acustic\p{L}*|decibel|ronzi\p{L}*|ventol\p{L}*|vibrazion\p{L}*` },
    { id: 'comunita', name: 'Comunità', files: ['civili', 'civili preoccuapati', 'civili incazzati'], terms: String.raw`comitat\p{L}* (?:di quartiere|cittadin\p{L}*)|raccolta (?:di )?firme|cittadin\p{L}*|resident\p{L}*|abitant\p{L}*|comunità|comitat\p{L}*|vicinato|protest\p{L}*|manifestazion\p{L}*|petizion\p{L}*|assemble[ae]|preoccup\p{L}*|arrabbiat\p{L}*|rabbia|incazzat\p{L}*|indignat\p{L}*|esasperat\p{L}*` }
  ];

  const byId = new Map(effects.map(effect => [effect.id, effect]));
  const effectPatterns = effects.map(({ id, terms }) => ({
    id,
    pattern: new RegExp('(?<![\\p{L}\\p{N}])(?:' + terms + ')(?![\\p{L}\\p{N}])', 'giu')
  }));
  const boundaryPattern = /[.!?;,:\n]+[ \t]*|\s+(?=(?:e|ma|mentre|inoltre|oppure|però|poi|anche)\s)/giu;
  const segmenter = new Intl.Segmenter('it', { granularity: 'grapheme' });
  const wordSegmenter = new Intl.Segmenter('it', { granularity: 'word' });
  const wordGlitchDuration = 2400;
  const wordGlitchStepDuration = 50;
  const wordGlitchPattern = [true, false, true, true, false, true, false, false, true, true, true, false, true];
  const defaultGlitchStyle = 'Level02';
  const glitchStyles = {
    Level01: 'Level 01',
    Level02: 'Level 02',
    Level03: 'Level 03',
    LevelAir: 'Level Air',
    'Level-01': 'Level -01',
    'Level-02': 'Level -02',
    Light: 'Light',
    LightItalic: 'Light Italic',
    Regular: 'Regular',
    Italic: 'Italic',
    Medium: 'Medium',
    MediumItalic: 'Medium Italic',
    Bold: 'Bold',
    BoldItalic: 'Bold Italic'
  };
  const glitchFonts = new Map();
  const lowerThirdHold = 3000;
  const house = new Path2D('M2 3h6v2h6v7h-4v2H2z');
  const cursorParticles = [
    { x: 0, y: .55, size: 1 },
    { x: .45, y: -.55, size: 1 },
    { x: 1.15, y: .25, size: 1 }
  ];
  const heatParticleScales = [.84, 1, .92];
  const cursorIndices = cursorParticles.map((_, index) => index);
  const cursorStepDuration = 130;
  const neutralStepDuration = 115;
  const neutralEffectIds = effects.map(effect => effect.id);
  const cursorTop = Math.min(...cursorParticles.map(particle => particle.y - particle.size / 2));
  const cursorBottom = Math.max(...cursorParticles.map(particle => particle.y + particle.size / 2));
  const cursorLeft = Math.min(...cursorParticles.map(particle => particle.x));
  const cursorRight = Math.max(...cursorParticles.map(particle => particle.x + particle.size));
  const $ = id => document.getElementById(id);
  const comment = $('comment');
  const canvas = $('preview');
  const ctx = canvas.getContext('2d');
  const dimensions = $('dimensions');
  const status = $('status');
  const playbackControls = [$('play'), $('download'), $('download-mp4'), $('download-alpha')];
  const mode = $('mode');
  const plateColor = $('plate-color');
  const textColor = $('text-color');
  const textColorPresets = createStudioColorPresets(textColor, 'Preset colore del testo');
  const plateColorPresets = createStudioColorPresets(plateColor, 'Preset colore del sottopancia');
  $('text-color-presets').appendChild(textColorPresets);
  $('plate-color-presets').appendChild(plateColorPresets);
  const lineColorsToggle = $('line-colors-toggle');
  const lineColorFields = $('line-color-fields');
  const lineColors = [];
  const resetTextColor = $('reset-text-color');
  const background = $('background');
  const backgroundColor = $('background-color');
  const backgroundColorPresets = createStudioColorPresets(backgroundColor, 'Preset colore dello sfondo');
  $('background-color-presets').appendChild(backgroundColorPresets);
  const fontSize = $('font-size');
  const lineBreaks = $('line-breaks');
  const paragraphAlign = $('paragraph-align');
  const format = $('format');
  const customWidth = $('text-custom-width');
  const customHeight = $('text-custom-height');
  let customFormat = { width: 1200, height: 1200 };
  const gridInputs = {
    visible: $('text-grid-visible'), columns: $('text-grid-columns'), rows: $('text-grid-rows'),
    gap: $('text-grid-gap'), margin: $('text-grid-margin')
  };
  const placement = $('text-placement');
  const column = $('text-column'), row = $('text-row');
  const colSpan = $('text-col-span'), rowSpan = $('text-row-span'), vertical = $('text-vertical');
  const layoutInputs = [format, customWidth, customHeight, ...Object.values(gridInputs),
    placement, column, row, colSpan, rowSpan, vertical];
  const settings = [comment, mode, plateColor, textColor, plateColorPresets, textColorPresets, backgroundColorPresets,
    lineColorsToggle, $('speed'), background, backgroundColor, fontSize, lineBreaks, paragraphAlign, ...layoutInputs];
  plateColor.value = STUDIO_TEXT_COLORS.plate;
  backgroundColor.value = STUDIO_TEXT_COLORS.customBackground;
  const split = $('split');
  const markWords = $('markWords');
  const markedWordsList = $('markedWords');
  const wordFeedback = $('wordFeedback');
  const markedWords = new Map();
  let customTextColor = false;
  let runs = [];
  let layout;
  let animation;
  let recording = false;
  let ready = false;

  function detectEffects(text) {
    if (!text.trim()) return [];
    const candidates = effectPatterns.flatMap(({ id, pattern }) =>
      Array.from(text.matchAll(pattern), match => ({
        start: match.index,
        end: match.index + match[0].length,
        id
      }))
    ).sort((a, b) => a.start - b.start || b.end - a.end);
    const matches = [];
    for (const candidate of candidates) {
      if (candidate.start >= (matches.at(-1)?.end ?? 0)) matches.push(candidate);
    }
    const boundaries = Array.from(text.matchAll(boundaryPattern), match => match.index + match[0].length);
    const detected = [{ start: 0, id: matches[0]?.id || '' }];
    let previous = matches[0];

    for (const current of matches.slice(1)) {
      if (current.id !== previous.id) {
        const start = boundaries.find(index => index >= previous.end && index <= current.start) ?? current.start;
        detected.push({ start, id: current.id });
      }
      previous = current;
    }

    return detected.map((run, index) => ({ ...run, end: detected[index + 1]?.start ?? text.length }));
  }

  function splitPassage() {
    const position = Array.from(segmenter.segment(comment.value)).find(glyph => glyph.index >= comment.selectionStart)?.index;
    const index = runs.findIndex(run => run.start < position && position < run.end);
    if (index < 0) return;
    const run = runs[index];
    runs.splice(index + 1, 0, { start: position, end: run.end, id: run.id });
    run.end = position;
    updateEffectControls();
    $('effects').querySelectorAll('select')[index + 1].focus();
  }

  function updateEffectControls() {
    const container = $('effects');
    container.replaceChildren();
    if (!runs.length) {
      container.append(Object.assign(document.createElement('p'), { textContent: 'Inserisci un commento per impostare il cursore.' }));
    }

    for (const run of runs) {
      const label = document.createElement('label');
      const excerpt = document.createElement('span');
      excerpt.textContent = comment.value.slice(run.start, run.end).trim();
      const select = document.createElement('select');
      select.add(new Option('Sciame neutro', ''));
      for (const effect of effects) select.add(new Option(effect.name, effect.id));
      select.value = run.id;
      select.addEventListener('change', () => {
        run.id = select.value;
        play();
      });
      label.append(excerpt, select);
      container.append(label);
    }
  }

  function glitchFontFamily(style) {
    return style === defaultGlitchStyle ? 'Eiffel Level 02' : `Eiffel Glitch ${style}`;
  }

  async function loadGlitchFont(style) {
    if (style === defaultGlitchStyle) return;
    if (!glitchFonts.has(style)) {
      const face = new FontFace(glitchFontFamily(style), `url("Assets/fonts/BVHEiffelTrial-${style}.otf")`);
      glitchFonts.set(style, face.load().then(loaded => document.fonts.add(loaded)).catch(error => {
        glitchFonts.delete(style);
        throw error;
      }));
    }
    await glitchFonts.get(style);
  }

  function updateMarkedWords() {
    markedWordsList.replaceChildren();
    const ordered = [...markedWords.values()].sort((a, b) => a.index - b.index);
    for (const word of ordered) {
      const row = document.createElement('div');
      row.className = 'marked-word';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = word.segment + ' ×';
      button.setAttribute('aria-label', 'Rimuovi glitch da ' + word.segment);
      button.addEventListener('click', () => {
        markedWords.delete(word.index);
        updateMarkedWords();
        markWords.focus();
        play();
      });
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Stile del glitch per ' + word.segment);
      for (const [style, label] of Object.entries(glitchStyles)) select.add(new Option(label, style));
      select.value = word.pendingStyle ?? word.style;
      select.addEventListener('change', async () => {
        const style = select.value;
        word.pendingStyle = style;
        wordFeedback.textContent = '';
        setControls();
        try {
          await loadGlitchFont(style);
        } catch {
          if (markedWords.get(word.index) !== word || word.pendingStyle !== style) return;
          delete word.pendingStyle;
          if (select.isConnected) select.value = word.style;
          else updateMarkedWords();
          wordFeedback.textContent = 'Impossibile caricare lo stile ' + glitchStyles[style] + '.';
          setControls();
          return;
        }
        if (markedWords.get(word.index) !== word || word.pendingStyle !== style) return;
        delete word.pendingStyle;
        word.style = style;
        setControls();
        play();
      });
      row.append(button, select);
      markedWordsList.append(row);
    }
  }

  function toggleSelectedWords() {
    const { selectionStart, selectionEnd, value } = comment;
    const words = [...wordSegmenter.segment(value)].filter(word => word.isWordLike &&
      word.index < selectionEnd && word.index + word.segment.length > selectionStart);
    if (selectionStart === selectionEnd || !words.length) {
      wordFeedback.textContent = 'Seleziona almeno una parola nel commento.';
      return;
    }

    const remove = words.every(word => markedWords.has(word.index));
    for (const word of words) {
      if (remove) markedWords.delete(word.index);
      else if (!markedWords.has(word.index)) markedWords.set(word.index, { ...word, style: defaultGlitchStyle });
    }
    wordFeedback.textContent = '';
    updateMarkedWords();
    play();
  }

  function wrap(glyphs, width) {
    const automaticWrap = Number.isFinite(width);
    const lines = [];
    let line = { start: 0, text: '', length: 0 };
    function next(start) {
      lines.push(line);
      line = { start, text: '', length: 0 };
    }

    for (let index = 0; index < glyphs.length;) {
      const char = glyphs[index].segment;
      if (char === '\n' || char === '\r\n') {
        next(++index);
        continue;
      }
      let end = index + 1;
      if (!/\s/u.test(char)) {
        while (end < glyphs.length && !/\s/u.test(glyphs[end].segment)) end++;
      }
      const word = glyphs.slice(index, end).map(glyph => glyph.segment).join('');
      if (automaticWrap && line.text && ctx.measureText(line.text + word).width > width) next(index);

      while (index < end) {
        const piece = glyphs[index].segment;
        if (automaticWrap && line.text && ctx.measureText(line.text + piece).width > width) next(index);
        line.text += piece;
        line.length++;
        index++;
      }
    }

    return [...lines, line];
  }

  function readTextGrid() {
    return {
      visible: gridInputs.visible.checked,
      columns: readStudioNumber(gridInputs.columns, 5),
      rows: readStudioNumber(gridInputs.rows, 5),
      gap: readStudioNumber(gridInputs.gap, 1.25),
      margin: readStudioNumber(gridInputs.margin, 3)
    };
  }

  function textGridArea(width, height, grid) {
    const { inset, gutter, cellWidth, cellHeight } = getStudioGridMetrics(width, height, grid);
    column.max = grid.columns;
    row.max = grid.rows;
    const c = readStudioNumber(column, 1), r = readStudioNumber(row, 1);
    column.value = c;
    row.value = r;
    colSpan.max = grid.columns - c + 1;
    rowSpan.max = grid.rows - r + 1;
    const spanX = readStudioNumber(colSpan, Number(colSpan.max));
    const spanY = readStudioNumber(rowSpan, Number(rowSpan.max));
    colSpan.value = spanX;
    rowSpan.value = spanY;
    return {
      x: inset + (c - 1) * (cellWidth + gutter),
      y: inset + (r - 1) * (cellHeight + gutter),
      width: spanX * cellWidth + (spanX - 1) * gutter,
      height: spanY * cellHeight + (spanY - 1) * gutter
    };
  }

  function buildLayout() {
    const personal = format.value === 'custom';
    $('text-custom-format').hidden = !personal;
    let width, height;
    if (personal) {
      customFormat = readStudioSize(customWidth, customHeight, customFormat);
      ({ width, height } = customFormat);
      customWidth.value = width;
      customHeight.value = height;
    } else {
      [width, height] = format.value.split('x').map(Number);
    }
    canvas.width = width;
    canvas.height = height;
    $('screen').style.setProperty('--ratio', width / height);
    $('text-frame').classList.toggle('checkerboard-bg', background.value === 'transparent');
    dimensions.textContent = `${width} × ${height} px · Eiffel Medium`;
    const grid = readTextGrid();
    renderStudioGrid($('text-grid'), width, height, grid);
    const onGrid = placement.value === 'grid';
    $('text-grid-placement').hidden = !onGrid;
    const area = onGrid ? textGridArea(width, height, grid) : null;

    const text = comment.value;
    const glyphs = Array.from(segmenter.segment(text));
    const margin = area ? area.x : Math.round(width * .1);
    const manualBreaks = lineBreaks.value === 'manual';
    const usePlate = mode.value === 'lower-third';
    const lastVisibleCount = glyphs.findLastIndex(glyph => /\S/u.test(glyph.segment)) + 1;

    function measureLayout(size) {
      ctx.font = `500 ${size}px Eiffel`;
      const cap = ctx.measureText('H');
      const cursorAscent = cap.actualBoundingBoxAscent || size * .7;
      const cursorHeight = cursorAscent + (cap.actualBoundingBoxDescent || 0);
      const cursorScale = cursorHeight / (cursorBottom - cursorTop);
      const cursorWidth = (cursorRight - cursorLeft) * cursorScale;
      const pad = usePlate ? size * .24 : 0;
      const usableWidth = (area?.width ?? width - 2 * margin) - 2 * pad - (usePlate ? 0 : size * .12 + cursorWidth);
      const lines = wrap(glyphs, manualBreaks ? Infinity : Math.max(0, usableWidth));
      if (usePlate) {
        while (lines.length > 1 && lines.at(-1).start >= lastVisibleCount) lines.pop();
      }
      const lineHeight = size * (usePlate ? 1.26 : 1.16);
      const blockHeight = lines.length * lineHeight;
      const alignment = { top: 0, middle: .5, bottom: 1 }[vertical.value] ?? 0;
      const top = area ? area.y + Math.max(0, area.height - blockHeight) * alignment
        : usePlate ? height * .88 - blockHeight : (height - blockHeight) / 2;
      const overflow = blockHeight > (area?.height ?? height * (usePlate ? .66 : .78)) ||
        lines.some(line => ctx.measureText(line.text.trimEnd()).width > usableWidth);
      const align = { left: 0, center: .5, right: 1 }[paragraphAlign.value];
      lines.forEach(line => {
        const remaining = usableWidth - ctx.measureText(line.text.trimEnd()).width;
        line.left = margin + Math.max(0, remaining) * align;
      });
      return { lines, size, cursorAscent, cursorScale, overflow, top, lineHeight, pad, usePlate };
    }

    let fitted;
    if (Number.isFinite(fontSize.valueAsNumber)) {
      fitted = measureLayout(Math.max(1, Math.round(fontSize.valueAsNumber)));
    } else {
      let low = 0;
      let high = Math.round(Math.min(width, height) * (usePlate ? .065 : .105)) + 1;
      while (high - low > 1) {
        const size = Math.floor((high + low) / 2);
        const candidate = measureLayout(size);
        if (candidate.overflow) {
          high = size;
        } else {
          low = size;
          fitted = candidate;
        }
      }
    }

    if (fitted) dimensions.textContent += ` · ${fitted.size} px`;
    layout = fitted && { ...fitted, glyphs, margin, width, height, lastVisibleCount };
    canvas.setAttribute('aria-label', text.trim() ? `Anteprima del commento: ${text}` : 'Anteprima vuota');
  }

  function drawParticle(id, x, y, size, variant = 0) {
    const effect = byId.get(id);
    if (effect?.images) {
      // Più varianti (es. edifici, civili): ogni particella del cursore ha la sua.
      const image = effect.images[variant % effect.images.length];
      const { naturalWidth, naturalHeight } = image;
      const scale = size / Math.max(naturalWidth, naturalHeight);
      ctx.drawImage(image, x, y - naturalHeight * scale / 2, naturalWidth * scale, naturalHeight * scale);
    } else if (id === 'case' || id === 'bollette') {
      ctx.save();
      ctx.translate(x, y - size / 2);
      ctx.scale(size / 16, size / 16);
      ctx.fillStyle = STUDIO_EFFECT_COLORS.houses;
      ctx.strokeStyle = STUDIO_EFFECT_COLORS.bills;
      ctx.lineWidth = 1.5;
      if (id === 'case') ctx.fill(house);
      else ctx.stroke(house);
      ctx.restore();
    } else {
      ctx.fillStyle = '#969691';
      ctx.fillRect(x, y - size / 2, size, size);
    }
  }

  function createCursorSequence(random = Math.random) {
    const visible = new Set();
    const pick = choices => choices[Math.floor(random() * choices.length)];
    let turningOn = true;
    let keepLit;

    return () => {
      if (turningOn) {
        visible.add(pick(cursorIndices.filter(index => !visible.has(index))));
        if (visible.size === cursorIndices.length) {
          turningOn = false;
          keepLit = random() < .25 ? pick(cursorIndices) : undefined;
        }
      } else {
        visible.delete(pick([...visible].filter(index => index !== keepLit)));
        if (visible.size === (keepLit === undefined ? 0 : 1)) turningOn = true;
      }
      return [...visible];
    };
  }

  function createNeutralMix(random = Math.random) {
    const ids = [];
    function pickUnusedEffect() {
      const choices = neutralEffectIds.filter(id => !ids.includes(id));
      return choices[Math.floor(random() * choices.length)];
    }

    for (const index of cursorIndices) ids[index] = pickUnusedEffect();
    let slot = Math.floor(random() * ids.length);

    return {
      ids,
      advance() {
        ids[slot] = pickUnusedEffect();
        slot = (slot + 1) % ids.length;
      }
    };
  }

  function drawCursor(id, x, y, scale, visible, neutralIds) {
    for (const index of id ? visible : cursorIndices) {
      const particleId = id || neutralIds[index];
      const particle = cursorParticles[index];
      const size = particle.size * scale;
      const particleSize = particleId === 'calore' ? size * heatParticleScales[index] : size;
      drawParticle(particleId, x + (particle.x - cursorLeft) * scale + (size - particleSize) / 2,
        y + (particle.y - cursorTop) * scale, particleSize, index);
    }
  }

  function effectAt(count) {
    const nextIndex = layout.glyphs[count]?.index ?? comment.value.length;
    return runs.findLast(run => run.start <= nextIndex)?.id;
  }

  function drawGlitchedLine(text, start, x, y, font, size, wordsVisible, words) {
    const end = start + text.length;
    let offset = 0;

    for (const word of words) {
      const wordEnd = word.index + word.segment.length;
      if (wordEnd <= start) continue;
      if (word.index >= end) break;

      const left = Math.max(start, word.index) - start;
      const right = Math.min(end, wordEnd) - start;
      const runX = x + ctx.measureText(text.slice(0, offset)).width;
      const wordX = x + ctx.measureText(text.slice(0, left)).width;
      const wordWidth = x + ctx.measureText(text.slice(0, right)).width - wordX;
      ctx.fillText(text.slice(offset, left), runX, y);

      if (wordWidth > 0 && wordsVisible) {
        ctx.font = `${size}px "${glitchFontFamily(word.style)}"`;
        ctx.fillText(text.slice(left, right), wordX, y, wordWidth);
        ctx.font = font;
      }
      offset = right;
    }

    ctx.fillText(text.slice(offset), x + ctx.measureText(text.slice(0, offset)).width, y);
  }

  function wordGlitchVisible(elapsed) {
    const step = Math.floor(elapsed / wordGlitchStepDuration);
    return elapsed >= wordGlitchDuration || wordGlitchPattern[step % wordGlitchPattern.length];
  }

  function contrastingInk(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(channel => {
      const value = parseInt(channel, 16) / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    });
    return r * .2126 + g * .7152 + b * .0722 > .179 ? '#000000' : '#FFFFFF';
  }

  function automaticInk(usePlate) {
    if (usePlate) return STUDIO_TEXT_COLORS.lowerThirdInk;
    if (background.value === 'custom') return contrastingInk(backgroundColor.value);
    return STUDIO_BACKGROUNDS[background.value].ink;
  }

  function renderLineColorControls() {
    const enabled = layout?.usePlate && lineColorsToggle.checked;
    lineColorFields.replaceChildren();
    if (!enabled) return;
    for (const [index, line] of layout.lines.entries()) {
      if (!line.text.trim()) continue;
      const row = document.createElement('div');
      row.className = 'line-color-row';
      const title = document.createElement('span');
      title.textContent = `Riga ${index + 1}`;
      row.appendChild(title);
      for (const [key, label, fallback] of [['ink', 'Testo', textColor.value], ['plate', 'Fondo', plateColor.value]]) {
        const field = document.createElement('label');
        field.textContent = label;
        const input = document.createElement('input');
        input.type = 'color';
        input.value = lineColors[index]?.[key] ?? fallback;
        input.setAttribute('aria-label', `${label} della riga ${index + 1}`);
        input.addEventListener('change', () => {
          lineColors[index] ??= {};
          lineColors[index][key] = input.value;
          play();
        });
        field.appendChild(input);
        field.appendChild(createStudioColorPresets(input, `Preset per ${label.toLowerCase()} della riga ${index + 1}`));
        row.appendChild(field);
      }
      lineColorFields.appendChild(row);
    }
  }

  function render(count, visible = cursorIndices, glitchElapsed, words = [], transparent = false, neutralIds = neutralEffectIds) {
    const fill = background.value === 'custom' ? backgroundColor.value : STUDIO_BACKGROUNDS[background.value].hex;
    if (transparent || !fill) ctx.clearRect(0, 0, canvas.width, canvas.height);
    else {
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (!layout || !runs.length) return;

    const { glyphs, lines, size, margin, top, lineHeight, pad, usePlate, cursorAscent, cursorScale, lastVisibleCount } = layout;
    const finished = count === glyphs.length;
    const font = `500 ${size}px Eiffel`;
    const ink = customTextColor ? textColor.value : automaticInk(usePlate);
    ctx.font = font;
    ctx.textBaseline = 'alphabetic';
    const wordsVisible = glitchElapsed !== undefined && wordGlitchVisible(glitchElapsed);
    let cursorX = margin;
    let cursorY = top;

    for (const [index, line] of lines.entries()) {
      if (line.start > count) break;
      const length = Math.min(count - line.start, line.length);
      const prefixEnd = length === line.length ? line.text.length :
        glyphs[line.start + length].index - glyphs[line.start].index;
      const prefix = line.text.slice(0, prefixEnd);
      const left = line.left;
      const x = left + pad;
      const y = top + index * lineHeight;
      const baseline = y + size * (usePlate ? .91 : .89);
      const colors = usePlate && lineColorsToggle.checked ? lineColors[index] : undefined;
      if (usePlate) {
        if (!prefix.trim()) continue;
        const measure = ctx.measureText(prefix.trimEnd());
        const right = Math.max(measure.width, measure.actualBoundingBoxRight);
        const width = right + 2 * pad;
        ctx.fillStyle = colors?.plate ?? plateColor.value;
        ctx.fillRect(left, y, width, lineHeight);
      }
      ctx.fillStyle = colors?.ink ?? ink;
      if (glitchElapsed !== undefined && words.length && prefix.length) {
        drawGlitchedLine(prefix, glyphs[line.start].index, x, baseline, font, size, wordsVisible, words);
      } else {
        ctx.fillText(prefix, x, baseline);
      }
      if (!usePlate && (!finished || line.start < lastVisibleCount)) {
        const cursorText = finished ? prefix.trimEnd() : prefix;
        cursorX = x + ctx.measureText(cursorText).width;
        cursorY = baseline - cursorAscent;
      }
    }

    if (!usePlate) drawCursor(effectAt(count), cursorX + size * .12, cursorY, cursorScale, visible, neutralIds);
  }

  function setControls() {
    const loadingGlitchFont = [...markedWords.values()].some(word => word.pendingStyle);
    for (const control of playbackControls) control.disabled = !ready || recording || loadingGlitchFont || !layout || !runs.length;
    $('download-mp4').disabled ||= background.value === 'transparent';
    split.disabled = !ready || recording || !runs.length;
    markWords.disabled = !ready || recording;
    resetTextColor.disabled = recording || !customTextColor;
    for (const control of [...settings, ...lineColorFields.querySelectorAll('input, select'),
      ...$('effects').querySelectorAll('select'), ...markedWordsList.querySelectorAll('button, select')]) {
      control.disabled = recording;
    }
  }

  function createAnimation(transparent = false) {
    const speed = Number($('speed').value);
    const length = layout.glyphs.length;
    const { usePlate, glyphs } = layout;
    const eraseInterval = Math.max(34, speed / 2);
    const eraseStops = usePlate ? glyphs.flatMap((glyph, index) => /\S/u.test(glyph.segment) ? [index + 1] : []) : [];
    let count = 0;
    let nextCharacter = 350 + speed;
    let typingEnd;
    const words = [...markedWords.values()].map(word => ({ ...word })).sort((a, b) => a.index - b.index);
    const hold = usePlate ? lowerThirdHold : words.length ? wordGlitchDuration : 1500;
    const advanceCursor = createCursorSequence();
    const neutralMix = createNeutralMix();
    let nextNeutralStep = neutralStepDuration;
    let visible = [];
    let nextCursorStep = 0;

    return now => {
      if (count < length && now >= nextCharacter) {
        count++;
        nextCharacter = Math.max(nextCharacter + speed, now + 30);
        if (count === length) typingEnd = now;
      }

      if (!usePlate && now >= nextCursorStep) {
        visible = advanceCursor();
        nextCursorStep = now + cursorStepDuration * (visible.length === cursorParticles.length ? 2 : 1);
      }

      const elapsed = typingEnd === undefined ? undefined : now - typingEnd;
      const erasing = usePlate && elapsed !== undefined && elapsed >= hold;
      const visibleCount = erasing
        ? eraseStops[eraseStops.length - 2 - Math.floor((elapsed - hold) / eraseInterval)] ?? 0
        : count;
      const neutral = !usePlate && !effectAt(visibleCount);
      if (neutral && now >= nextNeutralStep) {
        neutralMix.advance();
        nextNeutralStep = now + neutralStepDuration;
      }

      render(visibleCount, visible, elapsed, words, transparent, neutralMix.ids);
      if (usePlate) return erasing && visibleCount === 0;
      return elapsed !== undefined && elapsed >= hold && (neutral || visible.length === cursorParticles.length);
    };
  }

  function animate(onComplete) {
    cancelAnimationFrame(animation);
    const step = createAnimation();
    const start = performance.now();
    render(0, []);

    function frame(now) {
      const finished = step(now - start);
      if (onComplete && finished) onComplete();
      else if (!finished || !layout.usePlate) animation = requestAnimationFrame(frame);
    }

    animation = requestAnimationFrame(frame);
  }

  function play() {
    if (ready && layout && runs.length) animate();
  }

  function syncTextColor() {
    if (!customTextColor) textColor.value = automaticInk(mode.value === 'lower-third');
  }

  function refresh() {
    cancelAnimationFrame(animation);
    const usePlate = mode.value === 'lower-third';
    $('plate-color-field').hidden = !usePlate;
    $('plate-color-presets').hidden = !usePlate;
    $('lower-third-colors').hidden = !usePlate;
    $('swarm-settings').hidden = usePlate;
    $('background-color-field').hidden = background.value !== 'custom';
    $('background-color-presets').hidden = background.value !== 'custom';
    syncTextColor();
    buildLayout();
    renderLineColorControls();
    setControls();
    status.textContent = '';
    if (runs.length && !layout) {
      status.textContent = 'Il commento è troppo lungo per il formato selezionato.';
    } else if (runs.length && layout.overflow) {
      status.textContent = 'Il testo supera l’area utile. Riduci la dimensione o modifica gli a capo.';
    }
    if (layout && runs.length) play();
    else render(0);
  }

  function exportName() {
    return 'clouded-issue-' + (layout.usePlate ? 'sottopancia-' : 'commento-') + `${canvas.width}x${canvas.height}`;
  }

  function exportVideo(format) {
    const mimeType = getVideoRecordingType(format);
    if (!canvas.captureStream || !mimeType) {
      status.textContent = 'Esportazione ' + format.toUpperCase() + ' non disponibile in questo browser.';
      return;
    }

    let stream;
    try {
      stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 });
      const chunks = [];
      let failed = false;
      recorder.ondataavailable = event => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => {
        failed = true;
        cancelAnimationFrame(animation);
        status.textContent = 'Registrazione interrotta.';
      };
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        recording = false;
        setControls();
        if (failed || !chunks.length) {
          status.textContent = 'Impossibile creare il video.';
          return;
        }

        const type = recorder.mimeType || mimeType;
        const url = URL.createObjectURL(new Blob(chunks, { type }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `${exportName()}.${format}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = 'Video esportato.';
      };

      render(0);
      recorder.start();
      recording = true;
      setControls();
      status.textContent = 'Registrazione in corso…';
      animate(() => {
        if (recorder.state !== 'inactive') recorder.stop();
      });
    } catch {
      stream?.getTracks().forEach(track => track.stop());
      recording = false;
      setControls();
      status.textContent = 'Impossibile avviare l’esportazione video.';
    }
  }

  async function exportAlphaVideo() {
    cancelAnimationFrame(animation);
    recording = true;
    setControls();
    try {
      const fps = 30;
      const step = createAnimation(true);
      const frames = [];
      let finished;
      do {
        finished = step(frames.length * 1000 / fps);
        frames.push(await encodeCanvasPng(canvas));
        if (frames.length % fps === 1) status.textContent = 'Esportazione MOV · ' + frames.length + ' fotogrammi…';
      } while (!finished);

      const movie = createAlphaMovie(frames, canvas.width, canvas.height, fps);
      const url = URL.createObjectURL(movie);
      const link = document.createElement('a');
      link.href = url;
      link.download = exportName() + '-alpha.mov';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      status.textContent = 'MOV senza sfondo esportato · 30 fps.';
    } catch {
      status.textContent = 'Impossibile creare il MOV.';
    } finally {
      recording = false;
      setControls();
      play();
    }
  }

  async function initialize() {
    try {
      const [fonts, level02] = await Promise.all([
        document.fonts.load('500 40px Eiffel'),
        document.fonts.load('40px "Eiffel Level 02"'),
        // Micro-geometrie degli sciami: Assets/micro-geometry.
        ...effects.filter(effect => effect.files).map(async effect => {
          effect.images = await Promise.all(effect.files.map(async file => {
            const image = new Image();
            image.src = `Assets/micro-geometry/${encodeURIComponent(file)}.svg`;
            await image.decode();
            return image;
          }));
        })
      ]);
      if (!fonts.length || !level02.length) throw new Error('Eiffel');
    } catch {
      status.textContent = 'Impossibile caricare il font o le micro-geometrie.';
      return;
    }

    ready = true;
    function loadComment() {
      runs = detectEffects(comment.value);
      updateEffectControls();
      refresh();
    }

    comment.addEventListener('input', () => {
      const hadMarks = markedWords.size > 0;
      markedWords.clear();
      updateMarkedWords();
      wordFeedback.textContent = hadMarks ? 'Testo modificato. Seleziona di nuovo le parole da marcare.' : '';
      loadComment();
    });
    markWords.addEventListener('click', toggleSelectedWords);
    mode.addEventListener('change', refresh);
    function selectTextColor() {
      customTextColor = true;
      setControls();
    }
    textColor.addEventListener('input', selectTextColor);
    textColor.addEventListener('change', () => {
      selectTextColor();
      renderLineColorControls();
      play();
    });
    resetTextColor.addEventListener('click', () => {
      customTextColor = false;
      syncTextColor();
      renderLineColorControls();
      setControls();
      play();
    });
    plateColor.addEventListener('change', () => {
      renderLineColorControls();
      play();
    });
    lineColorsToggle.addEventListener('change', () => {
      renderLineColorControls();
      play();
    });
    for (const control of layoutInputs) control.addEventListener('change', refresh);
    fontSize.addEventListener('change', () => {
      if (Number.isFinite(fontSize.valueAsNumber)) {
        fontSize.value = Math.max(1, Math.round(fontSize.valueAsNumber));
      }
      refresh();
    });
    lineBreaks.addEventListener('change', refresh);
    paragraphAlign.addEventListener('change', refresh);
    background.addEventListener('change', refresh);
    backgroundColor.addEventListener('change', () => {
      syncTextColor();
      if (layout && runs.length) play();
      else render(0);
    });
    $('speed').addEventListener('change', play);
    $('play').addEventListener('click', play);
    $('download').addEventListener('click', () => exportVideo('webm'));
    $('download-mp4').addEventListener('click', () => exportVideo('mp4'));
    $('download-alpha').addEventListener('click', exportAlphaVideo);
    split.addEventListener('click', splitPassage);
    loadComment();
  }

  initialize();
})();
