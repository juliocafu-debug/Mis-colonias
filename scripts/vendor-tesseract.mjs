import { copyFile, mkdir, writeFile } from 'node:fs/promises';

const modules = new URL('../.wrangler/tesseract/node_modules/', import.meta.url);
const destination = new URL('../static/vendor/tesseract/', import.meta.url);
const assets = {
  'tesseract.js/dist/tesseract.min.js': 'tesseract.min.js',
  'tesseract.js/dist/worker.min.js': 'worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js': 'tesseract-core-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js': 'tesseract-core-simd-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz': 'eng.traineddata.gz',
  'tesseract.js/LICENSE.md': 'LICENSE-Tesseract.js.md',
  'tesseract.js-core/LICENSE': 'LICENSE-Tesseract.js-core.txt',
};
await mkdir(destination, { recursive: true });
for (const [source, name] of Object.entries(assets)) {
  await copyFile(new URL(source, modules), new URL(name, destination));
}

await writeFile(new URL('NOTICE-eng.txt', destination), `English LSTM model: eng.traineddata.gz
Source: https://github.com/naptha/tessdata/tree/gh-pages/4.0.0_best_int
Model license: Apache-2.0 (text in LICENSE-Tesseract.js-core.txt).
Distribution: @tesseract.js-data/eng@1.0.0 (npm package metadata declares MIT).
`);
