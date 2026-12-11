// Riconoscimento automatico del soggetto per il Modificatore (MediaPipe Tasks Vision).
// Libreria e modelli si scaricano solo la prima volta che si sceglie "Persone" o "Un oggetto".
//
//   await StudioSegmentation.load('person' | 'object')
//   StudioSegmentation.segment(kind, canvas, point) → Float32Array (canvas.width × canvas.height),
//     probabilità 0…1 che il pixel appartenga al soggetto. point = { x, y } normalizzati (solo 'object').
const StudioSegmentation = (() => {
  'use strict';

  const VERSION = '1.3.0';
  const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
  const MODELS = {
    // Classi: 0 sfondo, 1 capelli, 2 pelle del corpo, 3 pelle del viso, 4 vestiti, 5 accessori.
    person: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite',
    // Segmenta l'oggetto sotto il punto indicato.
    object: 'https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/latest/magic_touch.tflite'
  };

  let runtime;
  const tasks = {};
  const ready = {};

  function loadRuntime() {
    runtime ??= (async () => {
      const lib = await import(`${BASE}/vision_bundle.mjs`);
      const files = await lib.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
      return { lib, files };
    })().catch(error => { runtime = undefined; throw error; });
    return runtime;
  }

  async function create(kind, delegate) {
    const { lib, files } = await loadRuntime();
    const baseOptions = { modelAssetPath: MODELS[kind], delegate };
    return kind === 'person'
      ? lib.ImageSegmenter.createFromOptions(files, { baseOptions, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false })
      : lib.InteractiveSegmenterLegacy.createFromOptions(files, { baseOptions, outputConfidenceMasks: true, outputCategoryMask: false });
  }

  function load(kind) {
    tasks[kind] ??= (async () => {
      let task;
      try { task = await create(kind, 'GPU'); } catch { task = await create(kind, 'CPU'); }
      ready[kind] = task;
      return task;
    })().catch(error => { delete tasks[kind]; throw error; });
    return tasks[kind];
  }

  const isReady = kind => Boolean(ready[kind]);

  // Ricampiona la maschera del modello alla dimensione del canvas di lavoro.
  function resample(mask, width, height, transform) {
    const source = mask.getAsFloat32Array();
    const mw = mask.width, mh = mask.height;
    const out = new Float32Array(width * height);
    for (let y = 0; y < height; y++) {
      const sy = Math.min(mh - 1, Math.floor((y + .5) * mh / height));
      for (let x = 0; x < width; x++) {
        const sx = Math.min(mw - 1, Math.floor((x + .5) * mw / width));
        out[y * width + x] = transform(source[sy * mw + sx]);
      }
    }
    return out;
  }

  function segment(kind, canvas, point) {
    const task = ready[kind];
    if (!task) return null;
    const { width, height } = canvas;
    let result = null;
    if (kind === 'person') {
      task.segment(canvas, output => {
        const background = output.confidenceMasks && output.confidenceMasks[0];
        if (background) result = resample(background, width, height, v => 1 - v);
      });
    } else {
      if (!point) return null;
      task.segment(canvas, { keypoint: { x: point.x, y: point.y } }, output => {
        const mask = output.confidenceMasks && output.confidenceMasks[0];
        if (!mask) return;
        result = resample(mask, width, height, v => v);
        // Il canale può indicare l'oggetto o lo sfondo: vale quello che c'è sotto il clic.
        const px = Math.min(width - 1, Math.floor(point.x * width));
        const py = Math.min(height - 1, Math.floor(point.y * height));
        if (result[py * width + px] < .5) for (let i = 0; i < result.length; i++) result[i] = 1 - result[i];
      });
    }
    return result;
  }

  return { load, isReady, segment };
})();
