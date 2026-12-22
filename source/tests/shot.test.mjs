// The shot maths and the listening code on made-up sounds with known gaps.  Run: node source/tests/shot.test.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as G from './sounds.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); (0, eval)(fs.readFileSync(process.env.SHOTJS || path.join(here, '..', 'js', 'shot.js'), 'utf8'));
const S = globalThis.CN.shot; let fails = 0, n = 0; const ok = (c, name, x) => { n++; if (!c) fails++; if (!c || process.env.V !== '0') console.log((c ? 'ok   ' : 'FAIL ') + name + (c || x == null ? '' : '\n     ' + x)); };
const near = (a, b, t) => Math.abs(a - b) <= t;

if (isMainThread) {
console.log('\n=== the maths ===');
const g10 = S.geo({ d: 10, place: 'beside', ps: 0, tc: 20 });
ok(near(S.kmh(0.429, g10), 90, 0.1), 'the check in the brief: 10 m, 20 C, phone beside the shooter, 0.429 s is 90 km/h', S.kmh(0.429, g10));
ok(near(S.sound(20), 343.4, 0.1) && near(S.sound(-20), 319.2, 0.1), 'speed of sound at 20 C and -20 C');
ok(near(S.kmh(0.4, S.geo({ d: 10, place: 'other', ps: 10, pt: 0, tc: 20 })), 10 / (0.4 + 10 / 343.42) * 3.6, 0.01), 'phone at the target: the sound delay counts the other way');
ok(near(S.kmh(S.gapFor(73, g10), g10), 73, 1e-9), 'speed to gap and back');
ok(S.kmh(0.02, g10) === null, 'a gap shorter than the sound takes: no number');
ok(S.geoError(S.geo({ d: 2.9, ps: 1, tc: 0 })) === 'too_close' && S.geoError(S.geo({ d: 3, ps: 1, tc: 0 })) === null && S.geoError(S.geo({ d: 31, ps: 1, tc: 0 })) === 'too_far', 'distances under 3 m or over 30 m are refused');
ok(S.geoError(S.geo({ d: 10, place: 'other', ps: 1, pt: 2, tc: 0 })) === 'phone_mismatch' && S.geoError(S.geo({ d: 10, place: 'other', ps: 5, pt: 5.2, tc: 0 })) === null, 'phone distances that cannot be true are refused');
ok(near(S.errKmh(S.gapFor(80, g10), g10, 'slap') / 80, 0.0145, 0.0015), 'likely error at 10 m and 80 km/h is about 1.5%', S.errKmh(S.gapFor(80, g10), g10, 'slap') / 80);
ok(S.errKmh(S.gapFor(80, g10), g10, 'wrist') > S.errKmh(S.gapFor(80, g10), g10, 'slap'), 'a wrist shot shows a bigger likely error');

}
/* feed a sound to the ear in pieces, as the phone does */
function listen(x, g, T, o = {}) { const out = []; const ear = new S.Listener(o.sr || G.SR, f => J.hit(f)), J = new S.Judge(ear, g, T, r => out.push(r)); const P = o.piece || 1024; for (let i = 0; i < x.length; i += P) { ear.push(x.subarray(i, i + P), o.frame ? o.frame(i) : i, o.wall ? o.wall(i) : null); J.tick(); } return out; }
function testShot(g, seed, sound = x => x) { const tr = new G.Track(6, seed); const gap = G.shot(tr, 0.8, 55, g, S); tr.floor(0.0008); const x = sound(tr.x, tr.r); const r = listen(x, g, null)[0]; return { r, gap, T: r && r.kind === 'test' ? S.learn(r.clip, r.s.at, r.b.at) : null, x }; }
const geos = [S.geo({ d: 10, place: 'beside', ps: 1, tc: -10 }), S.geo({ d: 15.2, place: 'beside', ps: 1, tc: 0 }), S.geo({ d: 5, place: 'beside', ps: 1, tc: 20 }), S.geo({ d: 10, place: 'other', ps: 6, pt: 5, tc: 5 })];

if (isMainThread) {
console.log('\n=== the test shot ===');
geos.forEach((g, i) => { const t = testShot(g, 40 + i); ok(t.T && near(t.r.gap, t.gap, 0.002), `test shot at ${g.d} m: both hits found within 2 ms`, t.r && JSON.stringify({ kind: t.r.kind, why: t.r.why, gap: t.r.gap, want: t.gap })); if (t.T) ok(!S.alike(t.T), '  and the stick and boards sound different'); });
{ const tr = new G.Track(8, 5); G.shot(tr, 1, 60, geos[0], S, { noBoards: true }); tr.floor(0.0008); const r = listen(tr.x, geos[0], null); ok(r.length === 1 && r[0].kind === 'miss' && r[0].why === 'one', 'test shot that misses the boards: one hit, no test', JSON.stringify(r.map(q => [q.kind, q.why]))); }

}
if (isMainThread) console.log('\n=== many shots, each kind of trouble (wrong numbers must be 0) ===');
const N = +(process.env.N || 40);
/* right = within the "give or take" the app shows; 1 in 100 may be a little outside (up to 1.5 times), more than that is wrong */
/* the one exception: two people shooting within 0.9 s of each other. About 1 pair in 700 still gives a mixed-up speed, when two hits land
   within 0.02 s; up to 5 in 1000 passes (mixed). The steps say: one shooter at a time. */
/* each kind: make(tr, t, v, g) adds the trouble; min = share that must be caught; none = there is no shot to find */
const amp = (y, g) => y.map(v => v * g), quietRoom = 0.0008;
const kinds = {
  clean: { min: .95 }, 'puck lands after': { min: .9, calm: true, shot: { after: true } },
  'garage echo': { min: .85, sound: (x, r) => G.room(x, r), geos: [2, 3, 0] }, 'flat echo off the far wall': { min: .7, sound: (x, r) => G.room(x, r, { echoes: [[0.09, .45], [0.14, .3]], tail: 0.02, rt: 0.3 }) },
  'talking near the phone': { min: .8, add: tr => tr.add(0, G.voice(tr.r, 7, 120 + tr.r() * 120), 0.007) }, 'shouting beside the phone': { min: 0, add: tr => tr.add(0, G.voice(tr.r, 7, 120 + tr.r() * 120), 0.04) },
  'music playing': { min: .5, add: tr => tr.add(0, G.music(tr.r, 7, 95 + tr.r() * 50), 0.012) }, 'loud music': { min: 0, add: tr => tr.add(0, G.music(tr.r, 7, 95 + tr.r() * 50), 0.07) },
  wind: { min: .8, add: tr => tr.add(0, G.wind(tr.r, 7), 0.05) }, 'strong wind': { min: 0, add: tr => tr.add(0, G.wind(tr.r, 7), 0.2) },
  'stick taps before': { min: .3, add: (tr, t) => { for (let k = 1; k <= 3; k++) tr.add(t - 0.35 * k - tr.r() * 0.1, G.tap(tr.r), 0.16 + tr.r() * 0.12); } },
  'taps as loud as the shot': { min: 0, add: (tr, t) => { for (let k = 1; k <= 2; k++) tr.add(t - 0.4 * k - tr.r() * 0.2, G.stick(tr.r), 0.8 + tr.r() * 0.4); } },
  'puck scrapes on the way': { min: .9, add: (tr, t) => tr.add(t - 0.4, G.scrape(tr.r, 0.38), 0.12).add(t + 0.03, G.scrape(tr.r, 0.4), 0.06) }, 'very loud scrapes': { min: 0, add: (tr, t) => tr.add(t - 0.4, G.scrape(tr.r, 0.38), 0.5).add(t + 0.03, G.scrape(tr.r, 0.4), 0.25) },
  'puck skips on the ice': { min: .4, add: (tr, t, v, g) => tr.add(t + g.d / (v / 3.6) * (0.3 + 0.4 * tr.r()) + g.d * .5 / 330, G.iceBounce(tr.r), 1.3 / Math.max(1, g.pt * .5)) },
  'quiet shots': { min: .6, shot: { s: .3, b: .3 } }, 'very quiet shots': { min: 0, shot: { s: .06, b: .06 } },
  'two shooters at almost the same time': { min: .3, two: 0.9, mixed: 0.005 }, 'the next shot 1 to 3 seconds later': { min: .5, two: 3, from: 1 },
  'missed the boards': { none: true, shot: { noBoards: true } }, 'taps only': { none: true, shot: { noBoards: true, noStick: true }, add: tr => { for (let k = 0; k < 6; k++) tr.add(0.8 + k * (0.35 + tr.r() * 0.35), G.tap(tr.r), 0.5 + tr.r() * 0.6); } },
  'talking only': { none: true, shot: { noBoards: true, noStick: true }, add: tr => tr.add(0, G.voice(tr.r, 7, 180), 0.05 + tr.r() * 0.15) }, 'music only': { none: true, shot: { noBoards: true, noStick: true }, add: tr => tr.add(0, G.music(tr.r, 7, 80 + tr.r() * 80), 0.02 + tr.r() * 0.15) },
  'scrapes only': { none: true, shot: { noBoards: true, noStick: true }, add: tr => { tr.add(1, G.scrape(tr.r, .5), 1); tr.add(2, G.scrape(tr.r, .3), 1); } }
};
const tests = {};   // a dozen test shots per kind are enough; the shots themselves are all different
function runKind(name, k) {
  let got = 0, wrong = 0, tot = 0, worst = 0, edge = 0; const bad = [], why = {};
  for (let i = 0; i < N; i++) {
    const g = geos[(k.geos || [0, 1, 2, 3])[i % (k.geos ? k.geos.length : 4)]], seed = 1000 + i * 7 + +(process.env.SEED || 0), key = k.sound ? name + i % 12 : 'plain' + i % 12, T = tests[key] || (tests[key] = testShot(g, 5001 + i % 12 + +(process.env.SEED || 0), k.sound).T); tot++; if (!T) { why.notest = (why.notest || 0) + 1; continue; }
    const tr = new G.Track(k.two ? 10 : 7, seed), v = 28 + tr.r() * 100, t = 2.2, gap = G.shot(tr, t, v, g, S, k.shot); const true2 = []; if (k.two) { const v2 = 28 + tr.r() * 100; G.shot(tr, t + (k.from || 0.05) + tr.r() * (k.two - (k.from || 0.05)), v2, g, S); true2.push(v2); }   // a second shooter
    if (k.add) k.add(tr, t, v, g); tr.floor(quietRoom); let x = tr.x; if (k.sound) x = k.sound(x, tr.r);
    let hit = false; for (const q of listen(x, g, T)) { if (q.kind !== 'shot') { why[q.why] = (why[q.why] || 0) + 1; continue; }
      const kv = S.kmh(q.gap, g), e = S.errKmh(q.gap, g, 'slap', q.soft); if (true2.some(w => Math.abs(kv - w) <= 1.5 * e)) { hit = true; continue; } if (!k.none && Math.abs(kv - v) <= 1.5 * e && !hit) { hit = true; if (Math.abs(kv - v) > e) edge++; worst = Math.max(worst, Math.abs(q.gap - gap) * 1000); } else { wrong++; bad.push(`seed ${seed} ${g.d}m true ${v.toFixed(1)} read ${kv.toFixed(1)}${true2.length ? ' (other shot ' + true2[0].toFixed(1) + ')' : ''}`); } }
    if (hit) got++;
  }
  return { name, got, tot, wrong, worst, why, bad, edge };
}
if (!isMainThread) { parentPort.on('message', name => parentPort.postMessage(runKind(name, kinds[name]))); await new Promise(() => {}); }
const names = Object.keys(kinds).filter(k => !process.env.ONLY || k.includes(process.env.ONLY)), left = names.slice(), out = {}; let wrongAll = 0;
await Promise.all(Array.from({ length: Math.min(4, os.cpus().length, names.length) }, () => new Promise((done, no) => { const w = new Worker(fileURLToPath(import.meta.url)); const next = () => { const k = left.shift(); if (!k) { w.terminate(); done(); } else w.postMessage(k); }; w.on('error', no); w.on('message', r => { out[r.name] = r; next(); }); next(); })));
for (const name of names) { const k = kinds[name], { got, tot, wrong, worst, why, bad, edge } = out[name]; wrongAll += k.mixed ? 0 : wrong;
  ok(edge <= Math.ceil(tot / 100), name + ': the "give or take" shown is honest (' + edge + ' of ' + tot + ' a little outside it)');
  if (k.calm) ok(!Object.keys(why).length, name + ': and it never turns a good reading into "Didn\'t catch that"', JSON.stringify(why));
  ok(wrong <= Math.ceil(tot * (k.mixed || 0)) && (k.none || got / tot >= k.min), `${name}: ${k.none ? 'no speed shown in ' + tot + ' tries' : got + ' of ' + tot + ' right, the rest "Didn\'t catch that" (marks within ' + worst.toFixed(1) + ' ms)'}`, `caught ${got}/${tot} (need ${k.min}), wrong ${wrong}; ${bad.slice(0, 5).join(' | ')}`); if (process.env.WHY) console.log('       ' + JSON.stringify(why)); }

console.log('\n=== other checks ===');
{ const g = geos[0], T = testShot(g, 77).T, tr = new G.Track(14, 9), gs = [1.5, 5, 8.6].map((t, i) => G.shot(tr, t, [48, 71, 95][i], g, S)); tr.floor(quietRoom); const r = listen(tr.x, g, T).filter(q => q.kind === 'shot'); ok(r.length === 3 && r.every((q, i) => near(q.gap, gs[i], 0.0025)), 'three shots in a row: three right speeds', JSON.stringify(r.map(q => q.gap)) + JSON.stringify(gs)); }
{ const g = geos[0], T = testShot(g, 77).T, tr = new G.Track(8, 9); tr.add(2, G.stick(tr.r), 1).add(2.13, G.boards(tr.r), .22); tr.floor(quietRoom); const r = listen(tr.x, g, T); ok(!r.some(q => q.kind === 'shot') && r.some(q => q.why === 'fast'), 'faster than any shot (over 180 km/h): refused, and says so', JSON.stringify(r.map(q => [q.kind, q.why]))); }
{ const g = geos[0], T = testShot(g, 77).T, mk = () => { const tr = new G.Track(8, 9); G.shot(tr, 2.5, 60, g, S); tr.floor(quietRoom); return tr.x; };
  const a = listen(mk(), g, T, { frame: i => i + (i > 2.7 * G.SR ? 4096 : 0) }); ok(a.length && !a.some(q => q.kind === 'shot') && a.some(q => q.why === 'skipped'), 'the phone skips a piece of sound during a shot: no speed', JSON.stringify(a.map(q => [q.kind, q.why])));
  const jit = G.rng(4), late = () => jit() * 4 + (jit() < 0.3 ? jit() * 60 : 0), b = listen(mk(), g, T, { wall: i => i / 48 + late() + (i > 2.7 * G.SR ? 60 : 0) }); ok(!b.some(q => q.kind === 'shot'), 'the sound falls behind the clock during a shot: no speed', JSON.stringify(b.map(q => [q.kind, q.why])));
  const c = listen(mk(), g, T, { wall: i => i / 48 + late() }); ok(c.filter(q => q.kind === 'shot').length === 1, 'a busy phone (late pieces, nothing lost): still right', JSON.stringify(c.map(q => [q.kind, q.why]))); }
{ const g = geos[0], T = testShot(g, 77).T, tr = new G.Track(8, 9), gap = G.shot(tr, 2.5, 60, g, S); tr.floor(quietRoom); const x = tr.x.map(v => Math.max(-1, Math.min(1, v * 6))); const T6 = testShot(g, 77, y => y.map(v => Math.max(-1, Math.min(1, v * 6)))).T; const r = listen(x, g, T6).filter(q => q.kind === 'shot'); ok(r.length === 1 && near(r[0].gap, gap, 0.0025), 'sound too loud for the microphone: still the right speed'); void T; }
for (const sr of [44100, 24000]) { const g = geos[0], res = (x) => { const o = new Float32Array(Math.floor(x.length * sr / G.SR)); for (let i = 0; i < o.length; i++) { const p = i * G.SR / sr, k = Math.floor(p); o[i] = x[k] + (x[k + 1] - x[k]) * (p - k) || 0; } return o; };
  const a = new G.Track(6, 3), g0 = G.shot(a, 1, 55, g, S); a.floor(quietRoom); const t = listen(res(a.x), g, null, { sr })[0], T = S.learn(t.clip, t.s.at, t.b.at), b = new G.Track(8, 4), g1 = G.shot(b, 2.5, 66, g, S); b.floor(quietRoom); const r = listen(res(b.x), g, T, { sr }).filter(q => q.kind === 'shot'); ok(near(t.gap, g0, .0025) && r.length === 1 && near(r[0].gap, g1, .0025), 'a phone that records at ' + sr + ' a second'); }
{ const c = { x: Float32Array.from([0, .5, -1, 2]), sr: 48000, from: 0 }, b = Buffer.from(S.wav(c, '{"v":1}')); ok(b.toString('ascii', 0, 4) === 'RIFF' && b.readUInt32LE(4) === b.length - 8 && b.includes('{"v":1}') && b.readUInt32LE(b.length - 12) === 8 && b.readInt16LE(b.length - 2) === 32767, 'test clip: a proper WAV file with the numbers inside'); }
{ const src = fs.readFileSync(path.join(here, '..', 'js', 'shot.js'), 'utf8'); ok(!/fetch\(|XMLHttp|localStorage|sendBeacon/.test(src), 'the listening code has no way to send or save anything'); }
console.log(`\n${n} checks, ${fails} failed; wrong speeds shown: ${wrongAll}`); process.exit(fails ? 1 : 0);
