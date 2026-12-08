import { securityHeaders } from './security-headers.js';
import { account, development, finishGoogle, googleEnabled, localLogin, logout, startGoogle, token } from './auth.js';

const privateHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
};
const json = (body, status = 200) => Response.json(body, { status, headers: privateHeaders });
const missing = () => json({ error: 'No encontrado.' }, 404);
const opaque = /^[a-zA-Z0-9_-]{43}$/;
const versionPattern = /^[a-f0-9-]{36}$/;
const cleanCard = (id, payload) => ({ ...JSON.parse(payload), id: JSON.parse(id) });

function publicCard(card) {
  const { id, brand, name, year, img, family, season, occasion, notes } = card;
  return { id, brand, name, year, img, family, season, occasion, notes,
    data: { fragrantica: { family: card.data?.fragrantica?.family, pyramid: card.data?.fragrantica?.pyramid },
      parfumo: { pyramid: card.data?.parfumo?.pyramid } } };
}

async function collection(env, owner, share) {
  const statement = share
    ? 'SELECT * FROM cards WHERE account_id = ? AND payload IS NOT NULL'
    : 'SELECT * FROM cards WHERE account_id = ?';
  const { results } = await env.DB.prepare(statement).bind(owner).all();
  return results.map(({ id, version, payload, photo_key }) => {
    if (!payload) return { id: JSON.parse(id), version, deleted: true };
    const card = cleanCard(id, payload);
    const photo = photo_key ? (share ? '/api/public/' + share + '/photo/' : '/api/photos/') + encodeURIComponent(id) : (card.photo ?? null);
    return { card: { ...(share ? publicCard(card) : card), photo }, version };
  });
}
async function servePhoto(env, owner, id) {
  const row = await env.DB.prepare('SELECT photo_key FROM cards WHERE account_id = ? AND id = ?').bind(owner, id).first();
  const file = row?.photo_key && await env.PHOTOS.get(row.photo_key);
  if (!file) return missing();
  return new Response(file.body, { headers: { ...privateHeaders, 'Content-Type': file.httpMetadata.contentType } });
}
async function mutateCard(request, env, owner) {
  if (!request.body) return json({ error: 'Ficha no válida.' }, 400);
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let body = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 3_000_000) {
      await reader.cancel();
      return json({ error: 'La ficha es demasiado grande.' }, 413);
    }
    body += decoder.decode(value, { stream: true });
  }
  body += decoder.decode();
  let edit;
  try { edit = JSON.parse(body); } catch { return json({ error: 'Ficha no válida.' }, 400); }
  const { id, card, base, version } = edit || {};
  if (!(Number.isSafeInteger(id) || (typeof id === 'string' && id.length > 0 && id.length <= 160)) ||
      typeof version !== 'string' || !versionPattern.test(version) ||
      !(base === null || (typeof base === 'string' && versionPattern.test(base))) ||
      !(card === null || (card && typeof card.name === 'string' && card.name.trim() && typeof card.brand === 'string'))) {
    return json({ error: 'Ficha no válida.' }, 400);
  }
  const key = JSON.stringify(id);
  const old = await env.DB.prepare('SELECT version, photo_key FROM cards WHERE account_id = ? AND id = ?').bind(owner, key).first();
  if (old?.version === version) return json({ version });
  if ((old?.version ?? null) !== base) return json({ error: 'La ficha ha cambiado en la nube.' }, 409);

  let photoKey = null;
  let payload = null;
  if (card) {
    const { photo, id: ignored, ...fields } = card;
    payload = JSON.stringify(fields);
    if (new TextEncoder().encode(payload).length > 500_000) return json({ error: 'La ficha es demasiado grande.' }, 413);
    if (photo) {
      const match = typeof photo === 'string' && photo.match(/^data:(image\/(?:jpeg|png|gif|webp|avif));base64,([A-Za-z0-9+/]+={0,2})$/);
      if (match) {
        let bytes;
        try { bytes = Uint8Array.from(atob(match[2]), char => char.charCodeAt(0)); }
        catch { return json({ error: 'Foto no válida.' }, 400); }
        photoKey = token();
        await env.PHOTOS.put(photoKey, bytes, { httpMetadata: { contentType: match[1] } });
      } else if (typeof photo === 'string' && photo.length <= 2048 && /^https?:\/\//i.test(photo)) {
        fields.photo = photo;
        payload = JSON.stringify(fields);
      } else {
        return json({ error: 'Foto no válida.' }, 400);
      }
    }
  }

  let result;
  try {
    result = old
      ? await env.DB.prepare('UPDATE cards SET version = ?, payload = ?, photo_key = ? WHERE account_id = ? AND id = ? AND version = ?')
        .bind(version, payload, photoKey, owner, key, base).run()
      : await env.DB.prepare('INSERT INTO cards VALUES (?, ?, ?, ?, ?) ON CONFLICT(account_id, id) DO NOTHING')
        .bind(owner, key, version, payload, photoKey).run();
  } catch (error) {
    // An ambiguous database failure may have committed the photo reference.
    console.error('Error al escribir la ficha', error);
    return json({ error: 'No se ha podido guardar la ficha.' }, 503);
  }
  const obsolete = result.meta.changes ? old?.photo_key : photoKey;
  if (obsolete) {
    try { await env.PHOTOS.delete(obsolete); } catch (error) { console.error('Error al retirar una foto anterior', error); }
  }
  if (!result.meta.changes) {
    const current = await env.DB.prepare('SELECT version FROM cards WHERE account_id = ? AND id = ?').bind(owner, key).first();
    if (current?.version !== version) return json({ error: 'La ficha ha cambiado en la nube.' }, 409);
  }
  return json({ version });
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const { method } = request;
  const local = development(url, env);
  const canonical = env.AUTH_ORIGIN === url.origin ||
    (local && env.AUTH_ORIGIN === 'http://localhost:' + url.port);
  const google = googleEnabled(env) && env.AUTH_ORIGIN === url.origin && (url.protocol === 'https:' || local);
  if (method === 'GET' && ['/api/search', '/api/perfume'].includes(path)) {
    if (!env.SEARCH_ORIGIN) return json({ error: 'Búsqueda sin configurar.' }, 503);
    try {
      const response = await fetch(new URL(path + url.search, env.SEARCH_ORIGIN));
      const headers = new Headers(response.headers);
      headers.set('Cache-Control', 'no-store');
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      console.error('No se ha podido contactar con el buscador', env.SEARCH_ORIGIN, error);
      return json({ error: 'Buscador no disponible.' }, 502);
    }
  }
  if (['GET', 'HEAD'].includes(method) && (path === '/privacidad' || path === '/privacidad/')) {
    return env.ASSETS.fetch(new Request(new URL('/privacidad', url), { method }));
  }
  if (['GET', 'HEAD'].includes(method) && /^\/s\/[^/]+$/.test(path)) {
    const response = await env.ASSETS.fetch(new Request(new URL('/shared', url), { method }));
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(privateHeaders)) headers.set(key, value);
    return new Response(response.body, { status: response.status, headers });
  }
  if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (method !== 'GET' && (!canonical || request.headers.get('Origin') !== url.origin)) {
    return json({ error: 'Origen no permitido.' }, 403);
  }
  if (path === '/api/auth/google' && google && method === 'GET') return startGoogle(url, env);
  if (path === '/api/auth/callback' && google && method === 'GET') return finishGoogle(request, url, env);
  if (path === '/api/auth/local' && local && canonical && method === 'POST') return localLogin(request, url, env);
  if (path === '/api/auth/logout' && method === 'POST') return logout(request, url, env);

  const publicRoute = path.match(/^\/api\/public\/([^/]+)(?:\/photo\/([^/]+))?$/);
  if (method === 'GET' && publicRoute) {
    const [, share, id] = publicRoute;
    if (!opaque.test(share)) return missing();
    const owner = await env.DB.prepare('SELECT id FROM accounts WHERE share_token = ?').bind(share).first();
    if (!owner) return missing();
    return id ? servePhoto(env, owner.id, decodeURIComponent(id)) : json({ cards: await collection(env, owner.id, share) });
  }

  const user = await account(request, url, env);
  if (path === '/api/account' && method === 'GET') {
    return json({ google, local: local && canonical, user: user && { id: user.id, name: user.name, share: user.share_token } });
  }
  const expected = request.headers.get('X-Colonias-Account');
  if (!user || (expected && expected !== user.id)) return json({ error: 'Entra en tu cuenta.' }, 401);
  if (path === '/api/cards' && method === 'GET') return json({ cards: await collection(env, user.id) });
  if (path === '/api/cards' && method === 'PUT') return mutateCard(request, env, user.id);
  if (path.startsWith('/api/photos/') && method === 'GET') return servePhoto(env, user.id, decodeURIComponent(path.slice('/api/photos/'.length)));
  if (path === '/api/share' && ['POST', 'DELETE'].includes(method)) {
    const result = await env.DB.prepare(method === 'POST'
      ? 'UPDATE accounts SET share_token = coalesce(share_token, ?) WHERE id = ? RETURNING share_token'
      : 'UPDATE accounts SET share_token = NULL WHERE id = ? RETURNING share_token')
      .bind(...(method === 'POST' ? [token(), user.id] : [user.id])).first();
    return json({ token: result.share_token });
  }
  return missing();
}

export default {
  async fetch(request, env) {
    let response;
    try { response = await handle(request, env); }
    catch (error) {
      console.error(error);
      response = json({ error: 'Servicio temporalmente no disponible.' }, 503);
    }
    const secured = new Response(response.body, response);
    const privateResponse = response.headers.get('Referrer-Policy') === 'no-referrer';
    for (const [name, value] of Object.entries(securityHeaders)) {
      if (name !== 'Referrer-Policy' || !privateResponse) secured.headers.set(name, value);
    }
    return secured;
  },
};
