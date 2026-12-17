// MP4 H.264 ad alta qualità, fotogramma per fotogramma (WebCodecs).
//
// A differenza della registrazione in tempo reale (MediaRecorder), ogni fotogramma viene
// disegnato all'istante esatto e codificato senza fretta: nessun fotogramma perso, fps e
// bitrate scelti da noi. Il file MP4 è scritto qui (una traccia video, un solo chunk).
//
//   encodeH264Mp4({ width, height, fps, frames, draw, onProgress }) → Promise<Blob>
//     draw(index) deve disegnare il fotogramma `index` e restituire (anche con una Promise) il canvas 2D da codificare.
//   canEncodeH264Mp4() → true se il browser ha WebCodecs.
const { encodeH264Mp4, canEncodeH264Mp4 } = (() => {
  'use strict';

  const ascii = value => Uint8Array.from(value, char => char.charCodeAt(0));
  const zeros = length => new Uint8Array(length);
  const u16 = value => Uint8Array.of(value >>> 8, value);
  const u32 = value => Uint8Array.of(value >>> 24, value >>> 16, value >>> 8, value);
  const concat = (...parts) => {
    const bytes = zeros(parts.reduce((total, part) => total + part.length, 0));
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.length;
    }
    return bytes;
  };
  const header = (type, size) => concat(u32(size + 8), ascii(type));
  const box = (type, ...parts) => concat(header(type, parts.reduce((total, part) => total + part.length, 0)), ...parts);
  const full = (type, version, flags, ...parts) => box(type, u32((version << 24) | flags), ...parts);
  const matrix = concat(u32(65536), zeros(12), u32(65536), zeros(12), u32(0x40000000));

  // Livelli H.264: macroblocchi al secondo, macroblocchi per fotogramma, bitrate massimo High (kbit/s).
  const LEVELS = [
    [0x28, 245760, 8192, 25000],
    [0x2A, 522240, 8704, 62500],
    [0x32, 589824, 22080, 168750],
    [0x33, 983040, 36864, 300000],
    [0x34, 2073600, 36864, 300000]
  ];

  // Prima qualità costante (quantizzatore fisso, QP basso: quasi senza perdita), poi
  // bitrate molto alto (~0,8 bit per pixel, entro il massimo del livello).
  const QP = 12;
  function configs(width, height, fps) {
    const blocks = Math.ceil(width / 16) * Math.ceil(height / 16);
    const fitting = LEVELS.filter(([, rate, size]) => blocks <= size && blocks * fps <= rate);
    const out = [];
    for (const mode of ['quantizer', 'variable']) {
      for (const [level, , , maxRate] of fitting) {
        const bitrate = Math.round(Math.min(maxRate * 1000 * .8, width * height * fps * .8));
        for (const profile of ['64', '4d']) {        // High, poi Main
          const config = {
            codec: `avc1.${profile}00${level.toString(16).padStart(2, '0')}`,
            width, height, framerate: fps,
            bitrateMode: mode,
            latencyMode: 'quality',
            avc: { format: 'avc' }
          };
          if (mode === 'variable') config.bitrate = bitrate;
          out.push(config);
        }
      }
    }
    return out;
  }

  // Da RGB a Y'CbCr 4:2:0 limitato BT.709 (lo stesso di After Effects / Premiere per l'HD),
  // con la crominanza mediata su 2×2. Il profilo colore viene dichiarato nel file.
  const BT709 = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
  const SRGB = { ...BT709, transfer: 'iec61966-2-1', fullRange: true };
  function toI420(rgba, width, height, out, fullRange) {
    const cw = width >> 1, ch = height >> 1;
    const Y = out.subarray(0, width * height);
    const U = out.subarray(width * height, width * height + cw * ch);
    const V = out.subarray(width * height + cw * ch);
    const ky = fullRange ? 1 : 219 / 255;
    const offsetY = fullRange ? 0 : 16;
    const chroma = fullRange ? 1 : 224 / 255;
    const kb = chroma / 1.8556, kr = chroma / 1.5748;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        let sb = 0, sr = 0;
        for (let k = 0; k < 4; k++) {
          const px = x + (k & 1), py = y + (k >> 1);
          const i = (py * width + px) * 4;
          const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
          const luma = .2126 * r + .7152 * g + .0722 * b;
          Y[py * width + px] = Math.round(offsetY + ky * luma);
          sb += b - luma;
          sr += r - luma;
        }
        const c = (y >> 1) * cw + (x >> 1);
        U[c] = Math.min(255, Math.round(128 + kb * sb / 4));
        V[c] = Math.min(255, Math.round(128 + kr * sr / 4));
      }
    }
  }

  function mux({ width, height, fps, samples, description, srgb }) {
    const count = samples.length;
    const duration = count;                          // scala dei tempi = fps, un'unità per fotogramma
    const dataSize = samples.reduce((total, s) => total + s.data.length, 0);
    const fileType = box('ftyp', ascii('isom'), u32(512), ascii('isom'), ascii('iso2'), ascii('avc1'), ascii('mp41'));
    const sampleEntry = box('avc1',
      zeros(6), u16(1),                              // riservati, indice dei dati
      zeros(16), u16(width), u16(height),
      u32(0x00480000), u32(0x00480000), zeros(4), u16(1),
      zeros(32), u16(0x18), u16(0xffff),
      box('avcC', description),
      box('colr', ascii('nclx'), u16(1), u16(srgb ? 13 : 1), u16(1), Uint8Array.of(srgb ? 0x80 : 0)),
      box('pasp', u32(1), u32(1)));
    const keys = samples.map((s, i) => s.key ? i + 1 : 0).filter(Boolean);
    const table = box('stbl',
      full('stsd', 0, 0, u32(1), sampleEntry),
      full('stts', 0, 0, u32(1), u32(count), u32(1)),
      full('stss', 0, 0, u32(keys.length), ...keys.map(u32)),
      full('stsc', 0, 0, u32(1), u32(1), u32(count), u32(1)),
      full('stsz', 0, 0, u32(0), u32(count), ...samples.map(s => u32(s.data.length))),
      full('stco', 0, 0, u32(1), u32(fileType.length + 8)));
    const media = box('mdia',
      full('mdhd', 0, 0, zeros(8), u32(fps), u32(duration), u16(0x55c4), u16(0)),
      full('hdlr', 0, 0, u32(0), ascii('vide'), zeros(12), ascii('VideoHandler'), zeros(1)),
      box('minf',
        full('vmhd', 0, 1, zeros(8)),
        box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        table));
    const movie = box('moov',
      full('mvhd', 0, 0, zeros(8), u32(fps), u32(duration), u32(0x00010000), u16(0x0100), zeros(10), matrix, zeros(24), u32(2)),
      box('trak',
        full('tkhd', 0, 3, zeros(8), u32(1), u32(0), u32(duration), zeros(8), zeros(8), matrix, u32(width * 65536), u32(height * 65536)),
        media));
    if (dataSize > 0xffffffff - 16) throw new Error('Video troppo grande');
    return new Blob([fileType, header('mdat', dataSize), ...samples.map(s => s.data), movie], { type: 'video/mp4' });
  }

  const pause = () => new Promise(resolve => setTimeout(resolve, 0));

  async function encodeH264Mp4({ width, height, fps, frames, draw, onProgress, srgb = false }) {
    let config = null;
    for (const candidate of configs(width, height, fps)) {
      try {
        const { supported } = await VideoEncoder.isConfigSupported(candidate);
        if (supported) { config = candidate; break; }
      } catch { /* configurazione non valida: si prova la successiva */ }
    }
    if (!config) throw new Error('H.264 non disponibile per questo formato');

    const samples = [];
    let description = null, failure = null;
    const encoder = new VideoEncoder({
      output(chunk, meta) {
        const d = meta && meta.decoderConfig && meta.decoderConfig.description;
        if (d) description = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d);
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        samples.push({ data, key: chunk.type === 'key' });   // in ordine di decodifica
      },
      error(e) { failure = e; }
    });
    encoder.configure(config);

    const step = 1e6 / fps;                          // microsecondi
    const yuv = new Uint8Array(width * height * 3 / 2);
    const options = i => config.bitrateMode === 'quantizer'
      ? { keyFrame: i % fps === 0, avc: { quantizer: QP } }
      : { keyFrame: i % fps === 0 };
    try {
      for (let i = 0; i < frames; i++) {
        if (failure) throw failure;
        const source = await draw(i);              // draw può anche essere asincrona
        const { data } = source.getContext('2d').getImageData(0, 0, width, height);
        toI420(data, width, height, yuv, srgb);
        const frame = new VideoFrame(yuv, {
          format: 'I420', codedWidth: width, codedHeight: height,
          timestamp: Math.round(i * step), duration: Math.round(step), colorSpace: srgb ? SRGB : BT709
        });
        encoder.encode(frame, options(i));
        frame.close();
        if (onProgress) onProgress(i + 1, frames);
        while (encoder.encodeQueueSize > 6) await pause();
        if (i % 4 === 0) await pause();              // lascia aggiornare l'interfaccia
      }
      await encoder.flush();
      if (failure) throw failure;
    } finally {
      if (encoder.state !== 'closed') encoder.close();
    }
    if (!description) throw new Error('Configurazione H.264 mancante');
    return {
      blob: mux({ width, height, fps, samples, description, srgb }),
      quality: config.bitrateMode === 'quantizer' ? `qualità costante (QP ${QP})` : `${Math.round(config.bitrate / 1e6)} Mbit/s`
    };
  }

  const canEncodeH264Mp4 = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

  return { encodeH264Mp4, canEncodeH264Mp4 };
})();
