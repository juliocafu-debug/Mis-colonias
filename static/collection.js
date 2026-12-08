import { allCards, getState, pendingCards, readCard, serialize, setState, writeCards } from './storage.js';

const $ = selector => document.querySelector(selector);
const accountKey = 'colonias-active-account';
let accountId = localStorage.getItem(accountKey);
let session;
let syncing;
let syncAgain = false;
let identityCheck = 0;
const importDecision = ['device-import-decision'];
const deferredImports = new Set();

export const currentCards = () => allCards(accountId);
export const SEASONS = ['Todo el año', 'Primavera', 'Verano', 'Otoño', 'Invierno'];
export const OCCASIONS = ['Cualquier ocasión', 'Diario', 'Trabajo', 'Noche', 'Especial'];
export const STATUSES = ['La tengo', 'La quiero', 'La probé'];
export const statusOf = card => STATUSES.includes(card.status) ? card.status : STATUSES[0];
export function profile(card, family) {
  const warm = /[aá]mbar|oriental|gourmand|vainilla|cuero|oud|especiad/i.test(family);
  const fresh = /c[ií]tric|acu[aá]tic|verde|marin/i.test(family);
  return {
    season: card.season || (warm ? 'Invierno' : fresh ? 'Verano' : 'Todo el año'),
    occasion: card.occasion || (warm ? 'Noche' : fresh ? 'Diario' : 'Cualquier ocasión'),
  };
}

export async function request(path, method = 'GET', body, owner = accountId) {
  const response = await fetch(path, {
    method, cache: 'no-store', signal: AbortSignal.timeout(12000),
    headers: { ...(owner ? { 'X-Colonias-Account': owner } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'Servicio no disponible.'), { status: response.status });
  return result;
}

function notify(message) {
  $('#accountStatus').textContent = message;
}
function redraw() {
  document.dispatchEvent(new Event('colonias:change'));
}
function showSession() {
  $('#bLocalLogin').hidden = !session?.local || !!accountId;
  $('#bGoogle').hidden = !session?.google || !!accountId;
  $('#bLogout').hidden = !accountId;
  $('#sharing').hidden = !session?.user;
  $('#shareLink').hidden = !session?.user?.share;
  $('#shareLink').value = session?.user?.share ? new URL('/s/' + session.user.share, location.origin).href : '';
  $('#bShare').textContent = session?.user?.share ? 'Desactivar enlace' : 'Activar enlace';
  $('#bCopyShare').hidden = !session?.user?.share;
  $('#bSync').hidden = !session?.user;
}
function adoptSession(value) {
  identityCheck++;
  const next = value?.user?.id ?? null;
  const changed = next !== accountId;
  if (changed) {
    $('#deviceImport').close();
    deferredImports.delete(accountId);
  }
  accountId = next;
  session = value;
  if (accountId) localStorage.setItem(accountKey, accountId);
  else localStorage.removeItem(accountKey);
  showSession();
  if (changed) document.dispatchEvent(new Event('colonias:account'));
  redraw();
}

async function identify() {
  const check = ++identityCheck;
  try {
    const value = await request('/api/account');
    if (check !== identityCheck || !Object.hasOwn(value, 'user')) return;
    if (accountId && !value.user) notify('La sesión ha caducado. Vuelve a entrar para recuperar los cambios pendientes.');
    adoptSession(value);
  } catch (error) {
    if (check !== identityCheck) return;
    if (accountId) notify('Colección de la cuenta disponible en este dispositivo. La sincronización está pendiente.');
    if (error.status === 404) showSession();
  }
}

function pending(base) {
  return { base: base ?? null, pending: true, version: crypto.randomUUID() };
}
export async function updateCards(changes) {
  const owner = accountId;
  const count = await serialize(async () => {
    const entries = await Promise.all(changes.map(async ({ id, card, original, onlyNew }) => {
      const current = original || onlyNew ? await readCard(owner, id) : undefined;
      if (onlyNew && current) return null;
      if (original && JSON.stringify(original) !== JSON.stringify(current)) {
        throw new Error('La ficha ha cambiado. Vuelve a abrirla para ver la última versión.');
      }
      const previous = owner ? await getState(owner, id) : null;
      return { id, card, state: owner ? pending(previous?.pending ? previous.base : previous?.version) : null };
    }));
    const writes = entries.filter(Boolean);
    await writeCards(owner, writes);
    return writes.length;
  });
  redraw();
  if (owner === accountId && owner) void sync();
  return count;
}

async function cachePhoto(path, signal, owner) {
  if (!path?.startsWith('/api/photos/')) return path;
  const response = await fetch(path, { cache: 'no-store', signal, headers: { 'X-Colonias-Account': owner } });
  if (!response.ok) throw new Error('Foto no disponible');
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function askDeviceImport(owner, count) {
  const dialog = $('#deviceImport');
  if (owner !== accountId || dialog.open || deferredImports.has(owner)) return;
  $('#deviceImportCount').textContent = count === 1
    ? 'Hay 1 ficha en este dispositivo. ¿Quieres subirla a tu cuenta?'
    : `Hay ${count} fichas en este dispositivo. ¿Quieres subirlas a tu cuenta?`;
  dialog.oncancel = () => deferredImports.add(owner);
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const decision = event.submitter?.value;
    if (owner !== accountId || !decision) return;
    deferredImports.add(owner);
    dialog.close();
    if (decision === 'later') return;
    try {
      await serialize(async () => {
        if (owner !== accountId || await getState(owner, importDecision)) return;
        await setState(owner, importDecision, decision);
      });
    } catch {
      deferredImports.delete(owner);
      if (owner === accountId) notify('No se ha podido guardar tu decisión. Vuelve a intentarlo.');
      return;
    }
    if (owner === accountId && decision === 'upload') void sync();
  };
  dialog.showModal();
}

async function mergeDevice(owner, remote) {
  if (await getState(owner, ['device-imported'])) return '';
  const decision = await getState(owner, importDecision);
  if (decision === 'keep') return '';
  const device = await allCards(null);
  if (!device.length || owner !== accountId) return '';
  if (decision !== 'upload') {
    askDeviceImport(owner, device.length);
    return '';
  }
  const known = new Set(remote.map(item => item.card?.id ?? item.id));
  const copies = device.filter(card => !known.has(card.id));
  notify('Incorporando las fichas de este dispositivo a la cuenta…');
  await writeCards(owner, copies.map(card => ({ id: card.id, card, state: pending(null) })), 'device-imported');
  const matches = device.length - copies.length;
  const remoteCount = remote.filter(item => !item.deleted).length;
  return `Fichas incorporadas desde este dispositivo: ${copies.length}. Fichas que ya había en la nube: ${remoteCount}.` +
    (matches ? ` Coincidencias resueltas a favor de la nube: ${matches}.` : '');
}

async function reconcile(owner) {
  const before = await request('/api/cards', 'GET', undefined, owner);
  const migration = await mergeDevice(owner, before.cards);
  const local = new Map((await allCards(owner)).map(card => [card.id, card]));
  let copies = 0;
  let skipped = 0;
  let error;
  for (const edit of await pendingCards(owner)) {
    const card = local.get(edit.id) ?? null;
    try {
      await request('/api/cards', 'PUT', { ...edit, card }, owner);
      await setState(owner, edit.id, { version: edit.version });
    } catch (failure) {
      if (failure.status !== 409) {
        error = failure;
        if (!failure.status || failure.status >= 500 || failure.status === 401) break;
        continue;
      }
      const entries = [];
      if (card) {
        const { id: original, ...fields } = card;
        const id = crypto.randomUUID();
        const copy = { ...fields, id, name: card.name + ' (copia local)' };
        entries.push({ id, card: copy, state: pending(null) });
        copies++;
      } else {
        skipped++;
      }
      entries.push({ id: edit.id, card: null, state: {} });
      await writeCards(owner, entries);
    }
  }

  const after = await request('/api/cards', 'GET', undefined, owner);
  const entries = [];
  for (const item of after.cards) {
    const id = item.card?.id ?? item.id;
    const state = await getState(owner, id);
    if (state?.pending || (state?.version === item.version && !item.deleted && local.has(id)) ||
        (state?.version === item.version && item.deleted && !local.has(id))) continue;
    if (item.card) item.card.photo = await cachePhoto(item.card.photo, AbortSignal.timeout(12000), owner);
    entries.push({ id, card: item.card ?? null, state: { version: item.version } });
  }
  if (entries.length) await writeCards(owner, entries);
  redraw();
  if (copies) syncAgain = true;
  if (error) {
    notify([migration ? 'La incorporación de fichas de este dispositivo sigue en curso.' : '', 'Hay cambios pendientes.', error.message].filter(Boolean).join(' '));
  } else if (migration || copies || skipped) {
    notify([migration, copies ? `La nube conservó ${copies} fichas que habían cambiado. Tus cambios se guardaron como copias locales.` : '',
      skipped ? `Se conservaron ${skipped} fichas modificadas en la nube mientras intentabas borrarlas.` : ''].filter(Boolean).join(' '));
  } else if (/pendiente|Sin conexión/i.test($('#accountStatus').textContent)) {
    notify('Colección sincronizada.');
  }
}

export function sync() {
  if (!session?.user || !accountId || !navigator.onLine) return Promise.resolve();
  if (syncing) {
    syncAgain = true;
    return syncing;
  }
  const owner = accountId;
  syncing = serialize(async () => {
    if (owner !== accountId) return;
    try { await reconcile(owner); }
    catch (error) {
      notify('Sincronización pendiente. Tus fichas siguen en este dispositivo.');
      if (error.status === 401) await identify();
    }
  }).finally(() => {
    syncing = undefined;
    if (syncAgain) {
      syncAgain = false;
      void sync();
    }
  });
  return syncing;
}

export function initAccount() {
  showSession();
  $('#bSync').onclick = async () => {
    if (!navigator.onLine) { notify('Sin conexión. Los cambios se guardan en este dispositivo.'); return; }
    deferredImports.delete(accountId);
    $('#bSync').disabled = true;
    notify('Sincronización pendiente…');
    await sync();
    $('#bSync').disabled = false;
  };
  $('#bLocalLogin').onclick = async () => {
    try {
      await request('/api/auth/local', 'POST');
      await identify();
      void sync();
    } catch { notify('No se ha podido entrar en local.'); }
  };
  $('#bLogout').onclick = async () => {
    await serialize(async () => {
      try {
        await request('/api/auth/logout', 'POST');
        adoptSession({ ...session, user: null });
        notify('Sesión cerrada.');
      } catch { notify('No se ha podido cerrar la sesión. Inténtalo con conexión.'); }
    });
  };
  $('#bShare').onclick = async () => {
    if (!session?.user) return;
    const button = $('#bShare');
    button.disabled = true;
    try {
      const user = session.user;
      const { token } = await request('/api/share', user.share ? 'DELETE' : 'POST', undefined, user.id);
      if (session?.user?.id !== user.id) return;
      session.user.share = token;
      $('#shareStatus').textContent = token ? 'Enlace de solo lectura activo.' : 'Enlace desactivado.';
      showSession();
    } catch { $('#shareStatus').textContent = 'No se ha podido cambiar el enlace.'; }
    finally { button.disabled = false; }
  };
  $('#bCopyShare').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('#shareLink').value);
      $('#shareStatus').textContent = 'Enlace copiado.';
    } catch { $('#shareLink').select(); }
  };
  const url = new URL(location.href);
  if (url.searchParams.get('cuenta') === 'error') notify('No se ha podido entrar con Google.');
  if (url.searchParams.has('cuenta')) {
    url.searchParams.delete('cuenta');
    history.replaceState(null, '', url.pathname + url.search);
  }
  const connect = async () => {
    await identify();
    void sync();
  };
  void connect();
  window.addEventListener('online', connect);
  window.addEventListener('offline', () => {
    if (accountId) notify('Sin conexión. Los cambios se guardan en este dispositivo.');
  });
  window.addEventListener('pageshow', event => { if (event.persisted) void connect(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void connect(); });
  setInterval(() => { if (accountId && !document.hidden) void connect(); }, 60000);
}
