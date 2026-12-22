/* CannonPulse: check a shot against a slow-motion video. New for this app. The video is only opened on the phone, never sent. */
(function () {
'use strict';
const SLOW = [1, 2, 4, 8];
/* a video can be saved in real time or already stretched. The app's own time tells which: the closest of 1, 2, 4 or 8 times slower */
function guess(dt, flight) { if (!(dt > 0) || !(flight > 0)) return 1; return SLOW.reduce((a, b) => Math.abs(Math.log(dt / b / flight)) < Math.abs(Math.log(dt / a / flight)) ? b : a); }
/* steps one real picture at a time, whatever the frame rate. It always knows the time of the picture that is on the screen right now,
   even when the phone draws it late, so a mark can't land on the picture before or after */
function stepper(v) {
  let shown = null, drawn = 0, busy = false, len = 0, poke = null; const rv = !!v.requestVideoFrameCallback;
  const watch = () => v.requestVideoFrameCallback((n, m) => { shown = m.mediaTime; drawn++; if (poke) poke(); watch(); }); if (rv) watch();
  const seek = t => new Promise(ok => { const was = drawn; let there = false, late, done = false; const max = setTimeout(() => end(), 1500);
    const end = () => { if (done) return; done = true; clearTimeout(max); clearTimeout(late); poke = null; v.removeEventListener('seeked', at); if (!rv) shown = v.currentTime; ok(); }, at = () => { there = true; if (!rv || drawn > was) end(); else late = setTimeout(end, 120); };   // same picture: nothing new is drawn
    poke = () => { if (there) end(); }; v.addEventListener('seeked', at); v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 0.0005, t)); });
  const time = () => (shown == null ? v.currentTime : shown);
  async function to(t) { await seek(t); return time(); }
  async function step(dir) { if (busy) return time(); busy = true; const a = time(), way = dir > 0 && len ? [len] : []; for (let k = 1; k <= 10; k++) way.push(k / 240);
    try { for (const d of way) { await seek(a + dir * d + 0.0005); const m = Math.abs(time() - a); if (m > 0.0005) { len = m < 0.05 ? m : len; break; } } } finally { busy = false; } return time(); }
  return { to, step, time };
}
CN.video = { guess, stepper, SLOW };
})();
