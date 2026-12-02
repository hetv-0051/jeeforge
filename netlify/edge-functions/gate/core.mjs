/* JEEForge premium-content gate — pure Web APIs (fetch, crypto.subtle), so it runs on Netlify Edge (Deno)
   and in Node tests. No service account: the user's own Firebase ID token is verified here (RS256, Google keys),
   then the same token reads the user's server-written plan and exam from RTDB (the rules let owners read them).

   Who gets what (must match the app: jfAdvUnlocked / jfPyqAllowed and plans.config.json features.pyq_jee_advanced):
     scope "adv" = plan ≥ basic (Plus/Pro, not expired) and exam JEE_ADV → Advanced papers, practice_ADV, Advanced images
     scope "pc"  = plan ≥ basic (Plus/Pro, not expired) and exam NEET    → practice_JEE_PC, Advanced images
     v8.3: the JEE Advanced section is for students who chose JEE Advanced, on Plus or Pro (JEE Main students: none).
   After a Bearer check passes, an HMAC cookie (Path=/data/pyq, ≤ 6 h, never past plan expiry) lets <img> tags load. */

export const PLAN_RANK = { free: 0, basic: 1, pro: 2, max: 3 };
export const MIN_PLAN = 'basic';                      // = plans.config.json features.pyq_jee_advanced (checked by a test)
export const COOKIE = 'jf_gate';
export const COOKIE_TTL_MS = 6 * 3600 * 1000;
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const enc = new TextEncoder();

/* Which resource a path is. Path is decoded and lower-cased first so encoded or re-cased variants cannot slip past. */
export function classify(rawPath) {
  let p;
  try { p = decodeURIComponent(rawPath); } catch (e) { return 'bad'; }
  if (/\\|\0/.test(p) || /(^|\/)\.\.?(\/|$)/.test(p)) return 'bad';
  p = p.replace(/\/{2,}/g, '/').toLowerCase();
  if (p === '/api/gate') return 'ping';
  if (!p.startsWith('/data/pyq/')) return 'public';
  const r = p.slice('/data/pyq/'.length);
  if (r.startsWith('jee_adv/') || r === 'practice_adv.json' || r === 'practice_jee.json') return 'adv';
  if (r === 'practice_jee_pc.json') return 'pc';
  if (r.startsWith('img/adv/') || r.startsWith('img/advold/') || r.startsWith('fig/')) return 'img';
  if (r.startsWith('img/main/') || r.startsWith('img/neet/') || r.startsWith('jee_main/') || r.startsWith('neet/') ||
      r === 'index.json' || r === 'practice_main.json' || r === 'practice_neet.json') return 'public';
  return 'img';   // anything new under /data/pyq is gated until it is listed as public above
}
export function allowedFor(kind, scope) {
  if (kind === 'adv') return scope === 'adv';
  if (kind === 'pc') return scope === 'pc';
  if (kind === 'img' || kind === 'ping') return scope === 'adv' || scope === 'pc';
  return false;
}
export function scopeFor(planRec, examRec, now) {
  if (!planRec || typeof planRec !== 'object') return null;
  let plan = planRec.plan === 'plus' ? 'basic' : planRec.plan;
  if (!(plan in PLAN_RANK) || PLAN_RANK[plan] < PLAN_RANK[MIN_PLAN]) return null;
  if (!(typeof planRec.planExpiresAt === 'number' && planRec.planExpiresAt > now)) return null;
  const exam = examRec && examRec.exam;
  if (exam === 'JEE_ADV') return 'adv';
  if (exam === 'NEET') return 'pc';
  return null;   // no server exam record yet: the app writes it at login (v7.6 exam lock)
}

/* ── base64url + HMAC cookie ── */
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
async function hmacKey(secret) { return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }
export async function makeCookie(secret, uid, scope, exp) {
  const body = b64u(enc.encode(JSON.stringify({ u: uid, s: scope, e: exp })));
  const sig = b64u(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body)));
  return body + '.' + sig;
}
export async function readCookie(secret, value, now) {
  if (!value || typeof value !== 'string' || value.length > 600) return null;
  const [body, sig, extra] = value.split('.');
  if (!body || !sig || extra !== undefined) return null;
  let ok = false;
  try { ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64u(sig), enc.encode(body)); } catch (e) { return null; }
  if (!ok) return null;
  let d; try { d = JSON.parse(new TextDecoder().decode(unb64u(body))); } catch (e) { return null; }
  if (!d || typeof d.e !== 'number' || d.e <= now || (d.s !== 'adv' && d.s !== 'pc')) return null;
  return d;
}
export function getCookie(header, name) {
  const m = String(header || '').split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? m.slice(name.length + 1) : null;
}

/* ── Firebase ID token (RS256) ── */
let _jwks = null, _jwksExp = 0;
export function _resetJwksCache() { _jwks = null; _jwksExp = 0; }
async function jwks(fetchFn, now) {
  if (_jwks && now < _jwksExp) return _jwks;
  const r = await fetchFn(JWKS_URL);
  if (!r.ok) throw new Error('jwks ' + r.status);
  const j = await r.json();
  const m = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  _jwks = j.keys || []; _jwksExp = now + Math.min(6 * 3600, m ? +m[1] : 3600) * 1000;
  return _jwks;
}
export async function verifyIdToken(token, projectId, fetchFn, now) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  let h, p;
  try { h = JSON.parse(new TextDecoder().decode(unb64u(parts[0]))); p = JSON.parse(new TextDecoder().decode(unb64u(parts[1]))); } catch (e) { return null; }
  if (h.alg !== 'RS256' || !h.kid) return null;
  const t = Math.floor(now / 1000);
  if (p.aud !== projectId || p.iss !== 'https://securetoken.google.com/' + projectId) return null;
  if (!(p.exp > t) || !(p.iat <= t + 300) || !(p.auth_time <= t + 300)) return null;
  if (typeof p.sub !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(p.sub)) return null;
  const jwk = (await jwks(fetchFn, now)).find((k) => k.kid === h.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
  return ok ? p.sub : null;
}

/* ── The decision ──
   env: { secret, projectId, dbUrl }   deps: { fetch, now }
   Returns { allow, status, body?, setCookie? }. Fails closed. */
export async function decide({ path, authorization, cookieHeader }, env, deps) {
  const kind = classify(path);
  if (kind === 'public') return { allow: true };
  if (kind === 'bad') return { allow: false, status: 400, body: { error: 'bad_path' } };
  if (!env.secret || env.secret.length < 32 || !env.projectId || !env.dbUrl) return { allow: false, status: 503, body: { error: 'gate_not_configured' } };
  const now = deps.now();
  const bearer = /^Bearer\s+(\S+)$/i.exec(authorization || '');
  if (bearer) {
    let uid;
    try { uid = await verifyIdToken(bearer[1], env.projectId, deps.fetch, now); } catch (e) { return { allow: false, status: 503, body: { error: 'auth_unavailable' } }; }
    if (!uid) return { allow: false, status: 401, body: { error: 'invalid_token' } };
    let plan, exam;
    try {
      const q = '.json?auth=' + encodeURIComponent(bearer[1]);
      const [rp, re] = await Promise.all([deps.fetch(env.dbUrl + '/users/' + uid + '/plan' + q), deps.fetch(env.dbUrl + '/users/' + uid + '/exam' + q)]);
      if (!rp.ok || !re.ok) return { allow: false, status: 503, body: { error: 'db_unavailable' } };
      plan = await rp.json(); exam = await re.json();
    } catch (e) { return { allow: false, status: 503, body: { error: 'db_unavailable' } }; }
    const scope = scopeFor(plan, exam, now);
    if (!scope || !allowedFor(kind, scope)) return { allow: false, status: 403, body: { error: scope ? 'not_for_your_exam' : 'pro_required' } };
    const exp = Math.min(now + COOKIE_TTL_MS, plan.planExpiresAt);
    const value = await makeCookie(env.secret, uid, scope, exp);
    const maxAge = Math.max(1, Math.floor((exp - now) / 1000));
    return { allow: true, setCookie: COOKIE + '=' + value + '; Path=/data/pyq; Max-Age=' + maxAge + '; HttpOnly; Secure; SameSite=Strict' };
  }
  const c = await readCookie(env.secret, getCookie(cookieHeader, COOKIE), now);
  if (c && allowedFor(kind, c.s)) return { allow: true };
  return { allow: false, status: c ? 403 : 401, body: { error: c ? 'not_for_your_exam' : 'sign_in_required' } };
}
