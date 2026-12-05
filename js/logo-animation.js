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
  const pauseButton = $('logo-pause');
  const WEIGHT_NAMES = ['Air', '03', '02', '01', 'Regular'];
  const numberFormat = digits => new Intl.NumberFormat('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const timeFormat = numberFormat(2);

  const lineInputs = [0, 1, 2].map(i => $(`logo-line-${i}`));
  const targetSelects = [0, 1, 2].map(i => $(`logo-target-${i}`));
  const sliders = [...document.querySelectorAll('.logo-settings input[type="range"][data-param]')];
  const weightsBox = $('logo-weights');

  /* ---------- Controlli generati ---------- */

  targetSelects.forEach((select, i) => {
    WEIGHT_NAMES.forEach((name, level) => select.add(new Option(name, level)));
    select.value = A.REFERENCE_LAYOUT.lines[i].target;
  });

  WEIGHT_NAMES.forEach((name, level) => {
    const label = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', value: level, checked: true });
    label.append(input, ` ${name}`);
    weightsBox.append(label);
  });

  // Valore accanto a ogni cursore.
  const secondsFormat = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const factorFormat = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });
  function showSlider(input) {
    const out = input.closest('.logo-timing').querySelector('output');
    const value = Number(input.value);
    const param = input.dataset.param;
    if (param === 'noiseAmp' || param === 'settle') out.textContent = `${factorFormat.format(value)}×`;
    else if (param === 'noiseFreq') out.textContent = `${secondsFormat.format(value)} Hz`;
    else out.textContent = `${secondsFormat.format(value)} s`;
  }
  sliders.forEach(showSlider);

  /* ---------- Stato ---------- */

  let animated = true;
  let plan;

  function readParams() {
    const params = { seed: Number($('logo-seed').value) || 0 };
    sliders.forEach(input => { params[input.dataset.param] = Number(input.value); });
    params.buildMode = $('logo-build-mode').value;
    params.order = $('logo-order').value;
    params.weights = [...weightsBox.querySelectorAll('input:checked')].map(input => Number(input.value));
    params.layout = A.layoutFor(lineInputs.map(input => input.value), targetSelects.map(select => Number(select.value)));
    return params;
  }

  function style() {
    const key = $('logo-background').value;
    const background = key === 'custom' ? $('logo-background-color').value : STUDIO_BACKGROUNDS[key]?.hex ?? null;
    return { color: $('logo-color').value, background };
  }

  /* ---------- Riproduzione ---------- */

  // range: tratto della timeline in riproduzione; elapsed: secondi trascorsi dentro il tratto.
  let range = [0, 0];
  let elapsed = 0;
  let playing = false;
  let paused = false;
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
    pauseButton.disabled = !(playing || paused);
    pauseButton.textContent = paused ? 'Riprendi' : 'Pausa';
  }

  function tick(now) {
    frameRequest = null;
    if (!playing) return;
    if (lastNow !== null) elapsed += (now - lastNow) / 1000;
    lastNow = now;
    playhead = timeInRange();
    if ($('logo-playback').value === 'once' && elapsed >= range[1] - range[0]) {
      playing = false;
      paused = false;
    }
    render();
    if (playing) frameRequest = requestAnimationFrame(tick);
    updateButtons();
  }

  function play(a, b) {
    range = [a, b];
    elapsed = 0;
    playing = true;
    paused = false;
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

  $('logo-play').addEventListener('click', () => play(0, plan.duration));
  $('logo-intro').addEventListener('click', () => play(0, plan.introEnd));
  $('logo-outro').addEventListener('click', () => play(plan.holdEnd, plan.duration));
  pauseButton.addEventListener('click', () => {
    if (playing) { stop(); paused = true; }
    else if (paused) {
      paused = false;
      playing = true;
      frameRequest = requestAnimationFrame(tick);
    }
    updateButtons();
  });

  scrubber.addEventListener('input', () => {
    stop();
    paused = false;
    playhead = Number(scrubber.value) * plan.duration;
    // Dopo lo scorrimento a mano, Riproduci riparte dai pulsanti della sequenza.
    range = [0, plan.duration];
    elapsed = playhead;
    render();
    updateButtons();
  });

  /* ---------- Timeline ---------- */

  function renderMarks() {
    const box = $('logo-marks');
    box.replaceChildren();
    if (!plan.duration) return;
    const marks = [...plan.milestones.map(m => ({ time: m.time, label: WEIGHT_NAMES[m.level] }))];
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
    // Le etichette dei pesi per riga seguono il testo.
    document.querySelectorAll('[data-line-label]').forEach(label => {
      label.textContent = lineInputs[Number(label.dataset.lineLabel)].value || `Riga ${Number(label.dataset.lineLabel) + 1}`;
    });
    if (!playing) render();
  }

  function setFormat() {
    const [w, h] = $('logo-format').value.split('x').map(Number);
    canvas.width = w;
    canvas.height = h;
    frameBox.style.setProperty('--ratio', (w / h).toFixed(4));
    if (!playing) render();
  }

  function setMode(isAnimated) {
    animated = isAnimated;
    $('logo-mode-animated').setAttribute('aria-pressed', String(animated));
    $('logo-mode-static').setAttribute('aria-pressed', String(!animated));
    document.querySelectorAll('[data-animated]').forEach(el => { el.hidden = !animated; });
    $('logo-transport').hidden = !animated;
    if (!animated) { stop(); paused = false; updateButtons(); }
    render();
  }

  sliders.forEach(input => input.addEventListener('input', () => { showSlider(input); rebuild(); }));
  [...lineInputs, $('logo-seed')].forEach(input => input.addEventListener('input', rebuild));
  [...targetSelects, $('logo-build-mode'), $('logo-order')].forEach(select => select.addEventListener('change', rebuild));
  weightsBox.addEventListener('change', rebuild);
  $('logo-reset-layout').addEventListener('click', () => {
    lineInputs.forEach((input, i) => { input.value = A.REFERENCE_LAYOUT.lines[i].text; });
    targetSelects.forEach((select, i) => { select.value = A.REFERENCE_LAYOUT.lines[i].target; });
    rebuild();
  });
  $('logo-background').addEventListener('change', () => {
    $('logo-background-color-field').hidden = $('logo-background').value !== 'custom';
    if (!playing) render();
  });
  ['logo-color', 'logo-background-color'].forEach(id => $(id).addEventListener('input', () => { if (!playing) render(); }));
  $('logo-format').addEventListener('change', setFormat);
  $('logo-mode-static').addEventListener('click', () => setMode(false));
  $('logo-mode-animated').addEventListener('click', () => setMode(true));

  plan = A.prepare(readParams());
  renderMarks();
  setFormat();
  // All'apertura la sequenza parte una volta, poi resta sul logo completo.
  play(0, plan.introEnd);
})();
