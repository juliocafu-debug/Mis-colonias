import { drawIcons } from './design.js';
import { currentCards, initAccount, OCCASIONS, profile, SEASONS, STATUSES, statusOf, updateCards } from './collection.js';
import { candidateQueries, readBarcodes, readLabel, wordsFromText } from './foto.js';

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let photo = null;
const BRANDS=["Dior","Chanel","Zara","Mercadona","Deliplus","Yves Saint Laurent","YSL","Giorgio Armani","Armani","Paco Rabanne","Rabanne","Jean Paul Gaultier","Carolina Herrera","Hugo Boss","Boss","Versace","Dolce & Gabbana","Dolce Gabbana","Gucci","Prada","Tom Ford","Creed","Guerlain","Lancôme","Lancome","Givenchy","Hermès","Hermes","Calvin Klein","Azzaro","Valentino","Burberry","Montblanc","Mont Blanc","Bvlgari","Bulgari","Loewe","Adolfo Dominguez","Antonio Banderas","Banderas","Lattafa","Armaf","Afnan","Maison Francis Kurkdjian","Kenzo","Issey Miyake","Davidoff","Lacoste","Diesel","Viktor&Rolf","Viktor & Rolf","Mugler","Narciso Rodriguez","Jo Malone","Byredo","Le Labo","Parfums de Marly","Xerjoff","Nishane","Initio","Ralph Lauren","Tommy Hilfiger","Massimo Dutti","Primark","Rochas","Cartier","Chloé","Chloe","Marc Jacobs","Moschino","Nina Ricci","Jimmy Choo","Coach","Ferrari","Police","Myrurgia","Agua Brava","Puig","Halloween","Tous","Equivalenza","Al Haramain","Rasasi","Maison Alhambra","French Avenue"];
const ES={'fresh spicy':'especiado fresco','warm spicy':'especiado cálido','citrus':'cítrico','woody':'amaderado','amber':'ámbar','aromatic':'aromático','musky':'almizclado','lavender':'lavanda','herbal':'herbal','floral':'floral','white floral':'floral blanco','sweet':'dulce','vanilla':'vainilla','fruity':'afrutado','powdery':'atalcado','leather':'cuero','leathery':'cuero','fresh':'fresco','spicy':'especiado','synthetic':'sintético','earthy':'terroso','patchouli':'pachulí','green':'verde','marine':'marino','aquatic':'acuático','ozonic':'ozónico','oud':'oud','smoky':'ahumado','tobacco':'tabaco','balsamic':'balsámico','rose':'rosa','iris':'iris','coffee':'café','tropical':'tropical','caramel':'caramelo','honey':'miel','oriental':'oriental','gourmand':'gourmand','chypre':'chipre','resinous':'resinoso','animalic':'animal','cinnamon':'canela','soft spicy':'especiado suave','violet':'violeta','yellow floral':'floral amarillo','salty':'salado','mossy':'musgoso','creamy':'cremoso','coconut':'coco','almond':'almendra','cherry':'cereza','rum':'ron','whiskey':'whisky','metallic':'metálico','mineral':'mineral','soapy':'jabonoso','clean':'limpio','cacao':'cacao','chocolate':'chocolate','nutty':'frutos secos','tuberose':'nardo','beeswax':'cera de abeja','bitter':'amargo','sour':'ácido','aldehydic':'aldehídico','camphor':'alcanforado'};
const tr = value => typeof value === 'string' ? (Object.hasOwn(ES, value.toLowerCase()) ? ES[value.toLowerCase()] : value) : '';
const FAM={'Aromatic Fougere':'Fougère aromático','Woody':'Amaderado','Woody Spicy':'Amaderado especiado','Woody Aromatic':'Amaderado aromático','Amber':'Ámbar (oriental)','Amber Spicy':'Ámbar especiado','Amber Vanilla':'Ámbar vainilla','Amber Floral':'Ámbar floral','Amber Woody':'Ámbar amaderado','Floral':'Floral','Floral Fruity':'Floral afrutado','Floral Fruity Gourmand':'Floral afrutado gourmand','Citrus':'Cítrico','Citrus Aromatic':'Cítrico aromático','Chypre':'Chipre','Chypre Floral':'Chipre floral','Chypre Fruity':'Chipre afrutado','Leather':'Cuero','Aromatic Aquatic':'Aromático acuático','Aromatic Spicy':'Aromático especiado','Aromatic Green':'Aromático verde','Floral Woody Musk':'Floral amaderado almizclado','Woody Floral Musk':'Amaderado floral almizclado','Aromatic':'Aromático','Green':'Verde'};

function guessName(text){
  const lines=text.split('\n').map(l=>l.replace(/[^A-Za-zÀ-ÿ0-9&' .-]/g,' ').replace(/\s+/g,' ').trim()).filter(l=>l.length>=3&&/[A-Za-z]{3}/.test(l));
  const low=text.toLowerCase();let brand=BRANDS.find(b=>new RegExp('\\b'+b.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b').test(low))||'';
  const stop=/^(eau de|parfum|toilette|cologne|vaporisateur|spray|natural|ml|fl\.? ?oz|paris|made in|pour homme|pour femme|edt|edp|for men|for women)/i;
  const cand=lines.filter(l=>!stop.test(l)&&l.toLowerCase()!==brand.toLowerCase()&&!/\d{2,}\s*ml/i.test(l)).map(l=>l.replace(new RegExp(brand,'i'),'').trim()).filter(l=>l.length>=3);
  const name=cand.sort((a,b)=>b.replace(/[^A-Za-z]/g,'').length-a.replace(/[^A-Za-z]/g,'').length)[0]||'';
  return (brand+' '+(brand?name.split(' ').slice(0,4).join(' '):name)).trim();
}


if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

const tabs = [$('#tNew'), $('#tList')];

function selectTab(tab) {
  for (const item of tabs) {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
  tab.focus();
  if (tab === $('#tList')) refreshCollection();
}

tabs.forEach((tab, index) => {
  tab.onclick = () => selectTab(tab);
  tab.onkeydown = event => {
    const next = {
      ArrowLeft: tabs[1 - index],
      ArrowRight: tabs[1 - index],
      Home: tabs[0],
      End: tabs[1],
    }[event.key];
    if (next) {
      event.preventDefault();
      selectTab(next);
    }
  };
});

const standalone = matchMedia('(display-mode: standalone)');
function updateInstallTip() {
  let dismissed = false;
  try { dismissed = localStorage.getItem('colonias-install-dismissed') === 'yes'; } catch {}
  $('#installTip').hidden = dismissed || standalone.matches || navigator.standalone === true;
}
updateInstallTip();
standalone.addEventListener?.('change', updateInstallTip);
$('#bDismiss').onclick = () => {
  try { localStorage.setItem('colonias-install-dismissed', 'yes'); } catch {}
  $('#installTip').hidden = true;
  tabs.find(tab => tab.getAttribute('aria-selected') === 'true').focus();
};

function safeUrl(value, image = false) {
  if (typeof value !== 'string' || !value) return '';
  if (image && /^data:image\/(?:jpeg|png|gif|webp|avif);base64,/i.test(value)) return value;
  try {
    const url = new URL(value, location.href);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {}
  return '';
}

function imageHTML(value, alt, className = '') {
  const src = safeUrl(value, true);
  return src ? `<img class="${className}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy">` : '';
}

const tesseractPath = '/vendor/tesseract/';
let tesseractReady;
function loadTesseract() {
  if (!tesseractReady) {
    tesseractReady = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = tesseractPath + 'tesseract.min.js';
      script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error());
      script.onerror = () => { script.remove(); reject(new Error()); };
      document.head.append(script);
    }).catch(error => {
      tesseractReady = undefined;
      throw error;
    });
  }
  return tesseractReady;
}

async function resize(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

let photoRequest = 0;
let activeRequest;
function clearLookup() {
  activeRequest?.abort();
  $('#results').replaceChildren();
  $('#detailStatus').textContent = '';
  $('#ficha').replaceChildren();
}

function renderResults(results, message) {
  $('#results').innerHTML = `<p class="muted">${esc(message)}</p>` + results.map(item =>
    rowHTML(item, [item.brand, item.year].filter(Boolean).join(' · '), item.img, true)
  ).join('');
  $('#results').querySelectorAll('button').forEach((button, index) => {
    button.onclick = () => loadFicha(results[index], button);
  });
}

const resultKey = item => `${item.brand} ${item.name}`.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Busca varias consultas (código de barras y textos leídos de la foto) y junta los resultados sin repetir.
async function searchCandidates(queries, barcodes, signal) {
  const merged = [];
  const seen = new Set();
  for (const code of barcodes) {
    try {
      for (const item of (await api('/api/barcode?' + new URLSearchParams({ code }), signal)).results || []) {
        const k = resultKey(item);
        if (k && !seen.has(k)) { seen.add(k); merged.push(item); }
      }
    } catch { /* seguimos con el texto */ }
  }
  // Votos: una colonia que sale arriba con varias consultas candidatas sube en la lista.
  const votes = new Map();
  for (const q of queries) {
    if (signal?.aborted) break;
    let list = [];
    try { list = (await api('/api/search?' + new URLSearchParams({ q, modo: 'foto' }), signal)).results || []; } catch { /* siguiente candidata */ }
    list.slice(0, 8).forEach((item, i) => {
      const k = resultKey(item);
      if (!k || seen.has(k)) return;
      if (!votes.has(k)) votes.set(k, { item, v: 0 });
      votes.get(k).v += 1 / (i + 1);
    });
  }
  for (const { item } of [...votes.values()].sort((a, b) => b.v - a.v)) merged.push(item);
  return merged.slice(0, 20);
}

async function onFile(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const request = ++photoRequest;
  clearLookup();
  photo = null;
  $('#preview').hidden = true;
  $('#preview').removeAttribute('src');
  $('#ocrStatus').textContent = 'Preparando la foto…';
  let resized;
  try {
    resized = await resize(file);
  } catch {
    if (request === photoRequest) $('#ocrStatus').textContent = 'No se ha podido abrir la imagen. Prueba con otra.';
    return;
  }
  if (request !== photoRequest) return;
  photo = resized;
  $('#preview').src = resized;
  $('#preview').hidden = false;
  $('#ocrStatus').textContent = 'Buscando el código de barras…';
  let barcodes = [];
  try {
    const bitmap = await createImageBitmap(file);
    barcodes = await readBarcodes(bitmap);
    bitmap.close?.();
  } catch { barcodes = []; }
  if (request !== photoRequest) return;
  $('#ocrStatus').textContent = barcodes.length
    ? `Código de barras ${barcodes[0]}. Leyendo la etiqueta…`
    : 'Leyendo la etiqueta… La primera vez puede tardar.';
  let texts = [];
  try {
    const tesseract = await loadTesseract();
    if (request !== photoRequest) return;
    texts = await readLabel(tesseract, resized);
  } catch { texts = []; }
  if (request !== photoRequest) return;
  const candidates = candidateQueries(texts);
  const guess = guessName(texts.join('\n'));
  if (guess && !candidates.some(c => c.toLowerCase() === guess.toLowerCase())) candidates.unshift(guess);
  if (!candidates.length && !barcodes.length) {
    $('#ocrStatus').textContent = 'No se ha podido leer la etiqueta ni el código de barras. Escribe la marca y el nombre, o prueba con una foto de la caja por detrás.';
    return;
  }
  if (candidates.length && !$('#q').value.trim()) $('#q').value = candidates[0];
  clearLookup();
  const lookup = activeRequest = new AbortController();
  $('#results').textContent = 'Buscando colonias…';
  const results = await searchCandidates(candidates.slice(0, 4), barcodes, lookup.signal);
  if (request !== photoRequest || lookup.signal.aborted) return;
  const read = wordsFromText(texts.join(' ')).slice(0, 12).join(' ');
  $('#ocrStatus').textContent = read ? `Texto leído en la foto: «${read}». Si no es correcto, corrígelo y pulsa Buscar.` : '';
  if (!results.length) {
    $('#results').textContent = 'No hemos reconocido la colonia en la foto. Corrige el texto y pulsa Buscar, o prueba con la caja por detrás (código de barras).';
    return;
  }
  renderResults(results, 'Estas son las colonias que más se parecen a lo leído en la foto. Elige una.');
}

$('#bCam').onclick = () => $('#cam').click();
$('#bGal').onclick = () => $('#gal').click();
$('#cam').onchange = onFile;
$('#gal').onchange = onFile;

function rowHTML(item, subtitle, image, button = false) {
  const content = `${imageHTML(image, '')}<span><strong>${esc(item.name)}</strong><br><span class="muted">${esc(subtitle)}</span></span>`;
  return button ? `<button type="button" class="res">${content}</button>` : `<div class="res">${content}</div>`;
}

async function api(url, signal) {
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error();
  const data = await response.json();
  if (data.error) throw new Error();
  return data;
}

$('#searchForm').onsubmit = async event => {
  event.preventDefault();
  const query = $('#q').value.trim();
  if (!query) {
    $('#results').textContent = 'Escribe la marca o el nombre.';
    $('#q').focus();
    return;
  }
  clearLookup();
  const request = activeRequest = new AbortController();
  $('#results').textContent = 'Buscando colonias…';
  try {
    const data = await api('/api/search?' + new URLSearchParams({ q: query }), request.signal);
    if (request.signal.aborted) return;
    if (!data.results.length) {
      $('#results').textContent = 'No hay resultados. Prueba con menos palabras.';
      return;
    }
    const message = data.used && data.used !== query ? `Resultados para «${data.used}».` : 'Elige una colonia.';
    renderResults(data.results, message);
  } catch {
    if (!request.signal.aborted) $('#results').textContent = 'No se ha podido buscar. Comprueba la conexión e inténtalo de nuevo.';
  }
};

async function loadFicha(item, button) {
  activeRequest?.abort();
  const request = activeRequest = new AbortController();
  const bottlePhoto = photo;
  $('#ficha').replaceChildren();
  $('#detailStatus').textContent = 'Consultando las notas…';
  try {
    const { url, brand, name, year, img } = item;
    const data = await api('/api/perfume?' + new URLSearchParams({ url, brand, name }), request.signal);
    if (request.signal.aborted) return;
    const card = { id: crypto.randomUUID(), brand, name, year, img, photo: bottlePhoto, data, saved: new Date().toISOString() };
    $('#detailStatus').textContent = '';
    await renderEditor($('#ficha'), card, false);
    if ($('#tNew').getAttribute('aria-selected') === 'true' &&
        (document.activeElement === button || document.activeElement === document.body)) {
      $('#ficha h2').focus();
    }
  } catch {
    if (!request.signal.aborted) $('#detailStatus').textContent = 'No se ha podido cargar la ficha. Vuelve a elegir la colonia para reintentar.';
  }
}

function pyramidHTML(pyramid) {
  const labels = { salida: 'Notas de salida', corazon: 'Notas de corazón', fondo: 'Notas de fondo', lineal: 'Notas lineales' };
  return Object.entries(labels).filter(([key]) => Array.isArray(pyramid?.[key]) && pyramid[key].length)
    .map(([key, label]) => `<p><strong>${label}</strong><br>${pyramid[key].map(note => `<span class="chip">${esc(note)}</span>`).join('')}</p>`).join('');
}

function family(card) {
  if (typeof card.family === 'string') return card.family;
  const name = card.data?.fragrantica?.family; // solo fichas guardadas antes de usar el catálogo abierto
  return typeof name === 'string' ? (Object.hasOwn(FAM, name) ? FAM[name] : name) : '';
}

function fichaHTML(card, saved) {
  const data = card.data || {};
  const c = data.catalogo;
  // Las fichas guardadas antes de este cambio traen las notas en data.fragrantica / data.parfumo: se siguen mostrando.
  const legacy = data.fragrantica?.pyramid || data.parfumo?.pyramid;
  const olfactiveFamily = family(card);
  const cNotes = pyramidHTML(c?.pyramid);
  const lNotes = cNotes ? '' : pyramidHTML(legacy);
  const label = typeof c?.label === 'string' ? c.label : '';
  const url = safeUrl(c?.url);
  const sources = url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label || 'Fuente')}</a>` : '';
  const accords = Array.isArray(c?.accords) && c.accords.length
    ? c.accords.map(accord => `<span class="chip">${esc(tr(accord))}</span>`).join('') + `<p class="muted">Fuente: ${esc(label)}.</p>`
    : '<p class="muted">Sin datos de acordes.</p>';
  const notes = cNotes || lNotes;

  return `<article class="card">
    <h2 tabindex="-1">${esc(card.name)}</h2>
    <p class="muted">${esc([card.brand, card.year].filter(Boolean).join(' · '))}</p>
    ${c?.tipo ? `<p class="muted">${esc(c.tipo)}</p>` : ''}
    ${imageHTML(card.photo || card.img, 'Foto del frasco', 'bottle-photo')}
    ${editorHTML(card, saved, olfactiveFamily)}
    <details class="source-details"><summary>Notas y datos de la fuente</summary>
    <h3>Acordes principales</h3>${accords}
    <h3>Pirámide olfativa</h3>
    ${notes ? notes + (cNotes && label ? `<p class="muted">Fuente · ${esc(label)}</p>` : '') : '<p class="muted">Sin datos de notas.</p>'}
    ${sources ? `<h3>Fuente</h3><div class="sources">${sources}</div>` : ''}
    <p class="muted">Datos del catálogo abierto: Scento (CC BY 4.0), Open Beauty Facts (ODbL), Wikidata (CC0) y la lista propia de Mis Colonias. <a href="/privacidad#fuentes">Más información</a>.</p>
    </details>
  </article>`;
}

const splitNotes = value => String(value ?? '').split(/[,\n]/).map(note => note.trim()).filter(Boolean);
const options = (values, selected, empty) => (empty ? `<option value="">${esc(empty)}</option>` : '') +
  values.map(value => `<option${selected === value ? ' selected' : ''}>${esc(value)}</option>`).join('');

function editorHTML(card, saved, olfactiveFamily) {
  const suggested = profile(card, olfactiveFamily);
  const hasNotes = pyramid => Object.values(pyramid ?? {}).some(value => value?.length);
  const notes = card.notes ?? [card.data?.catalogo?.pyramid, card.data?.fragrantica?.pyramid, card.data?.parfumo?.pyramid]
    .find(hasNotes) ?? {};
  const noteInputs = [['salida', 'Salida'], ['corazon', 'Corazón'], ['fondo', 'Fondo'], ['lineal', 'Lineales']]
    .map(([key, label]) => `<label>${label}<input name="${key}" value="${esc(Array.isArray(notes[key]) ? notes[key].join(', ') : '')}" placeholder="Separadas por comas"></label>`).join('');
  return `<form class="editor">
    <div class="fields">
      <label>Marca<input name="brand" maxlength="160" value="${esc(card.brand)}" required></label>
      <label>Nombre<input name="name" maxlength="200" value="${esc(card.name)}" required></label>
      <label>Familia olfativa<input name="family" maxlength="120" value="${esc(olfactiveFamily)}"></label>
      <label>Temporada<select name="season">${options(SEASONS, suggested.season)}</select></label>
      <label>Ocasión<select name="occasion">${options(OCCASIONS, suggested.occasion)}</select></label>
      <label>Estado<select name="status">${options(STATUSES, statusOf(card))}</select></label>
    </div>
    <div class="actions photo-actions">
      <label class="btn sec file-label">Cambiar foto<input name="photo" type="file" accept="image/*"></label>
      <button type="button" class="btn sec" data-remove-photo${card.photo ? '' : ' hidden'}>Quitar foto propia</button>
      <img class="editor-preview" alt="Vista previa de la nueva foto" hidden>
    </div>
    <details><summary>Notas olfativas</summary><div class="fields">${noteInputs}</div></details>
    <fieldset>
      <legend>Valoración</legend>
      <div class="rating-options">
        ${[1, 2, 3, 4, 5].map(value => `<label aria-label="${value} de 5 estrellas"><input type="radio" name="rating" value="${value}"${card.rating === value ? ' checked' : ''}><span data-icon="star"></span><span>${value}</span></label>`).join('')}
        <button type="button" class="btn sec" data-clear-rating>Quitar valoración</button>
      </div>
    </fieldset>
    <label class="inline"><input type="checkbox" name="favorite"${card.favorite ? ' checked' : ''}> Favorita</label>
    <label>Nota personal<textarea name="personal" rows="3" maxlength="4000">${esc(card.personal)}</textarea></label>
    <details${card.similarText || card.related?.length ? ' open' : ''}>
      <summary>Parecidas e imitaciones</summary>
      <label>Tus apuntes<textarea name="similarText" rows="2" maxlength="4000">${esc(card.similarText)}</textarea></label>
      <div class="related"></div>
    </details>
    <div class="actions editor-actions">
      <button class="btn" id="bSave" type="submit">${saved ? 'Guardar cambios' : 'Guardar en Mis colonias'}</button>
      <button class="btn sec" id="${saved ? 'bBack' : 'bGoList'}" type="button"${saved ? '' : ' hidden'}>Ver Mis colonias</button>
      ${saved ? '<button class="btn del" id="bDel" type="button">Borrar colonia</button>' : ''}
    </div>
    <p id="saveStatus" class="muted" role="status"></p>
  </form>`;
}

function goList() {
  $('#savedDetail').hidden = true;
  $('#collection').hidden = false;
  selectTab($('#tList'));
  $('#collectionTitle').focus();
}

async function renderEditor(container, card, saved) {
  container.innerHTML = fichaHTML(card, saved);
  drawIcons(container);
  const form = container.querySelector('form');
  const status = form.querySelector('#saveStatus');
  const submit = form.querySelector('#bSave');
  const related = form.querySelector('.related');
  let chosenPhoto = card.photo;
  let original = saved ? card : null;
  let photoRevision = 0;
  let relatedCards = [];
  let photoBusy = false;
  const newImage = form.querySelector('.editor-preview');
  const remove = form.querySelector('[data-remove-photo]');
  const back = form.querySelector('#bBack, #bGoList');
  back.onclick = () => {
    if (!saved) {
      photoRequest++;
      photo = null;
      $('#preview').hidden = true;
      $('#preview').removeAttribute('src');
      $('#ocrStatus').textContent = '';
      $('#q').value = '';
      clearLookup();
    }
    goList();
  };

  function showPhoto(value) {
    chosenPhoto = value;
    if (value) newImage.src = value;
    else newImage.removeAttribute('src');
    newImage.hidden = !value;
    remove.hidden = !value;
  }
  remove.onclick = () => {
    photoRevision++;
    photoBusy = false;
    submit.disabled = false;
    showPhoto(null);
  };
  form.elements.photo.onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const revision = ++photoRevision;
    photoBusy = true;
    submit.disabled = true;
    status.textContent = 'Preparando la foto…';
    try {
      const converted = await resize(file);
      if (revision !== photoRevision) return;
      showPhoto(converted);
      status.textContent = '';
    } catch {
      if (revision === photoRevision) status.textContent = 'No se ha podido abrir la imagen.';
    } finally {
      if (revision === photoRevision) {
        photoBusy = false;
        submit.disabled = false;
      }
    }
  };
  form.querySelector('[data-clear-rating]').onclick = () => {
    for (const input of form.elements.rating) input.checked = false;
  };

  form.onsubmit = async event => {
    event.preventDefault();
    if (photoBusy || submit.disabled) return;
    const values = new FormData(form);
    const get = name => values.get(name).trim();
    if (!get('brand') || !get('name')) {
      status.textContent = 'Escribe la marca y el nombre.';
      return;
    }
    const updated = { ...card, photo: chosenPhoto, saved: new Date().toISOString(),
      brand: get('brand'), name: get('name'), family: get('family'), season: get('season'),
      occasion: get('occasion'), status: get('status'), rating: Number(values.get('rating')) || null,
      favorite: values.has('favorite'), personal: get('personal'), similarText: get('similarText'),
      related: values.getAll('related').map(index => relatedCards[Number(index)].id)
        .concat((Array.isArray(card.related) ? card.related : []).filter(id => !relatedCards.some(item => item.id === id))),
      notes: Object.fromEntries(['salida', 'corazon', 'fondo', 'lineal'].map(key => [key, splitNotes(get(key))])),
    };
    submit.disabled = true;
    try {
      await updateCards([{ id: updated.id, card: updated, original }]);
      original = updated;
      status.textContent = 'Ficha guardada.';
      back.hidden = false;
      back.focus();
    } catch (error) {
      status.textContent = error.message || 'No se ha podido guardar la ficha.';
    } finally { submit.disabled = false; }
  };
  if (saved) {
    const del = form.querySelector('#bDel');
    del.onclick = async () => {
      if (!confirm(`¿Borrar «${card.name}» de tu colección?`)) return;
      del.disabled = true;
      try {
        await updateCards([{ id: card.id, card: null, original }]);
        goList();
      } catch (error) {
        status.textContent = error.message || 'No se ha podido borrar la ficha.';
        del.disabled = false;
      }
    };
  }
  try {
    relatedCards = (await currentCards()).filter(item => item.id !== card.id);
    related.innerHTML = relatedCards.length ? '<fieldset><legend>Otras colonias de tu colección</legend>' +
      relatedCards.map((item, index) => {
        const linked = Array.isArray(card.related) && card.related.includes(item.id);
        return `<div class="related-row"><label class="inline"><input type="checkbox" name="related" value="${index}"${linked ? ' checked' : ''}> ${esc(item.brand)} · ${esc(item.name)}</label>
          ${saved && linked ? `<button type="button" class="btn sec" data-related="${index}">Abrir ficha</button>` : ''}</div>`;
      }).join('') + '</fieldset>' : '';
    for (const button of related.querySelectorAll('[data-related]')) {
      button.onclick = () => openCard(relatedCards[Number(button.dataset.related)]);
    }
  } catch { related.textContent = 'No se han podido cargar los enlaces de tu colección.'; }
}

$('#manual').onclick = async () => {
  clearLookup();
  await renderEditor($('#ficha'), {
    id: crypto.randomUUID(), name: $('#q').value.trim(), brand: '', photo, data: {},
  }, false);
  $('#ficha input[name="brand"]').focus();
};

const compare = new Intl.Collator('es', { sensitivity: 'base', numeric: true }).compare;
const normalize = value => String(value ?? '').toLocaleLowerCase('es').normalize('NFD').replace(/\p{Diacritic}/gu, '');
const filterIds = ['listQuery', 'listSort', 'listFamily', 'listBrand', 'listSeason', 'listState', 'listFavorite'];
let listed = [];
let collectionRequest = 0;

function showCard(card) {
  const bottle = imageHTML(card.photo || card.img, '', 'tile-image');
  return `<button class="tile" type="button">
    <span class="tile-media">${bottle || '<img src="/icon.svg" class="tile-placeholder" alt="">'}</span>
    <span class="tile-label"><span class="muted">${esc(card.brand)}</span><strong>${esc(card.name)}</strong>
    <span class="muted">${esc(statusOf(card))}${card.favorite ? ' · Favorita' : ''}</span></span>
  </button>`;
}

function renderList() {
  const { value: query } = $('#listQuery');
  const sorter = $('#listSort').value;
  const cards = listed.filter(card =>
    normalize(card.brand + ' ' + card.name).includes(normalize(query.trim())) &&
    (!$('#listBrand').value || card.brand === $('#listBrand').value) &&
    (!$('#listFamily').value || family(card) === $('#listFamily').value) &&
    (!$('#listSeason').value || profile(card, family(card)).season === $('#listSeason').value) &&
    (!$('#listState').value || statusOf(card) === $('#listState').value) &&
    (!$('#listFavorite').checked || card.favorite)
  );
  cards.sort((a, b) => sorter === 'name' ? compare(a.name, b.name)
    : sorter === 'brand' ? compare(a.brand, b.brand) || compare(a.name, b.name)
      : (Date.parse(b.saved) || Number(b.id) || 0) - (Date.parse(a.saved) || Number(a.id) || 0));
  const grid = $('#list');
  grid.classList.toggle('tiles', !!cards.length);
  $('#listStatus').textContent = listed.length ? `${cards.length} de ${listed.length} fichas` : '';
  if (!cards.length) {
    grid.innerHTML = listed.length
      ? '<div class="card"><p>Ninguna ficha coincide con los filtros.</p><button class="btn sec" id="resetFilters">Quitar filtros</button></div>'
      : '<div class="card empty"><h3>Aún no tienes colonias guardadas</h3><button class="btn" id="firstCard">Añadir mi primera colonia</button></div>';
    if ($('#firstCard')) $('#firstCard').onclick = () => selectTab($('#tNew'));
    if ($('#resetFilters')) $('#resetFilters').onclick = () => {
      for (const id of filterIds.filter(id => id !== 'listSort')) {
        const field = document.getElementById(id);
        if (field.type === 'checkbox') field.checked = false;
        else field.value = '';
      }
      renderList();
      $('#listQuery').focus();
    };
    return;
  }
  grid.innerHTML = cards.map(showCard).join('');
  grid.querySelectorAll('.tile').forEach((button, index) => button.onclick = () => openCard(cards[index]));
  document.dispatchEvent(new CustomEvent('colonias:cards', { detail: grid }));
}

async function refreshCollection() {
  const revision = ++collectionRequest;
  try {
    const cards = await currentCards();
    if (revision !== collectionRequest) return;
    listed = cards;
    for (const [id, values, label] of [
      ['listBrand', listed.map(card => card.brand), 'Todas'],
      ['listFamily', listed.map(family), 'Todas'],
      ['listSeason', SEASONS, 'Todas'],
      ['listState', STATUSES, 'Todos'],
    ]) {
      const field = document.getElementById(id);
      const seen = [...new Set(values.filter(Boolean))].sort(compare);
      field.innerHTML = options(seen, field.value, label);
    }
    $('#filters').hidden = !listed.length;
    $('#familyFilter').hidden = $('#listFamily').options.length < 2;
    $('#today').hidden = !listed.length;
    renderList();
  } catch {
    if (revision === collectionRequest) $('#listStatus').textContent = 'No se ha podido abrir la colección.';
  }
}

async function openCard(card) {
  const detail = $('#savedDetail');
  $('#collection').hidden = true;
  detail.hidden = false;
  const rendered = renderEditor(detail, card, true);
  detail.querySelector('h2').focus();
  await rendered;
}
for (const id of filterIds) document.getElementById(id).addEventListener('input', renderList);

function seasonToday() {
  const month = new Date().getMonth();
  return ['Invierno', 'Primavera', 'Verano', 'Otoño'][Math.floor(((month + 1) % 12) / 3)];
}
$('#todayOccasion').innerHTML = options(OCCASIONS, 'Diario');
let lastSuggestion;
$('#bToday').onclick = () => {
  const season = seasonToday();
  const occasion = $('#todayOccasion').value;
  const owned = listed.filter(card => statusOf(card) === STATUSES[0]);
  const target = $('#suggestion');
  if (!owned.length) {
    target.textContent = 'Marca alguna colonia como «La tengo» para recibir una sugerencia.';
    return;
  }
  function score(card) {
    const fit = profile(card, family(card));
    return (fit.season === season ? 4 : fit.season === 'Todo el año' ? 2 : 0) +
      (fit.occasion === occasion ? 3 : fit.occasion === 'Cualquier ocasión' ? 1 : 0);
  }
  const rank = Math.max(...owned.map(score));
  const matches = owned.filter(card => score(card) === rank);
  const choice = matches.filter(card => card.id !== lastSuggestion);
  const card = (choice.length ? choice : matches)[Math.floor(Math.random() * (choice.length || matches.length))];
  lastSuggestion = card.id;
  const fit = profile(card, family(card));
  const goodFit = (fit.season === season || fit.season === 'Todo el año') &&
    (fit.occasion === occasion || fit.occasion === 'Cualquier ocasión' || occasion === 'Cualquier ocasión');
  target.innerHTML = `<p class="muted">${esc(season)} · ${esc(occasion)}${goodFit ? '' : ' · La opción más cercana de tu colección'}</p>` +
    rowHTML(card, card.brand, card.photo || card.img, true);
  target.querySelector('button').onclick = () => openCard(card);
};

$('#bExport').onclick = async () => {
  try {
    const cards = await currentCards();
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), cards }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mis-colonias-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('#backupStatus').textContent = 'Copia preparada.';
  } catch { $('#backupStatus').textContent = 'No se ha podido exportar la copia.'; }
};
$('#bImport').onclick = () => $('#backupFile').click();
$('#backupFile').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const status = $('#backupStatus');
  try {
    const backup = JSON.parse(await file.text());
    const cards = Array.isArray(backup) ? backup : backup.cards;
    if (!Array.isArray(cards) || !cards.every(card => card &&
      (Number.isSafeInteger(card.id) || (typeof card.id === 'string' && card.id.length > 0 && card.id.length <= 160)) &&
      typeof card.name === 'string' && card.name.trim() && typeof card.brand === 'string')) throw new Error();
    const known = new Set((await currentCards()).map(card => card.id));
    const entries = [];
    for (const card of cards) {
      if (known.has(card.id)) continue;
      known.add(card.id);
      entries.push({ id: card.id, card, onlyNew: true });
    }
    const count = await updateCards(entries);
    status.textContent = `Fichas importadas: ${count}. Coincidencias conservadas: ${cards.length - count}.`;
  } catch {
    status.textContent = 'No se ha podido importar. Elige un archivo JSON de Mis Colonias.';
  }
};

document.addEventListener('colonias:change', () => {
  $('#suggestion').replaceChildren();
  void refreshCollection();
});
document.addEventListener('colonias:account', () => {
  clearLookup();
  $('#savedDetail').replaceChildren();
  $('#savedDetail').hidden = true;
  $('#collection').hidden = false;
  $('#backupStatus').textContent = '';
  $('#shareStatus').textContent = '';
});

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const theme = $('#theme');
function updateTheme() {
  const mode = localStorage.getItem('colonias-theme') || 'auto';
  const dark = mode === 'dark' || (mode === 'auto' && systemDark.matches);
  document.documentElement.dataset.theme = dark ? 'colonias-dark' : 'colonias';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#251c2a' : '#35221c';
  const label = { auto: 'Tema automático', light: 'Tema claro', dark: 'Tema oscuro' }[mode];
  theme.title = label;
  theme.setAttribute('aria-label', label + '. Cambiar tema');
  theme.innerHTML = `<span data-icon="${{ auto: 'monitor', light: 'sun', dark: 'moon' }[mode]}"></span>`;
  drawIcons(theme);
}
theme.onclick = () => {
  const mode = localStorage.getItem('colonias-theme') || 'auto';
  localStorage.setItem('colonias-theme', { auto: 'light', light: 'dark', dark: 'auto' }[mode]);
  updateTheme();
};
systemDark.addEventListener('change', updateTheme);
updateTheme();
initAccount();
void refreshCollection();
