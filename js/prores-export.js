// MOV Apple ProRes 4444 (con o senza alpha) scritto direttamente nel browser.
//
// È il formato "master" che esce da After Effects: qualità molto alta, 10 bit, colore 4:4:4
// (niente sbavature sul rosso) e canale alpha a 16 bit. Si apre in QuickTime Player,
// Final Cut, Premiere, After Effects, DaVinci. I MOV con fotogrammi PNG o Animation invece
// le versioni recenti di macOS non li decodificano più.
//
//   const enc = ProResEncoder.create(width, height, { alpha: true });
//   frames.push(enc.encode(rgba));            // rgba: pixel RGBA non premoltiplicati (getImageData)
//   const blob = ProResEncoder.movie(frames, width, height, fps, { alpha: true });
const ProResEncoder = (() => {
  'use strict';

  /* ---------- Scrittura di bit ---------- */

  class BitWriter {
    constructor(size = 1 << 16) { this.buf = new Uint8Array(size); this.pos = 0; this.acc = 0; this.n = 0; }
    reset() { this.pos = 0; this.acc = 0; this.n = 0; }
    grow() { const b = new Uint8Array(this.buf.length * 2); b.set(this.buf); this.buf = b; }
    // Scrive i `count` bit meno significativi di value (count anche > 32 per sequenze di zeri).
    put(count, value) {
      if (count > 24) {                              // raro: lunghe sequenze di zeri
        const high = count - 24;
        this.put(high, high >= 32 ? 0 : Math.floor(value / 16777216));
        count = 24;
        value &= 0xffffff;
      }
      if (this.pos + 4 >= this.buf.length) this.grow();
      let acc = (this.acc << count) | (value & ((1 << count) - 1));
      let n = this.n + count;
      while (n >= 8) {
        n -= 8;
        this.buf[this.pos++] = (acc >>> n) & 255;
      }
      this.acc = acc & ((1 << n) - 1);
      this.n = n;
    }
    // Completa l'ultimo byte con zeri; restituisce la lunghezza in byte.
    flush() {
      if (this.n > 0) this.put(8 - this.n, 0);
      return this.pos;
    }
  }

  const log2 = v => 31 - Math.clz32(v);

  // Codici Rice / exp-Golomb adattivi di ProRes.
  function codeword(bw, codebook, val) {
    const switchBits = (codebook & 3) + 1;
    const riceOrder = codebook >> 5;
    const expOrder = (codebook >> 2) & 7;
    const switchVal = switchBits << riceOrder;
    if (val >= switchVal) {
      val -= switchVal - (1 << expOrder);
      const exponent = log2(val);
      bw.put(exponent - expOrder + switchBits, 0);
      bw.put(exponent + 1, val);
    } else {
      const exponent = val >> riceOrder;
      if (exponent) bw.put(exponent, 0);
      bw.put(1, 1);
      if (riceOrder) bw.put(riceOrder, val & ((1 << riceOrder) - 1));
    }
  }

  const FIRST_DC_CB = 0xB8;
  const DC_CB = [0x04, 0x28, 0x4D, 0x70];
  const RUN_TO_CB = [0x06, 0x06, 0x05, 0x05, 0x04, 0x29, 0x29, 0x29, 0x29, 0x28, 0x28, 0x28, 0x28, 0x28, 0x28, 0x4C];
  const LEV_TO_CB = [0x04, 0x0A, 0x05, 0x06, 0x04, 0x28, 0x28, 0x28, 0x28, 0x4C];
  const SCAN = [
    0, 1, 8, 9, 2, 3, 10, 11,
    16, 17, 24, 25, 18, 19, 26, 27,
    4, 5, 12, 20, 13, 6, 7, 14,
    21, 28, 29, 22, 15, 23, 30, 31,
    32, 33, 40, 48, 41, 34, 35, 42,
    49, 56, 57, 50, 43, 36, 37, 44,
    51, 58, 59, 52, 45, 38, 39, 46,
    53, 60, 61, 54, 47, 55, 62, 63
  ];
  const makeCode = x => x >= 0 ? x * 2 : -x * 2 - 1;

  function encodeDCs(bw, q, blocks) {
    let prev = q[0];
    codeword(bw, FIRST_DC_CB, makeCode(prev));
    let sign = 0, cb = 3;
    for (let b = 1; b < blocks; b++) {
      const dc = q[b * 64];
      let delta = dc - prev;
      const newSign = delta < 0 ? -1 : 0;
      delta = (delta ^ sign) - sign;
      const code = makeCode(delta);
      codeword(bw, DC_CB[cb], code);
      cb = Math.min((code + (code & 1)) >> 1, 3);
      sign = newSign;
      prev = dc;
    }
  }

  function encodeACs(bw, q, blocks) {
    let runCb = RUN_TO_CB[4], levCb = LEV_TO_CB[2], run = 0;
    for (let i = 1; i < 64; i++) {
      const pos = SCAN[i];
      for (let b = 0; b < blocks; b++) {
        const level = q[b * 64 + pos];
        if (level) {
          const abs = level < 0 ? -level : level;
          codeword(bw, runCb, run);
          codeword(bw, levCb, abs - 1);
          bw.put(1, level < 0 ? 1 : 0);
          runCb = RUN_TO_CB[run > 15 ? 15 : run];
          levCb = LEV_TO_CB[abs > 9 ? 9 : abs];
          run = 0;
        } else {
          run++;
        }
      }
    }
  }

  // Alpha a 16 bit: differenze e ripetizioni, riga per riga sulla fetta.
  function alphaDiff(bw, cur, prev) {
    let diff = (cur - prev) & 0xffff;
    if (diff >= 0x10000 - 64) diff -= 0x10000;
    if (diff < -64 || diff > 64 || !diff) {
      bw.put(1, 1);
      bw.put(16, diff & 0xffff);
    } else {
      bw.put(1, 0);
      bw.put(6, (diff < 0 ? -diff : diff) - 1);
      bw.put(1, diff < 0 ? 1 : 0);
    }
  }

  function alphaRun(bw, run) {
    if (run) {
      bw.put(1, 0);
      if (run < 16) bw.put(4, run);
      else bw.put(15, run);
    } else {
      bw.put(1, 1);
    }
  }

  function encodeAlpha(bw, values) {
    let prev = 0xffff, run = 0;
    let cur = values[0];
    alphaDiff(bw, cur, prev);
    prev = cur;
    for (let i = 1; i < values.length; i++) {
      cur = values[i];
      if (cur !== prev) {
        alphaRun(bw, run);
        alphaDiff(bw, cur, prev);
        prev = cur;
        run = 0;
      } else {
        run++;
      }
    }
    // Chiusura: se l'ultimo valore è una differenza, il decoder di Apple legge comunque
    // un bit "fine" e una ripetizione (4 + 11 bit): 16 bit a zero = ripetizione nulla.
    if (run) alphaRun(bw, run);
    else bw.put(16, 0);
  }

  /* ---------- DCT 8×8 ---------- */

  // Coefficienti nella scala del decoder ProRes: 4 × DCT ortonormale di (valore 10 bit − 512).
  const COS = new Float64Array(64);
  for (let u = 0; u < 8; u++) {
    for (let x = 0; x < 8; x++) {
      COS[u * 8 + x] = (u ? 1 : Math.SQRT1_2) / 2 * Math.cos((2 * x + 1) * u * Math.PI / 16);
    }
  }
  const tmp = new Float64Array(64);
  function fdct(src, out) {
    for (let y = 0; y < 8; y++) {
      for (let u = 0; u < 8; u++) {
        let s = 0;
        for (let x = 0; x < 8; x++) s += COS[u * 8 + x] * src[y * 8 + x];
        tmp[y * 8 + u] = s;
      }
    }
    for (let u = 0; u < 8; u++) {
      for (let v = 0; v < 8; v++) {
        let s = 0;
        for (let y = 0; y < 8; y++) s += COS[v * 8 + y] * tmp[y * 8 + u];
        out[v * 8 + u] = 4 * s;
      }
    }
  }

  /* ---------- Fotogramma ---------- */

  const MID = 512;
  const KY = 876 / 255, KB = 896 / 255 / 1.8556, KR = 896 / 255 / 1.5748;

  // qscale: 1 = quantizzazione più fine; 2 (predefinito) resta entro 1–2 livelli su 255.
  // matte: colore dato ai pixel del tutto trasparenti. Di norma nessuno (nero vuoto): Premiere
  // tratta l'alpha come premoltiplicata e mostrerebbe il colore sotto i pixel trasparenti.
  function create(width, height, { alpha = false, qscale = 2, matte = null } = {}) {
    const mbW = (width + 15) >> 4, mbH = (height + 15) >> 4;
    const pw = mbW * 16, ph = mbH * 16;
    const planes = [new Float32Array(pw * ph), new Float32Array(pw * ph), new Float32Array(pw * ph)];
    const alphaPlane = alpha ? new Uint16Array(pw * ph) : null;

    // Fette: 8 macroblocchi, il resto di riga in 4, 2, 1.
    const sliceRow = [];
    for (let x = 0, n = 8; x < mbW;) {
      while (mbW - x < n) n >>= 1;
      sliceRow.push([x, n]);
      x += n;
    }
    const sliceCount = sliceRow.length * mbH;

    const block = new Float64Array(64), coef = new Float64Array(64);
    const coeffs = new Int32Array(64 * 32);
    const bw = new BitWriter();
    const alphaRows = new Uint16Array(16 * 16 * 8);

    // Da RGBA 8 bit a Y'CbCr 4:4:4 10 bit (BT.709, gamma video), con bordi replicati.
    function load(rgba) {
      const [Y, Cb, Cr] = planes;
      for (let y = 0; y < ph; y++) {
        const sy = y < height ? y : height - 1;
        for (let x = 0; x < pw; x++) {
          const sx = x < width ? x : width - 1;
          const i = (sy * width + sx) * 4;
          let r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
          if (alpha && rgba[i + 3] === 0) {         // trasparente: vuoto, rgba(0,0,0,0)
            if (matte) { r = matte[0]; g = matte[1]; b = matte[2]; } else r = g = b = 0;
          }
          const luma = .2126 * r + .7152 * g + .0722 * b;   // 0…255
          const o = y * pw + x;
          Y[o] = 64 + KY * luma;
          Cb[o] = 512 + KB * (b - luma);
          Cr[o] = 512 + KR * (r - luma);
          if (alphaPlane) alphaPlane[o] = rgba[i + 3] * 257;
        }
      }
    }

    // Coefficienti quantizzati dei blocchi di una fetta. Ordine dei blocchi nel macroblocco:
    // luma per righe (alto-sx, alto-dx, basso-sx, basso-dx), crominanza 4:4:4 per colonne.
    function sliceCoeffs(plane, mbx, mby, count, chroma, step) {
      let b = 0;
      for (let m = 0; m < count; m++) {
        const x0 = (mbx + m) * 16, y0 = mby * 16;
        for (let k = 0; k < 4; k++) {
          const bx = x0 + (chroma ? (k >> 1) : (k & 1)) * 8;
          const by = y0 + (chroma ? (k & 1) : (k >> 1)) * 8;
          let flat = true;
          const first = plane[by * pw + bx];
          for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
              const v = plane[(by + y) * pw + bx + x];
              block[y * 8 + x] = v - MID;
              if (v !== first) flat = false;
            }
          }
          const base = b * 64;
          if (flat) {
            coeffs.fill(0, base, base + 64);
            coeffs[base] = Math.round(32 * (first - MID) / step);
          } else {
            fdct(block, coef);
            for (let i = 0; i < 64; i++) coeffs[base + i] = Math.round(coef[i] / step);
          }
          b++;
        }
      }
      return b;
    }

    function planeBytes(plane, mbx, mby, count, chroma, step) {
      bw.reset();
      const blocks = sliceCoeffs(plane, mbx, mby, count, chroma, step);
      encodeDCs(bw, coeffs, blocks);
      encodeACs(bw, coeffs, blocks);
      const size = bw.flush();
      return bw.buf.slice(0, size);
    }

    function alphaBytes(mbx, mby, count) {
      const w = count * 16;
      const values = alphaRows.subarray(0, w * 16);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < w; x++) values[y * w + x] = alphaPlane[(mby * 16 + y) * pw + mbx * 16 + x];
      }
      bw.reset();
      encodeAlpha(bw, values);
      const size = bw.flush();
      return bw.buf.slice(0, size);
    }

    function encodeSlice(mbx, mby, count) {
      for (let q = qscale; ; q *= 2) {
        const step = 4 * q;                          // matrice di quantizzazione: tutti 4
        const parts = [
          planeBytes(planes[0], mbx, mby, count, false, step),
          planeBytes(planes[1], mbx, mby, count, true, step),
          planeBytes(planes[2], mbx, mby, count, true, step)
        ];
        if (alphaPlane) parts.push(alphaBytes(mbx, mby, count));
        const head = alphaPlane ? 8 : 6;
        const size = head + parts.reduce((t, p) => t + p.length, 0);
        if (size > 0xffff && q < 128) continue;     // fetta troppo grande: quantizzazione più grossa
        const out = new Uint8Array(size);
        out[0] = head << 3;
        out[1] = q;
        out[2] = parts[0].length >> 8; out[3] = parts[0].length & 255;
        out[4] = parts[1].length >> 8; out[5] = parts[1].length & 255;
        if (alphaPlane) { out[6] = parts[2].length >> 8; out[7] = parts[2].length & 255; }
        let o = head;
        for (const p of parts) { out.set(p, o); o += p.length; }
        return out;
      }
    }

    function encode(rgba) {
      load(rgba);
      const slices = [];
      for (let mby = 0; mby < mbH; mby++) {
        for (const [mbx, count] of sliceRow) slices.push(encodeSlice(mbx, mby, count));
      }
      const dataSize = slices.reduce((t, s) => t + s.length, 0);
      const pictureSize = 8 + 2 * sliceCount + dataSize;
      const frameHeader = 20;
      const total = 8 + frameHeader + pictureSize;
      const out = new Uint8Array(total);
      const dv = new DataView(out.buffer);
      dv.setUint32(0, total);
      out.set([0x69, 0x63, 0x70, 0x66], 4);         // 'icpf'
      let o = 8;
      dv.setUint16(o, frameHeader);
      dv.setUint16(o + 2, 1);                        // versione del bitstream (1: 4:4:4 e alpha)
      out.set([0x61, 0x70, 0x6c, 0x30], o + 4);     // fornitore 'apl0'
      dv.setUint16(o + 8, width);
      dv.setUint16(o + 10, height);
      out[o + 12] = 3 << 6;                          // 4:4:4, progressivo
      out[o + 14] = 1; out[o + 15] = 1; out[o + 16] = 1; // BT.709
      out[o + 17] = alphaPlane ? 2 : 0;              // alpha a 16 bit
      out[o + 19] = 0;                               // matrici di quantizzazione predefinite (tutti 4)
      o += frameHeader;
      out[o] = 8 << 3;                               // intestazione dell'immagine: 8 byte
      dv.setUint32(o + 1, pictureSize);
      dv.setUint16(o + 5, sliceCount);
      out[o + 7] = 3 << 4;                           // fette larghe 8 macroblocchi
      o += 8;
      for (const s of slices) { dv.setUint16(o, s.length); o += 2; }
      for (const s of slices) { out.set(s, o); o += s.length; }
      return out;
    }

    return { encode };
  }

  /* ---------- Contenitore QuickTime ---------- */

  const ascii = value => Uint8Array.from(value, char => char.charCodeAt(0));
  const zeros = length => new Uint8Array(length);
  const u16 = value => Uint8Array.of(value >>> 8, value);
  const u32 = value => Uint8Array.of(value >>> 24, value >>> 16, value >>> 8, value);
  const concat = (...parts) => {
    const bytes = zeros(parts.reduce((total, part) => total + part.length, 0));
    let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
    return bytes;
  };
  const header = (type, size) => concat(u32(size + 8), ascii(type));
  const atom = (type, ...parts) => concat(header(type, parts.reduce((total, part) => total + part.length, 0)), ...parts);
  const full = (type, flags, ...parts) => atom(type, u32(flags), ...parts);
  const matrix = concat(u32(65536), zeros(12), u32(65536), zeros(12), u32(0x40000000));

  function movie(frames, width, height, fps, { alpha = false } = {}) {
    const duration = frames.length;
    const dataSize = frames.reduce((total, frame) => total + frame.length, 0);
    if (!duration || dataSize > 0xffffffff - 32) throw new Error('Dimensione MOV non supportata');
    const name = 'Apple ProRes 4444';
    const entry = atom('ap4h', zeros(6), u16(1), zeros(4), ascii('appl'), u32(0), u32(1024),
      u16(width), u16(height), u32(72 * 65536), u32(72 * 65536), u32(0), u16(1),
      Uint8Array.of(name.length), ascii(name), zeros(31 - name.length), u16(alpha ? 32 : 24), u16(0xffff),
      atom('colr', ascii('nclc'), u16(1), u16(1), u16(1)),
      atom('fiel', Uint8Array.of(1, 0)),
      atom('pasp', u32(1), u32(1)));
    const fileType = atom('ftyp', ascii('qt  '), u32(0x20050300), ascii('qt  '));
    const table = atom('stbl',
      full('stsd', 0, u32(1), entry),
      full('stts', 0, u32(1), u32(duration), u32(1)),
      full('stsc', 0, u32(1), u32(1), u32(duration), u32(1)),
      full('stsz', 0, u32(0), u32(duration), ...frames.map(f => u32(f.length))),
      full('stco', 0, u32(1), u32(fileType.length + 8)));
    const media = atom('mdia',
      full('mdhd', 0, zeros(8), u32(fps), u32(duration), zeros(4)),
      full('hdlr', 0, ascii('mhlr'), ascii('vide'), zeros(12), Uint8Array.of(5), ascii('Video')),
      atom('minf', full('vmhd', 1, zeros(8)), atom('dinf', full('dref', 0, u32(1), full('url ', 1))), table));
    const moov = atom('moov',
      full('mvhd', 0, zeros(8), u32(fps), u32(duration), u32(65536), u16(256), zeros(10), matrix, zeros(24), u32(2)),
      atom('trak',
        full('tkhd', 3, zeros(8), u32(1), u32(0), u32(duration), zeros(16), matrix, u32(width * 65536), u32(height * 65536)),
        media));
    return new Blob([fileType, header('mdat', dataSize), ...frames, moov], { type: 'video/quicktime' });
  }

  return { create, movie };
})();
