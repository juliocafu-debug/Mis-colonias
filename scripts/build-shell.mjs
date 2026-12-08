import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { securityHeaders } from '../worker/security-headers.js';

const asset = path => new URL('../static/' + path, import.meta.url);
const headers = '/*\n' + Object.entries(securityHeaders)
  .map(([name, value]) => `  ${name}: ${value}\n`).join('');
await writeFile(asset('_headers'), headers);

const worker = await readFile(asset('sw.js'), 'utf8');
const version = /(?<=const shell = 'colonias-shell-)[\da-f]+(?=';)/;
const routes = worker.match(/const files = (\[[\s\S]*?\]);/)[1];
const files = JSON.parse(routes.replace(/'/g, '"').replace(/,\s*\]$/, ']'));
const hash = createHash('sha256');
hash.update(worker.replace(version, ''));
hash.update(headers);
for (const path of files) {
  const contents = await readFile(asset(path === '/' ? 'index.html' : path.slice(1)));
  hash.update(JSON.stringify([path, contents.length]));
  hash.update(contents);
}
await writeFile(asset('sw.js'), worker.replace(version, hash.digest('hex').slice(0, 16)));
