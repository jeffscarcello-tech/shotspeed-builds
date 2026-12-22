/* CannonPulse: shot maths and listening. New for this app.
   Pure code with no page and no microphone in it, so the tests can run it in Node on made-up sounds.
   All times are in samples of the microphone, never from a clock. */
var CN = globalThis.CN || (globalThis.CN = {});
(function () {
'use strict';
const MIN_KMH = 15, MAX_KMH = 180, MIN_D = 3, MAX_D = 30;      // speeds and distances (m) that count
const SIG_MARK = 0.002, SIG_SOFT = 0.005, SIG_D = 0.13;        // how sure we are: 2 ms a mark (5 when its start isn't clear); 5 cm of tape and 12 cm of puck start

/* ---------- the maths ---------- */
const sound = tc => 331.3 + 0.606 * tc;                         // speed of sound, m/s
/* s: {d, place:'beside'|'other', ps, pt, tc}. ps = stick to phone, pt = target to phone, in metres */
function geo(s) { const ps = +s.ps || 0; return { d: s.d, ps, pt: s.place === 'other' ? +s.pt : Math.hypot(s.d, ps), tc: +s.tc }; }
function geoError(g) {
  if (!(g.d > 0)) return 'no_distance';
  if (g.d < MIN_D - 0.001) return 'too_close';
  if (g.d > MAX_D + 0.001) return 'too_far';
  if (!(g.tc >= -45 && g.tc <= 50)) return 'bad_temp';
  if (!(g.ps >= 0) || !(g.pt >= 0) || g.ps > 40 || g.pt > 40) return 'bad_phone';
  const slack = 0.3 + g.d * 0.05;
  if (Math.abs(g.pt - g.ps) > g.d + slack || g.pt + g.ps < g.d - slack) return 'phone_mismatch';   // no such triangle
  return null;
}
const flight = (gap, g) => gap - (g.pt - g.ps) / sound(g.tc);
function kmh(gap, g) { const t = flight(gap, g); return t > 0 ? g.d / t * 3.6 : null; }
const gapFor = (v, g) => g.d / (v / 3.6) + (g.pt - g.ps) / sound(g.tc);
/* likely error, in km/h. Wrist shots and backhands start with the puck on the blade, so their first mark is less sure */
function errKmh(gap, g, type, soft) {
  const t = flight(gap, g); if (!(t > 0)) return null;
  const m = soft ? SIG_SOFT : SIG_MARK, st = type === 'wrist' || type === 'backhand' ? 0.008 : m;
  return g.d / t * 3.6 * Math.hypot(SIG_D / g.d, Math.hypot(st, m) / t);
}

/* ---------- hearing hits ---------- */
const BANDS = [250, 500, 1000, 2000, 4000, 8000];
const HOLD = 10;                                                // seconds of sound kept in memory while listening
const db = x => 10 * Math.log10(x + 1e-11);
function bandpass(f, sr) { const w = 2 * Math.PI * f / sr, a = Math.sin(w) / (2 * 1.2), a0 = 1 + a; return { b0: a / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - a) / a0, s: [0, 0, 0, 0, 0, 0, 0, 0] }; }

class Listener {
  constructor(sr, onHit) {
    this.sr = sr; this.h = Math.round(sr / 1000); this.onHit = onHit || (() => {});
    this.f = BANDS.filter(b => b * 1.3 < sr / 2).map(b => bandpass(b, sr)); this.nb = this.f.length;
    this.N = HOLD * sr; this.x = new Float32Array(this.N);        // raw sound, a loop of HOLD seconds
    this.M = Math.floor(this.N / this.h) - 2; this.E = this.f.map(() => new Float32Array(this.M));
    this.acc = new Float64Array(this.nb); this.n = 0; this.hop = 0; this.R = new Float32Array(128); this.queue = []; this.skips = []; this.peak = 0;
    this.lag = { from: 0, min: Infinity, prev: null, k: 0 };
  }
  /* frame: where the phone says this piece starts; wall: when it arrived (ms). Both only used to notice lost sound. */
  push(buf, frame, wall) {
    if (frame != null) { if (this.off == null) this.off = frame - this.n; const miss = frame - this.off - this.n;
      if (miss > 0) { this.skips.push(this.n); this._run(new Float32Array(Math.min(miss, this.N))); this.off = frame - this.n; } }
    this._run(buf);
    if (wall != null) this._clock(wall);
  }
  /* lost sound also shows as the sound falling behind the clock. The smallest delay in each third of a second ignores a busy phone */
  _clock(wall) {
    const L = this.lag, d = wall - this.n / this.sr * 1000; if (d < L.min) L.min = d; L.k++;
    if (this.n - L.from < this.sr / 3 || L.k < 6) return;
    if (L.prev != null && L.min - L.prev > 15) this.skips.push(L.from);
    L.prev = L.min; L.min = Infinity; L.k = 0; L.from = this.n;
  }
  skipped(a, b) { const L = this.lag; return this.skips.some(s => s >= a - this.sr / 2 && s <= b) || (L.prev != null && L.k >= 4 && L.min - L.prev > 15); }
  _run(buf) {
    const { f, nb, acc, h, x, N } = this;
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i]; x[this.n % N] = v; const av = v < 0 ? -v : v; if (av > this.peak) this.peak = av;
      for (let b = 0; b < nb; b++) {
        const q = f[b], s = q.s; let y = q.b0 * (v - s[1]) - q.a1 * s[2] - q.a2 * s[3]; s[1] = s[0]; s[0] = v; s[3] = s[2]; s[2] = y;
        let z = q.b0 * (y - s[5]) - q.a1 * s[6] - q.a2 * s[7]; s[5] = s[4]; s[4] = y; s[7] = s[6]; s[6] = z; acc[b] += z * z;
      }
      this.n++;
      if (this.n % h === 0) { for (let b = 0; b < nb; b++) { this.E[b][this.hop % this.M] = acc[b] / h; acc[b] = 0; } this.hop++; this._look(); }
    }
  }
  _mean(b, a, z) { let s = 0, k = 0; for (let i = Math.max(0, a, this.hop - this.M); i < Math.min(z, this.hop); i++) { s += this.E[b][i % this.M]; k++; } return k ? s / k : 0; }
  /* how suddenly the sound starts at 1 ms step n: the mean rise in dB over the bands, and how many bands rose together */
  _rise(n) {
    let sum = 0, k = 0;
    for (let b = 0; b < this.nb; b++) {
      const pre = Math.max(this._mean(b, n - 8, n - 1), this._mean(b, n - 40, n - 1)), r = db(this._mean(b, n, n + 5)) - db(pre);
      if (b > 0) { sum += Math.max(0, Math.min(30, r)); if (r >= 7) k++; }
    }
    return { r: sum / (this.nb - 1), k };
  }
  /* a hit is a moment that starts more suddenly than the 25 ms on both sides of it */
  _look() {
    const n = this.hop - 6; if (n < 45) return;
    const q = this._rise(n), R = this.R; R[n % 128] = q.r >= 8 && q.k >= Math.min(3, this.nb - 2) ? q.r : 0;
    const m = n - 25, r = R[m % 128];
    if (m > 45 && r > 0) { let top = true; for (let i = 1; i <= 25 && top; i++) if (R[(m - i) % 128] >= r || R[(m + i) % 128] > r) top = false; if (top) this.queue.push(m); }
    while (this.queue.length && this.hop - this.queue[0] >= 85) { const f = this.features(this.queue.shift()); if (f.late <= 1) this.onHit(f); }   // a voice keeps going, a hit fades
  }
  /* what a hit sounds like: loudness, shape over the bands, how it fades. Only numbers. */
  features(n) {
    const p = [], ok = []; let early = 0, late = 0, pre = 0, top = 0;
    for (let b = 0; b < this.nb; b++) {
      const a = Math.max(this._mean(b, n - 8, n - 1), this._mean(b, n - 40, n - 1)), e = this._mean(b, n, n + 12);
      p.push(db(Math.max(e - a, a * 0.05))); ok.push(e > 2 * a); pre += a; early += Math.max(0, e - a); late += Math.max(0, this._mean(b, n + 40, n + 80) - a); top += e;
    }
    const at = this.onset(n);
    return { n, at, clear: this.clear, slow: this.slow, L: db(early), p, ok, snr: db(top) - db(pre), late: db(late) - db(early), rise: this._rise(n).r };
  }
  /* the exact start: the point that best splits the sound into "quiet before" and "loud after" (an AIC picker, as used for earthquakes) */
  onset(n) {
    const a = Math.max(0, this.n - this.N, (n - 12) * this.h), z = Math.min(this.n, (n + 6) * this.h), m = z - a; if (m < 200) return n * this.h;
    const y = new Float64Array(m), k0 = Math.exp(-2 * Math.PI * 700 / this.sr), px = [0, 0, 0], py = [0, 0, 0], back = Math.min(a, 480);
    for (let i = -back; i < m; i++) { let v = this.x[(a + i) % this.N]; for (let j = 0; j < 3; j++) { const o = i === -back ? 0 : k0 * (py[j] + v - px[j]); px[j] = v; py[j] = o; v = o; } if (i >= 0) y[i] = v; }   // three steps, so wind rumble can't move the mark
    const S = new Float64Array(m + 1); for (let i = 0; i < m; i++) S[i + 1] = S[i] + y[i] * y[i];
    let best = Infinity, at = n * this.h; const g = Math.round(this.sr * 0.0004);
    for (let k = g; k < m - g; k++) { const v1 = S[k] / k + 1e-12, v2 = (S[m] - S[k]) / (m - k) + 1e-12, c = k * Math.log(v1) + (m - k) * Math.log(v2); if (c < best) { best = c; at = a + k; } }
    const j = at - a, q = Math.round(this.sr * 0.003), e1 = (S[j] - S[Math.max(0, j - q)]) / q, e2 = (S[Math.min(m, j + q)] - S[j]) / q; this.clear = db(e2) - db(e1);   // how clear the start is, in dB
    let pk = 0; for (let i = j; i + q <= m; i += 12) pk = Math.max(pk, (S[i + q] - S[i]) / q); this.slow = db(pk) - db(e2);   // over 6: something softer began just before the hit itself
    return at;
  }
  /* loudness (dB, 500 Hz and up) of the loudest 5 ms between two samples */
  _tot(n) { let t = 0; for (let b = 1; b < this.nb; b++) t += this.E[b][n % this.M]; return t; }
  between(a, z) {
    a = Math.max(0, this.hop - this.M, Math.floor(a / this.h)); z = Math.min(this.hop, Math.floor(z / this.h)); if (z - a < 5) return -110;
    let run = 0, max = 0; for (let n = a; n < z; n++) { run += this._tot(n) - (n - a >= 5 ? this._tot(n - 5) : 0); if (run > max) max = run; }
    return db(max / 5);
  }
  /* how far (dB) the hit at sample `at` stands above the busy moments of the sound between a and z: its third best band.
     Wind fills only the low bands, so a hit still stands out in the others; music and voices fill them all. */
  above(at, a, z) {
    a = Math.max(0, this.hop - this.M, Math.floor(a / this.h)); z = Math.floor(z / this.h); const n = Math.floor(at / this.h); if (z - a < 100) return 60;
    return this.E.map((e, b) => { const v = []; for (let i = a; i < z; i += 2) v.push(e[i % this.M]); v.sort((x, y) => x - y); let top = 0; for (let i = n; i < n + 8; i++) top = Math.max(top, this._mean(b, i, i + 5)); return db(top) - db(v[Math.floor(v.length * 0.9)]); }).sort((x, y) => y - x)[2];
  }
  clip(a, z) { a = Math.max(0, Math.round(a), this.n - this.N); z = Math.min(this.n, Math.round(z)); const o = new Float32Array(Math.max(0, z - a)); for (let i = 0; i < o.length; i++) o[i] = this.x[(a + i) % this.N]; return { from: a, x: o, sr: this.sr }; }
}

/* ---------- which two hits are the shot? ---------- */
/* How unlike the sound from the test shot is this hit? 0 = the same, over 1.8 = not that sound.
   Loudness may differ a lot (a softer shot), the shape over the bands less so. */
const LIKE = 1.8;
function unlike(f, T) {
  const ix = []; for (let b = 0; b < Math.min(f.p.length, T.p.length); b++) if (f.ok[b] || T.ok[b]) ix.push(b);
  if (ix.length < 3) return 9;
  const df = ix.map(b => f.p[b] - T.p[b]), m = df.reduce((a, x) => a + x, 0) / df.length, rms = Math.sqrt(df.reduce((a, x) => a + (x - m) * (x - m), 0) / df.length);
  const dl = f.L - T.L, up = Math.max(0, dl - 10) / 4, dn = Math.max(0, -dl - 12) / 4;
  return (rms / 6) * (rms / 6) + up * up + dn * dn;
}
const keep = f => ({ L: +f.L.toFixed(1), p: f.p.map(x => +x.toFixed(1)), ok: f.ok.slice() });
/* the two sounds of the test shot are so alike that stick taps could pass for the boards */
const alike = T => unlike(T.stick, T.boards) < 1 && Math.abs(T.stick.L - T.boards.L) < 6;

/* Judge: fed hits as they are heard, calls done({kind:'shot'|'miss'|'test', ...}) */
/* limits in dB, and SAME as a share of the speed. Set from thousands of made-up shots: stricter means more "Didn't catch that".
   RIVAL 6 was tried: it lost 2 in 10 good shots in wind and did not help much. */
const ECHO = 5, BOUNCE = 5, TAP = 9, RIVAL = 4, SAME = 0.015;
class Judge {
  constructor(ear, g, T, done) { this.ear = ear; this.g = g; this.T = T; this.done = done; this.hits = []; this.log = []; this.due = null; this.wait = null; this.dead = 0; this.calm = 0;
    this.max = gapFor(MIN_KMH, g) * ear.sr; this.min = gapFor(MAX_KMH, g) * ear.sr; this.sr = ear.sr; }
  hit(f) {
    if (f.at < this.dead) return;
    if (!this.T) { this.hits.push(f); this._testHit(f); return; }
    f.cs = unlike(f, this.T.stick); f.cb = unlike(f, this.T.boards); f.S = f.cs <= LIKE; f.B = f.cb <= LIKE && f.cb <= f.cs + 0.3;
    if (f.S && !alike(this.T) && f.cs > f.cb + 1.5) f.S = false;
    this.hits.push(f); this.hits = this.hits.filter(h => h.at > f.at - this.max - this.sr); this.log.push(f); this.log = this.log.filter(h => h.at > f.at - 5 * this.sr);
    if (f.B && this.hits.some(h => h.S && f.at - h.at >= this.min && f.at - h.at <= this.max)) { const at = f.at + (f.cb <= 1 ? 0.5 : 0.8) * this.sr; if (!this.due || at > this.due) this.due = at; }
    if (f.S && f.L >= this.T.stick.L - 8 && f.at > this.calm) this.wait = { f, till: f.at + this.max + 0.15 * this.sr };
  }
  tick() {
    const now = this.ear.n; if (!this.T) return this._testTick(now);
    if (this.due && now >= this.due) { this.due = null; const r = this._pick(); if (r.kind === 'shot' || r.why !== 'one') return this._end(r, now); }
    if (this.wait && !this.due && now >= this.wait.till) { const f = this.wait.f, r = this._pick(); this._end(r.kind === 'shot' ? r : { kind: 'miss', why: r.why, s: f }, now); }
  }
  _end(r, now) {
    this.wait = null; this.due = null;
    const a = r.s.at, z = r.b ? r.b.at : a + Math.min(this.max, 4 * this.sr);
    if (r.kind !== 'miss' && this.ear.skipped(a, z)) { r = { kind: 'miss', why: 'skipped', s: r.s }; }
    r.clip = this.ear.clip(a - 0.35 * this.sr, z + 0.45 * this.sr); r.hits = this.hits.filter(h => h.at >= r.clip.from).map(h => ({ at: h.at, cs: h.cs, cb: h.cb, L: h.L }));
    r.gap = r.b ? (r.b.at - r.s.at) / this.sr : null; r.soft = !!r.b && (Math.min(r.s.clear, r.b.clear) < 10 || Math.max(r.s.slow, r.b.slow) > 6 || r.up < 24);
    this.hits = []; this.dead = Math.max(r.b ? r.b.at + 0.3 * this.sr : 0, now - 0.1 * this.sr);
    if (r.kind === 'shot') this.calm = r.b.at + 1.5 * this.sr;   // the puck dropping after a good shot is not a missed shot
    this.done(r);
  }
  _pick() {
    const sr = this.sr, H = this.hits;
    /* an echo or a bounce: soon after the same kind of sound and not louder than it */
    const B = H.filter(h => h.B && !H.some(e => e.B && e.at < h.at && h.at - e.at < 0.35 * sr && e.L >= h.L + BOUNCE && e.cb <= h.cb + 0.4));
    let S = H.filter(h => h.S && !H.some(e => e.S && e.at < h.at && h.at - e.at < 0.25 * sr && e.L >= h.L + ECHO));   // a real echo is a lot quieter; one nearly as loud is a second stick
    S = S.filter(h => h.L > this.T.stick.L - 3 || !S.some(e => e.at > h.at && e.L >= h.L + TAP && e.L <= this.T.stick.L + 4 && B.some(b => b.at - e.at >= this.min && b.at - e.at <= this.max)));   // taps before the shot are quieter than the shot
    const P = []; for (const s of S) for (const b of B) { const gap = b.at - s.at; if (gap >= this.min && gap <= this.max) P.push({ s, b, c: s.cs + b.cb, v: kmh(gap / sr, this.g) }); }
    if (!P.length) { const fast = S.some(s => B.some(b => { const v = b.at > s.at ? kmh((b.at - s.at) / sr, this.g) : null; return v > MAX_KMH && v < 400 && s.cs < 1.5 && b.cb < 1.5; })); return { kind: 'miss', why: fast ? 'fast' : 'one', s: S[0] || H[0] }; }
    P.sort((a, b) => a.c - b.c); const t = P[0], o = P.find(q => Math.abs(q.v - t.v) / t.v > SAME && q.c < t.c + 1.5);
    if (o) return { kind: 'miss', why: 'many', s: S.reduce((a, b) => (b.at < a.at ? b : a)) };
    /* a hit that sounds like the stick and the boards at once is two hits on top of each other, from two people shooting: the start could be either one */
    if ((t.b.S || t.s.B) && !alike(this.T)) return { kind: 'miss', why: 'many', s: t.s };
    /* the boards must be the loudest thing since the puck could have got there; if not, the real hit may be the one we skipped */
    const top = at => this.ear.between(at, at + 0.012 * sr), from = Math.max(t.s.at + this.min, t.s.at + 0.03 * sr);
    if (this.ear.between(from, t.b.at - 0.004 * sr) > top(t.b.at) - RIVAL) return { kind: 'miss', why: 'many', s: t.s };
    /* both hits must stand well above whatever else was going on, and start clearly */
    const a0 = t.s.at - 2.5 * sr, z0 = t.s.at - 0.02 * sr, up = Math.min(this.ear.above(t.s.at, a0, z0), this.ear.above(t.b.at, a0, z0));
    if (up < 8 || Math.min(t.s.clear, t.b.clear) < 5) return { kind: 'miss', why: 'noisy', s: t.s };
    /* a beat, or a crowd of hits: with this many around, any two would fit */
    const A = this.log.filter(h => h.at < t.b.at - 0.03 * sr && h !== t.s && h.at > t.b.at - 4 * sr);
    if (A.filter(h => h.cb <= LIKE && h.L >= t.b.L - 6).length >= 2 || A.filter(h => h.L >= Math.max(t.s.L, t.b.L) - 3).length >= 4) return { kind: 'miss', why: 'noisy', s: t.s };
    return { kind: 'shot', s: t.s, b: t.b, up };
  }
  /* the test shot has nothing to compare with: take the two loudest hits that fit, and let the person check the marks */
  _testHit(f) {
    if (f.snr < 12) { this.hits.pop(); return; }
    if (!this.wait || f.L > this.wait.f.L + 6) this.wait = { f, till: f.at + this.max + 0.15 * this.sr };
    if (this._testPair()) this.due = f.at + 1.0 * this.sr;
  }
  _testPair() {
    const H = this.hits, sr = this.sr, B = H.filter(h => !H.some(e => e.at < h.at && h.at - e.at < 0.25 * sr && e.L >= h.L));
    let best = null; for (const s of B) for (const b of B) { const gap = b.at - s.at; if (gap >= this.min && gap <= this.max) { const c = s.L + b.L; if (!best || c > best.c) best = { s, b, c }; } }
    return best;
  }
  _testTick(now) {
    if (!this.wait) return; if (!(this.due && now >= this.due) && now < this.wait.till) return;
    const p = this._testPair(); this._end(p ? { kind: 'test', s: p.s, b: p.b } : { kind: 'miss', why: 'one', s: this.wait.f }, now);
  }
}
/* what the test shot sounded like at the two marks (after the person checked them): run the same ear over the kept sound */
function learn(clip, aStick, aBoards) {
  const e = new Listener(clip.sr); e.push(new Float32Array(Math.round(clip.sr * 0.1))); e.push(clip.x); e.push(new Float32Array(Math.round(clip.sr * 0.1)));
  const at = a => e.features(Math.floor((a - clip.from + Math.round(clip.sr * 0.1)) / e.h));
  return { stick: keep(at(aStick)), boards: keep(at(aBoards)), sr: clip.sr };
}

/* ---------- a test clip: a WAV file with the numbers inside it ---------- */
function wav(clip, note) {
  const n = clip.x.length, txt = new TextEncoder().encode(note || ''), tl = txt.length + (txt.length % 2 ? 1 : 2), list = 4 + 8 + tl, size = 44 + 8 + list + n * 2;
  const v = new DataView(new ArrayBuffer(size)); let o = 0; const s = t => { for (const c of t) v.setUint8(o++, c.charCodeAt(0)); }, u = x => { v.setUint32(o, x, true); o += 4; }, h = x => { v.setUint16(o, x, true); o += 2; };
  s('RIFF'); u(size - 8); s('WAVE'); s('fmt '); u(16); h(1); h(1); u(clip.sr); u(clip.sr * 2); h(2); h(16);
  s('LIST'); u(list); s('INFO'); s('ICMT'); u(tl); txt.forEach(b => v.setUint8(o++, b)); o += tl - txt.length;
  s('data'); u(n * 2); for (let i = 0; i < n; i++) { v.setInt16(o, Math.round(Math.max(-1, Math.min(1, clip.x[i])) * 32767), true); o += 2; }
  return v.buffer;
}
CN.shot = { MIN_KMH, MAX_KMH, MIN_D, MAX_D, sound, geo, geoError, flight, kmh, gapFor, errKmh, Listener, Judge, learn, alike, unlike, wav, BANDS };
})();
