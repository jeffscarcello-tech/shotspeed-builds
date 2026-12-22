// Made-up shot sounds with known gaps, for testing. Everything is computed; no recordings of anyone.
export const SR = 48000;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const spread = (r, x, k) => x * (1 + (r() * 2 - 1) * k);
export class Track {
  constructor(sec, seed = 1) { this.sr = SR; this.x = new Float32Array(Math.round(sec * SR)); this.r = rng(seed); }
  add(t, y, g = 1) { const a = Math.round(t * SR); for (let i = 0; i < y.length; i++) if (a + i >= 0 && a + i < this.x.length) this.x[a + i] += y[i] * g; return this; }
  floor(g) { const r = this.r; for (let i = 0; i < this.x.length; i++) this.x[i] += (r() + r() + r() - 1.5) * 2 * g; return this; }
  clip16() { for (let i = 0; i < this.x.length; i++) this.x[i] = Math.max(-1, Math.min(1, this.x[i])); return this; }
}
/* an object struck once: a short click plus the notes it rings with */
function struck(r, modes, click, clickMs, len, vary = 0.06) {
  const n = Math.round(len * SR), y = new Float32Array(n); let lp = 0;
  const ms = modes.map(([f, a, d]) => [spread(r, f, vary), a * Math.pow(10, (r() * 2 - 1) * 3 / 20), spread(r, d, 0.2), r() * 6.28]);
  for (let i = 0; i < n; i++) { const t = i / SR; let v = 0; for (const [f, a, d, p] of ms) v += a * Math.exp(-t / d) * Math.sin(2 * Math.PI * f * t + p);
    const w = gauss(r); lp += 0.55 * (w - lp); v += click * lp * Math.exp(-t / (clickMs / 1000)); y[i] = v * Math.min(1, t / 0.0004); }
  return y;
}
export const stick = r => struck(r, [[900, .5, .012], [1700, .6, .010], [2900, .5, .008], [4600, .3, .005]], 1.0, 4, 0.12).map(v => v * 0.34);
export const boards = r => struck(r, [[160, .7, .05], [290, .9, .045], [520, .8, .035], [870, .5, .025], [1500, .25, .012]], 0.7, 3, 0.35).map(v => v * 0.34);
export const tap = r => struck(r, [[700, .4, .015], [1500, .6, .010], [2600, .5, .008]], 0.8, 4, 0.1).map(v => v * 0.34);
export const iceBounce = r => struck(r, [[1100, .6, .010], [2300, .7, .008], [3900, .5, .006]], 0.5, 3, 0.1).map(v => v * 0.3);
/* rubber or a blade dragging on ice: hiss that swells and fades, never sudden */
export function scrape(r, len = 0.5) { const n = Math.round(len * SR), y = new Float32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = gauss(r); a += 0.5 * (w - a); b += 0.08 * (w - b); const e = Math.sin(Math.PI * i / n); y[i] = (a - b) * e * e * (0.8 + 0.2 * Math.sin(i / 900)) * 0.4; } return y; }
/* talking: a buzzing throat through a mouth shape, in syllables, some starting with a "p", "t" or "k" pop */
/* steady noises are made with a loudness (rms) of 1, so a test can say how loud they are. On this scale the stick hit peaks at about 0.6
   and the boards, 10 m away, at about 0.2 */
const level = y => { let e = 0; for (const v of y) e += v * v; const k = 1 / Math.sqrt(e / y.length); for (let i = 0; i < y.length; i++) y[i] *= k; return y; };
export function voice(r, len, pitch = 130) {
  const n = Math.round(len * SR), y = new Float32Array(n); let t = 0.02;
  while (t < len - 0.3) {
    const d = 0.12 + r() * 0.16, F = [350 + r() * 500, 1000 + r() * 1200, 2400 + r() * 600], p = pitch * (0.9 + r() * 0.3), a0 = Math.round(t * SR), m = Math.round(d * SR), g = 0.5 + r() * 0.5;
    if (r() < 0.55) { const k = Math.round((0.008 + r() * 0.02) * SR); let lp = 0; for (let i = 0; i < k; i++) { const w = gauss(r); lp += (0.3 + 0.5 * r()) * (w - lp); y[a0 + i] += lp * 0.25 * Math.sin(Math.PI * i / k); } }
    const st = F.map(f => { const bw = Math.exp(-Math.PI * 90 / SR); return { a: 2 * bw * Math.cos(2 * Math.PI * f / SR), b: -bw * bw, y1: 0, y2: 0 }; });
    let ph = 0; for (let i = 0; i < m; i++) { ph += p / SR; let ex = 0; if (ph >= 1) { ph -= 1; ex = 1; } let v = 0; st.forEach((s, j) => { const o = ex * [1, .6, .3][j] + s.a * s.y1 + s.b * s.y2; s.y2 = s.y1; s.y1 = o; v += o * [1, .7, .4][j]; }); const e = Math.min(1, i / (0.03 * SR)) * Math.min(1, (m - i) / (0.04 * SR)); y[a0 + i + Math.round(0.02 * SR)] += v * e * g * 0.12; }
    t += d + 0.04 + (r() < 0.2 ? 0.3 : 0.05 * r());
  }
  return level(y);
}
/* a rock beat: kick, snare, hi-hat and a held chord */
export function music(r, len, bpm = 118) {
  const n = Math.round(len * SR), y = new Float32Array(n), beat = 60 / bpm, put = (t, z, g) => { const a = Math.round(t * SR); for (let i = 0; i < z.length && a + i < n; i++) y[a + i] += z[i] * g; };
  const kick = new Float32Array(9000), snare = new Float32Array(7000), hat = new Float32Array(2400); let ph = 0;
  for (let i = 0; i < 9000; i++) { const t = i / SR; ph += (45 + 90 * Math.exp(-t / 0.03)) / SR; kick[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.07); }
  for (let i = 0; i < 7000; i++) { const t = i / SR; snare[i] = (gauss(r) * 0.5 + 0.6 * Math.sin(2 * Math.PI * 190 * t)) * Math.exp(-t / 0.045); }
  let q = 0; for (let i = 0; i < 2400; i++) { const w = gauss(r), h = w - q; q = w; hat[i] = h * 0.35 * Math.exp(-i / SR / 0.012); }
  for (let k = 0; k * beat / 2 < len; k++) { const t = k * beat / 2; put(t, hat, 0.25); if (k % 4 === 0) put(t, kick, 0.7); if (k % 4 === 2) put(t, snare, 0.5); }
  const ch = [110, 164.8, 220, 277.2, 329.6]; for (let i = 0; i < n; i++) { let v = 0; for (const f of ch) v += ((i * f / SR) % 1) - 0.5; y[i] += v * 0.05; }
  return level(y);
}
/* gusts over the microphone: strong rumble that comes and goes */
export function wind(r, len) { const n = Math.round(len * SR), y = new Float32Array(n); let a = 0, b = 0, g = 0, gt = 0.5; for (let i = 0; i < n; i++) { if (i % 9600 === 0) gt = r(); g += (gt - g) / 12000; a += 0.02 * (gauss(r) - a); b += 0.03 * (a - b); y[i] = b * (0.3 + g) * 4; } return level(y); }
/* a room: a few clear echoes, then a tail that fades over rt seconds */
export function room(x, r, { echoes = [[0.021, .35], [0.034, .3], [0.052, .22]], tail = 0.12, rt = 0.5 } = {}) {
  const n = x.length, y = Float32Array.from(x), taps = []; echoes.forEach(([d, g]) => taps.push([Math.round(d * SR), g]));
  for (let k = 0; k < 120; k++) { const d = 0.008 + r() * rt; taps.push([Math.round(d * SR), (r() < 0.5 ? -1 : 1) * tail * Math.pow(10, -3 * d / rt)]); }
  const on = []; for (let i = 0; i < n; i++) if (Math.abs(x[i]) > 0.004) on.push(i);   // only what is loud enough to echo
  for (const [d, g] of taps) for (const i of on) if (i + d < n) y[i + d] += x[i] * g; return y;
}
/* one shot heard at the phone. v km/h; g from CN.shot.geo. Returns the true gap at the phone. */
export function shot(tr, t, v, g, S, o = {}) {
  const r = tr.r, tf = g.d / (v / 3.6), c = S.sound(g.tc), near = 1 / Math.max(1, g.ps), far = 2.2 / Math.max(1, g.pt);
  const gs = (o.s ?? 1) * near * Math.pow(10, (r() * 2 - 1) * 3 / 20), gb = (o.b ?? 1) * far * Math.pow(10, (r() * 2 - 1) * 3 / 20);
  if (!o.noStick) tr.add(t + g.ps / c, stick(r), gs); if (!o.noBoards) tr.add(t + tf + g.pt / c, boards(r), gb);
  if (o.after) tr.add(t + tf + g.pt / c + 0.4 + r() * 0.2, tap(r), 0.5 * far);   // the puck landing after it hits
  return tf + (g.pt - g.ps) / c;
}
