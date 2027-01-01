/* CannonPulse: the page. Theme, full height, toast, pop-ups, report a problem and updates are copied from CrankPulse v0.15.1
   (source/js/app.js) and changed to fit; the rest is new. */
(function () {
'use strict';
const APP = { build: '__BUILD__', label: '__LABEL__', support: 'support@shotpulse.app' }, KEY = 'cnp_state', S = CN.shot;
const TYPES = [['wrist', 'Wrist'], ['snap', 'Snap'], ['slap', 'Slap'], ['backhand', 'Backhand']], tname = t => (TYPES.find(x => x[0] === t) || ['', 'Shot'])[1];
const WHY = { one: 'Heard one hit, not two.', many: 'Heard more than two hits that could be the shot.', noisy: 'Too much noise around to be sure.', fast: 'That came out faster than any real shot. Check the distance.', skipped: 'The phone dropped some sound during the shot.', silent: 'You marked this one as missed.' };
let st; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
st = Object.assign({ v: 1, unit: 'kmh', du: 'ft', set: null, T: null, type: 'slap', shots: [], theme: 'auto', text: '' }, st);
let saveBad = false; function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); saveBad = false; } catch (e) { if (!saveBad) { saveBad = true; toast('This phone is not letting the app save.', 5000); } } }
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- look ---------- */
function applyTheme() { let t = st.theme; if (t === 'auto') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; const d = document.documentElement; d.dataset.theme = t; d.dataset.text = st.text || ''; const m = $('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#f7f3ea' : '#0d0b08'; }
applyTheme(); matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
/* iPhone Home Screen app: iOS can report the page as shorter than the screen by the height of the status bar, which leaves an
   empty strip at the bottom. When the gap is that size (upright only), use the real screen height. */
function fullHeight() { const g = screen.height - innerHeight, up = innerHeight > innerWidth, on = navigator.standalone === true && up && g >= 20 && g <= 70; document.documentElement.style.setProperty('--ah', on ? screen.height + 'px' : 'auto'); }
fullHeight(); addEventListener('resize', fullHeight); addEventListener('pageshow', fullHeight);
let toastT; function toast(m, ms) { const t = $('#toast'); t.textContent = m; t.classList.toggle('top', $('#sheet').style.display === 'flex'); t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { t.style.display = 'none'; }, ms || 2600); }

/* ---------- pop-ups. The X only ever closes (or goes back to the menu it came from): it never sends, creates or deletes ---------- */
let sheetBack = null, sheetOff = null, lastFocus = null;
function sheet(html, back, off) { if (sheetOff) sheetOff(); sheetBack = back || null; sheetOff = off || null; const s = $('#sheet'), b = $('#sheetBody'); if (s.style.display !== 'flex') lastFocus = document.activeElement; b.innerHTML = html; const h = $('h3', b); if (h) { h.id = 'shH'; $('#sheetBox').setAttribute('aria-labelledby', 'shH'); } s.style.display = 'flex'; $('#app').inert = true; b.scrollTop = 0; }
function closeSheet() { const f = sheetOff; sheetOff = null; sheetBack = null; if (f) f(); $('#sheet').style.display = 'none'; $('#sheetBody').innerHTML = ''; $('#app').inert = false; if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); }
function sheetX() { const b = sheetBack; if (b) b(); else closeSheet(); }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') sheetX(); }); $('#shX').onclick = sheetX;
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet').style.display === 'flex') sheetX(); });
function ask(title, text, yes, cb, back) { sheet('<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p><div class="row"><button class="btn" id="akNo">Cancel</button><button class="btn bad" id="akYes">' + esc(yes) + '</button></div>', back); $('#akNo').onclick = sheetX; $('#akYes').onclick = cb; }
const seg = (id, opts, cur) => '<div class="seg" id="' + id + '" role="group">' + opts.map(o => '<button data-v="' + o[0] + '" aria-pressed="' + (String(o[0]) === String(cur)) + '">' + o[1] + '</button>').join('') + '</div>';
const onSeg = (id, cb) => $$('#' + id + ' button').forEach(b => { b.onclick = () => { $$('#' + id + ' button').forEach(x => x.setAttribute('aria-pressed', x === b)); cb(b.dataset.v); }; });

/* ---------- words and numbers ---------- */
const FT = 0.3048, num = t => { const v = parseFloat(String(t).replace(',', '.').replace(/[^\d.+-]/g, '')); return isFinite(v) ? v : null; };
const dist = m => (st.du === 'ft' ? +(m / FT).toFixed(1) + ' ft' : +m.toFixed(1) + ' m'), inD = m => (m == null ? '' : String(+(st.du === 'ft' ? m / FT : m).toFixed(1))), outD = v => (v == null ? null : st.du === 'ft' ? v * FT : v);
/* a box that still shows the old number keeps the exact old distance, so switching feet and metres never rounds it */
const rdD = (id, old) => { const t = $('#' + id).value.trim(); return old != null && t === inD(old) ? old : outD(num(t)); };
const uname = () => (st.unit === 'mph' ? 'mph' : 'km/h'), spd = v => (st.unit === 'mph' ? v / 1.609344 : v).toFixed(1);
const listOf = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const n1 = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const shotGeo = r => ({ d: r.d, ps: r.ps, pt: r.pt, tc: r.tc });
const geoWord = { too_close: () => 'Too close to time. Use ' + (st.du === 'ft' ? '10 ft' : '3 m') + ' or more; ' + (st.du === 'ft' ? '33 ft' : '10 m') + ' is good.', too_far: () => 'Too far. Use ' + (st.du === 'ft' ? '98 ft' : '30 m') + ' or less.', no_distance: () => 'Type the distance first.', bad_temp: () => 'Use a temperature between -45 and 50.', bad_phone: () => 'Type how far the phone is.', phone_mismatch: () => "Those distances don't fit together. Measure them again." };

/* ---------- listening ---------- */
const ui = { mode: 'off', msg: '', sub: '', show: '', slam: false, warn: '' }, clips = new Map(); let ear = null, judge = null;
const LOST = { ended: 'The microphone was turned off.', muted: 'Something else took the microphone.', paused: 'The phone paused the microphone.' };
const FAIL = { denied: 'CannonPulse needs the microphone to hear the shot. On iPhone: Settings, Apps, Safari, Microphone, Allow. Then try again.', no_mic: 'No microphone was found.', busy: 'The microphone is busy. Close other apps that use it and try again.', asleep: 'The sound did not start. Tap the button once more.' };
function geoNow() { return S.geo(st.set); }
async function listen(mode) {
  if (ui.mode === 'starting') return; stopListen(); ui.mode = 'starting'; ui.msg = 'Opening the microphone'; ui.sub = ''; ui.show = ''; render();
  try {
    let sr = 0; const wait = [], piece = (b, f, w) => { if (!ear) { if (sr) begin(); else { wait.push([b, f, w]); return; } } feed(b, f, w); };
    const begin = () => { ear = new S.Listener(sr, f => judge.hit(f)); newJudge(mode); wait.splice(0).forEach(p => feed(...p)); };
    const m = await CN.mic.start(piece, why => { stopListen(); ui.msg = 'Stopped listening'; ui.sub = LOST[why] || ''; render(); });
    if (ui.mode !== 'starting') { CN.mic.stop(); return; } sr = m.sr; const F = m.facts, on = [['echo', 'echo cancelling'], ['noise', 'noise removal'], ['gain', 'automatic volume']].filter(x => F[x[0]] === 'on').map(x => x[1]);
    ui.warn = F.headset ? 'A headset is being used as the microphone. Turn it off so the phone itself listens.' : on.length ? 'This phone kept ' + listOf(on) + ' on. Readings may be off, so check them against video.' : '';
    ui.mode = mode; ready(); render();
  } catch (e) { stopListen(); const w = String(e && e.message); if (w !== 'stopped') { ui.msg = 'Not listening'; ui.sub = FAIL[w] || 'The microphone could not start. Try again.'; } render(); }
}
function newJudge(mode) { judge = new S.Judge(ear, geoNow(), mode === 'test' ? null : st.T, heard); judge.dead = ear.n + 0.4 * ear.sr; }   // the first moments hold the tap on the screen
function feed(b, f, w) { if (!judge) return; ear.push(b, f, w); judge.tick(); const h = !!(judge && judge.wait); if (h !== ui.half && (ui.mode === 'on' || ui.mode === 'test')) { ui.half = h; const e = $('#sbS'); if (e) e.textContent = statusWord(); } }
function ready() { if (ui.mode === 'test') { ui.msg = 'Take your test shot'; ui.sub = 'One firm shot into the boards.'; ui.show = 'TEST'; } else { ui.msg = 'Shoot when you like'; ui.sub = tname(st.type) + ' shot from ' + dist(st.set.d); ui.show = 'READY'; } ui.slam = false; }
function stopListen() { CN.mic.stop(); ear = judge = null; ui.mode = 'off'; ui.half = false; if (ui.show === 'READY' || ui.show === 'TEST') ui.show = ''; ui.msg = ''; ui.sub = ''; ui.slam = false; }
function keepClip(id, c) { clips.set(id, c); while (clips.size > 12) clips.delete(clips.keys().next().value); }
function heard(r) {
  if (r.kind === 'test') { const c = r.clip; stopListen(); render(); return testSheet({ clip: c, hits: r.hits }, { s: r.s.at, b: r.b.at }); }
  if (ui.mode === 'test') { ui.msg = "Didn't catch that"; ui.sub = (WHY[r.why] || '') + ' Shoot again.'; ui.show = 'TEST'; return render(); }
  const g = geoNow(), rec = { i: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), type: st.type, d: g.d, ps: g.ps, pt: g.pt, tc: g.tc };
  if (r.kind === 'shot') { rec.k = 'shot'; rec.gap = r.gap; rec.soft = r.soft; measure(rec); keepClip(rec.i, { clip: r.clip, hits: r.hits, m: { s: r.s.at, b: r.b.at }, m0: { s: r.s.at, b: r.b.at } }); ui.show = spd(rec.v); ui.slam = true; ui.msg = 'Give or take ' + spd(rec.e) + ' ' + uname(); ui.sub = tname(rec.type) + ' shot from ' + dist(rec.d); }
  else { rec.k = 'miss'; rec.why = r.why; const s = r.s.at, z = r.clip.from + r.clip.x.length; keepClip(rec.i, { clip: r.clip, hits: r.hits, m: { s, b: Math.round((s + z) / 2) }, m0: { s, b: Math.round((s + z) / 2) } }); ui.show = '--.-'; ui.slam = false; ui.msg = "Didn't catch that"; ui.sub = WHY[r.why] || ''; }
  add(rec); ui.last = rec.i; render(); ui.slam = false;
}
function measure(rec) { const g = shotGeo(rec); rec.v = S.kmh(rec.gap, g); rec.e = S.errKmh(rec.gap, g, rec.type, rec.soft); }
function add(rec) { st.shots.unshift(rec); st.shots.length = Math.min(st.shots.length, 400); save(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && ui.mode !== 'off') { stopListen(); ui.msg = 'Stopped listening'; ui.sub = 'It only listens while this page is open.'; render(); } else if (document.visibilityState === 'visible') quietUpdateCheck(); });

/* ---------- the page ---------- */
const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M19.0 10.1L21.7 10.3L21.7 13.7L19.0 13.9L18.4 15.6L20.0 17.7L17.7 20.0L15.6 18.4L13.9 19.0L13.7 21.7L10.3 21.7L10.1 19.0L8.4 18.4L6.3 20.0L4.0 17.7L5.6 15.6L5.0 13.9L2.3 13.7L2.3 10.3L5.0 10.1L5.6 8.4L4.0 6.3L6.3 4.0L8.4 5.6L10.1 5.0L10.3 2.3L13.7 2.3L13.9 5.0L15.6 5.6L17.7 4.0L20.0 6.3L18.4 8.4Z"/><circle cx="12" cy="12" r="3"/></svg>';
function statusWord() { return ui.mode === 'off' ? 'Not listening' : ui.mode === 'starting' ? 'Starting' : ui.half ? 'Heard a hit' : 'Listening'; }
function tally(t) { const a = st.shots.filter(r => r.type === t), c = a.filter(r => r.k === 'shot' && !r.hand), v = a.filter(r => r.vid && r.v); return { n: a.length, c: c.length, vn: v.length, diff: v.length ? v.reduce((x, r) => x + (r.v / r.vid.v - 1) * 100, 0) / v.length : null }; }
const pct = d => (Math.abs(d) < 0.05 ? 'same' : Math.abs(d).toFixed(1) + '% ' + (d > 0 ? 'high' : 'low'));
function render() {
  const app = $('#app'), old = $('.main'), y = old ? old.scrollTop : 0, s = st.set, on = ui.mode === 'on' || ui.mode === 'test', last = st.shots.find(r => r.i === ui.last);
  const main = !s ? '<button class="btn pri go" id="bSet">Set up</button>' : on || ui.mode === 'starting' ? '<button class="btn go" id="bStop">Stop listening</button>' : !st.T ? '<button class="btn pri go" id="bTest">Take a test shot</button>' : '<button class="btn pri go" id="bGo">Start listening</button>';
  const m0 = ui.msg || (!s ? 'How hard can you shoot?' : !st.T ? 'One test shot first' : 'Ready when you are'), m1 = ui.msg ? ui.sub : !s ? 'Three quick steps, then shoot.' : !st.T ? 'It teaches the app how your stick and boards sound.' : 'Listening starts when you tap the button.';
  const num1 = /^\d/.test(ui.show);
  app.innerHTML = '<div class="top"><img class="tlogo" src="/icon.svg?v=' + APP.build + '" alt=""><h1>Cannon<b>Pulse</b></h1><button class="tbtn" id="bHow" aria-label="How to test it">?</button><button class="tbtn" id="bSett" aria-label="Settings">' + GEAR + '</button></div><div class="main">' +
    (ui.upd ? '<div class="upd wnb" role="status"><span>A new version is ready' + (ui.news && ui.news.length ? '</span><ul class="wnl">' + ui.news.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : ' (' + esc(ui.upd) + ')</span>') + '<button id="bUpd">Update now</button></div>' : '') +
    '<div class="sb"><div class="sbt' + (on ? ' on' : '') + '"><span><i></i><b id="sbS">' + statusWord() + '</b></span><span>' + (num1 ? uname() : 'Test page') + '</span></div>' + CN.board.svg(ui.show || '--.-', ui.slam ? 'slam' : '') +
    '<div class="sbm" role="status">' + (num1 ? '<span style="position:absolute;left:-999px">' + ui.show + ' ' + uname() + '</span>' : '') + esc(m0) + (m1 ? '<small>' + esc(m1) + '</small>' : '') + '</div></div>' +
    (ui.warn ? '<div class="warn">' + esc(ui.warn) + '</div>' : '') +
    (s ? seg('tySeg', TYPES, st.type) : '') + main +
    (last ? '<div class="row"><button class="btn" id="bWave">See the sound</button><button class="btn" id="bMiss">Missed one</button></div><div style="height:12px"></div>' : s && st.T && on ? '<button class="btn" id="bMiss" style="margin-bottom:12px">Missed one</button>' : '') +
    (s ? '<div class="card"><h2>Setup</h2><div class="list" style="margin-top:0"><button class="item" id="bSet2" style="border-top:0"><span class="l"><b>' + dist(s.d) + ' to the boards</b><small>Phone ' + (s.place === 'other' ? dist(s.ps) + ' from the puck, ' + dist(s.pt) + ' from the boards' : dist(s.ps) + ' beside the shooter') + ', ' + s.tc + ' °C</small></span><span class="r">Change</span></button>' + (st.T ? '<button class="item" id="bAgain"><span class="l"><b>Test shot done</b><small>Take a new one if you move the phone or the boards.</small></span><span class="r">New</span></button>' : '') + '</div></div>' : '') +
    shotsCard() + '</div>';
  $('.main').scrollTop = y;
  const go = (id, f) => { const e = $(id); if (e) e.onclick = f; };
  go('#bUpd', () => applyUpdate(ui.upd)); WhatsNew.shown(document.querySelector('.wnl')); go('#bHow', howSheet); go('#bSett', () => settings()); go('#bSet', () => setup(1)); go('#bSet2', () => { if (on) stopListen(); render(); setup(1); }); go('#bTest', () => listen('test')); go('#bAgain', () => listen('test')); go('#bGo', () => listen('on')); go('#bStop', () => { stopListen(); render(); });
  go('#bWave', () => shotSheet(ui.last)); go('#bMiss', () => { const g = geoNow(), r = { i: Date.now().toString(36) + 'x', at: Date.now(), type: st.type, d: g.d, ps: g.ps, pt: g.pt, tc: g.tc, k: 'miss', why: 'silent' }; add(r); render(); toast('Added as a miss'); }); go('#bShare', shareResults); go('#bAll', () => { ui.all = !ui.all; render(); });
  onSeg('tySeg', v => { st.type = v; save(); if (ui.mode === 'on' && ui.show === 'READY') ui.sub = tname(v) + ' shot from ' + dist(st.set.d); render(); });
  $$('.main [data-shot]').forEach(b => { b.onclick = () => shotSheet(b.dataset.shot); });
}
function shotsCard() {
  if (!st.shots.length) return '<div class="card"><h2>Shots</h2><p class="dim">Your shots will show here. For example: Slap, 71.4 ' + uname() + ', give or take 1.0.</p></div>';
  const rows = TYPES.map(t => [t[1], tally(t[0])]).filter(r => r[1].n), list = ui.all ? st.shots : st.shots.slice(0, 8);
  return '<div class="card"><h2>Results</h2><table class="tbl"><tr><th>Shot</th><th>Caught</th><th>Against video</th></tr>' + rows.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1].c + ' of ' + r[1].n + '</td><td>' + (r[1].vn ? pct(r[1].diff) : '-') + '</td></tr>').join('') + '</table><button class="btn" id="bShare">Share results</button></div>' +
    '<div class="card"><h2>Shots</h2><div class="list">' + list.map(r => '<button class="item" data-shot="' + r.i + '"><span class="l"><b>' + tname(r.type) + (r.hand ? ' <span class="tag">fixed by hand</span>' : '') + '</b><small>' + esc(when(r.at)) + ', ' + dist(r.d) + (r.vid && r.v ? ', video ' + spd(r.vid.v) : '') + (r.v ? '' : '. ' + esc(WHY[r.why] || '')) + '</small></span><span class="r' + (r.v ? ' big' : '') + '">' + (r.v ? spd(r.v) : 'Missed') + '</span></button>').join('') + '</div>' + (st.shots.length > 8 ? '<div style="height:32px"></div><button class="btn" id="bAll">' + (ui.all ? 'Show fewer' : 'Show all ' + st.shots.length) + '</button>' : '') + '</div>';
}
const when = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/* ---------- set up, in three steps ---------- */
let draft = null;
function setup(step) {
  if (step === 1 || !draft) draft = Object.assign({ d: null, place: 'beside', ps: 0.9144, pt: null, tc: 0 }, st.set || {}); const D = draft;
  const nav = (a, b) => '<p class="err" id="suE" role="alert"></p><div class="row"><button class="btn" id="suB">' + a + '</button><button class="btn pri" id="suN">' + b + '</button></div>', bad = c => { $('#suE').textContent = geoWord[c](); };
  const dfield = (id, label, v, ex) => '<label for="' + id + '">' + label + '</label><div class="dseg"><input class="field" id="' + id + '" inputmode="decimal" autocomplete="off" placeholder="' + ex + '" value="' + inD(v) + '">' + seg(id + 'U', [['ft', 'ft'], ['m', 'm']], st.du) + '</div>';
  const units = (ids, redo) => ids.forEach(id => onSeg(id + 'U', u => { const was = { suD: D.d, suS: D.ps, suT: D.pt }, keep = ids.map(k => rdD(k, was[k])); st.du = u; save(); redo(keep); }));
  if (step === 1) {
    sheet('<h3>1 of 3: Distance</h3><p class="dim">Measure along the ice, from the puck to the boards. ' + (st.du === 'ft' ? '33 ft' : '10 m') + ' is a good start. Farther is more exact.</p>' + dfield('suD', 'Puck to boards', D.d, st.du === 'ft' ? '33' : '10') + nav('Cancel', 'Next'));
    units(['suD'], k => { D.d = k[0]; setup0(1); }); $('#suB').onclick = closeSheet;
    $('#suN').onclick = () => { D.d = rdD('suD', D.d); const e = S.geoError({ d: D.d, ps: 0, pt: D.d || 0, tc: 0 }); if (e) return bad(e); setup(2); };
  } else if (step === 2) {
    const other = D.place === 'other';
    sheet('<h3>2 of 3: The phone</h3><p class="dim">Beside the shooter works well. Measure from the puck, not from the skates.</p>' + seg('suP', [['beside', 'Beside shooter'], ['other', 'Another spot']], D.place) + '<div style="height:12px"></div>' + dfield('suS', other ? 'Phone to puck' : 'Phone to puck, to the side', D.ps, st.du === 'ft' ? '3' : '1') + (other ? dfield('suT', 'Phone to boards', D.pt, st.du === 'ft' ? '20' : '6') : '') +
      '<label for="suC">Air temperature, °C</label><div class="temp"><button class="btn" id="suCd" aria-label="One degree colder">−</button><input class="field" id="suC" inputmode="text" autocomplete="off" value="' + D.tc + '"><button class="btn" id="suCu" aria-label="One degree warmer">+</button></div>' + nav('Back', 'Next'), null);
    const read = () => { D.ps = rdD('suS', D.ps); if ($('#suT')) D.pt = rdD('suT', D.pt); const t = num($('#suC').value); D.tc = t == null ? NaN : Math.round(t); }, redo = () => setup0(2);
    onSeg('suP', v => { read(); D.place = v; redo(); }); units($('#suT') ? ['suS', 'suT'] : ['suS'], k => { D.ps = k[0]; if (k.length > 1) D.pt = k[1]; const t = num($('#suC').value); D.tc = t == null ? 0 : Math.round(t); redo(); });
    const bump = n => { $('#suC').value = Math.max(-45, Math.min(50, Math.round(num($('#suC').value) || 0) + n)); }; $('#suCd').onclick = () => bump(-1); $('#suCu').onclick = () => bump(1);
    $('#suB').onclick = () => { read(); setup0(1); }; $('#suN').onclick = () => { read(); if (D.ps == null || (D.place === 'other' && D.pt == null)) return bad('bad_phone'); const e = S.geoError(S.geo(D)); if (e) return bad(e); setup(3); };
  } else {
    sheet('<h3>3 of 3: Test shot</h3><div class="safe"><b>Stay safe</b>Clear area, solid boards behind the target, nobody near them, and the phone out of the line of fire.</div><p>Tap the button, wait for <b>TEST</b> on the scoreboard, then take one firm slap or snap shot.</p><p class="dim">The sound is used on this phone only. It is never sent or saved.</p>' + nav('Back', 'Take test shot'));
    $('#suB').onclick = () => setup0(2);
    $('#suN').onclick = () => { const a = st.set, same = a && a.place === D.place && Math.abs(a.d - D.d) < 0.3 && Math.abs(a.ps - D.ps) < 0.5 && (D.place !== 'other' || Math.abs(a.pt - D.pt) < 0.5); if (!same) st.T = null; st.set = { d: D.d, place: D.place, ps: D.ps, pt: D.pt, tc: D.tc }; save(); draft = null; closeSheet(); listen('test'); };
  }
}
/* redraw a step and keep what was typed */
function setup0(step) { const d = draft; setup(step === 1 ? 1 : step); if (step === 1) { Object.assign(draft, d); $('#suD').value = inD(d.d); } }

/* ---------- the sound wave ---------- */
const WV = '<div class="wv"><canvas class="wvA" role="img" aria-label="Sound of the shot, with a line on the stick hit and a line on the boards hit"></canvas><canvas class="wvB" role="img" aria-label="Close-up of the chosen line"></canvas><small>Top: the whole shot. Bottom: a close-up of the chosen line, for small moves.</small></div>' +
  seg('wvK', [['s', 'Stick'], ['b', 'Boards']], 's') + '<div class="row"><button class="btn" id="wvL" aria-label="Move the line 1 millisecond earlier">◀ 1 ms</button><button class="btn" id="wvR" aria-label="Move the line 1 millisecond later">1 ms ▶</button></div>';
function waveOn(c, marks, onMove) {
  const w = CN.wave.make($('#sheetBody'), { clip: c.clip, hits: c.hits, marks, onMove, onPick: k => $$('#wvK button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === k)) });
  onSeg('wvK', k => w.choose(k)); $('#wvL').onclick = () => w.nudge(-1); $('#wvR').onclick = () => w.nudge(1); w.draw(); const rs = () => w.draw(); addEventListener('resize', rs); return { w, off: () => removeEventListener('resize', rs) };
}
function testSheet(c, marks) {
  const g = geoNow(), say = m => { const v = S.kmh((m.b - m.s) / c.clip.sr, g); $('#tsV').textContent = v && v >= S.MIN_KMH && v <= S.MAX_KMH ? 'That makes ' + spd(v) + ' ' + uname() + '.' : "Those lines don't fit a real shot."; $('#tsY').disabled = !(v && v >= S.MIN_KMH && v <= S.MAX_KMH); };
  let W; sheet('<h3>Are the lines on the two hits?</h3><p class="dim">One on the stick, one on the boards. Drag a line if it is off.</p>' + WV + '<p id="tsV" style="font-weight:700"></p><div class="row"><button class="btn" id="tsN">Try again</button><button class="btn pri" id="tsY">Looks right</button></div>', null, () => W && W.off());
  W = waveOn(c, marks, say); say(marks);
  $('#tsN').onclick = () => { closeSheet(); listen('test'); };
  $('#tsY').onclick = () => { const m = W.w.marks(); st.T = S.learn(c.clip, m.s, m.b); save(); closeSheet(); ui.warn = S.alike(st.T) ? 'Your stick and the boards sound alike here, so stick taps could fool it. Keep taps to a minimum.' : ''; listen('on'); };
}
function shotSheet(id) {
  const r = st.shots.find(x => x.i === id); if (!r) return; const c = clips.get(id); let W, moved = false;
  const head = () => (r.v ? '<div class="spd"><span class="big" id="ssV">' + spd(r.v) + '</span><span>' + uname() + ', give or take <span id="ssE">' + spd(r.e) + '</span></span></div>' : '<p id="ssV" style="font-weight:700">' + esc(WHY[r.why] || '') + '</p>');
  sheet('<h3>' + (r.v ? tname(r.type) + ' shot' : "Didn't catch that") + '</h3>' + head() + '<p class="dim" id="ssT">' + (r.hand ? 'Fixed by hand, so it will not count for bests or boards. ' : '') + (r.v ? 'Average speed over ' + dist(r.d) + ', so it reads a bit lower than a radar gun.' : tname(r.type) + ' shot from ' + dist(r.d) + '.') + '</p>' +
    (c ? WV + (r.v ? '' : '<p class="dim">Drag the lines onto the two hits to see the speed.</p>') + '<div class="row"><button class="btn" id="ssP" disabled>Put back</button><button class="btn pri" id="ssS" disabled>Save lines</button></div>' : '<p>The sound of this shot is gone. It is only kept until the app closes, for your last 12 shots.</p>') +
    (r.v || c ? '<div style="height:10px"></div>' + (c ? '<div class="row"><button class="btn" id="ssC">Send this clip</button><button class="btn" id="ssM">Slow motion</button></div>' : '<button class="btn" id="ssM">Check with slow motion</button>') : '') + '<button class="btn bad" id="ssD">Not a shot, remove it</button>', null, () => W && W.off());
  const now = m => { const gap = (m.b - m.s) / c.clip.sr, g = shotGeo(r), v = S.kmh(gap, g), good = v && v >= S.MIN_KMH && v <= S.MAX_KMH; moved = m.s !== c.m.s || m.b !== c.m.b; const E = $('#ssE'); if (E) { $('#ssV').textContent = good ? spd(v) : '--.-'; E.textContent = good ? spd(S.errKmh(gap, g, r.type, moved || r.soft)) : '-'; } else $('#ssV').textContent = good ? spd(v) + ' ' + uname() + ', give or take ' + spd(S.errKmh(gap, g, r.type, true)) : "Those lines don't fit a real shot."; $('#ssS').disabled = !(moved && good); $('#ssP').disabled = m.s === c.m0.s && m.b === c.m0.b; return { gap, v, good }; };
  if (c) { W = waveOn(c, c.m, m => now(m)); now(c.m); if (!r.v) $('#ssV').textContent = WHY[r.why] || '';
    $('#ssP').onclick = () => { W.w.set(c.m0); now(c.m0); if (r.hand) $('#ssS').disabled = false; };
    $('#ssS').onclick = () => { const m = W.w.marks(), back = m.s === c.m0.s && m.b === c.m0.b, was = c.k0 || (c.k0 = { k: r.k, soft: r.soft }); c.m = m; if (back && was.k === 'miss') { delete r.gap; delete r.v; delete r.e; r.k = 'miss'; r.hand = false; } else { r.k = 'shot'; r.gap = (m.b - m.s) / c.clip.sr; r.hand = !back; r.soft = back ? was.soft : true; measure(r); } save(); render(); shotSheet(id); toast(r.hand ? 'Saved, marked as fixed by hand' : 'Put back as it was heard'); };
    $('#ssC').onclick = () => clipSheet(r, c); }
  if ($('#ssM')) $('#ssM').onclick = () => videoSheet(r);
  $('#ssD').onclick = () => ask('Remove this shot?', 'It will be deleted from your results.', 'Remove', () => { st.shots = st.shots.filter(x => x !== r); clips.delete(id); if (ui.last === id) { ui.last = null; if (ui.mode === 'on') ready(); else { ui.show = ui.msg = ui.sub = ''; } } save(); closeSheet(); render(); }, () => shotSheet(id));
}

/* ---------- send one clip: only from this button, only where the person sends it ---------- */
async function shareOut(data, name, blob) { try { if (navigator.canShare && navigator.canShare(data)) { await navigator.share(data); return true; } } catch (e) { if (e && e.name === 'AbortError') return false; } if (blob) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('Saved to your downloads'); return true; } return false; }
function clipSheet(r, c) {
  const sec = c.clip.x.length / c.clip.sr;
  sheet('<h3>Send this clip?</h3><p>It is ' + n1(+sec.toFixed(1), 'second') + ' of sound from this one shot, and may hold voices from close by. The shot\'s numbers are inside it. Your phone\'s share menu opens next, and it goes only where you choose.</p><div class="row"><button class="btn" id="clN">Cancel</button><button class="btn pri" id="clY">Choose where</button></div>', () => shotSheet(r.i));
  $('#clN').onclick = sheetX; $('#clY').onclick = async () => {
    const note = JSON.stringify({ app: APP.build, type: r.type, d: r.d, ps: r.ps, pt: r.pt, tc: r.tc, gap: r.gap, v: r.v, why: r.why, hand: !!r.hand, video: r.vid || null, marks: { s: c.m.s - c.clip.from, b: c.m.b - c.clip.from }, hits: c.hits.map(h => ({ at: h.at - c.clip.from, cs: h.cs, cb: h.cb, L: h.L })), T: st.T, mic: CN.mic.facts() });
    const name = 'cannonpulse-' + r.type + '-' + (r.v ? Math.round(r.v) + 'kmh' : 'missed') + '.wav', blob = new Blob([S.wav(c.clip, note)], { type: 'audio/wav' }); await shareOut({ files: [new File([blob], name, { type: 'audio/wav' })] }, name, blob); if ($('#clN')) shotSheet(r.i); };
}
function resultText() {
  const L = ['CannonPulse test results, ' + APP.label + ' (' + APP.build + ')'], ds = [...new Set(st.shots.map(r => dist(r.d)))]; const F = CN.mic.facts();
  ds.forEach(d => { L.push('', 'From ' + d + ':'); TYPES.forEach(t => { const a = st.shots.filter(r => r.type === t[0] && dist(r.d) === d); if (!a.length) return; const c = a.filter(r => r.k === 'shot' && !r.hand), why = {}; a.filter(r => r.k === 'miss').forEach(r => { why[r.why] = (why[r.why] || 0) + 1; });
    L.push(t[1] + ': caught ' + c.length + ' of ' + a.length + (c.length ? ', ' + spd(Math.min(...c.map(r => r.v))) + ' to ' + spd(Math.max(...c.map(r => r.v))) + ' ' + uname() : '') + (Object.keys(why).length ? ', misses: ' + Object.entries(why).map(e => e[1] + ' ' + e[0]).join(', ') : ''));
    a.filter(r => r.vid && r.v).forEach(r => L.push('  app ' + spd(r.v) + ', video ' + spd(r.vid.v) + ' (' + pct((r.v / r.vid.v - 1) * 100) + ')' + (r.hand ? ', fixed by hand' : ''))); }); });
  if (F) L.push('', 'Microphone: echo cancelling ' + F.echo + ', noise removal ' + F.noise + ', automatic volume ' + F.gain + ', ' + F.rate + ' a second'); return L.join('\n');
}
async function shareResults() { const text = resultText(); if (await shareOut({ text })) return; try { await navigator.clipboard.writeText(text); toast('Copied. Paste it in the chat.'); } catch (e) { sheet('<h3>Results</h3><p class="dim">Press and hold to copy.</p><textarea class="field" id="rsT" readonly style="min-height:200px"></textarea><button class="btn" id="rsC">Close</button>'); $('#rsT').value = text; $('#rsC').onclick = closeSheet; } }

/* ---------- check a shot against slow motion ---------- */
function videoSheet(r) {
  let url = null, step = null; const M = { s: null, b: null }; let slow = null;
  sheet('<h3>Check with slow motion</h3><p class="dim">Find the first picture where the stick touches the puck, then the first where the puck touches the boards. The video stays on this phone.</p><label class="btn pickv" id="vdL"><span>Choose the video</span><input type="file" accept="video/*" id="vdF" aria-label="Choose the video"></label><div id="vdB" hidden><video class="vd" id="vdV" playsinline muted preload="auto"></video><input type="range" id="vdR" min="0" max="1000" value="0" aria-label="Move through the video"><div class="row"><button class="btn" id="vdA" aria-label="Ten pictures back">◀◀</button><button class="btn" id="vdP" aria-label="One picture back">◀</button><button class="btn" id="vdN" aria-label="One picture on">▶</button><button class="btn" id="vdZ" aria-label="Ten pictures on">▶▶</button></div><div class="row"><button class="btn" id="vdS">Stick hit</button><button class="btn" id="vdH">Boards hit</button></div><div id="vdO" style="margin-top:12px"></div></div>', () => shotSheet(r.i), () => { if (url) URL.revokeObjectURL(url); });
  const v = $('#vdV'), g = shotGeo(r), fl = r.gap ? S.flight(r.gap, g) : null;
  $('#vdF').onchange = e => { const f = e.target.files[0]; if (!f) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); M.s = M.b = slow = null; $('#vdB').hidden = false; $('#vdL span').textContent = 'Choose another video'; v.onerror = () => { $('#vdO').innerHTML = '<p class="err">This phone cannot open that video.</p>'; }; v.src = url; v.load(); v.onloadedmetadata = () => { step = CN.video.stepper(v); step.to(0.001); }; out(); };
  const at = () => { $('#vdR').value = v.duration ? Math.round(step.time() / v.duration * 1000) : 0; }; let want = null, going = false;
  $('#vdR').oninput = async e => { if (!step) return; want = e.target.value / 1000 * v.duration; if (going) return; going = true; while (want != null) { const t = want; want = null; await step.to(t); } going = false; };
  const mv = (d, n) => async () => { if (!step) return; for (let i = 0; i < n; i++) await step.step(d); at(); }; $('#vdA').onclick = mv(-1, 10); $('#vdP').onclick = mv(-1, 1); $('#vdN').onclick = mv(1, 1); $('#vdZ').onclick = mv(1, 10);
  const mark = k => () => { if (!step) return; M[k] = step.time(); slow = null; out(); }; $('#vdS').onclick = mark('s'); $('#vdH').onclick = mark('b');
  function out() {
    $('#vdS').textContent = M.s == null ? 'Stick hit' : 'Stick hit ✓'; $('#vdH').textContent = M.b == null ? 'Boards hit' : 'Boards hit ✓'; const O = $('#vdO'); if (M.s == null || M.b == null) { O.innerHTML = ''; return; }
    const dt = M.b - M.s; if (dt <= 0) { O.innerHTML = '<p class="err">The boards hit has to come after the stick hit.</p>'; return; } if (slow == null) slow = CN.video.guess(dt, fl);
    const t = dt / slow, vv = r.d / t * 3.6, good = vv >= S.MIN_KMH && vv <= S.MAX_KMH, diff = r.v ? (r.v / vv - 1) * 100 : null;
    O.innerHTML = '<div class="spd"><span class="big" id="vdX">' + (good ? spd(vv) : '--.-') + '</span><span>' + uname() + ' on video</span></div><p id="vdD">' + (!good ? "That doesn't fit a real shot. Check the two marks, or how slow the video plays." : r.v ? 'The app said ' + spd(r.v) + ': ' + (pct(diff) === 'same' ? 'the same.' : pct(diff) + '.') : 'The app missed this one.') + '</p><p class="dim">How the video plays (picked for you):</p>' + seg('vdK', CN.video.SLOW.map(x => [x, x === 1 ? 'Real time' : x + 'x slow']), slow) + '<button class="btn pri" id="vdY"' + (good ? '' : ' disabled') + '>Save this check</button>';
    onSeg('vdK', x => { slow = +x; out(); }); $('#vdY').onclick = () => { r.vid = { t, v: vv }; save(); render(); shotSheet(r.i); toast('Saved'); };
  }
}

/* ---------- how to test, settings ---------- */
function howSheet() { sheet('<h3>How to test it</h3><div class="safe"><b>Stay safe</b>Clear area, solid boards behind the target, nobody near them, and the phone out of the line of fire.</div><ol class="steps">' + CN.steps.map(s => '<li><b>' + esc(s[0]) + '</b>' + esc(s[1]) + '</li>').join('') + '</ol><p><b>What passes:</b> at least 8 of 10 slap and snap shots caught, every reading within 5% of the video, and no made-up speeds.</p><p class="dim">The app shows the average speed over the distance. A radar gun shows the top speed, so it reads a bit higher.</p><button class="btn" id="hwC">Close</button>'); $('#hwC').onclick = closeSheet; }
let setY = 0;
function settings(y) {
  const it = (id, a, b, c) => '<button class="item" id="' + id + '"><span class="l"><b>' + a + '</b><small' + (id === 'seU' ? ' id="updSmall"' : '') + '>' + b + '</small></span><span class="r">' + (c || '›') + '</span></button>';
  sheet('<h3>Settings</h3><div class="list" style="margin-bottom:0">' + it('seL', 'Look and units', 'Theme, text size, km/h or mph') + it('seM', 'Microphone', 'What this phone turned off for you') + it('seU', 'Check for updates', 'You have ' + APP.label + ' (' + APP.build + ')', ' ') + it('seR', 'Report a problem', 'Tell us what went wrong') + it('seD', 'Delete all shots', st.shots.length ? n1(st.shots.length, 'shot') + ' on this phone' : 'No shots yet') + '</div>');
  $('#sheetBody').scrollTop = y || 0; const go = f => () => { setY = $('#sheetBody').scrollTop; f(); }, back = () => settings(setY);
  $('#seL').onclick = go(() => look(back)); $('#seM').onclick = go(() => micSheet(back)); $('#seU').onclick = checkButton; $('#seR').onclick = go(() => reportSheet(back));
  $('#seD').onclick = go(() => { if (!st.shots.length) return toast('No shots to delete'); ask('Delete all shots?', 'All ' + n1(st.shots.length, 'shot') + ' on this phone will be deleted. Your setup stays.', 'Delete', () => { st.shots = []; clips.clear(); ui.last = null; if (ui.mode === 'off') ui.show = ui.msg = ui.sub = ''; save(); render(); back(); toast('Deleted'); }, back); });
}
function look(back) {
  sheet('<h3>Look and units</h3><p><b>Speed</b></p>' + seg('lkU', [['kmh', 'km/h'], ['mph', 'mph']], st.unit) + '<p style="margin-top:16px"><b>Theme</b></p>' + seg('lkT', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], st.theme) + '<p style="margin-top:16px"><b>Text size</b></p>' + seg('lkS', [['', 'Normal'], ['l', 'Large'], ['xl', 'Largest']], st.text || '') + '<div style="height:16px"></div><button class="btn" id="lkC">Done</button>', back);
  onSeg('lkU', v => { const f = st.unit === 'mph' ? 1.609344 : 1; if (/^\d/.test(ui.show)) { const k = +ui.show * f; st.unit = v; ui.show = spd(k); const l = st.shots.find(r => r.i === ui.last); if (l && l.v) { ui.show = spd(l.v); ui.msg = 'Give or take ' + spd(l.e) + ' ' + uname(); } } st.unit = v; save(); render(); });
  onSeg('lkT', v => { st.theme = v; save(); applyTheme(); }); onSeg('lkS', v => { st.text = v; save(); applyTheme(); }); $('#lkC').onclick = back;
}
function micSheet(back) { const F = CN.mic.facts(); sheet('<h3>Microphone</h3>' + (F ? '<p class="dim">These should all be off, because they change the sounds the app needs.</p><div class="facts"><div><span>Echo cancelling</span><span>' + F.echo + '</span></div><div><span>Noise removal</span><span>' + F.noise + '</span></div><div><span>Automatic volume</span><span>' + F.gain + '</span></div><div><span>Sound samples a second</span><span>' + F.rate.toLocaleString() + '</span></div></div>' : '<p>Start listening once, then look here to see what the phone turned off.</p>') + '<p class="dim">Sound is used on this phone only. It is never sent or saved, unless you tap Send this clip on one shot.</p><button class="btn" id="mcC">Done</button>', back); $('#mcC').onclick = back; }

/* ---------- report a problem: opens an email with the details filled in ---------- */
function device() { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : 'Computer'; }
function reportInfo() { const F = CN.mic.facts(), s = st.set; return [['Build', APP.label + ' (' + APP.build + ')'], ['Device', (device() + ' ' + (navigator.userAgent.match(/(?:OS|Android) ([\d_.]+)/) || ['', ''])[1].replace(/_/g, '.')).trim()], ['Mode', navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'home-screen app' : 'browser'], ['Screen', screen.width + 'x' + screen.height + ', window ' + innerWidth + 'x' + innerHeight], ['Online', navigator.onLine ? 'yes' : 'no'],
  ['Setup', s ? s.d.toFixed(2) + ' m, phone ' + s.place + ', ' + s.tc + ' C, test shot ' + (st.T ? 'done' : 'not done') : 'not done'], ['Shots', st.shots.length + ', missed ' + st.shots.filter(r => r.k === 'miss').length], ['Microphone', F ? 'echo ' + F.echo + ', noise ' + F.noise + ', volume ' + F.gain + ', ' + F.rate : 'not used yet'], ['Time', new Date().toString()], ['User agent', navigator.userAgent]]; }
function reportUrl(what, exp) { const clean = t => String(t || '').replace(/\s*[\r\n]+\s*/g, ' / ').trim(), b = '1) What happened: ' + clean(what) + '\r\n\r\n2) What I expected: ' + clean(exp) + '\r\n\r\n- Details for the fix (please leave) -\r\n' + reportInfo().map(p => '\u2022 ' + p[0] + ': ' + p[1]).join('\r\n'); return 'mailto:' + APP.support + '?subject=' + encodeURIComponent('CannonPulse problem (' + APP.build + ')') + '&body=' + encodeURIComponent(b); }
function reportSheet(back) {
  sheet('<h3>Report a problem</h3><p class="dim">Short is fine. Your email app opens with this filled in, plus your version and phone type. No sound is sent.</p><label for="rpA">What happened?</label><textarea class="field" id="rpA" maxlength="1000" placeholder="I took a slap shot and it said Didn\'t catch that."></textarea><label for="rpB">What did you expect?</label><textarea class="field" id="rpB" maxlength="1000" placeholder="A speed, like the shots before it."></textarea><div class="row"><button class="btn" id="rpNo">Cancel</button><button class="btn pri" id="rpGo">Open email</button></div>', back);
  $('#rpNo').onclick = sheetX; $('#rpGo').onclick = () => { const u = reportUrl($('#rpA').value, $('#rpB').value); closeSheet(); location.href = u; setTimeout(() => toast('If no email opened, write to ' + APP.support, 5000), 1200); }; setTimeout(() => { const a = $('#rpA'); if (a) a.focus(); }, 50);
}

/* ---------- updates: the server decides (no waiting-service-worker tricks) ---------- */
const liveBuild = () => fetch('/api/health?t=' + Date.now(), { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('http'); return r.json(); }).then(j => WhatsNew.now(j.build));
function applyUpdate(build) {
  st.updTo = build; save(); const go = () => caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cannonpulse-')).map(k => caches.delete(k)))).catch(() => {}).then(() => location.reload());
  if (!('serviceWorker' in navigator)) return go();
  navigator.serviceWorker.getRegistration().then(reg => { if (!reg) return go(); let done = false; const end = () => { if (!done) { done = true; clearTimeout(t); go(); } }, t = setTimeout(end, 4000); reg.update().catch(() => {}).then(end); }).catch(go);
}
function checkButton() {
  const say = m => { const s = $('#updSmall'); if (s) s.textContent = m; }; say('Checking…'); if (!navigator.onLine) { say('Check for updates needs a connection'); return toast('Check for updates needs a connection'); }
  liveBuild().then(b => { if (!b) return say('Could not check right now'); if (b === APP.build) { const m = 'You have the latest version (' + b + ')'; say(m); toast(m); } else { say('Updating to ' + b + '…'); applyUpdate(b); } }).catch(() => { say('Could not check right now'); toast('Could not check right now'); });
}
let lastQuiet = 0;
function quietUpdateCheck() { if (Date.now() - lastQuiet < 8000 || !navigator.onLine) return; lastQuiet = Date.now(); liveBuild().then(b => { if (!b || b === APP.build || ui.upd === b) return; return WhatsNew.get(b).then(ls => { if (ui.upd === b) return; ui.upd = b; ui.news = ls; render(); }); }).catch(() => {}); }
function afterReload() { const told = WhatsNew.after(() => ui.mode === 'on' || ui.mode === 'test' || ui.mode === 'starting'); if (!st.updTo) return; const want = st.updTo; if (APP.build === want) { st.updTo = null; st.updTries = 0; save(); if (!told) toast('Updated to ' + APP.build, 3500); } else { const n = (st.updTries || 0) + 1; if (n > 1) { st.updTo = null; st.updTries = 0; save(); return; } st.updTries = n; save(); setTimeout(() => applyUpdate(want), 8000); } }
addEventListener('online', quietUpdateCheck);
if ('serviceWorker' in navigator) { navigator.serviceWorker.addEventListener('controllerchange', () => quietUpdateCheck()); addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); }); }
setTimeout(quietUpdateCheck, 2500);

render(); afterReload();
window.__CNP = { APP, st: () => st, ui, render, save, heard, listen, stopListen, clips, setup, settings, look, micSheet, howSheet, shotSheet, testSheet, videoSheet, clipSheet, reportSheet, reportInfo, reportUrl, resultText, shareResults, closeSheet, sheetX, toast, liveBuild, checkButton, quietUpdateCheck, applyTheme, ear: () => ear };
})();
