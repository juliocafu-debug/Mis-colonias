const text = new TextEncoder();
const lifetime = 30 * 24 * 60 * 60;
const issuer = 'https://accounts.google.com';

export const now = () => Math.floor(Date.now() / 1000);
function base64(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function decode(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}
export const token = () => base64(crypto.getRandomValues(new Uint8Array(32)));
const hash = async value => base64(new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(value))));

export function development(url, env) {
  return env.LOCAL_LOGIN === 'true' && url.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}
export function googleEnabled(env) {
  return Boolean(env.AUTH_ORIGIN && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}
function cookieName(url, name) {
  return url.protocol === 'https:' ? '__Host-colonias-' + name : 'colonias-' + name;
}
function cookie(url, name, value, maxAge) {
  return `${cookieName(url, name)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` +
    (url.protocol === 'https:' ? '; Secure' : '');
}
function readCookie(request, url, name) {
  const prefix = cookieName(url, name) + '=';
  return request.headers.get('Cookie')?.split(';').map(part => part.trim())
    .find(part => part.startsWith(prefix))?.slice(prefix.length);
}
function redirect(path, cookies) {
  const headers = new Headers({ Location: path, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
}
export async function account(request, url, env) {
  const value = readCookie(request, url, 'session');
  if (!value) return null;
  return env.DB.prepare(`SELECT accounts.* FROM accounts JOIN sessions ON accounts.id = sessions.account_id
    WHERE sessions.hash = ? AND sessions.expires > ?`).bind(await hash(value), now()).first();
}
export async function logout(request, url, env) {
  const value = readCookie(request, url, 'session');
  if (value) await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(await hash(value)).run();
  return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie(url, 'session', '', 0), 'Cache-Control': 'no-store' } });
}
async function signIn(request, url, env, id, name, clearLogin = false) {
  const value = token();
  const old = readCookie(request, url, 'session');
  await env.DB.batch([
    env.DB.prepare('INSERT INTO accounts (id, name) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name').bind(id, name),
    env.DB.prepare('DELETE FROM sessions WHERE expires <= ? OR hash = ?').bind(now(), old ? await hash(old) : ''),
    env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await hash(value), id, now() + lifetime),
  ]);
  const cookies = [cookie(url, 'session', value, lifetime)];
  if (!clearLogin) return new Response(null, { status: 204, headers: { 'Set-Cookie': cookies[0], 'Cache-Control': 'no-store' } });
  cookies.push(cookie(url, 'login', '', 0));
  return redirect('/?cuenta=ok', cookies);
}
export function localLogin(request, url, env) {
  return signIn(request, url, env, 'local:julio', 'Cuenta local');
}
export async function startGoogle(url, env) {
  const flow = token();
  const state = token();
  const nonce = token();
  const verifier = token();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM login_attempts WHERE expires <= ?').bind(now()),
    env.DB.prepare('INSERT INTO login_attempts VALUES (?, ?, ?, ?, ?)').bind(await hash(flow), state, nonce, verifier, now() + 600),
  ]);
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: env.AUTH_ORIGIN + '/api/auth/callback',
    response_type: 'code', scope: 'openid email profile', state, nonce,
    code_challenge: await hash(verifier), code_challenge_method: 'S256',
  });
  return redirect(issuer + '/o/oauth2/v2/auth?' + params, [cookie(url, 'login', flow, 600)]);
}

async function verifyIdentity(jwt, nonce, clientId) {
  const parts = typeof jwt === 'string' ? jwt.split('.') : [];
  if (parts.length !== 3) throw new Error('Invalid ID token');
  const decoder = new TextDecoder();
  const header = JSON.parse(decoder.decode(decode(parts[0])));
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Invalid key');
  const response = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!response.ok) throw new Error('Google keys unavailable');
  const { keys } = await response.json();
  const jwk = keys.find(key => key.kid === header.kid && key.kty === 'RSA');
  if (!jwk) throw new Error('Unknown key');
  const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
  if (!await crypto.subtle.verify(algorithm, key, decode(parts[2]), text.encode(parts.slice(0, 2).join('.')))) {
    throw new Error('Invalid signature');
  }
  const claims = JSON.parse(decoder.decode(decode(parts[1])));
  if (![issuer, 'accounts.google.com'].includes(claims.iss) || claims.aud !== clientId ||
      (claims.azp && claims.azp !== clientId) || !Number.isFinite(claims.exp) || claims.exp <= now() ||
      !Number.isFinite(claims.iat) || claims.iat > now() + 60 || claims.nonce !== nonce ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) {
    throw new Error('Invalid claims');
  }
  return claims;
}
export async function finishGoogle(request, url, env) {
  try {
    const flow = readCookie(request, url, 'login');
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    if (!flow || !code || !state) throw new Error('Incomplete login');
    const attempt = await env.DB.prepare(`DELETE FROM login_attempts
      WHERE hash = ? AND state = ? AND expires > ? RETURNING nonce, verifier`)
      .bind(await hash(flow), state, now()).first();
    if (!attempt) throw new Error('Invalid state');
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: env.AUTH_ORIGIN + '/api/auth/callback', grant_type: 'authorization_code',
        code_verifier: attempt.verifier,
      }),
    });
    if (!response.ok) throw new Error('Google token exchange failed');
    const { id_token } = await response.json();
    const identity = await verifyIdentity(id_token, attempt.nonce, env.GOOGLE_CLIENT_ID);
    return await signIn(request, url, env, 'google:' + identity.sub,
      String(identity.name || (identity.email_verified ? identity.email : '') || 'Cuenta de Google').slice(0, 200), true);
  } catch {
    return redirect('/?cuenta=error', [cookie(url, 'login', '', 0)]);
  }
}
