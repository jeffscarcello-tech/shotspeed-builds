// Builds, then runs every test, a few at a time.  Run: node source/tests/all.mjs   (about 4 minutes; logs go to the temp folder)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), logs = path.join(os.tmpdir(), 'cnp-logs'); fs.mkdirSync(logs, { recursive: true });
const run = (f, env = {}, tag = '') => new Promise(ok => { const name = path.basename(f).replace(/\.(test\.)?mjs$/, '') + tag, out = fs.openSync(path.join(logs, name + '.log'), 'w'), p = spawn('node', [path.join(here, f)], { env: { ...process.env, ...env }, stdio: ['ignore', out, out] }), t = setTimeout(() => p.kill(), 280000); p.on('exit', c => { clearTimeout(t); const L = fs.readFileSync(path.join(logs, name + '.log'), 'utf8').trim().split('\n'); console.log((c === 0 ? 'PASS ' : 'FAIL ') + name.padEnd(12) + L[L.length - 1].slice(0, 160)); if (c !== 0) L.filter(x => /^FAIL|Error/.test(x)).slice(0, 5).forEach(x => console.log('     ' + x.slice(0, 220))); ok(c === 0); }); });
const only = process.env.STEP ? process.env.STEP.split(',') : null, steps = [
  () => [run('../build.mjs')],
  () => [run('shot.test.mjs', { N: process.env.N || '60' }), run('server.test.mjs')],
  () => [run('browser/sound.test.mjs'), run('browser/buttons.test.mjs'), run('browser/sheet.test.mjs')],
  () => [run('browser/update.test.mjs'), run('browser/a11y.test.mjs')],
  () => [0, 1, 2, 3].map(i => run('browser/tour.mjs', { PART: String(i) }, i))];
let bad = 0; for (let i = 0; i < steps.length; i++) if (!only || only.includes(String(i))) bad += (await Promise.all(steps[i]())).filter(x => !x).length; console.log(bad ? `\n${bad} FAILED, see ${logs}` : '\nall passed'); process.exit(bad ? 1 : 0);
