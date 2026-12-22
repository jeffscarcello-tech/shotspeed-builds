/* CannonPulse: the arena scoreboard. Numbers and short words drawn in light bulbs, like the logo. New for this app. */
(function () {
'use strict';
const F = { 0: '01110100011000110001100011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
  6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', '-': '00000000000000001110000000000000000',
  R: '11110100011000111110101001001010001', E: '11111100001000011110100001000011111', A: '01110100011000110001111111000110001', D: '11110100011000110001100011000111110', Y: '10001100011000101010001000010000100', T: '11111001000010000100001000010000100',
  S: '01111100001000001110000010000111110', H: '10001100011000111111100011000110001', O: '01110100011000110001100011000101110', F: '11111100001000011110100001000010000' };
const COLS = 29, ROWS = 9;
/* t: up to 5 letters or digits, with an optional point */
function svg(t, cls) {
  const lit = new Set(); let w = -1; for (const c of t) w += c === '.' ? 2 : 6; let x = Math.floor((COLS - w) / 2);
  for (const c of t) { if (c === '.') { lit.add(x + ',' + 7); x += 2; continue; } const m = F[c]; if (m) for (let i = 0; i < 35; i++) if (m[i] === '1') lit.add((x + i % 5) + ',' + (1 + Math.floor(i / 5))); x += 6; }
  let off = '', on = ''; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const p = 'cx="' + (c * 10 + 5) + '" cy="' + (r * 10 + 5) + '"'; if (lit.has(c + ',' + r)) on += '<circle ' + p + ' r="4.3"/>'; else off += '<circle ' + p + ' r="2.4"/>'; }
  let puck = ''; for (let r = 3; r < 6; r++) for (let c = 0; c < 7; c++) puck += '<circle cx="' + (c * 10 - 65) + '" cy="' + (r * 10 + 5) + '" r="' + (c > 3 ? 4.5 : 2 + c * 0.6) + '" opacity="' + (c > 3 ? 1 : 0.25 + c * 0.18) + '"/>';
  return '<svg class="bulbs ' + (cls || '') + '" viewBox="0 0 ' + COLS * 10 + ' ' + ROWS * 10 + '" aria-hidden="true"><g class="boff">' + off + '</g><g class="bon">' + on + '</g><g class="bpuck">' + puck + '</g></svg>';
}
CN.board = { svg };
})();
