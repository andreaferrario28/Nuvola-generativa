// Pagina Logo: interfaccia dell'animazione "costruzione" del logo.
// Solo controlli, riproduzione e timeline: la logica dell'animazione è in
// js/logo-build/logo-animation-core.js (LogoAnimation), riusabile anche nel sito.
(() => {
  'use strict';

  const A = LogoAnimation;
  const $ = id => document.getElementById(id);
  const canvas = $('logo-canvas');
  const ctx = canvas.getContext('2d');
  const frameBox = $('logo-frame');
  const scrubber = $('logo-scrubber');
  const playButton = $('logo-play');
  const numberFormat = digits => new Intl.NumberFormat('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const timeFormat = numberFormat(2);

  const sliders = [...document.querySelectorAll('.logo-settings input[type="range"][data-param]')];

  // Valore accanto a ogni cursore.
  const secondsFormat = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const factorFormat = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });
  function showSlider(input) {
    const out = input.closest('.logo-timing').querySelector('output');
    const value = Number(input.value);
    const param = input.dataset.param;
    if (param === 'pens' || param === 'microSize') out.textContent = `${factorFormat.format(value)}×`;
    else if (param === 'microCount') out.textContent = String(value);
    else if (['flicker', 'morphAt', 'microCluster', 'microOrder', 'microAlpha'].includes(param)) out.textContent = `${Math.round(value * 100)}%`;
    else out.textContent = `${secondsFormat.format(value)} s`;
  }
  sliders.forEach(showSlider);

  /* ---------- Stato ---------- */

  let animated = true;
  let plan;

  function readParams() {
    const params = { seed: Number($('logo-seed').value) || 0 };
    sliders.forEach(input => { params[input.dataset.param] = Number(input.value); });
    params.order = $('logo-order').value;
    params.micro = $('logo-micro').checked;
    return params;
  }

  function style() {
    const key = $('logo-background').value;
    const background = key === 'custom' ? $('logo-background-color').value : STUDIO_BACKGROUNDS[key]?.hex ?? null;
    return { color: $('logo-color').value, background, microColor: $('logo-micro-color').value };
  }

  /* ---------- Riproduzione ---------- */

  // range: tratto della timeline in riproduzione; elapsed: secondi trascorsi dentro il tratto.
  let range = [0, 0];
  let elapsed = 0;
  let playing = false;
  let frameRequest = null;
  let lastNow = null;
  let playhead = 0;
  let previousStatus = '';

  function timeInRange() {
    const [a, b] = range;
    const d = b - a;
    if (d <= 0) return a;
    switch ($('logo-playback').value) {
      case 'loop': return a + (elapsed % d);
      case 'pingpong': { const m = elapsed % (2 * d); return a + (m <= d ? m : 2 * d - m); }
      default: return a + Math.min(elapsed, d);
    }
  }

  function render() {
    const s = style();
    frameBox.classList.toggle('transparent', !s.background);
    const t = animated ? playhead : plan.introEnd;
    A.draw(ctx, A.frame(plan, t), s);
    if (!animated) return;
    scrubber.value = plan.duration ? playhead / plan.duration : 0;
    $('logo-time').textContent = `${timeFormat.format(playhead)} / ${timeFormat.format(plan.duration)} s`;
    const label = A.phaseAt(plan, playhead);
    if (label !== previousStatus) {
      $('logo-status').textContent = label;
      previousStatus = label;
    }
  }

  function updateButtons() {
    playButton.textContent = playing ? 'Pausa' : 'Riproduci';
    playButton.setAttribute('aria-pressed', String(playing));
  }

  function tick(now) {
    frameRequest = null;
    if (!playing) return;
    if (lastNow !== null) elapsed += (now - lastNow) / 1000;
    lastNow = now;
    playhead = timeInRange();
    if ($('logo-playback').value === 'once' && elapsed >= range[1] - range[0]) {
      playing = false;
    }
    render();
    if (playing) frameRequest = requestAnimationFrame(tick);
    updateButtons();
  }

  function play(a, b) {
    range = [a, b];
    elapsed = 0;
    playing = true;
    lastNow = null;
    if (frameRequest === null) frameRequest = requestAnimationFrame(tick);
    updateButtons();
  }

  function stop() {
    playing = false;
    lastNow = null;
    if (frameRequest !== null) cancelAnimationFrame(frameRequest);
    frameRequest = null;
  }

  // Riproduci / Pausa: riprende sempre dal punto in cui si era fermata. Se il tratto in corso
  // è finito, continua sull'intera sequenza (dall'inizio solo se si era arrivati in fondo).
  playButton.addEventListener('click', () => {
    if (playing) {
      stop();
    } else {
      const finished = $('logo-playback').value === 'once' && elapsed >= range[1] - range[0];
      if (finished || range[1] <= range[0]) {
        range = [0, plan.duration];
        elapsed = playhead >= plan.duration - 1e-3 ? 0 : playhead;
      }
      playing = true;
      lastNow = null;
      if (frameRequest === null) frameRequest = requestAnimationFrame(tick);
    }
    updateButtons();
  });
  $('logo-intro').addEventListener('click', () => play(0, plan.introEnd));
  $('logo-outro').addEventListener('click', () => play(plan.holdEnd, plan.duration));
  scrubber.addEventListener('input', () => {
    stop();
    playhead = Number(scrubber.value) * plan.duration;
    // Dopo lo scorrimento a mano, Riproduci riparte da qui sull'intera sequenza.
    range = [0, plan.duration];
    elapsed = playhead;
    render();
    updateButtons();
  });

  /* ---------- Esportazione (come nella pagina Video) ---------- */

  const exportFps = () => Number($('logo-export-fps').value) || 30;

  // Dimensioni dell'export: formato × scala (2× = per esempio 3840 × 2160 dal 1920 × 1080),
  // entro il massimo dell'H.264 (4096 × 2304), lati pari.
  const MAX_EXPORT_PIXELS = 4096 * 2304;
  function exportSize() {
    const scale = Number($('logo-export-scale').value) || 1;
    let width = canvas.width * scale, height = canvas.height * scale;
    const k = Math.min(1, Math.sqrt(MAX_EXPORT_PIXELS / (width * height)));
    width = 2 * Math.round(width * k / 2);
    height = 2 * Math.round(height * k / 2);
    return { width, height };
  }

  function showDimensions() {
    const [w, h] = [canvas.width, canvas.height];
    const e = exportSize();
    $('logo-dimensions').textContent = e.width === w && e.height === h ? `${w} × ${h}` : `${w} × ${h} · export ${e.width} × ${e.height}`;
  }

  // Ogni fotogramma dell'export è disegnato al doppio della risoluzione (supercampionamento)
  // e ridotto con il filtro di alta qualità: bordi delle linee sottili puliti, come il
  // rendering di After Effects. L'anteprima mostra intanto il fotogramma.
  function exportRenderer(drawStyle, { width, height }, alpha) {
    const ss = Math.max(1, Math.min(2, Math.sqrt(40e6 / (width * height))));
    const hi = document.createElement('canvas');
    hi.width = Math.round(width * ss);
    hi.height = Math.round(height * ss);
    const hctx = hi.getContext('2d');
    const output = document.createElement('canvas');
    output.width = width;
    output.height = height;
    const out = output.getContext('2d', { alpha, willReadFrequently: true });
    return {
      output,
      render(t) {
        A.draw(hctx, A.frame(plan, t), drawStyle);
        out.save();
        out.imageSmoothingEnabled = true;
        out.imageSmoothingQuality = 'high';
        out.clearRect(0, 0, width, height);
        out.drawImage(hi, 0, 0, width, height);
        out.restore();
        ctx.save();
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(output, 0, 0, canvas.width, canvas.height);
        ctx.restore();
        return output;
      },
      pixels: () => out.getImageData(0, 0, width, height).data
    };
  }
  const exportButtons = ['logo-download-png', 'logo-download-mp4', 'logo-download-prores', 'logo-download-mov'].map($);

  function exportRange() {
    switch ($('logo-export-range').value) {
      case 'intro': return [0, plan.introEnd];
      case 'outro': return [plan.holdEnd, plan.duration];
      default: return [0, plan.duration];
    }
  }

  const fileName = (extension, fps) => `clouded-issue-logo-${$('logo-format').value}${fps ? `-${fps}fps` : ''}.${extension}`;

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  // Durante l'esportazione si blocca tutta l'interfaccia, così il piano non cambia a metà.
  function setBusy(busy) {
    document.querySelectorAll('.logo-workspace :is(button, input, select)').forEach(el => { el.disabled = busy; });
  }

  function showStatus(text) {
    $('logo-status').textContent = text;
    previousStatus = text;
  }

  // Dopo l'esportazione torna al fotogramma in cui si era.
  function finishExport(message) {
    setBusy(false);
    render();
    showStatus(message);
    updateButtons();
  }

  async function exportPng() {
    const size = exportSize();
    try {
      const s = style();
      const r = exportRenderer(s, size, !s.background);
      const output = r.render(animated ? playhead : plan.introEnd);
      saveBlob(await encodeCanvasPng(output), `clouded-issue-logo-${size.width}x${size.height}.png`);
    } catch {
      if (animated) showStatus('Esportazione PNG non riuscita.');
    }
    if (!playing) render();
  }

  // MOV Apple ProRes 4444 (10 bit, colore 4:4:4), la stessa qualità di un master da After
  // Effects. Fotogramma per fotogramma, nessuno perso.
  //  - Con trasparenza (per Premiere): come ffmpeg -c:v prores_ks -profile:v 4444
  //    -pix_fmt yuva444p10le -alpha_bits 16 -vendor apl0 -r <fps>: alpha a 16 bit, fps
  //    costanti (quelli del selettore FPS), e i pixel trasparenti del tutto vuoti, rgba(0,0,0,0): il canvas è solo
  //    pulito con clearRect, nessun colore sotto (Premiere somma il colore sotto l'alpha).
  //  - Senza: lo sfondo scelto (bianco se è trasparente).
  async function exportProRes(withAlpha) {
    const [a, b] = exportRange();
    if (!(b > a)) { showStatus('Il tratto scelto è vuoto.'); return; }
    stop();
    setBusy(true);
    const base = style();
    const s = withAlpha ? { ...base, background: null } : { ...base, background: base.background || STUDIO_BACKGROUNDS.white.hex };
    const fps = exportFps();
    const { width, height } = exportSize();
    const renderer = exportRenderer(s, { width, height }, withAlpha);
    frameBox.classList.toggle('transparent', withAlpha);
    let message = `MOV ProRes 4444${withAlpha ? ' con trasparenza' : ''} esportato · ${width} × ${height}, ${fps} fps.`;
    try {
      const encoder = ProResEncoder.create(width, height, { alpha: withAlpha });
      const count = Math.max(2, Math.round((b - a) * fps) + 1);
      const frames = [];
      for (let i = 0; i < count; i++) {
        renderer.render(Math.min(b, a + i / fps));
        frames.push(encoder.encode(renderer.pixels()));
        showStatus(`Esportazione MOV ProRes · ${i + 1} / ${count}`);
        if (i % 2 === 0) await new Promise(resolve => setTimeout(resolve, 0));   // lascia aggiornare la pagina
      }
      const name = `clouded-issue-logo-${width}x${height}-${fps}fps-prores4444${withAlpha ? '-alpha' : ''}.mov`;
      saveBlob(ProResEncoder.movie(frames, width, height, fps, { alpha: withAlpha }), name);
    } catch (error) {
      console.warn('Esportazione ProRes:', error);
      message = 'Esportazione MOV non riuscita. Prova un tratto più corto o un formato più piccolo.';
    }
    finishExport(message);
  }

  // MP4 senza trasparenza: lo sfondo trasparente diventa bianco.
  function mp4Painter() {
    const s = style();
    const opaque = { ...s, background: s.background || STUDIO_BACKGROUNDS.white.hex };
    const output = document.createElement('canvas');
    output.width = canvas.width;
    output.height = canvas.height;
    const out = output.getContext('2d', { alpha: false });
    return {
      output,
      paint(t) {
        A.draw(out, A.frame(plan, t), opaque);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(output, 0, 0);
        return output;
      }
    };
  }

  // Fotogramma per fotogramma (WebCodecs): ogni fotogramma all'istante esatto, nessuno perso,
  // H.264 a bitrate molto alto. Se il browser non lo permette, registrazione in tempo reale.
  async function exportMp4() {
    const [a, b] = exportRange();
    if (!(b > a)) { showStatus('Il tratto scelto è vuoto.'); return; }
    if (!canEncodeH264Mp4()) { await recordMp4(a, b); return; }
    stop();
    setBusy(true);
    const fps = exportFps();
    const { width, height } = exportSize();
    const s = style();
    const renderer = exportRenderer({ ...s, background: s.background || STUDIO_BACKGROUNDS.white.hex }, { width, height }, false);
    const frames = Math.max(2, Math.round((b - a) * fps) + 1);
    let message;
    try {
      const { blob, quality } = await encodeH264Mp4({
        width, height, fps, frames,
        draw: i => renderer.render(Math.min(b, a + i / fps)),
        onProgress: (i, n) => showStatus(`Esportazione MP4 · ${i} / ${n}`)
      });
      saveBlob(blob, `clouded-issue-logo-${width}x${height}-${fps}fps.mp4`);
      message = `MP4 esportato · ${width} × ${height}, ${fps} fps, H.264 ${quality}.`;
    } catch (error) {
      console.warn('Esportazione MP4:', error);
      message = 'Esportazione MP4 non riuscita. Prova un formato più piccolo o meno fps.';
    }
    finishExport(message);
  }

  // Ripiego: registrazione in tempo reale (può perdere fotogrammi se il computer non sta al passo).
  async function recordMp4(a, b) {
    const mimeType = getVideoRecordingType('mp4');
    const { output, paint } = mp4Painter();
    if (!output.captureStream || !mimeType) { showStatus('Esportazione MP4 non disponibile in questo browser.'); return; }
    stop();
    setBusy(true);
    const fps = exportFps();
    let stream;
    let message = `MP4 registrato in tempo reale · ${fps} fps.`;
    try {
      paint(a);
      stream = output.captureStream(fps);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 40000000 });
      const chunks = [];
      const movie = await new Promise((resolve, reject) => {
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => reject(new Error('Registrazione MP4 interrotta'));
        recorder.onstop = () => {
          if (chunks.length) resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }));
          else reject(new Error('Registrazione MP4 vuota'));
        };
        recorder.start();
        const start = performance.now();
        let last = false;
        const step = now => {
          if (last) { recorder.stop(); return; }
          const t = Math.min(b, a + (now - start) / 1000);
          paint(t);
          showStatus(`Registrazione MP4 · ${timeFormat.format(t - a)} / ${timeFormat.format(b - a)} s`);
          last = t >= b;                 // un fotogramma in più sull'ultimo stato, poi stop
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      saveBlob(movie, fileName('mp4', fps));
    } catch {
      message = 'Esportazione MP4 non riuscita.';
    } finally {
      stream?.getTracks().forEach(track => track.stop());
    }
    finishExport(message);
  }

  exportButtons[0].addEventListener('click', exportPng);
  exportButtons[1].addEventListener('click', exportMp4);
  exportButtons[2].addEventListener('click', () => exportProRes(false));
  exportButtons[3].addEventListener('click', () => exportProRes(true));

  /* ---------- Timeline ---------- */

  function renderMarks() {
    const box = $('logo-marks');
    box.replaceChildren();
    if (!plan.duration) return;
    const marks = [...plan.milestones];
    if (plan.params.outro > 0) marks.push({ time: plan.holdEnd, label: 'Outro' });
    for (const m of marks) {
      const span = document.createElement('span');
      span.textContent = m.label;
      span.style.left = `${(m.time / plan.duration) * 100}%`;
      box.append(span);
    }
  }

  /* ---------- Aggiornamenti ---------- */

  // Ricostruisce il piano mantenendo la posizione relativa nella timeline.
  function rebuild() {
    const fraction = plan && plan.duration ? playhead / plan.duration : 0;
    const rangeFraction = plan && plan.duration ? range.map(v => v / plan.duration) : [0, 0];
    const elapsedFraction = plan && plan.duration ? elapsed / plan.duration : 0;
    plan = A.prepare(readParams());
    playhead = fraction * plan.duration;
    range = rangeFraction.map(v => v * plan.duration);
    elapsed = elapsedFraction * plan.duration;
    renderMarks();
    if (!playing) render();
  }

  function setFormat() {
    const [w, h] = $('logo-format').value.split('x').map(Number);
    canvas.width = w;
    canvas.height = h;
    frameBox.style.setProperty('--ratio', (w / h).toFixed(4));
    showDimensions();
    if (!playing) render();
  }

  function setMode(isAnimated) {
    animated = isAnimated;
    $('logo-mode-animated').setAttribute('aria-pressed', String(animated));
    $('logo-mode-static').setAttribute('aria-pressed', String(!animated));
    document.querySelectorAll('[data-animated]').forEach(el => { el.hidden = !animated; });
    $('logo-transport').hidden = !animated;
    if (!animated) { stop(); updateButtons(); }
    render();
  }

  sliders.forEach(input => input.addEventListener('input', () => { showSlider(input); rebuild(); }));
  $('logo-seed').addEventListener('input', rebuild);
  $('logo-order').addEventListener('change', rebuild);
  $('logo-micro').addEventListener('change', () => {
    $('logo-micro-settings').hidden = !$('logo-micro').checked;
    rebuild();
  });
  $('logo-micro-color').addEventListener('change', () => { if (!playing) render(); });
  $('logo-background').addEventListener('change', () => {
    $('logo-background-color-field').hidden = $('logo-background').value !== 'custom';
    if (!playing) render();
  });
  ['logo-color', 'logo-background-color'].forEach(id => $(id).addEventListener('input', () => { if (!playing) render(); }));
  $('logo-format').addEventListener('change', setFormat);
  $('logo-export-scale').addEventListener('change', showDimensions);
  // Torna ai valori standard: quelli scritti nella pagina (value / selected / checked dell'HTML).
  function resetSettings() {
    document.querySelectorAll('.logo-settings :is(input, select)').forEach(el => {
      if (el.type === 'checkbox') el.checked = el.defaultChecked;
      else if (el.tagName === 'SELECT') {
        const preset = [...el.options].findIndex(option => option.defaultSelected);
        el.selectedIndex = Math.max(0, preset);
      } else el.value = el.defaultValue;
    });
    sliders.forEach(showSlider);
    $('logo-micro-settings').hidden = !$('logo-micro').checked;
    $('logo-background-color-field').hidden = $('logo-background').value !== 'custom';
    setFormat();
    rebuild();
  }

  $('logo-reset').addEventListener('click', resetSettings);
  $('logo-mode-static').addEventListener('click', () => setMode(false));
  $('logo-mode-animated').addEventListener('click', () => setMode(true));

  plan = A.prepare(readParams());
  renderMarks();
  setFormat();
  // All'apertura la sequenza parte una volta, poi resta sul logo completo.
  play(0, plan.introEnd);
})();
