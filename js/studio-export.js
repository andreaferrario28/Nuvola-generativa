// Esportazioni condivise da Infografiche e Modificatore.
//
//   saveStudioBlob(blob, name)
//   exportStudioMp4({ width, height, fps, frames, draw, onProgress })      → messaggio
//   exportStudioProRes({ width, height, fps, frames, draw, alpha, onProgress }) → messaggio
//
// draw(index) disegna il fotogramma `index` e restituisce (anche con una Promise) un canvas 2D
// grande width × height. Per il MOV con trasparenza il canvas deve essere pulito con clearRect.
function saveStudioBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function exportStudioMp4({ width, height, fps, frames, draw, onProgress, name, srgb }) {
  if (!canEncodeH264Mp4()) throw new Error('WebCodecs non disponibile: usa Chrome, Edge o Safari recenti.');
  const { blob, quality } = await encodeH264Mp4({ width, height, fps, frames, draw, onProgress, srgb });
  saveStudioBlob(blob, name);
  return `MP4 esportato · ${width} × ${height}, ${fps} fps, H.264 ${quality}.`;
}

async function exportStudioProRes({ width, height, fps, frames, draw, alpha, onProgress, name }) {
  const encoder = ProResEncoder.create(width, height, { alpha });
  const encoded = [];
  for (let i = 0; i < frames; i++) {
    const canvas = await draw(i);
    encoded.push(encoder.encode(canvas.getContext('2d').getImageData(0, 0, width, height).data));
    if (onProgress) onProgress(i + 1, frames);
    if (i % 2 === 0) await new Promise(resolve => setTimeout(resolve, 0));   // lascia aggiornare la pagina
  }
  saveStudioBlob(ProResEncoder.movie(encoded, width, height, fps, { alpha }), name);
  return `MOV ProRes 4444${alpha ? ' con trasparenza' : ''} esportato · ${width} × ${height}, ${fps} fps.`;
}

function studioEncodeCanvasPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG non disponibile')), 'image/png');
  });
}
