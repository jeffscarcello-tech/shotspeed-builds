// The whole chain in a real browser: made-up shots played through a fake microphone, set up by tapping like a person would.
// Run: node source/tests/browser/sound.test.mjs
import { startSite, installBuild } from '../harness.mjs'; import * as K from './kit.mjs'; import * as G from '../sounds.mjs';
let fails = 0, checks = 0; const log = (ok, n, x) => { checks++; if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok || x == null ? '' : '\n     ' + x)); }; const S = K.S;
const site = await startSite(); await installBuild(site.DB, K.DIST);
const on = page => page.waitForFunction(() => ['on', 'test'].includes(__CNP.ui.mode), null, { timeout: 8000 });
const near = (v, w, e) => Math.abs(v - w) <= Math.max(e, 0.6);
/* ---------- A: set up by tapping, test shot by sound, then seven things in a row ---------- */
async function partA() {
  const g = S.geo({ d: 33 * 0.3048, place: 'beside', ps: 3 * 0.3048, tc: -5 }), tr = new G.Track(31, 9), add = (sec, at, f) => { const t = new G.Track(sec, at * 10 + 3); f(t); tr.add(at, t.x); };
  add(3, 2, t => G.shot(t, 0.2, 55, g, S)); add(3, 5.5, t => G.shot(t, 0.2, 71, g, S)); add(3, 9, t => G.shot(t, 0.2, 48, g, S, { s: .35, b: .35 })); add(3, 12.5, t => G.shot(t, 0.2, 60, g, S, { noBoards: true }));
  add(3, 16, t => { G.shot(t, 0.2, 93, g, S); t.x = G.room(t.x, t.r); }); add(3.4, 19.5, t => t.add(0, G.voice(t.r, 3.2), 0.03)); add(3, 23.5, t => { G.shot(t, 0.5, 64, g, S); t.add(0, G.voice(t.r, 2.8), 0.012); }); tr.floor(0.0008).clip16();
  const b = await K.micBrowser(K.wavFile(tr.x, 'seven.wav')), { page, errs, ctx } = await K.openPhone(b, site, null), sent = [];
  page.on('request', r => { if (!r.url().startsWith('blob:')) sent.push([r.method(), r.url(), r.postData()]); });
  await page.tap('#bSet'); await page.fill('#suD', '33'); await page.tap('#suN'); await page.fill('#suS', '3'); for (let i = 0; i < 6; i++) await page.tap('#suCd'); await page.tap('#suCu'); log(await page.inputValue('#suC') === '-5', 'temperature buttons: 6 down, 1 up from 0 is -5'); await page.tap('#suN'); await page.tap('#suN'); await on(page);
  log(await page.evaluate(() => __CNP.ui.show) === 'TEST', 'after the three steps the scoreboard says TEST'); await page.waitForSelector('#tsY', { timeout: 9000 }); const said = await page.textContent('#tsV');
  log(near(parseFloat(said.match(/[\d.]+/)[0]), 55, 1), 'the test shot is heard by itself: ' + said); await page.tap('#tsY'); await on(page); log(await page.evaluate(() => __CNP.ui.show) === 'READY', 'Looks right: straight to READY');
  await page.waitForFunction(() => __CNP.st().shots.filter(r => r.k === 'shot').length >= 5, null, { timeout: 34000 }).catch(() => {}); await page.waitForTimeout(2500);
  const r = (await page.evaluate(() => __CNP.st().shots)).reverse(), want = [55, 71, 48, null, 93, 64], got = r.map(x => (x.k === 'shot' ? x.v.toFixed(1) + '±' + x.e.toFixed(1) : 'missed:' + x.why)).join(', ');
  log(r.length === 6, 'seven sounds: five shots, one missed boards, and talking alone shows nothing', got); want.forEach((w, i) => { const x = r[i]; if (!x) return; if (w == null) log(x.k === 'miss' && x.why === 'one' && x.v == null, 'stick hit but no boards: "Didn\'t catch that", no speed', got); else log(x.k === 'shot' && near(x.v, w, x.e), `${w} km/h shot reads ${x.v && x.v.toFixed(1)}, give or take ${x.e && x.e.toFixed(1)}`, got); });
  log(await page.evaluate(() => __CNP.ui.mode) === 'on', 'it got ready for each next shot by itself, no taps');
  log(sent.every(x => x[0] === 'GET' && !x[2] && x[1].startsWith(site.url)), 'nothing was sent anywhere: only page loads from its own site (' + sent.length + ')', JSON.stringify(sent.slice(0, 4)));
  const kept = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); return o; }), st = JSON.parse(kept.cnp_state); let longest = 0; (function walk(v) { if (Array.isArray(v)) { if (v.every(x => typeof x === 'number')) longest = Math.max(longest, v.length); v.forEach(walk); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(st);
  log(Object.keys(kept).join() === 'cnp_state' && longest <= 16 && kept.cnp_state.length < 6000, 'no sound is saved on the phone: only the numbers (' + kept.cnp_state.length + ' characters)', longest + ' ' + kept.cnp_state.slice(0, 300));
  log(!errs.length, 'no page or console errors', errs.join(' | ')); await ctx.close(); await b.close();
}
/* ---------- B: the phone says no, takes the microphone away, or keeps its clean-up on ---------- */
async function partB() {
  const b = await K.micBrowser(null), st = { set: K.SET, T: K.T0(), theme: 'dark' }, all = [];
  const no = async (name, init, want) => { const { ctx, page, errs } = await K.openPhone(b, site, st); await page.evaluate(init); await page.tap('#bGo'); await page.waitForFunction(() => __CNP.ui.mode === 'off' && __CNP.ui.msg, null, { timeout: 6000 }).catch(() => {}); const u = await page.evaluate(() => ({ m: __CNP.ui.mode, t: document.querySelector('.sbm').textContent, go: !!document.querySelector('#bGo') })); log(u.m === 'off' && want.test(u.t) && u.go, name + ': says why, and the button is there to try again', u.t); all.push(...errs); await ctx.close(); };
  await no('microphone refused', () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotAllowedError')); }, /Settings, Apps, Safari, Microphone/);
  await no('no microphone', () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotFoundError')); }, /No microphone was found/);
  await no('microphone busy', () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', 'NotReadableError')); }, /busy/);
  await no('sound asleep', () => { Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' }); }, /Tap the button once more/);
  { const { ctx, page, errs } = await K.openPhone(b, site, st); await page.evaluate(() => { const f = MediaStreamTrack.prototype.getSettings; MediaStreamTrack.prototype.getSettings = function () { return { ...f.call(this), echoCancellation: true, autoGainControl: true }; }; }); await page.tap('#bGo'); await on(page); log(/kept echo cancelling and automatic volume on/.test(await page.textContent('.warn')), 'a phone that keeps its clean-up on: a warning names what', await page.textContent('.main'));
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); const u = await page.evaluate(() => [__CNP.ui.mode, CN.mic.on(), document.querySelector('.sbm').textContent]); log(u[0] === 'off' && !u[1] && /only listens while this page is open/.test(u[2]), 'the app goes to the background: the microphone is off', u.join(' '));
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await page.tap('#bGo'); await on(page); const asked = await page.evaluate(async () => { let c = null; const f = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = o => { c = o; return f(o); }; __CNP.stopListen(); await __CNP.listen('on'); return c.audio; });
    log(asked.echoCancellation === false && asked.noiseSuppression === false && asked.autoGainControl === false, 'it asks the phone to turn off echo cancelling, noise removal and automatic volume', JSON.stringify(asked)); await page.tap('#bStop'); log(await page.evaluate(() => __CNP.ui.mode === 'off' && !CN.mic.on()), 'Stop listening turns the microphone off'); all.push(...errs); await ctx.close(); }
  log(!all.length, 'no page or console errors', all.join(' | ')); await b.close();
}
await Promise.all([partA(), partB()]); console.log(`\n${checks} checks, ${fails} failed`); await site.close(); process.exit(fails ? 1 : 0);
