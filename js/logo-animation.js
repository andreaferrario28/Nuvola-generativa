(() => {
  'use strict';

  const logo = CLOUD_EDITION_LOGO;
  const canvas = document.getElementById('logo-canvas');
  const ctx = canvas.getContext('2d');
  const timingNames = ['intro', 'hold', 'outro'];
  const controls = Object.fromEntries(timingNames.map(name => [name, {
    input: document.getElementById(`logo-${name}-duration`),
    output: document.getElementById(`logo-${name}-value`)
  }]));
  const scrubber = document.getElementById('logo-scrubber');
  const timeOutput = document.getElementById('logo-time');
  const status = document.getElementById('logo-status');
  const pauseButton = document.getElementById('logo-pause');
  const durationFormat = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const timelineFormat = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const clamp = value => Math.max(0, Math.min(1, value));

  const source = document.createElement('canvas');
  const logoScale = Math.min(canvas.width * .76 / logo.width, canvas.height * .76 / logo.height);
  source.width = Math.ceil(logo.width * logoScale);
  source.height = Math.ceil(logo.height * logoScale);
  const mark = source.getContext('2d');
  mark.setTransform(logoScale, 0, 0, logoScale, 0, 0);
  mark.fillStyle = logo.color;
  for (const path of logo.paths) mark.fill(new Path2D(path));
  const artworkX = Math.round((canvas.width - source.width) / 2);
  const artworkY = Math.round((canvas.height - source.height) / 2);

  function makeBeams() {
    // Dividi la sagoma in fasce verticali e orizzontali. Ogni fascia porta con sé
    // il frammento di SVG originale, compresi vuoti e segmenti più piccoli.
    const { width, height } = source;
    const pixels = mark.getImageData(0, 0, width, height).data;
    const size = Math.round(width / 34);
    const cols = Math.ceil(width / size), rows = Math.ceil(height / size);
    const cells = new Uint8Array(cols * rows);
    for (let y = 0; y < height; y++) {
      const row = Math.floor(y / size) * cols;
      for (let x = 0; x < width; x++) {
        if (pixels[(y * width + x) * 4 + 3]) cells[row + Math.floor(x / size)] = 1;
      }
    }

    function run(row, col, vertical, max) {
      let length = 1;
      while (length < max) {
        const y = row + (vertical ? length : 0), x = col + (vertical ? 0 : length);
        if (y >= rows || x >= cols || !cells[y * cols + x]) break;
        length++;
      }
      return length;
    }

    const beams = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (!cells[row * cols + col]) continue;
        const variant = (col * 11 + row * 7) % 17;
        const down = run(row, col, true, 3 + variant % 3);
        const across = run(row, col, false, 3 + variant % 4);
        const vertical = down === across ? variant < 9 : down > across;
        const length = vertical ? down : across;
        for (let i = 0; i < length; i++) {
          cells[(row + (vertical ? i : 0)) * cols + col + (vertical ? 0 : i)] = 0;
        }
        const x = col * size, y = row * size;
        beams.push({
          x, y, vertical,
          w: Math.min(width - x, size * (vertical ? 1 : length)),
          h: Math.min(height - y, size * (vertical ? length : 1)),
          reverse: (row + col * 3) % 5 < 2,
          rank: (col / cols) * .55 + (row / rows) * .34 + variant / 17 * .11,
          duration: .15 + (length - 1) * .026
        });
      }
    }
    const first = Math.min(...beams.map(beam => beam.rank));
    const spread = Math.max(...beams.map(beam => beam.rank)) - first || 1;
    return beams.map(beam => ({ ...beam, start: (beam.rank - first) / spread * (1 - beam.duration) }));
  }

  const beams = makeBeams();

  function assemble(progress) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (progress === 0) return;
    if (progress === 1) {
      ctx.drawImage(source, artworkX, artworkY);
      return;
    }

    for (const beam of beams) {
      const t = clamp((progress - beam.start) / beam.duration);
      if (t <= 0) continue;
      const build = 1 - (1 - t) ** 2.4;
      const length = beam.vertical ? beam.h : beam.w;
      const edge = beam.reverse ? length * (1 - build) : 0;
      const x = beam.x + (beam.vertical ? 0 : edge);
      const y = beam.y + (beam.vertical ? edge : 0);
      const width = beam.vertical ? beam.w : beam.w * build;
      const height = beam.vertical ? beam.h * build : beam.h;
      const approach = (beam.reverse ? 1 : -1) * Math.min(49, length * .35) * (1 - build);
      const targetX = artworkX + x + (beam.vertical ? 0 : approach);
      const targetY = artworkY + y + (beam.vertical ? approach : 0);
      ctx.drawImage(source, x, y, width, height, targetX, targetY, width, height);

      if (t < 1) {
        // Un breve asse tratteggiato anticipa il bordo che sta prendendo forma.
        const endX = beam.vertical ? targetX + width / 2 : targetX + (beam.reverse ? 0 : width);
        const endY = beam.vertical ? targetY + (beam.reverse ? 0 : height) : targetY + height / 2;
        const span = (beam.reverse ? -1 : 1) * (14 + 44 * (1 - build));
        ctx.save();
        ctx.globalAlpha = .45 * Math.sin(Math.PI * t);
        ctx.strokeStyle = logo.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX + (beam.vertical ? 0 : span), endY + (beam.vertical ? span : 0));
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  const durations = Object.fromEntries(timingNames.map(name => [name, Number(controls[name].input.value)]));
  const outroStart = () => durations.intro + durations.hold;
  const total = () => outroStart() + durations.outro;
  let playhead = durations.intro;
  let playbackEnd = null;
  let frame = null;
  let lastFrame;
  let previousStatus;

  function phaseAt(time) {
    if (time < durations.intro) return 'intro';
    if (time <= outroStart()) return 'hold';
    return 'outro';
  }

  function render() {
    const phase = phaseAt(playhead);
    const progress = phase === 'intro' ? playhead / durations.intro
      : phase === 'outro' ? clamp((total() - playhead) / durations.outro) : 1;
    assemble(progress);
    scrubber.value = playhead;
    timeOutput.textContent = `${timelineFormat.format(playhead)} / ${timelineFormat.format(total())} s`;
    const label = progress === 0 ? 'Logo smontato'
      : phase === 'hold' ? 'Logo completo' : phase === 'intro' ? 'Assemblaggio' : 'Smontaggio';
    if (previousStatus !== label) {
      status.textContent = label;
      previousStatus = label;
    }
  }

  function updatePlayback() {
    pauseButton.disabled = playbackEnd === null;
    pauseButton.textContent = frame === null && playbackEnd !== null ? 'Riprendi' : 'Pausa';
  }

  function tick(now) {
    if (lastFrame !== undefined) playhead = Math.min(playbackEnd, playhead + (now - lastFrame) / 1000);
    lastFrame = now;
    render();
    if (playhead < playbackEnd) frame = requestAnimationFrame(tick);
    else {
      frame = null;
      playbackEnd = null;
      updatePlayback();
    }
  }

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastFrame = undefined;
  }

  function play(start, end) {
    stop();
    playhead = start;
    playbackEnd = end;
    render();
    frame = requestAnimationFrame(tick);
    updatePlayback();
  }

  function updateDurations() {
    scrubber.max = total().toFixed(2);
    for (const name of timingNames) controls[name].output.textContent = `${durationFormat.format(durations[name])} s`;
  }

  for (const name of timingNames) {
    controls[name].input.addEventListener('input', () => {
      const phase = phaseAt(playhead);
      const starts = { intro: 0, hold: durations.intro, outro: outroStart() };
      const fraction = durations[phase] ? (playhead - starts[phase]) / durations[phase] : 0;
      stop();
      playbackEnd = null;
      durations[name] = Number(controls[name].input.value);
      const start = phase === 'intro' ? 0 : phase === 'hold' ? durations.intro : outroStart();
      playhead = start + clamp(fraction) * durations[phase];
      updateDurations();
      render();
      updatePlayback();
    });
  }

  scrubber.addEventListener('input', () => {
    stop();
    playbackEnd = null;
    playhead = Number(scrubber.value);
    render();
    updatePlayback();
  });
  document.getElementById('logo-play').addEventListener('click', () => play(0, total()));
  document.getElementById('logo-intro').addEventListener('click', () => play(0, durations.intro));
  document.getElementById('logo-outro').addEventListener('click', () => play(outroStart(), total()));
  pauseButton.addEventListener('click', () => {
    if (playbackEnd === null) return;
    if (frame === null) frame = requestAnimationFrame(tick);
    else stop();
    updatePlayback();
  });

  updateDurations();
  render();
})();
