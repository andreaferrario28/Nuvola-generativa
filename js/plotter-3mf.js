const Plotter3MF = (() => {
  const encoder = new TextEncoder();
  const version = '02.09.02.62';
  const gcodePath = 'Metadata/plate_1.gcode';

  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }

  // Checksum MD5 richiesto da Bambu Studio per il G-code incorporato.
  const md5Constants = Int32Array.from({ length: 64 }, (_, i) =>
    Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000));
  const md5Shifts = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];

  function gcodeChecksum(bytes) {
    const buffer = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
    const view = new DataView(buffer.buffer);
    buffer.set(bytes);
    buffer[bytes.length] = 128;
    view.setUint32(buffer.length - 8, bytes.length * 8, true);
    view.setUint32(buffer.length - 4, Math.floor(bytes.length / 0x20000000), true);
    const hash = new Int32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);
    for (let offset = 0; offset < buffer.length; offset += 64) {
      let [a, b, c, d] = hash;
      for (let i = 0; i < 64; i++) {
        const round = i >> 4;
        let mix, word;
        switch (round) {
          case 0: mix = (b & c) | (~b & d); word = i; break;
          case 1: mix = (d & b) | (~d & c); word = (5 * i + 1) % 16; break;
          case 2: mix = b ^ c ^ d; word = (3 * i + 5) % 16; break;
          case 3: mix = c ^ (b | ~d); word = (7 * i) % 16; break;
        }
        const sum = (a + mix + md5Constants[i] + view.getInt32(offset + word * 4, true)) | 0;
        const shift = md5Shifts[round][i % 4];
        [a, b, c, d] = [d, (b + ((sum << shift) | (sum >>> (32 - shift)))) | 0, b, c];
      }
      hash[0] += a; hash[1] += b; hash[2] += c; hash[3] += d;
    }
    const result = new DataView(new ArrayBuffer(16));
    hash.forEach((value, i) => result.setInt32(i * 4, value, true));
    return Array.from(new Uint8Array(result.buffer), byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function zip(files) {
    const entries = [];
    const directory = [];
    let offset = 0, directorySize = 0;
    for (const [filename, bytes] of files) {
      const name = encoder.encode(filename);
      const crc = crc32(bytes);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(12, 33, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, bytes.length, true);
      local.setUint32(22, bytes.length, true);
      local.setUint16(26, name.length, true);
      entries.push(local.buffer, name, bytes);

      const central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(14, 33, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, bytes.length, true);
      central.setUint32(24, bytes.length, true);
      central.setUint16(28, name.length, true);
      central.setUint32(42, offset, true);
      directory.push(central.buffer, name);
      directorySize += central.byteLength + name.length;
      offset += local.byteLength + name.length + bytes.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.size, true);
    end.setUint16(10, files.size, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob([...entries, ...directory, end.buffer], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' });
  }

  function dryGcode(paths, down, up, speed, travelSpeed) {
    const fmt = value => value.toFixed(2);
    const xy = ({ x, y }) => `X${fmt(x)} Y${fmt(y)}`;
    const lower = `G1 Z${fmt(down)} F300`, lift = `G1 Z${fmt(up)} F300`;
    let seconds = 34;
    let previous = { x: 128, y: 128 };
    const body = ['G90', 'M104 S0', 'M140 S0', 'M107', 'M220 S100', 'M73 P0',
      '; Homing con la penna rimossa e piatto libero', 'G28', 'G1 Z30 F300'];
    for (const [index, points] of paths.entries()) {
      body.push(`G1 ${xy(points[0])} F${travelSpeed * 60}`);
      if (index === 0) body.push(lift, '; CHANGE_LAYER', `; Z_HEIGHT: ${fmt(down)}`, '; LAYER_HEIGHT: 0.20');
      body.push(lower, '; FEATURE: Travel');
      seconds += Math.hypot(previous.x - points[0].x, previous.y - points[0].y) / travelSpeed;
      const segmentCount = paths.length === 1 ? Math.min(4, points.length - 1) : 1;
      const liftAt = new Set(Array.from({ length: segmentCount }, (_, i) =>
        Math.round((i + 1) * (points.length - 1) / segmentCount)));
      for (let i = 1; i < points.length; i++) {
        body.push(`G1 ${xy(points[i])} F${speed * 60}`);
        seconds += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y) / speed;
        if (!liftAt.has(i)) continue;
        body.push(lift);
        seconds += 2 * (up - down) / 5;
        if (i < points.length - 1) {
          body.push('G4 P300', lower);
          seconds += .3;
        }
      }
      previous = points.at(-1);
    }
    body.push('G1 Z30 F300', 'M400', 'M104 S0', 'M140 S0', 'M107', 'M73 P100', '');
    seconds = Math.ceil(seconds);
    const clock = `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m ${seconds % 60}s`;
    const header = ['; HEADER_BLOCK_START', `; BambuStudio ${version}`, '; TCI A1 - Prova a vuoto senza penna',
      `; model printing time: ${clock}; total estimated time: ${clock}`, '; total layer number: 1',
      '; total filament length [mm] : 0', '; total filament volume [cm^3] : 0', '; total filament weight [g] : 0',
      '; filament_density: 1.24', '; filament_diameter: 1.75', `; max_z_height: ${fmt(up)}`,
      '; filament: 1', '; HEADER_BLOCK_END', '', '; CONFIG_BLOCK_START',
      '; printer_model = Bambu Lab A1', '; nozzle_diameter = 0.4',
      '; layer_height = 0.20', '; initial_layer_print_height = 0.20',
      `; z_hop = ${fmt(up - down)}`, '; filament_type = PLA', '; filament_diameter = 1.75', '; CONFIG_BLOCK_END', ''];
    return { gcode: header.concat(body).join('\n'), seconds };
  }

  function referenceModel(points) {
    // Il piatto contiene un riferimento XY. Il tracciato effettivo è nel G-code già affettato.
    const closed = points[0].x === points.at(-1).x && points[0].y === points.at(-1).y;
    const contour = closed ? points.slice(0, -1) : points;
    const vertices = [], faces = [];
    const triangle = (a, b, c) => faces.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
    contour.forEach(({ x, y }, i) => {
      const before = contour[i - 1] ?? (closed ? contour.at(-1) : contour[0]);
      const after = contour[i + 1] ?? (closed ? contour[0] : contour.at(-1));
      const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
      const nx = (before.y - after.y) * .3 / length, ny = (after.x - before.x) * .3 / length;
      for (const [sign, z] of [[-1, 0], [1, 0], [-1, .2], [1, .2]]) {
        vertices.push(`<vertex x="${(x + sign * nx).toFixed(5)}" y="${(y + sign * ny).toFixed(5)}" z="${z}"/>`);
      }
      if (!closed && i === contour.length - 1) return;
      const a = i * 4, b = a + 1, c = a + 2, d = a + 3;
      const e = ((i + 1) % contour.length) * 4, f = e + 1, g = e + 2, h = e + 3;
      for (const face of [[a,e,f],[a,f,b],[c,d,h],[c,h,g],[a,c,g],[a,g,e],[b,f,h],[b,h,d]]) triangle(...face);
    });
    if (!closed) {
      triangle(0, 1, 3);
      triangle(0, 3, 2);
      const a = (contour.length - 1) * 4;
      triangle(a, a + 3, a + 1);
      triangle(a, a + 2, a + 3);
    }
    return `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
  <metadata name="Application">BambuStudio-${version}</metadata>
  <metadata name="BambuStudio:3mfVersion">1</metadata>
  <metadata name="Title">TCI A1 - Prova a vuoto</metadata>
  <resources><object id="1" type="model" name="Riferimento XY - usare il job gia affettato"><mesh>
    <vertices>${vertices.join('')}</vertices>
    <triangles>${faces.join('')}</triangles>
  </mesh></object></resources>
  <build><item objectid="1" printable="1"/></build>
</model>`;
  }

  function bounds(paths) {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const points of paths) {
      for (const { x, y } of points) {
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
      }
    }
    return box;
  }

  async function thumbnail(paths, size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#F1F1F1';
    ctx.fillRect(0, 0, size, size);
    const inset = size / 32, mm = (size - 2 * inset) / 256;
    ctx.strokeStyle = '#969696';
    ctx.strokeRect(inset, inset, size - 2 * inset, size - 2 * inset);
    ctx.strokeStyle = '#FF3019';
    ctx.lineWidth = Math.max(1, size / 256);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const points of paths) {
      points.forEach(({ x, y }, i) => {
        if (i === 0) ctx.moveTo(inset + x * mm, size - inset - y * mm);
        else ctx.lineTo(inset + x * mm, size - inset - y * mm);
      });
    }
    ctx.stroke();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Miniatura 3MF non disponibile');
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function create(paths, { down, up, speed, travelSpeed }) {
    if (!paths.length || !Number.isFinite(down) || !Number.isFinite(up) || !(0 < down && down < up && up <= 30) ||
      !(speed > 0 && speed <= 60 && travelSpeed > 0 && travelSpeed <= 60) ||
      paths.some(points => points.length < 2 || points.some(({ x, y }) => !(x >= 0 && x <= 256 && y >= 0 && y <= 256)))) {
      throw new Error('Quote o tracciati 3MF non validi');
    }
    const { gcode, seconds } = dryGcode(paths, down, up, speed, travelSpeed);
    const [large, small] = await Promise.all([thumbnail(paths, 512), thumbnail(paths, 128)]);
    const files = new Map(Object.entries(PLOTTER_A1_PROFILE).map(([name, value]) => [name, encoder.encode(value)]));
    function setText(name, value) { files.set(name, encoder.encode(value)); }
    setText('3D/3dmodel.model', referenceModel(paths[0]));
    setText('Metadata/plate_1.json', JSON.stringify({
      bbox_all: bounds(paths), bbox_objects: [{ area: 0, bbox: bounds([paths[0]]), id: 1, layer_height: .2, name: 'Riferimento XY' }],
      bed_type: 'textured_plate', filament_colors: ['#FFFFFF'], filament_ids: [0],
      first_extruder: 0, first_layer_time: 0, is_seq_print: false, nozzle_diameter: .4, version: 2
    }));
    const settings = JSON.parse(PLOTTER_A1_PROFILE['Metadata/project_settings.config']);
    settings.z_hop = [(up - down).toFixed(2)];
    setText('Metadata/project_settings.config', JSON.stringify(settings));
    setText('Metadata/slice_info.config', PLOTTER_A1_PROFILE['Metadata/slice_info.config']
      .replace(/(key="prediction" value=")\d+/, (_, prefix) => prefix + seconds));
    for (const name of ['plate_1', 'plate_no_light_1', 'top_1', 'pick_1']) files.set(`Metadata/${name}.png`, large);
    files.set('Metadata/plate_1_small.png', small);
    const gcodeBytes = encoder.encode(gcode);
    files.set(gcodePath, gcodeBytes);
    setText(gcodePath + '.md5', gcodeChecksum(gcodeBytes));
    return zip(files);
  }

  return { create };
})();
