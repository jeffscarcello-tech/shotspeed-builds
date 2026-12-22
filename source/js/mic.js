/* CannonPulse: the microphone. New for this app; the "turn off the clean-up" lesson is from StrokePulse v3.23.
   Sound goes straight from the microphone to the listening code in shot.js. It is never sent or stored here. */
(function () {
'use strict';
/* runs on the phone's sound thread: hands over the raw sound in pieces, each with its place in the count */
const EAR = `registerProcessor('cnp-ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.i = 0; this.at = 0; }
  process(inp) { const c = inp[0] && inp[0][0]; if (!c) return true;
    for (let k = 0; k < c.length; k++) { if (this.i === 0) this.at = currentFrame + k; this.b[this.i++] = c[k];
      if (this.i === 1024) { this.port.postMessage({ b: this.b, f: this.at }, [this.b.buffer]); this.b = new Float32Array(1024); this.i = 0; } }
    return true; } });`;
let cur = null, facts = null, lock = null;
const offWords = v => v === false ? 'off' : v === true ? 'on' : 'the phone did not say';
async function start(onPiece, onLost) {
  stop();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.AudioContext || !window.AudioWorkletNode) throw new Error('no_mic');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); }
  catch (e) { throw new Error(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') ? 'no_mic' : 'busy'); }
  const me = cur = { stream, ctx: null }, gone = why => { if (cur === me) { stop(); onLost(why); } };
  try {
    const ctx = me.ctx = new AudioContext();                    // made after the microphone opens, so both run at the same rate
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 1500))]);
    if (ctx.state !== 'running') throw new Error('asleep');
    const url = URL.createObjectURL(new Blob([EAR], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    if (cur !== me) throw new Error('stopped');
    const src = ctx.createMediaStreamSource(stream), ear = new AudioWorkletNode(ctx, 'cnp-ear', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] }), hush = ctx.createGain();
    hush.gain.value = 0; src.connect(ear); ear.connect(hush); hush.connect(ctx.destination);   // silent, but it keeps iPhones feeding the ear
    ear.port.onmessage = m => { if (cur === me) onPiece(m.data.b, m.data.f, performance.now()); }; me.keep = [src, ear, hush];
    const t = stream.getAudioTracks()[0], s = t.getSettings ? t.getSettings() : {};
    facts = { echo: offWords(s.echoCancellation), noise: offWords(s.noiseSuppression), gain: offWords(s.autoGainControl), rate: ctx.sampleRate, micRate: s.sampleRate || null,
      headset: /airpod|bluetooth|headset|hands-?free|earbud|beats|buds/i.test(t.label || '') || (s.sampleRate > 0 && s.sampleRate <= 16000) };
    t.onended = () => gone('ended'); t.onmute = () => setTimeout(() => { if (t.muted) gone('muted'); }, 1200);   // a short hiccup is not worth stopping for
    ctx.onstatechange = () => { if (ctx.state !== 'running') gone('paused'); };
    awake();
    return { sr: ctx.sampleRate, facts };
  } catch (e) { if (cur === me) stop(); else stream.getTracks().forEach(t => t.stop()); throw e; }
}
function stop() {
  const c = cur; cur = null; if (lock) { lock.release().catch(() => {}); lock = null; } if (!c) return;
  c.stream.getTracks().forEach(t => { t.onended = t.onmute = null; t.stop(); }); if (c.ctx) { c.ctx.onstatechange = null; c.ctx.close().catch(() => {}); }
}
/* keep the screen on while listening */
async function awake() { try { if (navigator.wakeLock) { const l = await navigator.wakeLock.request('screen'); if (cur) lock = l; else l.release(); } } catch (e) { /* the phone may say no, for example on low battery */ } }
CN.mic = { start, stop, on: () => !!cur, facts: () => facts };
})();
