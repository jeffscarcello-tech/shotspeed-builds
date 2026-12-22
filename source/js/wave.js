/* CannonPulse: the picture of the sound, with the two marks you can move. New for this app.
   The top picture shows the whole shot. The lower one is a close-up of the chosen mark, for fine moves. */
(function () {
'use strict';
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
/* o: {clip, marks:{s,b}, hits, onMove(marks, done)}; draws into two canvases inside el */
function make(el, o) {
  const big = el.querySelector('.wvA'), zoom = el.querySelector('.wvB'), x = o.clip.x, from = o.clip.from, sr = o.clip.sr, len = x.length, M = { s: o.marks.s, b: o.marks.b }; let pick = 's', W = 0;
  let top = 1e-4; for (let i = 0; i < len; i++) { const v = Math.abs(x[i]); if (v > top) top = v; }
  const span = () => Math.round(sr * 0.05);
  function fitCanvas(c) { const r = c.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1); c.width = Math.max(1, Math.round(r.width * k)); c.height = Math.max(1, Math.round(r.height * k)); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return { g, w: r.width, h: r.height }; }
  function trace(g, w, h, a, z, gain) {
    g.fillStyle = css('--dim'); const n = (z - a) / w, mid = h / 2;
    for (let px = 0; px < w; px++) { let lo = 0, hi = 0; const i0 = Math.floor(a + px * n), i1 = Math.max(i0 + 1, Math.floor(a + (px + 1) * n)); for (let i = i0; i < i1; i++) { const v = x[i] || 0; if (v < lo) lo = v; if (v > hi) hi = v; }
      const f = v => Math.sign(v) * Math.pow(Math.abs(v) / gain, 0.6) * (mid - 3); const y0 = mid - f(hi), y1 = mid - f(lo); g.fillRect(px, y0, 1, Math.max(1, y1 - y0)); }   // quiet parts are drawn taller, so soft hits show
  }
  function line(g, px, h, k, w) { const c = css(k === 's' ? '--mk1' : '--mk2'), on = pick === k; g.fillStyle = c; g.fillRect(px - (on ? 1.5 : 0.75), 0, on ? 3 : 1.5, h); if (w) { const t = k === 's' ? 'Stick' : 'Boards'; g.font = '700 13px -apple-system,system-ui,sans-serif'; const tw = g.measureText(t).width + 12, tx = Math.max(0, Math.min(w - tw, px - tw / 2)), ty = k === 's' ? 0 : h - 20; g.fillRect(tx, ty, tw, 20); g.fillStyle = css('--card'); g.textBaseline = 'middle'; g.fillText(t, tx + 6, ty + 10.5); } }
  function draw() {
    let c = fitCanvas(big); W = c.w; if (!W) return; trace(c.g, c.w, c.h, 0, len, top); const at = m => (m - from) / len * c.w;
    c.g.fillStyle = css('--tx'); (o.hits || []).forEach(h => { const p = at(h.at); c.g.beginPath(); c.g.arc(p, c.h / 2, 2, 0, 7); c.g.fill(); });
    ['s', 'b'].sort(k => (k === pick ? 1 : -1)).forEach(k => line(c.g, at(M[k]), c.h, k, c.w));
    c = fitCanvas(zoom); const m = M[pick] - from, a = m - span() / 2; let zt = 1e-4; for (let i = Math.max(0, Math.floor(a)); i < Math.min(len, a + span()); i++) zt = Math.max(zt, Math.abs(x[i])); trace(c.g, c.w, c.h, a, a + span(), zt); line(c.g, c.w / 2, c.h, pick, 0);
  }
  const lim = m => Math.max(from, Math.min(from + len - 1, Math.round(m)));
  function move(k, m, done) { M[k] = lim(m); draw(); o.onMove({ s: M.s, b: M.b }, done); }
  function drag(c, begin, step) { let id = null; c.addEventListener('pointerdown', e => { if (id != null) return; id = e.pointerId; try { c.setPointerCapture(id); } catch (x1) { /* already gone */ } begin(e); }); c.addEventListener('pointermove', e => { if (e.pointerId === id) step(e); }); const end = e => { if (e.pointerId === id) { id = null; o.onMove({ s: M.s, b: M.b }, true); } }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); }
  let px0 = 0, m0 = 0;
  drag(big, e => { const r = big.getBoundingClientRect(), p = (e.clientX - r.left) / r.width * len + from; choose(Math.abs(p - M.s) <= Math.abs(p - M.b) ? 's' : 'b'); px0 = e.clientX; m0 = M[pick]; }, e => { if (Math.abs(e.clientX - px0) > 2 || M[pick] !== m0) move(pick, m0 + (e.clientX - px0) / W * len); });
  drag(zoom, e => { px0 = e.clientX; m0 = M[pick]; }, e => { if (Math.abs(e.clientX - px0) > 2 || M[pick] !== m0) move(pick, m0 - (e.clientX - px0) / W * span()); });   // here the sound moves under the line
  function choose(k) { pick = k; if (o.onPick) o.onPick(k); draw(); }
  return { draw, choose, nudge: ms => move(pick, M[pick] + ms * sr / 1000, true), set: m => { M.s = lim(m.s); M.b = lim(m.b); draw(); }, marks: () => ({ s: M.s, b: M.b }), pick: () => pick };
}
CN.wave = { make };
})();
