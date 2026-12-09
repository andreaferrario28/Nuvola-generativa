// WebM VP8 usa un secondo fotogramma in scala di grigi per conservare l'alpha.
const StudioWebM = (() => {
  function bytes(number, length) {
    const result = new Uint8Array(length);
    for (let index = length - 1; index >= 0; index--) {
      result[index] = number % 256;
      number = Math.floor(number / 256);
    }
    return result;
  }

  function element(id, ...parts) {
    const length = parts.reduce((total, part) => total + (part.size ?? part.byteLength), 0);
    let sizeBytes = 1;
    while (length >= 2 ** (7 * sizeBytes) - 1) sizeBytes++;
    const idBytes = Uint8Array.from(id.match(/../g), value => parseInt(value, 16));
    return new Blob([idBytes, bytes(length + 2 ** (7 * sizeBytes), sizeBytes), ...parts]);
  }

  const text = (id, value) => element(id, new TextEncoder().encode(value));
  const uint = (id, value) => element(id, bytes(value, Math.max(1, Math.ceil(Math.log2(value + 1) / 8))));

  function encodeVp8(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(async blob => {
        try {
          if (blob?.type !== 'image/webp') throw new Error('Codifica WebP non disponibile');
          const data = await blob.arrayBuffer();
          const view = new DataView(data);
          for (let offset = 12; offset + 8 <= data.byteLength;) {
            const type = view.getUint32(offset);
            const size = view.getUint32(offset + 4, true);
            if (type === 0x56503820 && offset + 8 + size <= data.byteLength) {
              resolve(blob.slice(offset + 8, offset + 8 + size));
              return;
            }
            offset += 8 + size + size % 2;
          }
          throw new Error('Fotogramma VP8 non disponibile');
        } catch (error) {
          reject(error);
        }
      }, 'image/webp', .94);
    });
  }

  async function createEncoder(width, height, fps, alpha) {
    if (!alpha) return { encode: async source => ({ color: await encodeVp8(source) }), close() {} };
    if (typeof VideoEncoder === 'undefined') throw new Error('WebCodecs non disponibile');
    const config = {
      codec: 'vp8', width, height, framerate: fps, hardwareAcceleration: 'prefer-software',
      bitrate: Math.max(1000000, width * height * 8)
    };
    if (!(await VideoEncoder.isConfigSupported(config)).supported) throw new Error('Codifica VP8 non disponibile');

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    const lumaSize = width * height;
    const chromaSize = Math.ceil(width / 2) * Math.ceil(height / 2);
    const mask = new Uint8Array(lumaSize + 2 * chromaSize);
    mask.fill(128, lumaSize);
    let encodedMask, failure;
    const encoder = new VideoEncoder({
      output(chunk) {
        encodedMask = new Uint8Array(chunk.byteLength);
        chunk.copyTo(encodedMask);
      },
      error(error) { failure = error; }
    });
    encoder.configure(config);

    async function encode(source, index) {
      const pixels = source.getContext('2d').getImageData(0, 0, width, height);
      for (let index = 0; index < pixels.data.length; index += 4) {
        mask[index / 4] = pixels.data[index + 3];
        pixels.data[index + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      const color = await encodeVp8(canvas);
      const frame = new VideoFrame(mask, {
        format: 'I420', codedWidth: width, codedHeight: height, timestamp: Math.round(index * 1e6 / fps),
        colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: true }
      });
      encodedMask = undefined;
      try {
        encoder.encode(frame, { keyFrame: true });
      } finally {
        frame.close();
      }
      await encoder.flush();
      if (!encodedMask) throw failure ?? new Error('Maschera alfa non disponibile');
      return { color, mask: encodedMask };
    }

    return { encode, close() { if (encoder.state !== 'closed') encoder.close(); } };
  }

  function mux(frames, width, height, fps, alpha) {
    const header = element('1A45DFA3', uint('4286', 1), uint('42F7', 1), uint('42F2', 4),
      uint('42F3', 8), text('4282', 'webm'), uint('4287', 4), uint('4285', 2));
    const duration = new DataView(new ArrayBuffer(8));
    duration.setFloat64(0, frames.length * 1000 / fps);
    const info = element('1549A966', uint('2AD7B1', 1000000), element('4489', duration),
      text('4D80', 'Generative Identity'), text('5741', 'Generative Identity'));
    const video = element('E0', uint('B0', width), uint('BA', height), ...(alpha ? [uint('53C0', 1)] : []));
    const tracks = element('1654AE6B', element('AE', uint('D7', 1), uint('73C5', 1), uint('83', 1),
      uint('9C', 0), text('86', 'V_VP8'), uint('23E383', Math.round(1e9 / fps)), video));
    const clusters = [];
    for (let start = 0; start < frames.length; start += fps) {
      const blocks = frames.slice(start, start + fps).map(({ color, mask }, offset) => {
        const timecode = bytes(Math.round(1000 * offset / fps), 2);
        const block = Uint8Array.of(0x81, ...timecode, mask ? 0 : 0x80);
        if (!mask) return element('A3', block, color);
        const addition = element('A6', uint('EE', 1), element('A5', mask));
        return element('A0', element('A1', block, color), element('75A1', addition));
      });
      clusters.push(element('1F43B675', uint('E7', Math.round(1000 * start / fps)), ...blocks));
    }
    return new Blob([header, element('18538067', info, tracks, ...clusters)], { type: 'video/webm' });
  }

  return { createEncoder, mux };
})();
