// Shared parts of the browser tests. layoutKit is copied from CrankPulse's rideKit.mjs, without its map and ride parts.
import './no-news.mjs';
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); export const { chromium } = require('playwright');
import * as G from '../sounds.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); export const DIST = process.env.CNP_OUT || path.join(here, '..', '..', '..', 'dist'), SHOTS = process.env.SHOTS || path.join(os.tmpdir(), 'cnp-shots'); fs.mkdirSync(SHOTS, { recursive: true });
(0, eval)(fs.readFileSync(path.join(here, '..', '..', 'js', 'shot.js'), 'utf8')); export const S = globalThis.CN.shot;
export function wavFile(x, name) { const f = path.join(SHOTS, name); fs.writeFileSync(f, Buffer.from(S.wav({ x, sr: G.SR, from: 0 }, 'test'))); return f; }
/* a browser whose microphone plays a sound file (from its start, once), or a quiet room when no file is given: the browser's own
   stand-in beeps every second, and two beeps can pass for a test shot */
let quietN = 0; const quiet = () => { const t = new G.Track(4, 5); t.floor(0.0008); return wavFile(t.x, `quiet-${process.pid}-${quietN++}.wav`); };
export const micBrowser = (file = null) => chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-audio-capture=' + (file || quiet()) + '%noloop', '--autoplay-policy=no-user-gesture-required'] });
export async function openPhone(browser, site, state, w = 393, h = 852, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 1000, hasTouch: true, acceptDownloads: true, permissions: ['microphone'], ...extra });
  if (state) await ctx.addInitScript(s => { if (!localStorage.getItem('cnp_state')) localStorage.setItem('cnp_state', s); }, JSON.stringify(state));
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.goto(site.url + '/', { waitUntil: 'load' }); await page.waitForSelector('.top'); return { ctx, page, errs };
}
/* made-up data */
export const SET = { d: 10.0584, place: 'beside', ps: 0.9144, pt: null, tc: -5 };
export function shots(n, long) { const T = ['slap', 'snap', 'wrist', 'backhand'], W = ['one', 'many', 'noisy', 'fast', 'skipped', 'silent'], o = []; for (let i = 0; i < n; i++) { const r = { i: 's' + i, at: 1798000000000 - i * 47000, type: T[i % 4], d: i % 7 === 6 ? 15.24 : SET.d, ps: SET.ps, pt: Math.hypot(SET.d, SET.ps), tc: -5 }; if (i % 5 === 4) { r.k = 'miss'; r.why = W[(i / 5 | 0) % 6]; } else { r.k = 'shot'; const g = { d: r.d, ps: r.ps, pt: r.pt, tc: r.tc }; r.gap = S.gapFor(long ? 131.4 + i % 9 : 52.3 + (i * 7) % 40, g); r.v = S.kmh(r.gap, g); r.e = S.errKmh(r.gap, g, r.type); r.hand = i % 11 === 3; if (i % 6 === 1) r.vid = { t: 1, v: r.v * 1.013 }; } o.push(r); } return o; }
export function madeShot(seed = 3, v = 64, g = S.geo(SET), sec = 6, t = 2) { const tr = new G.Track(sec, seed), gap = G.shot(tr, t, v, g, S); tr.floor(0.0008); return { x: tr.x, gap, v }; }
export function T0(g = S.geo(SET)) { const m = madeShot(77, 55, g, 5, 0.8); let T = null, J; const e = new S.Listener(G.SR, f => J.hit(f)); J = new S.Judge(e, g, null, r => { if (r.kind === 'test') T = S.learn(r.clip, r.s.at, r.b.at); }); for (let i = 0; i < m.x.length; i += 1024) { e.push(m.x.subarray(i, i + 1024)); J.tick(); } return T; }
/* put a made-up shot into the page as if it had just been heard */
export async function putShot(page, m, kind = 'shot') { const s = 2 + SET.ps / S.sound(SET.tc), a = Math.round((s - 0.35) * G.SR), z = Math.round((s + m.gap + 0.45) * G.SR), x = Array.from(m.x.subarray(a, z), v => Math.round(v * 1e4) / 1e4); await page.evaluate(([x, a, s, b, gap, kind]) => { const A = window.__CNP; const clip = { x: Float32Array.from(x), from: a, sr: 48000 }, hits = [{ at: s, cs: 0.1, cb: 4, L: -17 }, { at: b, cs: 4, cb: 0.1, L: -25 }]; if (kind === 'miss') A.heard({ kind: 'miss', why: 'one', s: { at: s }, clip, hits: hits.slice(0, 1), gap: null }); else A.heard({ kind, s: { at: s }, b: { at: b }, clip, hits, gap, soft: false }); }, [x, a, Math.round(s * G.SR), Math.round((s + m.gap) * G.SR), m.gap, kind]); }
/* layout checks: nothing off screen, equal buttons in a row, centred labels */
export function layoutKit(log) {
  async function layout(page, label) {
    const r = await page.evaluate(() => {
      const vw = innerWidth, vh = innerHeight, bad = [], sheetOpen = document.querySelector('#sheet').style.display === 'flex';
      document.querySelectorAll('body *').forEach(e => { if (e.closest('svg') && e.tagName !== 'svg') return; if (e.style.left === '-999px') return;
        const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.closest('[hidden]')) return; const b = e.getBoundingClientRect(); if (!b.width || !b.height) return;
        if (e.closest('#toast') && getComputedStyle(document.querySelector('#toast')).display === 'none') return;
        const inSheet = !!e.closest('#sheet');
        if (b.right > vw + 1 || b.left < -1) bad.push('off-screen: ' + e.tagName + '.' + e.className + ' "' + (e.textContent || '').slice(0, 20) + '" ' + Math.round(b.left) + '..' + Math.round(b.right));
        if (!inSheet && !e.closest('.main') && b.bottom > vh + 1) bad.push('below screen: ' + e.tagName + '.' + e.className);
        if (!inSheet && sheetOpen) return;
        if (e.tagName === 'BUTTON' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) && cs.overflow !== 'visible' || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1)) bad.push('clipped button "' + (e.textContent || '').slice(0, 24) + '"');
        const p = e.parentElement, box = e.closest('.card,.sb,#sheetBody'); if (box && box !== e && !e.closest('.pickv')) { const q = box.getBoundingClientRect(); if (b.right > q.right + 1 || b.left < q.left - 1) bad.push('sticks out of its box: ' + e.tagName + '.' + e.className + ' "' + (e.textContent || '').slice(0, 20) + '"'); } void p;
      });
      document.querySelectorAll('.big,.btn,.seg button,.top h1').forEach(e => { if (e.offsetParent && e.scrollWidth > e.clientWidth + 1) bad.push('text does not fit: "' + e.textContent.slice(0, 24) + '"'); });
      if (document.scrollingElement.scrollWidth > vw + 1) bad.push('page scrolls sideways'); ['.main', '#sheetBody'].forEach(s => { const e = document.querySelector(s); if (e && e.scrollWidth > e.clientWidth + 1) bad.push(s + ' scrolls sideways'); });
      return [...new Set(bad)].slice(0, 6); });
    log(r.length === 0, label + ': layout fits', r.join(' | '));
  }
  async function rowsEqual(page, label) {
    const r = await page.evaluate(() => [...document.querySelectorAll('.row,.seg')].filter(x => x.offsetParent).map(row => { const b = [...row.children].filter(c => c.offsetParent).map(c => c.getBoundingClientRect()); return { t: row.textContent.slice(0, 30), w: b.map(x => Math.round(x.width)), h: b.map(x => Math.round(x.height)), top: b.map(x => Math.round(x.top)) }; }));
    const near = a => Math.max(...a) - Math.min(...a) <= 1, lines = t => { const c = {}; t.forEach(v => { c[v] = (c[v] || 0) + 1; }); return Object.values(c); }, bad = r.filter(x => !near(x.w) || !near(x.h) || new Set(lines(x.top)).size > 1 || lines(x.top).length > 2); log(bad.length === 0, label + ': buttons in a row are equal and aligned (' + r.length + ' rows)', JSON.stringify(bad)); }
  async function centered(page, label) {
    const r = await page.evaluate(() => [...document.querySelectorAll('.btn,.seg button,.shx,.tbtn')].filter(b => b.offsetParent).map(b => { const rg = document.createRange(); rg.selectNodeContents(b.querySelector('span') || b); const t = rg.getBoundingClientRect(), bb = b.getBoundingClientRect(); return [b.textContent.slice(0, 12), Math.round(Math.abs((t.left + t.right) / 2 - (bb.left + bb.right) / 2) * 10) / 10, Math.round(Math.abs((t.top + t.bottom) / 2 - (bb.top + bb.bottom) / 2) * 10) / 10]; }));
    const bad = r.filter(d => d[1] > 2 || d[2] > 3); log(!bad.length, label + ': button labels centred (' + r.length + ')', JSON.stringify(bad)); }
  return { layout, rowsEqual, centered, all3: async (page, label) => { await layout(page, label); await rowsEqual(page, label); await centered(page, label); } };
}
/* a made-up slow-motion video: each picture carries its own number in 8 black or white blocks, so a test can tell which one is showing */
import { spawnSync } from 'node:child_process';
export function slowVideo(n, fps, stick, boards) {
  const out = path.join(SHOTS, `slow-${n}-${fps}.webm`), jpg = spawnSync('python3', ['-I', '-c', `
import sys,io
from PIL import Image,ImageDraw
for k in range(${n}):
    im=Image.new('RGB',(320,180),'#c9d6df');d=ImageDraw.Draw(im)
    for i in range(8): d.rectangle([i*40+2,70,i*40+37,110],fill='white' if k>>i&1 else 'black')
    x=20 if k<${stick} else min(290,20+270*(k-${stick})/(${boards}-${stick})); d.ellipse([x-5,150,x+5,160],fill='black')
    b=io.BytesIO();im.save(b,'JPEG',quality=92);sys.stdout.buffer.write(b.getvalue())
`], { maxBuffer: 1 << 28 }), dir = '/opt/pw-browsers', ff = path.join(dir, fs.readdirSync(dir).find(f => /^ffmpeg-/.test(f)), 'ffmpeg-linux');
  if (jpg.status) throw new Error(String(jpg.stderr)); const r = spawnSync(ff, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', 'pipe:0', '-c:v', 'vp8', '-b:v', '2M', '-g', '15', '-r', String(fps), out], { input: jpg.stdout, maxBuffer: 1 << 28 }); if (r.status) throw new Error(String(r.stderr)); return out;
}
