/* CannonPulse site Worker (loader). Serves the app from D1, so app updates never need a Worker deploy.
   Copied from StackPulse l3 and CrankPulse c11, cut down to what Stage 1 needs. No players, no scores and no sound here. */
/* ---------- Settings ---------- */
const LOADER = 'c1';                 // loader version (shown in /api/health)
const APP_KIND = 'cannonpulse';      // only CannonPulse app files can be installed here
/* ------------------------------ */
let appCache = null, appChecked = 0;
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()', 'X-Robots-Tag': 'noindex' };
/* the page may only talk to its own site, and can't be shown inside another one */
const PAGE = { 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };
const res = (body, type, extra) => new Response(body, { headers: Object.assign({ 'Content-Type': type, 'Cache-Control': 'no-cache' }, SEC, extra || {}) });
const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, SEC) });
const b64bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function loadApp(db) {
  if (appCache && Date.now() - appChecked < 15000) return appCache;
  await db.prepare('CREATE TABLE IF NOT EXISTS appmeta (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
  await db.prepare('CREATE TABLE IF NOT EXISTS apppart (ver TEXT NOT NULL, i INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (ver, i))').run();
  const m = await db.prepare("SELECT v FROM appmeta WHERE k = 'cur'").first();
  appChecked = Date.now();
  if (!m) return (appCache = null);
  const cur = JSON.parse(m.v);
  if (appCache && appCache.ver === cur.ver) return appCache;
  const rows = (await db.prepare('SELECT d FROM apppart WHERE ver = ?1 ORDER BY i').bind(cur.ver).all()).results || [];
  if (rows.length !== cur.n) return appCache;
  try { const b = JSON.parse(rows.map(r => r.d).join('')); if (b.app === APP_KIND) { b.ver = cur.ver; appCache = b; } } catch (e) { /* keep serving the one we have */ }
  return appCache;
}
export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'not_allowed' }, 405);
    const p = new URL(request.url).pathname, app = await loadApp(env.DB);
    if (p === '/api/health') {
      const g = await env.DB.prepare("SELECT v FROM appmeta WHERE k = 'ghlast'").first().catch(() => null);
      return json({ ok: !!app, app: APP_KIND, build: app ? app.build : null, label: app ? app.label : null, loader: LOADER, updater: g ? JSON.parse(g.v) : null });
    }
    if (p.startsWith('/api/')) return json({ error: 'not_found' }, 404);
    if (!app) return res('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>CannonPulse</title><body style="font-family:-apple-system,sans-serif;text-align:center;padding:60px 20px;background:#0d0b08;color:#fff7e6"><h2>CannonPulse</h2><p>Almost ready. The first version is being installed. Try again in a minute.</p>', 'text/html; charset=utf-8', PAGE);
    if (p === '/' || p === '/index.html') {
      const tag = '"' + app.ver + '"';
      if (request.headers.get('If-None-Match') === tag) return new Response(null, { status: 304, headers: Object.assign({ ETag: tag, 'Cache-Control': 'no-cache' }, SEC, PAGE) });
      return res(app.html, 'text/html; charset=utf-8', Object.assign({ ETag: tag }, PAGE));
    }
    if (p === '/sw.js') return res(app.sw, 'application/javascript; charset=utf-8');
    if (p === '/manifest.webmanifest') return res(app.manifest, 'application/manifest+json');
    if (p === '/icon.svg') return res(app.icon_svg, 'image/svg+xml');
    if (p === '/icon-192.png') return res(b64bytes(app.i192), 'image/png');
    if (p === '/icon-512.png') return res(b64bytes(app.i512), 'image/png');
    if (p === '/apple-touch-icon.png' || p === '/apple-touch-icon-precomposed.png') return res(b64bytes(app.apple), 'image/png');
    return new Response('Not found', { status: 404, headers: SEC });
  }
};
