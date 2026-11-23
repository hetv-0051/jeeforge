/* Netlify Edge Function: gates premium PYQ files (see core.mjs for the rules).
   Needs the site env var JF_GATE_SECRET (random, 32+ chars). Without it every gated file answers 503 (fails closed). */
import { decide, classify } from './core.mjs';

const envGet = (k) => (globalThis.Netlify && Netlify.env.get(k)) || (globalThis.Deno && Deno.env.get(k)) || '';

export default async (request, context) => {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  if (classify(url.pathname) === 'public') return;   // free / own-exam files: served as normal static files
  const env = {
    secret: envGet('JF_GATE_SECRET'),
    projectId: envGet('JF_FIREBASE_PROJECT_ID') || 'jeeforge-v-8bf02',
    dbUrl: envGet('JF_FIREBASE_DB_URL') || 'https://jeeforge-v-8bf02-default-rtdb.asia-southeast1.firebasedatabase.app'
  };
  const d = await decide({ path: url.pathname, authorization: request.headers.get('authorization'), cookieHeader: request.headers.get('cookie') },
    env, { fetch: (u) => fetch(u), now: () => Date.now() });
  if (!d.allow) {
    return new Response(JSON.stringify(d.body), { status: d.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  if (classify(url.pathname) === 'ping') {
    const h = new Headers({ 'cache-control': 'no-store' });
    if (d.setCookie) h.append('set-cookie', d.setCookie);
    return new Response(null, { status: 204, headers: h });
  }
  const res = await context.next();
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'private, no-store');
  out.headers.set('vary', 'Authorization, Cookie');
  if (d.setCookie) out.headers.append('set-cookie', d.setCookie);
  return out;
};

export const config = {
  // Every path: Netlify serves static files case-insensitively (/DATA/pyq/... = /data/pyq/...), so a lower-case path
  // filter can be bypassed. classify() lower-cases and lets public paths through at once. Only the big public image
  // folders skip the function (fewer edge invocations); an upper-case spelling of them still runs the check.
  path: '/*',
  excludedPath: ['/data/pyq/img/main/*', '/data/pyq/img/neet/*', '/vendor/*', '/icons/*', '/img/*', '/__/*', '/v1/*']
};
