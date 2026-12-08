// Búsqueda de colonias dentro del Worker, SOLO con el catálogo abierto y la lista propia:
//   - Scento (CC BY 4.0), Open Beauty Facts (ODbL 1.0), Wikidata (CC0)
//   - lista propia (datos verificados en las webs oficiales de cada marca)
// No se consulta ningún otro servicio. Rutas:
//   /api/search?q=...        -> { results: [{name, brand, url, year, img, fuente}], used }
//   /api/barcode?code=...    -> { results: [...] }
//   /api/perfume?url=catalogo:<id> -> ficha
import { buildIndex, search, lookupBarcode, publicItem, norm } from './buscador.js';

let memoryIndex;
async function getIndex(env, request) {
  if (!memoryIndex) {
    memoryIndex = (async () => {
      const response = await env.ASSETS.fetch(new Request(new URL('/catalogo/indice.tsv', request.url)));
      if (!response.ok) throw new Error('No se ha podido cargar el catálogo');
      return buildIndex(await response.text());
    })().catch(error => { memoryIndex = undefined; throw error; });
  }
  return memoryIndex;
}

let scentoDetails;
async function getScentoDetails(env, request) {
  if (!scentoDetails) {
    scentoDetails = (async () => {
      const response = await env.ASSETS.fetch(new Request(new URL('/catalogo/detalles_scento.json', request.url)));
      return response.ok ? response.json() : {};
    })().catch(() => { scentoDetails = undefined; return {}; });
  }
  return scentoDetails;
}

const headers = { 'Cache-Control': 'no-store' };
const key = d => norm(d.brand + ' ' + d.name);

export async function handleSearch(request, env) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 200);
  if (!q) return Response.json({ error: 'Escribe un nombre' }, { status: 400, headers });
  const ocr = url.searchParams.get('modo') === 'foto';
  try {
    const index = await getIndex(env, request);
    const found = search(index, q, 30, { ocr });
    const seen = new Set();
    const results = [];
    for (const { d } of found.items) {
      const k = key(d);
      if (seen.has(k)) continue;
      seen.add(k);
      results.push(publicItem(d));
      if (results.length >= 20) break;
    }
    return Response.json({ results, used: found.used || q }, { headers });
  } catch (error) {
    console.error('Catálogo no disponible', error);
    return Response.json({ error: 'Catálogo no disponible.' }, { status: 503, headers });
  }
}

export async function handleBarcode(request, env) {
  const url = new URL(request.url);
  const code = (url.searchParams.get('code') || '').replace(/\D/g, '');
  if (code.length < 8 || code.length > 14) return Response.json({ error: 'Código de barras no válido' }, { status: 400, headers });
  try {
    const index = await getIndex(env, request);
    const doc = lookupBarcode(index, code);
    return Response.json({ code, results: doc ? [publicItem(doc)] : [] }, { headers });
  } catch (error) {
    console.error('Catálogo no disponible', error);
    return Response.json({ error: 'Catálogo no disponible.' }, { status: 503, headers });
  }
}

const SOURCE_LABEL = { sc: 'Scento', ob: 'Open Beauty Facts', wd: 'Wikidata', lp: 'Web oficial de la marca' };

export async function handlePerfume(request, env) {
  const target = new URL(request.url).searchParams.get('url') || '';
  if (!target.startsWith('catalogo:')) return Response.json({ error: 'Colonia no encontrada.' }, { status: 404, headers });
  const id = target.slice('catalogo:'.length);
  let doc;
  try {
    doc = (await getIndex(env, request)).byId.get(id);
  } catch (error) {
    console.error('Catálogo no disponible', error);
    return Response.json({ error: 'Catálogo no disponible.' }, { status: 503, headers });
  }
  if (!doc) return Response.json({ error: 'Colonia no encontrada.' }, { status: 404, headers });
  const source = id.split(':')[0];
  const out = { brand: doc.brand, name: doc.name, similar: [], cheap: [] };
  const detail = source === 'sc' ? (await getScentoDetails(env, request))[id] : null;
  const block = { url: /^https:\/\//.test(doc.url || '') ? doc.url : '', pyramid: detail?.pyr || {}, accords: detail?.acc || [], label: SOURCE_LABEL[source] || '' };
  if (doc.tipo || doc.genero) block.tipo = [doc.tipo, doc.genero].filter(Boolean).join(' · ');
  return Response.json({ ...out, catalogo: block }, { headers });
}
