const databases = new Map();

function openDB(accountId) {
  const name = accountId ? 'colonias-cuenta-' + accountId : 'colonias';
  if (!databases.has(name)) {
    const opening = new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('c')) db.createObjectStore('c', { keyPath: 'id' });
        db.createObjectStore('sync');
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          databases.delete(name);
        };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => {
      databases.delete(name);
      throw error;
    });
    databases.set(name, opening);
  }
  return databases.get(name);
}

async function transaction(accountId, mode, action) {
  const db = await openDB(accountId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['c', 'sync'], mode);
    const result = action(tx.objectStore('c'), tx.objectStore('sync'));
    tx.oncomplete = () => resolve(result?.result);
    tx.onabort = () => reject(tx.error);
  });
}

export const readCard = (accountId, id) => transaction(accountId, 'readonly', cards => cards.get(id));
export const allCards = accountId => transaction(accountId, 'readonly', cards => cards.getAll());
export const getState = (accountId, key) => transaction(accountId, 'readonly', (_, sync) => sync.get(key));
export const setState = (accountId, key, value) =>
  transaction(accountId, 'readwrite', (_, sync) => sync.put(value, key));

export function writeCards(accountId, entries, marker) {
  return transaction(accountId, 'readwrite', (cards, sync) => {
    for (const { id, card, state } of entries) {
      if (card) cards.put(card);
      else cards.delete(id);
      if (state) sync.put(state, id);
    }
    if (marker) sync.put(true, [marker]);
  });
}

let queue = Promise.resolve();
export function serialize(action) {
  const run = queue.then(() => navigator.locks ? navigator.locks.request('colonias-write', action) : action());
  queue = run.catch(() => {});
  return run;
}

export async function pendingCards(accountId) {
  const db = await openDB(accountId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sync', 'readonly');
    const pending = [];
    const cursor = tx.objectStore('sync').openCursor();
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) return;
      if (item.value?.pending) pending.push({ id: item.key, ...item.value });
      item.continue();
    };
    tx.oncomplete = () => resolve(pending);
    tx.onabort = () => reject(tx.error);
  });
}
