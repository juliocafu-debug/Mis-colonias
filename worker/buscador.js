// Buscador local de colonias con coincidencia aproximada (tolera erratas del OCR).
// Índice: TSV servido como recurso estático (static/catalogo/indice.tsv), columnas:
// id \t marca \t nombre \t año \t popularidad \t códigos de barras (|) \t imagen \t url \t alias (|) \t tipo \t género

const STOP = new Set(('eau de toilette parfum perfume cologne vaporizador vaporisateur spray natural ml fl oz for men women homme ' +
  'femme pour the and edt edp elixir colonia').split(' '));
const SYN = { aqua: 'agua', dandi: 'dandy', one: '1', aquabrava: 'aguabrava' };
// Sinónimos de marca: lo que escribe la gente -> cómo aparece en el catálogo
const BRAND_ALIASES = [
  [/\bdeliplus\b/g, 'deliplus mercadona'],
  [/\bmercadona\b/g, 'mercadona deliplus'],
  [/\bpaco rabanne\b/g, 'rabanne paco'],
];

export function norm(s) {
  return String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}

function lev(a, b, maxd) {
  if (Math.abs(a.length - b.length) > maxd) return maxd + 1;
  let prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array(b.length + 1);
    cur[0] = i;
    let rowMin = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1));
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > maxd) return maxd + 1;
    prev = cur;
  }
  return prev[b.length];
}

function trigrams(w) {
  const p = '^' + w + '$';
  const out = [];
  for (let i = 0; i + 3 <= p.length; i++) out.push(p.slice(i, i + 3));
  return out;
}

export function buildIndex(tsv) {
  const docs = [];
  const tokenDocs = new Map();
  const tri = new Map();
  const vocab = new Set();
  const barcode = new Map();
  const byId = new Map();
  let maxPop = 1;
  const lines = tsv.split('\n');
  for (const line of lines) {
    if (!line) continue;
    const [id, brand, name, year, pop, codes, img, url, alias, tipo, genero] = line.split('\t');
    const b = norm(brand), n = norm(name);
    const base = (b + ' ' + n).split(' ').filter(Boolean).map(t => SYN[t] ?? t);
    // Alias y erratas habituales del OCR (lista propia): sirven para encontrar la colonia, pero no cuentan como palabras «de más».
    const aliasToks = (alias || '').split('|').flatMap(a => norm(a).split(' ')).filter(Boolean).map(t => SYN[t] ?? t);
    const toks = [...base, ...aliasToks];
    const i = docs.length;
    const p = Number(pop) || 0;
    if (p > maxPop) maxPop = p;
    const doc = { id, brand, name, year, pop: p, img, url, b, n, tipo: tipo || '', genero: genero || '', own: id.startsWith('lp:'), toks: new Set(toks), base: new Set(base) };
    docs.push(doc);
    byId.set(id, doc);
    for (const t of doc.toks) {
      let arr = tokenDocs.get(t);
      if (!arr) { arr = []; tokenDocs.set(t, arr); }
      arr.push(i);
      if (!vocab.has(t)) {
        vocab.add(t);
        for (const g of trigrams(t)) {
          let s = tri.get(g);
          if (!s) { s = []; tri.set(g, s); }
          s.push(t);
        }
      }
    }
    for (const c of (codes || '').split('|')) if (c) barcode.set(c.replace(/^0+/, ''), doc);
  }
  return { docs, tokenDocs, tri, barcode, byId, maxPop };
}

// Candidatos de palabras parecidas para una palabra de la consulta, con su distancia de edición.
// Al escribir a mano somos más estrictos (una errata cada 6 letras); con el texto de una foto,
// donde el OCR falla más, toleramos una errata desde 4 letras y dos desde 6.
export function tokenVariants(t, candidatesByGram, ocr = true) {
  let md = 0;
  if (/^\d+$/.test(t)) md = 0;
  else if (t.length <= 3) md = 0;
  else if (ocr) md = t.length <= 5 ? 1 : 2;
  else md = t.length <= 5 ? 0 : t.length <= 8 ? 1 : 2;
  const grams = trigrams(t);
  const cand = new Map();
  for (const g of grams) {
    const arr = candidatesByGram(g);
    if (!arr) continue;
    for (const w of arr) cand.set(w, (cand.get(w) || 0) + 1);
  }
  const out = new Map();
  for (const [w, c] of cand) {
    if (c < grams.length - md * 3) continue;
    const d = lev(t, w, md);
    if (d <= md) out.set(w, d);
  }
  if (!out.has(t)) out.set(t, 0);
  return out;
}

function variants(index, t, ocr) {
  return tokenVariants(t, g => index.tri.get(g), ocr);
}

export function prepareQuery(query, { ocr = false } = {}) {
  let qn = norm(query);
  for (const [re, rep] of BRAND_ALIASES) qn = qn.replace(re, rep);
  const qt = qn.split(' ').filter(Boolean).map(t => SYN[t] ?? t);
  let qtns = [...new Set(qt.filter(t => !STOP.has(t)))];
  if (!qtns.length) qtns = [...new Set(qt)];
  if (ocr) {
    const long = qtns.filter(t => t.length >= 3 || /^\d+$/.test(t));
    if (long.length) qtns = long;
  }
  return qtns;
}

export const STOPWORDS = STOP;
export function editDistance(a, b, maxd) { return lev(a, b, maxd); }
export function wordTrigrams(w) { return trigrams(w); }

export function search(index, query, limit = 15, opts = {}) {
  const qtns = prepareQuery(query, opts);
  if (!qtns.length) return { items: [], used: '' };
  const N = index.docs.length;
  const varmap = new Map();
  for (const t of qtns) varmap.set(t, variants(index, t, !!opts.ocr));
  // Peso de cada palabra de la consulta: las raras (vibrant, sauvage) valen más que las comunes.
  const weight = new Map();
  const known = [];
  for (const t of qtns) {
    let df = 0, found = false;
    for (const [w, dist] of varmap.get(t)) {
      const arr = index.tokenDocs.get(w);
      if (arr) { found = true; df = Math.max(df, arr.length); }
    }
    if (found) { known.push(t); weight.set(t, Math.log(1 + N / Math.max(1, df))); }
  }
  // Palabras sin ninguna parecida en el catálogo (basura del OCR o nombres que no tenemos): se ignoran
  // si queda alguna palabra conocida; en modo OCR se ignoran también las de 1-2 letras.
  const active = known;
  if (!active.length) return { items: [], used: '' };
  // Al escribir a mano, una palabra que no existe en el catálogo cuenta como no encontrada (mejor «sin resultados»
  // que enseñar colonias que solo se parecen en otra palabra). Con el texto de una foto se ignoran: suelen ser basura del OCR.
  let unknownW = 0;
  const escritas = new Set(norm(query).split(' ').filter(Boolean).map(t => SYN[t] ?? t)); // sin las palabras añadidas por alias de marca
  if (!opts.ocr) for (const t of qtns) if (escritas.has(t) && !['mercadona', 'deliplus'].includes(t) && !weight.has(t) && (t.length >= 3 || /^\d+$/.test(t))) unknownW += Math.log(1 + N);
  const totalW = active.reduce((s, t) => s + weight.get(t), 0) + unknownW;
  const cands = new Set();
  for (const t of active) for (const w of varmap.get(t).keys()) {
    const arr = index.tokenDocs.get(w);
    if (arr) for (const i of arr) cands.add(i);
  }
  const logMax = Math.log1p(index.maxPop);
  const res = [];
  for (const i of cands) {
    const d = index.docs[i];
    let got = 0, matched = 0;
    for (const t of active) {
      let best = null;
      for (const [w, dist] of varmap.get(t)) {
        if (d.toks.has(w)) {
          const s = 1 - dist / (t.length + 1);
          if (best === null || s > best) best = s;
        }
      }
      if (best !== null) { matched++; got += weight.get(t) * best; }
    }
    if (!matched) continue;
    const cover = got / totalW;
    const content = [...d.base].filter(x => !STOP.has(x)).length;
    const extra = Math.max(0, content - matched);
    const pop = Math.log1p(d.pop) / logMax;
    // La lista propia (verificada en las webs oficiales) va primero cuando coincide casi del todo.
    const sc = cover * 10 + pop * 1.5 - 0.15 * extra + (d.own && cover >= 0.9 ? 2 : 0);
    res.push({ sc, cover, d });
  }
  res.sort((a, b) => b.sc - a.sc);
  // Solo devolvemos cosas razonables: nada por debajo de la mitad del mejor parecido.
  const top = res[0]?.cover ?? 0;
  const minimo = opts.ocr ? Math.min(0.5, top) : 0.55;
  const items = res.filter(r => r.cover >= minimo).slice(0, limit);
  return { items, used: active.join(' ') };
}

export function lookupBarcode(index, code) {
  const c = String(code || '').replace(/\D/g, '').replace(/^0+/, '');
  return c ? index.barcode.get(c) ?? null : null;
}

export function publicItem(d) {
  const id = String(d.id);
  let img = d.img || '';
  return { name: d.name, brand: d.brand, url: 'catalogo:' + id, year: d.year || '', img, fuente: { sc: 'scento', ob: 'openfacts', wd: 'wikidata', lp: 'lista_propia' }[id.split(':')[0]] || '' };
}
