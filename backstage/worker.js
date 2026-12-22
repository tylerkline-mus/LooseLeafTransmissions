// Storage for the Living Classical backstage.
// Needs two things in Settings: an R2 binding named SHOWS and a secret named BACKSTAGE_PASSWORD.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Version',
  'Access-Control-Expose-Headers': 'X-Version',
  'Access-Control-Max-Age': '86400',
};
const NAME = '(\\d{4}-\\d\\d-\\d\\d-(?:b|t|h1|h2)-[a-z0-9]{8,20}\\.(?:webp|jpg))$';
const IMG = new RegExp('^/img/' + NAME), OWN = new RegExp('^/private/img/' + NAME);
const LIMIT = 6 * 1024 * 1024; // largest single file accepted

const say = (status, text, more = {}) =>
  new Response(text, { status, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...more } });

async function allowed(request, env) {
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const hash = (t) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  const [a, b] = await Promise.all([hash(given), hash(encodeURIComponent(env.BACKSTAGE_PASSWORD))]);
  return crypto.subtle.timingSafeEqual(a, b);
}

// What visitors may see today: everything for shows that have started,
// and only the early composers and teaser for the very next one.
export function visible(data, today) {
  const shows = {}, week = new Date(new Date(today + 'T12:00Z').getTime() + 7 * 864e5).toISOString().slice(0, 10);
  let next = null;
  for (const [d, s] of Object.entries(data.shows || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (d <= today) shows[d] = { note: s.note || '', mix: s.mix || '', img: s.img || {} };
    else if (!next && d <= week) next = { d, early: s.early || [], tease: s.tease || '' };
  }
  return { shows, next };
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url), method = request.method;
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    const missing = [];
    if (!env.SHOWS || !env.SHOWS.get) missing.push('the R2 binding named SHOWS');
    if (!env.BACKSTAGE_PASSWORD) missing.push('the secret named BACKSTAGE_PASSWORD');
    if (missing.length) return say(500, 'Almost there. Still missing: ' + missing.join(' and ') + '.');
    if (pathname === '/') return say(200, 'Ready. The Living Classical backstage is connected.');

    try {
      if (pathname === '/public.json' && method === 'GET') {
        const file = await env.SHOWS.get('data.json');
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
        return say(200, JSON.stringify(visible(file ? await file.json() : {}, today)), { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' });
      }
      const seen = pathname.match(IMG);
      if (seen && method === 'GET') {
        const file = await env.SHOWS.get('img/' + seen[1], { onlyIf: request.headers });
        if (!file) return say(404, 'Not found');
        const headers = new Headers(CORS);
        file.writeHttpMetadata(headers);
        headers.set('ETag', file.httpEtag);
        headers.set('X-Content-Type-Options', 'nosniff');
        headers.set('Cache-Control', 'public, max-age=31536000, immutable');
        return new Response(file.body || null, { status: file.body ? 200 : 304, headers });
      }

      // Everything below is private.
      if (!pathname.startsWith('/private/')) return say(404, 'Not found');
      if (!(await allowed(request, env))) return say(401, 'Wrong password');
      if (Number(request.headers.get('Content-Length') || 0) > LIMIT) return say(413, 'That file is too large');
      const body = method === 'PUT' ? await request.arrayBuffer() : null;
      if (body && (!body.byteLength || body.byteLength > LIMIT)) return say(413, 'That file is empty or too large');

      if (pathname === '/private/data' && method === 'GET') {
        const file = await env.SHOWS.get('data.json');
        return file
          ? new Response(file.body, { headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Version': file.etag } })
          : say(200, 'null', { 'X-Version': 'new' });
      }
      if (pathname === '/private/data' && method === 'PUT') {
        JSON.parse(new TextDecoder().decode(body)); // never store something the page can't read
        // Only save over the version that was opened, so two devices can't erase each other's work.
        const version = request.headers.get('X-Version') || 'new', now = await env.SHOWS.get('data.json');
        if ((now ? now.etag : 'new') !== version) return say(409, 'Changed somewhere else');
        if (now) {
          const day = 'backups/' + new Date().toISOString().slice(0, 10) + '.json'; // how each day began
          if (!(await env.SHOWS.head(day))) await env.SHOWS.put(day, await now.arrayBuffer());
        }
        const onlyIf = now ? { etagMatches: version } : { etagDoesNotMatch: '*' };
        const saved = await env.SHOWS.put('data.json', body, { onlyIf, httpMetadata: { contentType: 'application/json' } });
        return saved ? say(200, 'Saved', { 'X-Version': saved.etag }) : say(409, 'Changed somewhere else');
      }
      const own = pathname.match(OWN);
      if (own && method === 'PUT') {
        await env.SHOWS.put('img/' + own[1], body, { httpMetadata: { contentType: own[1].endsWith('.webp') ? 'image/webp' : 'image/jpeg' } });
        return say(200, 'Stored');
      }
      if (own && method === 'DELETE') { await env.SHOWS.delete('img/' + own[1]); return say(200, 'Deleted'); }
      return say(404, 'Not found');
    } catch (error) {
      return say(500, 'Something went wrong: ' + error.message);
    }
  },
};
