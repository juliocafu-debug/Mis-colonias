// Simula el flujo de foto del front nuevo: varias pasadas de OCR -> consultas candidatas -> búsqueda (modo foto)
import fs from 'fs';
import { candidateQueries } from '../static/foto.js';
const base = process.argv[2];
const data = JSON.parse(fs.readFileSync('ocr_variantes.json'));
const norm = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const GT = {
  'Acqua_di_Gio.jpg': /acqua di gio/, 'Boss_Bottled.jpg': /boss.*bottled/, 'CHANEL_No5_parfum.jpg': /chanel.*(no 5|n 5|\b5\b)/, 'Davidoff_Cool_Water_Women.jpg': /cool water/,
  'Miss_Dior_Chérie_bottle.jpg': /miss dior/, 'Bvlgari_AQVA.jpg': /aqva/, 'dior.jpg': /sauvage/, 'zara.jpg': /vibrant leather/, 'Anaïs_Anaïs_de_Cacharel.jpg': /anais/, 'Aramis_Cologne_bottle_July_2024.jpg': /aramis/ };
const BRANDS = ['Dior','Chanel','Yves Saint Laurent','Paco Rabanne','Carolina Herrera','Armani','Giorgio Armani','Lancôme','Bvlgari','Zara','Nenuco','Puig','Loewe','Guerlain','Hermès','Versace','Dolce & Gabbana','Calvin Klein','Hugo Boss','Boss','Lacoste','Davidoff','Givenchy','Jean Paul Gaultier','Burberry','Prada','Tom Ford','Valentino','Massimo Dutti','Adolfo Domínguez','Halloween','Tous','Mercadona','Deliplus','Azzaro','Montblanc'];
function guessName(text){
  const lines=text.split('\n').map(l=>l.replace(/[^A-Za-zÀ-ÿ0-9&' .-]/g,' ').replace(/\s+/g,' ').trim()).filter(l=>l.length>=3&&/[A-Za-z]{3}/.test(l));
  const low=text.toLowerCase();let brand=BRANDS.find(b=>new RegExp('\\b'+b.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b').test(low))||'';
  const stop=/^(eau de|parfum|toilette|cologne|vaporisateur|spray|natural|ml|fl\.? ?oz|paris|made in|pour homme|pour femme|edt|edp|for men|for women)/i;
  const cand=lines.filter(l=>!stop.test(l)&&l.toLowerCase()!==brand.toLowerCase()&&!/\d{2,}\s*ml/i.test(l)).map(l=>l.replace(new RegExp(brand,'i'),'').trim()).filter(l=>l.length>=3);
  const name=cand.sort((a,b)=>b.replace(/[^A-Za-z]/g,'').length-a.replace(/[^A-Za-z]/g,'').length)[0]||'';
  return (brand+' '+(brand?name.split(' ').slice(0,4).join(' '):name)).trim();
}
async function api(q, modo) {
  const u = new URL(base + '/api/search'); u.searchParams.set('q', q); if (modo) u.searchParams.set('modo', 'foto');
  try { const d = await (await fetch(u)).json(); return d.results || []; } catch { return []; }
}
let beforeOk = 0, before1 = 0, afterOk = 0, after1 = 0;
for (const [f, passes] of Object.entries(data)) {
  const gt = GT[f];
  // ANTES: una sola pasada (automática) -> guessName -> una búsqueda
  const g = guessName(passes[0]);
  const before = g ? await api(g) : [];
  const bl = before.map(x => norm(x.brand + ' ' + x.name));
  const bOk = bl.slice(0, 5).some(l => gt.test(l)); const b1 = bl.length && gt.test(bl[0]);
  // DESPUÉS: 5 pasadas -> varias candidatas (máx. 4 + guessName) -> se juntan resultados
  const cands = candidateQueries(passes);
  const guess = guessName(passes.join('\n'));
  if (guess && !cands.some(c => c.toLowerCase() === guess.toLowerCase())) cands.unshift(guess);
  const merged = []; const seen = new Set();
  const votes = new Map();
  for (const q of cands.slice(0, 4)) (await api(q, true)).slice(0, 8).forEach((x, i) => { const k = norm(x.brand + ' ' + x.name); if (!votes.has(k)) votes.set(k, { x, v: 0 }); votes.get(k).v += 1 / (i + 1); });
  for (const { x } of [...votes.values()].sort((a, b) => b.v - a.v)) merged.push(x);
  const al = merged.slice(0, 20).map(x => norm(x.brand + ' ' + x.name));
  const aOk = al.slice(0, 5).some(l => gt.test(l)); const a1 = al.length && gt.test(al[0]);
  const aPos = al.findIndex(l => gt.test(l));
  beforeOk += bOk; before1 += b1; afterOk += aOk; after1 += a1;
  console.log(`${f}\n   ANTES   consulta «${g}» -> ${bOk ? 'OK' : 'NO'} ${bl.slice(0, 3).join('; ')}\n   DESPUÉS candidatas ${JSON.stringify(cands.slice(0, 4))}\n           -> ${aOk ? 'OK' : 'NO'} (posición ${aPos < 0 ? '-' : aPos + 1}) ${al.slice(0, 4).join('; ')}`);
}
console.log(`TOTAL fotos: ANTES top-5 ${beforeOk}/10, top-1 ${before1}/10 | DESPUÉS top-5 ${afterOk}/10, top-1 ${after1}/10`);
