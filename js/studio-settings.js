// Palette e temporizzazione Plotter / Glitch condivise dai generatori.
const STUDIO_BACKGROUNDS = {
  paper:       { hex: '#ECEDE8', ink: '#555555', subInk: '#555555' },
  white:       { hex: '#FFFFFF', ink: '#161616', subInk: '#555550' },
  dark:        { hex: '#535353', ink: '#ECEDE8', subInk: '#ECEDE8' },
  transparent: { hex: null,      ink: '#161616', subInk: '#555550' }
};

// Palette dei parametri e campioni iniziali del generatore Testo.
const STUDIO_EFFECT_COLORS = {
  property: '#527FF8',
  jobs: '#0098BA',
  traffic: '#00516D',
  community: '#006CA6',
  soil: '#61C37B',
  brownfield: '#653D3F',
  flora: '#008F50',
  water: '#26BFC2',
  contaminatedWater: '#7A400F',
  pylons: '#E2FF18',
  pylonCenter: '#FAE035',
  houses: '#FAE035',
  bills: '#DAB000',
  emissions: '#FFA4E3',
  heat: '#FF5C40',
  noise: '#9C226F'
};

const STUDIO_ACCENTS = { interface: '#FF3019', poster: '#8416F4' };

const STUDIO_TEXT_COLORS = {
  plate: STUDIO_ACCENTS.interface,
  lowerThirdInk: '#FFFFFF',
  customBackground: '#FFFFFF'
};

const STUDIO_COLOR_PRESETS = [
  ['Valore immobiliare', STUDIO_EFFECT_COLORS.property],
  ['Posti di lavoro', STUDIO_EFFECT_COLORS.jobs],
  ['Traffico', STUDIO_EFFECT_COLORS.traffic],
  ['Falda', STUDIO_EFFECT_COLORS.water],
  ['Greenfield', STUDIO_EFFECT_COLORS.soil],
  ['Flora e fauna', STUDIO_EFFECT_COLORS.flora],
  ['Brownfield', STUDIO_EFFECT_COLORS.brownfield],
  ['Tralicci', STUDIO_EFFECT_COLORS.pylons],
  ['Pressione sulla rete', STUDIO_EFFECT_COLORS.houses],
  ['Bollette', STUDIO_EFFECT_COLORS.bills],
  ['Emissioni', STUDIO_EFFECT_COLORS.emissions],
  ['Calore', STUDIO_EFFECT_COLORS.heat],
  ['Rumore', STUDIO_EFFECT_COLORS.noise],
  ['Carta', STUDIO_BACKGROUNDS.paper.hex],
  ['Grigio scuro', STUDIO_BACKGROUNDS.dark.hex],
  ['Bianco', STUDIO_BACKGROUNDS.white.hex],
  ['Rosso interfaccia', STUDIO_ACCENTS.interface],
  ['Viola poster', STUDIO_ACCENTS.poster]
];

function createStudioColorPresets(input, label) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);
  select.append(new Option('Preset colore…', ''));
  for (const [name, hex] of STUDIO_COLOR_PRESETS) select.append(new Option(name, hex));
  select.addEventListener('change', () => {
    if (!select.value) return;
    input.value = select.value;
    select.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  return select;
}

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
