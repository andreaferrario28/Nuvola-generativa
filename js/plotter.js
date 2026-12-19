(() => {
  const { center, radii, axes, point, polarPoint, scenarioDistances, buildInkOffsets,
    inkNoise, inkVariation, splinePoints } = CUMULATIVE_GEOMETRY;
  const graphSize = center * 2;
  const bedSize = 256;
  const offsets = buildInkOffsets(SCENARIO_RECORDS);
  const surface = getComputedStyle(document.documentElement);
  const styles = {
    grid: { color: '#C3C3C3', width: 1.4 },
    ring: { color: '#474747', width: 1.4 },
    label: { color: '#555555' },
    trace: { color: surface.getPropertyValue('--accent').trim(), width: 1.3, opacity: .52 }
  };
  const get = id => document.getElementById('pen-' + id);
  const canvas = get('canvas');
  const type = get('type');
  const day = get('day');
  const rings = get('rings');
  const trim = get('trim');
  const progress = get('progress');
  const play = get('play');
  const status = get('status');
  const margin = get('margin');
  const speed = get('speed');
  const playbackSpeed = get('playback-speed');
  const videoBackground = get('video-background');
  const mode = get('mode');
  const recordSelect = get('record');
  const down = get('down');
  const up = get('up');
  const fps = 30;
  const travelSpeed = 50;
  const zSpeed = 5;
  const baseCanvas = document.createElement('canvas');
  const baseCtx = baseCanvas.getContext('2d');
  const manual = new Map(axes.map(axis => {
    const label = document.createElement('label');
    label.className = 'tool-field';
    const caption = document.createElement('span');
    caption.textContent = axis.name;
    const field = document.createElement('input');
    Object.assign(field, { type: 'number', min: 1, max: 4, step: 0.1, value: 2.5, required: true });
    label.append(caption, field);
    get('manual').append(label);
    return [axis.key, field];
  }));
  let strokes = [];
  let duration = 0;
  let scale = 0;
  let frame = null;
  let displayed = 1;
  let exporting3mf = false;

  function labelPaths(text, x, y, size, anchor, degrees = 0) {
    const contours = PLOTTER_EIFFEL_LABELS[text];
    const vertices = contours.flat();
    const left = Math.min(...vertices.map(([x]) => x));
    const right = Math.max(...vertices.map(([x]) => x));
    const origin = anchor === 'middle' ? (left + right) / 2 : anchor === 'end' ? right : left;
    const middle = degrees ? (Math.min(...vertices.map(([, y]) => y)) + Math.max(...vertices.map(([, y]) => y))) / 2 : 0;
    const angle = degrees * Math.PI / 180;
    const scale = size / 1000;
    const labelContours = contours.map(contour => contour.map(([column, row]) => {
      const dx = (column - origin) * scale;
      const dy = (row - middle) * scale;
      return { x: x + dx * Math.cos(angle) - dy * Math.sin(angle),
        y: y + dx * Math.sin(angle) + dy * Math.cos(angle) };
    }));
    return labelContours.map((points, index) => ({
      kind: 'label',
      points,
      text,
      labelContours: index === labelContours.length - 1 ? labelContours : undefined
    }));
  }

  function gridPaths() {
    const paths = [];
    for (const radius of radii) {
      const dashCount = Math.round(2 * Math.PI * radius / 10);
      const angle = 360 / dashCount;
      for (let i = 0; i < dashCount; i++) {
        paths.push({ kind: 'ring', points: [polarPoint(i * angle, radius), polarPoint((i + .5) * angle, radius)] });
      }
    }
    for (const axis of axes) {
      paths.push({ kind: 'grid', points: [{ x: center, y: center }, point(axis, radii.at(-1))] });
      const lines = axis.lines ?? [axis.name];
      const angle = (axis.rotation ?? 0) * Math.PI / 180;
      lines.forEach((line, index) => {
        const offset = (index - (lines.length - 1) / 2) * 26;
        paths.push(...labelPaths(line, axis.labelX - Math.sin(angle) * offset,
          axis.labelY + Math.cos(angle) * offset, 26, 'middle', axis.rotation));
      });
      radii.forEach((radius, index) => {
        const location = point(axis, radius);
        const anchor = axis.x < 0 ? 'end' : axis.x > 0 ? 'start' : 'middle';
        const tickInset = axis.lines && index === radii.length - 1 ? 5 : 0;
        paths.push(...labelPaths('0' + (index + 1), location.x + axis.dx - axis.x * tickInset,
          location.y + axis.dy - axis.y * tickInset, 18, anchor));
      });
    }
    return paths;
  }

  function measureStroke(stroke) {
    const { points } = stroke;
    const path = new Path2D();
    path.moveTo(points[0].x, points[0].y);
    const distances = [0];
    points.slice(1).forEach(({ x, y }, i) => {
      path.lineTo(x, y);
      distances.push(distances[i] + Math.hypot(x - points[i].x, y - points[i].y));
    });
    return { ...stroke, path, distances, length: distances.at(-1) };
  }

  const base = gridPaths();

  function drawBase(width = canvas.width, height = canvas.height) {
    if (baseCanvas.width !== width || baseCanvas.height !== height) {
      baseCanvas.width = width;
      baseCanvas.height = height;
    }
    baseCtx.setTransform(1, 0, 0, 1, 0, 0);
    baseCtx.fillStyle = videoBackground.value;
    baseCtx.fillRect(0, 0, baseCanvas.width, baseCanvas.height);
    const pixelsPerMm = baseCanvas.width / bedSize;
    baseCtx.setTransform(scale * pixelsPerMm, 0, 0, scale * pixelsPerMm,
      margin.valueAsNumber * pixelsPerMm, margin.valueAsNumber * pixelsPerMm);
    baseCtx.lineCap = 'round';
    baseCtx.fillStyle = styles.label.color;
    for (const { kind, points, labelContours } of base) {
      if (kind === 'label') {
        if (labelContours) baseCtx.fill(new Path2D(labelPathData(labelContours)), 'evenodd');
        continue;
      }
      if (kind === 'ring' && !rings.checked) continue;
      const { color, width } = styles[kind];
      baseCtx.strokeStyle = color;
      baseCtx.lineWidth = width;
      baseCtx.beginPath();
      baseCtx.moveTo(points[0].x, points[0].y);
      baseCtx.lineTo(points[1].x, points[1].y);
      baseCtx.stroke();
    }
  }

  function interpolate(from, to, ratio) {
    return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio };
  }

  function render(fraction, target = canvas) {
    if (target === canvas) displayed = fraction;
    const ctx = target.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(baseCanvas, 0, 0);
    const pixelsPerMm = target.width / bedSize;
    ctx.setTransform(scale * pixelsPerMm, 0, 0, scale * pixelsPerMm,
      margin.valueAsNumber * pixelsPerMm, margin.valueAsNumber * pixelsPerMm);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = styles.trace.color;
    ctx.lineWidth = styles.trace.width;
    ctx.globalAlpha = strokes.length === 1 ? 1 : styles.trace.opacity;
    const time = fraction * duration;
    let pen;
    let drawing = false;
    for (const { points, path, distances, length, travelStart, travelEnd, drawStart, drawEnd, from } of strokes) {
      if (fraction === 1 || time >= drawEnd) {
        ctx.stroke(path);
        pen = points.at(-1);
        continue;
      }
      if (time < travelEnd) {
        pen = interpolate(from, points[0], (time - travelStart) / (travelEnd - travelStart));
      } else if (time <= drawStart) {
        pen = points[0];
      } else {
        const distance = length * (time - drawStart) / (drawEnd - drawStart);
        const end = distances.findIndex(value => value >= distance);
        const previous = end - 1;
        pen = interpolate(points[previous], points[end], (distance - distances[previous]) / (distances[end] - distances[previous]));
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < end; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.lineTo(pen.x, pen.y);
        ctx.stroke();
        drawing = true;
      }
      break;
    }
    if (pen && fraction < 1) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = drawing ? styles.trace.color : '#161616';
      ctx.beginPath();
      ctx.arc(pen.x, pen.y, 3.5, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    play.textContent = 'Riproduci';
  }

  function selectedRecords() {
    if (mode.value === 'manual') {
      if ([...manual.values()].some(field => !field.validity.valid)) return [];
      return [Object.fromEntries([...manual].map(([key, field]) => [key, field.valueAsNumber]))];
    }
    if (mode.value === 'single') return SCENARIO_RECORDS.filter(record => record.id === recordSelect.value);
    return SCENARIO_RECORDS.filter(record =>
      (!type.value || record.type === type.value) &&
      (!day.value || (scenarioOccurrence(record).day || 'undated') === day.value)
    );
  }

  function update() {
    stop();
    get('archive').hidden = mode.value !== 'archive';
    get('single').hidden = mode.value !== 'single';
    get('manual').hidden = mode.value !== 'manual';
    const records = selectedRecords();
    const geometryValid = margin.validity.valid;
    const speedValid = speed.validity.valid && playbackSpeed.validity.valid;
    scale = geometryValid ? (bedSize - margin.valueAsNumber * 2) / graphSize : 0;
    const zTime = down.validity.valid && up.validity.valid && up.valueAsNumber > down.valueAsNumber
      ? (up.valueAsNumber - down.valueAsNumber) / zSpeed : 0;
    duration = 0;
    let from = { x: center, y: center };
    strokes = geometryValid && speedValid ? records.map(record => {
      const distances = scenarioDistances(record);
      const vary = record.id
        ? inkVariation(Math.max(...distances), offsets.get(record.id), inkNoise(record.id))
        : position => position;
      const points = splinePoints(distances, vary);
      const stroke = measureStroke({ points: [...points, points[0]] });
      const travelStart = duration;
      const travelEnd = travelStart + Math.hypot(points[0].x - from.x, points[0].y - from.y) * scale / travelSpeed;
      const drawStart = travelEnd + zTime;
      const drawEnd = drawStart + stroke.length * scale / speed.valueAsNumber;
      const segment = { ...stroke, from, travelStart, travelEnd, drawStart, drawEnd };
      duration = drawEnd + zTime;
      from = points[0];
      return segment;
    }) : [];
    get('count').textContent = mode.value === 'manual' && records.length ? 'Scenario manuale' :
      records.length + (records.length === 1 ? ' scenario' : ' scenari') +
      (SCENARIO_RECORDS_ARE_EXAMPLES && records.length ? ' · Dati di esempio' : '');
    get('duration').textContent = duration ? formatDuration(duration / playbackSpeed.valueAsNumber) : '';
    for (const control of [play, progress, get('svg'), get('traces-svg'), get('dry'), get('gcode'), get('drawing'), get('video')]) {
      control.disabled = !strokes.length;
    }
    get('dry-3mf').disabled = exporting3mf || !strokes.length;
    get('base-svg').disabled = !geometryValid;
    status.textContent = !geometryValid || !speedValid ? 'Controlla margine e velocità.' :
      !records.length ? 'Nessuno scenario disponibile per la selezione.' : '';
    progress.value = 1000;
    drawBase();
    render(1);
  }

  function formatDuration(seconds) {
    const rounded = Math.ceil(seconds);
    return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
  }

  function labelPathData(contours) {
    return contours.map(points =>
      'M ' + points.map(({ x, y }) => x.toFixed(3) + ',' + y.toFixed(3)).join(' L ') + ' Z'
    ).join(' ');
  }

  function exportSVG(mode) {
    if (!margin.reportValidity()) return;
    const gridPaths = mode === 'traces' ? [] : base.filter(({ kind }) => kind !== 'ring' || rings.checked);
    const tracePaths = mode === 'base' ? [] : strokes.map(stroke => ({ ...stroke, kind: 'trace' }));
    const paths = [...gridPaths, ...tracePaths];
    const content = paths.map(({ kind, points, labelContours, text }) => {
      if (kind === 'label') {
        return labelContours ? `<path aria-label="${text}" d="${labelPathData(labelContours)}" fill="${styles.label.color}" fill-rule="evenodd"/>` : '';
      }
      const { color, width } = styles[kind];
      const opacity = kind === 'trace' && strokes.length > 1 ? styles.trace.opacity : 1;
      const d = points.map(({ x, y }) => x.toFixed(3) + ',' + y.toFixed(3)).join(' ');
      return `<polyline data-layer="${kind}" points="${d}" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}"/>`;
    });
    const cut = mode !== 'traces' && trim.checked
      ? '<rect x="0.1" y="0.1" width="255.8" height="255.8" stroke="#161616" stroke-width="0.2"/>' : '';
    const filenames = {
      base: 'the-clouded-issue-base-a1.svg',
      traces: 'the-clouded-issue-solo-sagome.svg',
      full: 'the-clouded-issue-plotter.svg'
    };
    const inset = margin.valueAsNumber;
    saveStudioBlob(new Blob([
      `<svg xmlns="http://www.w3.org/2000/svg" width="${bedSize}mm" height="${bedSize}mm" viewBox="0 0 ${bedSize} ${bedSize}" fill="none" stroke-linecap="round" stroke-linejoin="round"><title>The Clouded Issue — ${mode === 'base' ? 'Base A1' : 'Pen plotter'}</title>`,
      cut, `<g transform="translate(${inset} ${inset}) scale(${scale})">`, content.join('\n'), '</g></svg>'
    ], { type: 'image/svg+xml' }), filenames[mode]);
  }

  function machinePoints(points) {
    const edge = margin.valueAsNumber;
    const mmPerUnit = (bedSize - 2 * edge) / graphSize;
    return points.map(({ x, y }) => ({
      x: Number((edge + x * mmPerUnit).toFixed(2)),
      y: Number((bedSize - edge - y * mmPerUnit).toFixed(2))
    })).filter(({ x, y }, i, coords) => i === 0 || x !== coords[i - 1].x || y !== coords[i - 1].y);
  }

  function machineCoordinates(points) {
    return machinePoints(points).map(({ x, y }) => `X${x.toFixed(2)} Y${y.toFixed(2)}`);
  }

  async function exportDry3mf() {
    if (exporting3mf || !strokes.length || !margin.reportValidity() || !speed.reportValidity()) return;
    if (!down.checkValidity() || !up.checkValidity() || !(down.valueAsNumber < up.valueAsNumber)) {
      get('machine-form').closest('details').open = true;
      status.textContent = 'La quota a contatto deve essere minore della quota a penna sollevata.';
      (!down.checkValidity() ? down : up).focus();
      return;
    }
    const paths = strokes.map(stroke => machinePoints(stroke.points)).filter(path => path.length >= 2);
    const selection = mode.value === 'single' ? recordSelect.value : mode.value === 'manual' ? 'manuale'
      : ['cumulativa', type.value, day.value].filter(Boolean).join('-');
    const filename = `tci-a1-${selection.replace(/[^\w-]/g, '-')}-prova-a-vuoto.gcode.3mf`;
    const button = get('dry-3mf');
    exporting3mf = true;
    button.disabled = true;
    status.textContent = 'Preparo il 3MF…';
    try {
      const file = await Plotter3MF.create(paths, { down: down.valueAsNumber, up: up.valueAsNumber,
        speed: speed.valueAsNumber, travelSpeed });
      saveStudioBlob(file, filename);
      status.textContent = '3MF di prova a vuoto scaricato.';
    } catch (error) {
      console.error(error);
      status.textContent = 'Impossibile creare il 3MF di prova.';
    } finally {
      exporting3mf = false;
      button.disabled = !strokes.length;
    }
  }

  function exportGCode(mode) {
    if (!strokes.length || !margin.reportValidity() || !speed.reportValidity()) return;
    const dry = mode === 'dry';
    const zDown = down.valueAsNumber;
    const zUp = dry ? 30 : up.valueAsNumber;
    if (!dry && (!down.checkValidity() || !up.checkValidity() || !(zDown < zUp))) {
      status.textContent = 'La quota a contatto deve essere minore della quota a penna sollevata.';
      return;
    }

    const number = value => value.toFixed(2);
    const feed = speed.valueAsNumber * 60;
    const code = mode === 'drawing' ? [
      '; The Clouded Issue - A1 Pen Plotter - solo tracciato',
      '; Aggiungere dopo il G-code di avvio custom, con homing completato e testina a Z30.',
      'G90',
      'G1 Z30 F300',
    ] : [
      '; The Clouded Issue - A1 Pen Plotter',
      dry ? '; PROVA A VUOTO - tenere la penna rimossa' : '; DISEGNO - quote Z impostate per il supporto penna',
      'G90', 'M83',
      'M104 S0', 'M140 S0', 'M106 S0', 'M106 P2 S0',
      'M220 S100', 'M221 S100',
      '; Homing con la penna rimossa',
      'G28',
      'G1 Z30 F1200',
      'G1 X128 Y128 F6000',
      dry ? 'M400 U1 ; Lasciare la penna rimossa, poi riprendere' :
        'M400 U1 ; Montare la penna calibrata, poi riprendere',
      `G1 Z${number(zUp)} F300`,
    ];
    for (const { points } of strokes) {
      const coords = machineCoordinates(points);
      if (coords.length < 2) continue;
      code.push(`G1 ${coords[0]} F${travelSpeed * 60}`);
      if (!dry) code.push(`G1 Z${number(zDown)} F300`);
      for (const point of coords.slice(1)) code.push(`G1 ${point} F${feed}`);
      if (!dry) code.push(`G1 Z${number(zUp)} F300`);
    }
    code.push('G1 Z30 F300', 'M400', '; Fine - rimuovere la penna prima di un nuovo homing', '');
    const filenames = {
      dry: 'tci-a1-prova-a-vuoto.gcode',
      drawing: 'tci-a1-solo-tracciato.gcode',
      full: 'tci-a1-plotter.gcode'
    };
    saveStudioBlob(new Blob([code.join('\n')], { type: 'text/plain' }), filenames[mode]);
    status.textContent = dry ? 'Prova a vuoto scaricata.' : 'G-code del disegno scaricato.';
  }

  function exportGCodeExample() {
    if (!margin.reportValidity() || !speed.reportValidity() || !down.reportValidity()) return;

    const scenario = { ambiente: 2.8, salute: 2.5, energia: 3.2, economia: 2.3 };
    const points = splinePoints(scenarioDistances(scenario), position => position, 24);
    const [start, ...loop] = machineCoordinates([...points, points[0]]);
    const feed = speed.valueAsNumber * 60;
    const code = [
      '; The Clouded Issue - A1 Pen Plotter - esempio a tratto continuo',
      '; Inserire dopo il profilo di avvio custom, con homing completato e testina a Z30.',
      '; Scenario: ambiente 2.8, salute 2.5, energia 3.2, economia 2.3',
      'G90',
      `G1 ${start} F${travelSpeed * 60}`,
      `G1 Z${down.valueAsNumber.toFixed(2)} F${zSpeed * 60}`,
      ...loop.map((point, index) => index === 0 ? `G1 ${point} F${feed}` : `G1 ${point}`),
      `G1 Z30 F${zSpeed * 60}`,
      'M400',
      ''
    ];
    saveStudioBlob(new Blob([code.join('\n')], { type: 'text/plain' }), 'tci-a1-esempio-tratto-continuo.gcode');
    status.textContent = 'G-code di esempio scaricato.';
  }

  async function exportVideo() {
    if (!strokes.length) return;
    const seconds = duration / playbackSpeed.valueAsNumber;
    stop();
    const controls = [...document.querySelectorAll('main input, main select, main button')].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    const format = get('video-format').value;
    const width = Number(get('video-size').value);
    const height = width;
    const output = document.createElement('canvas');
    output.width = width;
    output.height = height;
    const frames = Math.ceil(seconds * fps) + 1;
    const name = `the-clouded-issue-plotter.${format}`;
    const draw = index => {
      render(Math.min(1, index / (seconds * fps)), output);
      return output;
    };
    const onProgress = index => {
      if (index % fps === 0 || index === frames) status.textContent = `Esportazione ${index} / ${frames} fotogrammi`;
    };
    status.textContent = 'Esportazione video in corso…';
    try {
      drawBase(width, height);
      if (format === 'mp4') {
        status.textContent = await exportStudioMp4({ width, height, fps, frames, draw, onProgress, name, srgb: true });
      } else {
        const samples = [];
        let movBytes = 0;
        const encoder = format === 'webm' ? await StudioWebM.createEncoder(width, height, fps, false) : null;
        try {
          for (let index = 0; index < frames; index++) {
            draw(index);
            const sample = encoder ? await encoder.encode(output, index) : await encodeCanvasPng(output);
            if (!encoder) {
              movBytes += sample.size;
              if (movBytes > 0xffffffff - 32) throw new Error('Il MOV supera il limite del contenitore. Aumenta la velocità di riproduzione.');
            }
            samples.push(sample);
            onProgress(index + 1);
          }
          const video = encoder ? StudioWebM.mux(samples, width, height, fps, false) : createAlphaMovie(samples, width, height, fps);
          saveStudioBlob(video, name);
          status.textContent = `${format.toUpperCase()} esportato · ${width} × ${height} · ${fps} fps`;
        } finally {
          encoder?.close();
        }
      }
    } catch (error) {
      status.textContent = error.message || 'Impossibile esportare il video.';
    } finally {
      drawBase();
      controls.forEach(control => { control.disabled = false; });
    }
  }

  for (const { name } of SCENARIO_TYPES) type.add(new Option(name, name));
  for (const { id } of SCENARIO_RECORDS) recordSelect.add(new Option(id, id));
  const days = new Set(SCENARIO_RECORDS.map(record => scenarioOccurrence(record).day));
  for (const date of [...days].filter(Boolean).sort()) day.add(new Option(formatScenarioDay(date), date));
  if (days.has('')) day.add(new Option('Senza data', 'undated'));
  const query = new URLSearchParams(location.search);
  for (const input of [type, day]) {
    const value = query.get(input === type ? 'type' : 'day');
    if ([...input.options].some(option => option.value === value)) input.value = value;
  }

  for (const input of [mode, type, day, recordSelect, margin, speed, playbackSpeed, rings, down, up, ...manual.values()]) {
    input.addEventListener('change', update);
  }
  videoBackground.addEventListener('change', () => {
    drawBase();
    render(displayed);
  });
  progress.addEventListener('input', () => {
    stop();
    render(progress.valueAsNumber / 1000);
  });
  play.addEventListener('click', () => {
    if (frame !== null) {
      stop();
      return;
    }
    play.textContent = 'Pausa';
    const initialProgress = progress.valueAsNumber === 1000 ? 0 : progress.valueAsNumber / 1000;
    const milliseconds = duration * 1000 / playbackSpeed.valueAsNumber;
    const start = performance.now() - initialProgress * milliseconds;
    function animate(now) {
      const fraction = Math.min(1, (now - start) / milliseconds);
      progress.value = Math.round(fraction * 1000);
      render(fraction);
      if (fraction < 1) frame = requestAnimationFrame(animate);
      else stop();
    }
    frame = requestAnimationFrame(animate);
  });
  get('base-svg').addEventListener('click', () => exportSVG('base'));
  get('svg').addEventListener('click', () => exportSVG('full'));
  get('traces-svg').addEventListener('click', () => exportSVG('traces'));
  get('video').addEventListener('click', exportVideo);
  get('dry').addEventListener('click', () => exportGCode('dry'));
  get('dry-3mf').addEventListener('click', exportDry3mf);
  get('example').addEventListener('click', exportGCodeExample);
  get('machine-form').addEventListener('submit', event => {
    event.preventDefault();
    exportGCode(event.submitter === get('drawing') ? 'drawing' : 'full');
  });
  update();
})();
