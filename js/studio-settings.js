// Palette e temporizzazione Plotter / Glitch condivise dai generatori.
const STUDIO_BACKGROUNDS = {
  paper:       { hex: '#EDEEE9', ink: '#555555', subInk: '#555555' },
  white:       { hex: '#FFFFFF', ink: '#161616', subInk: '#555550' },
  dark:        { hex: '#555555', ink: '#EDEEE9', subInk: '#EDEEE9' },
  transparent: { hex: null,      ink: '#161616', subInk: '#555550' }
};

// Palette dei parametri e campioni iniziali del generatore Testo.
const STUDIO_EFFECT_COLORS = {
  property: ['#9ECFF5', '#739CD1', '#4D6694', '#333D57'],
  jobs: '#00A6FF',
  community: '#006CA6',
  soil: '#369E52',
  brownfield: '#75421F',
  flora: '#138A52',
  water: '#1AC2CC',
  contaminatedWater: '#7A400F',
  pylons: '#FFD914',
  pylonArms: '#FFB300',
  pylonCenter: '#D8F20C',
  houses: '#FFD914',
  emissions: '#FF9EDF',
  heat: '#FF5A36',
  noise: '#982268'
};

const STUDIO_TEXT_COLORS = {
  plate: '#FF3319',
  customBackground: '#FFFFFF'
};

function readStudioNumber(input, fallback) {
  const value = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : fallback;
  const min = input.min === '' ? -Infinity : Number(input.min);
  const max = input.max === '' ? Infinity : Number(input.max);
  const bounded = Math.min(max, Math.max(min, value));
  return input.step === '1' ? Math.round(bounded) : bounded;
}

function readStudioSize(width, height, fallback) {
  return {
    width: readStudioNumber(width, fallback.width),
    height: readStudioNumber(height, fallback.height)
  };
}

function getStudioGridMetrics(width, height, { columns, rows, gap, margin }) {
  const unit = Math.min(width, height) / 100;
  const inset = margin * unit, gutter = gap * unit;
  return {
    inset, gutter,
    cellWidth: (width - 2 * inset - (columns - 1) * gutter) / columns,
    cellHeight: (height - 2 * inset - (rows - 1) * gutter) / rows
  };
}

function renderStudioGrid(element, width, height, grid) {
  const { visible, columns, rows } = grid;
  element.hidden = !visible;
  if (!visible) return;
  const { inset, gutter } = getStudioGridMetrics(width, height, grid);
  element.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
  element.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
  element.style.columnGap = `${gutter / (width - 2 * inset) * 100}%`;
  element.style.rowGap = `${gutter / (height - 2 * inset) * 100}%`;
  element.style.inset = `${inset / height * 100}% ${inset / width * 100}%`;
  if (element.childElementCount !== columns * rows) {
    element.replaceChildren(...Array.from({ length: columns * rows }, () => document.createElement('span')));
  }
}

function plotterGlitchProgress(progress, delay) {
  const noise = Math.sin(delay * 12.9898 + 78.233) * 43758.5453;
  const windowSize = 0.07 + (noise - Math.floor(noise)) * 0.17;
  return Math.max(0, Math.min(1, (progress * (1 + windowSize) - delay) / windowSize));
}

function getVideoRecordingType(format) {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const types = format === 'mp4'
    ? ['video/mp4;codecs=avc1', 'video/mp4']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return types.find(type => MediaRecorder.isTypeSupported(type));
}
