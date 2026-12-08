// Lectura de la foto del frasco en el propio móvil (sin enviar la foto a ningún servicio):
//  1) código de barras (BarcodeDetector del navegador o zxing-wasm servido desde esta web)
//  2) texto de la etiqueta con Tesseract en varios modos (automático, bloque, texto disperso)
//     y con la foto girada 90º a cada lado (muchas cajas llevan el texto en vertical)
//  3) de todo ese texto se sacan varias consultas candidatas para el buscador aproximado

const STOP = new Set(('n eau de toilette parfum perfume cologne vaporizador vaporisateur spray naturel natural ml fl oz for men women homme ' +
  'femme pour the and edt edp paris made in').split(' '));

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error('No se ha podido cargar ' + src)); };
    document.head.append(script);
  });
}

let zxingReady;
function loadZxing() {
  if (!zxingReady) {
    zxingReady = (async () => {
      if (!window.ZXingWASM) await loadScript('/vendor/zxing/zxing-reader.js');
      const z = window.ZXingWASM;
      z.prepareZXingModule({ overrides: { locateFile: (path, prefix) => path.endsWith('.wasm') ? '/vendor/zxing/' + path : prefix + path } });
      return z;
    })().catch(error => { zxingReady = undefined; throw error; });
  }
  return zxingReady;
}

function validEan(code) {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop();
  let sum = 0;
  digits.reverse().forEach((d, i) => { sum += d * (i % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10 === check;
}

export async function readBarcodes(source) {
  const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  const found = new Set();
  if ('BarcodeDetector' in window) {
    try {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      const detector = new window.BarcodeDetector({ formats: formats.filter(f => supported.includes(f)) });
      for (const r of await detector.detect(source)) if (validEan(r.rawValue)) found.add(r.rawValue);
    } catch { /* seguimos con zxing */ }
  }
  if (!found.size) {
    try {
      const z = await loadZxing();
      let blob = source;
      if (!(source instanceof Blob)) { // ImageBitmap o canvas: se pasa por un canvas para obtener una imagen PNG
        let canvas = source;
        if (typeof source.toBlob !== 'function') {
          canvas = document.createElement('canvas');
          canvas.width = source.width; canvas.height = source.height;
          canvas.getContext('2d').drawImage(source, 0, 0);
        }
        blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
      }
      const results = await z.readBarcodes(blob, { formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'], tryHarder: true });
      for (const r of results) if (validEan(r.text)) found.add(r.text);
    } catch { /* sin código de barras */ }
  }
  return [...found];
}

function rotateCanvas(source, degrees) {
  const w = source.width, h = source.height;
  const canvas = document.createElement('canvas');
  const swap = degrees % 180 !== 0;
  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(degrees * Math.PI / 180);
  ctx.drawImage(source, -w / 2, -h / 2);
  return canvas;
}

async function toCanvas(dataUrl) {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas;
}

const cleanWord = w => w.replace(/[^A-Za-zÀ-ÿ0-9]/g, '');
const letters = w => (w.match(/[A-Za-zÀ-ÿ]/g) || []).length;

// Palabras legibles de un texto OCR (quita símbolos sueltos y palabras de 1-2 letras).
export function wordsFromText(text) {
  return String(text || '').replace(/[nN][º°]\s*(?=\d)/g, 'no.').split(/\s+/).map(cleanWord).map(w => /^no\.\d+$/i.test(w) ? w.slice(3) : w)
    .filter(w => letters(w) >= 3 || /^\d{1,4}$/.test(w) || (/\d/.test(w) && w.length >= 2 && letters(w) >= 1));
}

// Palabras que parecen ruido del OCR: sin vocales, letras repetidas raras...
function plausible(w) {
  const n = w.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  if (/^\d+$/.test(n)) return n.length <= 3;
  if (!/[aeiouy]/.test(n)) return false;
  if (/(.)\1\1/.test(n)) return false;
  return true;
}

// Varias consultas candidatas sacadas de todas las pasadas de OCR:
//  - cada línea legible por separado (la marca o el nombre suelen ir solos en una línea)
//  - parejas de líneas seguidas de la misma pasada
//  - las palabras que se repiten en varias pasadas (las más fiables) juntas
// Las consultas más cortas y con palabras repetidas van primero.
export function candidateQueries(texts, limit = 6) {
  const count = new Map();
  const lines = [];
  for (const text of texts) {
    const seenPass = new Set();
    for (const line of String(text || '').split('\n')) {
      const words = wordsFromText(line).filter(w => !STOP.has(w.toLowerCase()) && plausible(w) && !/^\d$/.test(w));
      if (!words.length) continue;
      lines.push(words);
      for (const w of words) seenPass.add(w.toLowerCase());
    }
    for (const w of seenPass) count.set(w, (count.get(w) || 0) + 1);
  }
  const scored = [];
  const add = (words, bonus = 0) => {
    const query = words.join(' ').trim();
    if (query.length < 3 || words.length > 6) return;
    const key = query.toLowerCase();
    if (scored.some(s => s.key === key)) return;
    const repeats = words.reduce((s, w) => s + (count.get(w.toLowerCase()) || 0), 0) / words.length;
    const len = words.reduce((s, w) => s + w.length, 0);
    scored.push({ key, query, score: repeats * 2 + Math.min(len, 20) / 10 + bonus });
  };
  for (const words of lines) add(words, 1);
  for (let i = 0; i + 1 < lines.length; i++) add([...lines[i], ...lines[i + 1]]);
  const repeated = [...count.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w]) => w);
  if (repeated.length >= 2) add(repeated, 2);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(s => s.query);
}

// Tesseract y su idioma se sirven desde este mismo origen (la CSP no permite CDN externos).
const tesseractPath = '/vendor/tesseract/';
// Un solo trabajador de Tesseract reutilizado entre fotos (crearlo es lo más lento).
let ocrWorker;
async function getOcrWorker(tesseract) {
  if (!ocrWorker) {
    ocrWorker = tesseract.createWorker('eng', tesseract.OEM.LSTM_ONLY, {
      workerPath: tesseractPath + 'worker.min.js',
      workerBlobURL: false,
      corePath: tesseractPath,
      langPath: tesseractPath,
      cachePath: 'colonias-eng-4.0.0_best_int',
      gzip: true,
    }).catch(error => { ocrWorker = undefined; throw error; });
  }
  return ocrWorker;
}

// Lee la etiqueta con varios modos de segmentación y con la foto girada.
export async function readLabel(tesseract, dataUrl, { rotations = true } = {}) {
  const texts = [];
  const worker = await getOcrWorker(tesseract);
  const base = await toCanvas(dataUrl);
  const variants = [{ canvas: base, modes: ['3', '6', '11'] }];
  if (rotations) {
    variants.push({ canvas: rotateCanvas(base, 90), modes: ['11'] });
    variants.push({ canvas: rotateCanvas(base, 270), modes: ['11'] });
  }
  for (const v of variants) {
    for (const mode of v.modes) {
      try {
        await worker.setParameters({ tessedit_pageseg_mode: mode });
        const { data } = await worker.recognize(v.canvas);
        if (data?.text) texts.push(data.text);
      } catch { /* probamos el siguiente modo */ }
    }
  }
  return texts;
}
