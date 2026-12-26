// 音：石をたたく音・釉薬の鈴・石琴（連鎖の音階）・枠太鼓・ウード（流れる節）。全部その場で作る。
import { setSounds, tone, noise, makeTune, bgmOut } from './audio.js';
// レのヒジャーズ（砂の国の音階）。連鎖はこの上を1段ずつのぼる
const HZ = [0, 1, 4, 5, 7, 8, 10]; const D4 = 293.66; const step = (i) => D4 * 2 ** ((HZ[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7)) / 12);
const bar = (f, at, vol = 0.34) => { tone(f, at, 0.42, { type: 'sine', vol }); tone(f * 3.93, at, 0.12, { type: 'sine', vol: vol * 0.35 }); tone(f * 9.2, at, 0.04, { type: 'sine', vol: vol * 0.18 }); }; // 石琴
const pluck = (f, at, vol = 0.3) => { tone(f, at, 0.7, { type: 'triangle', vol }); tone(f * 2.003, at, 0.35, { type: 'sawtooth', vol: vol * 0.13 }); noise(at, 0.02, { f: 3000, vol: vol * 0.3 }); }; // 弦
const drum = (at, low = true, vol = 0.5) => { tone(low ? 105 : 210, at, low ? 0.28 : 0.1, { type: 'sine', vol, slide: 0.6 }); noise(at, 0.05, { f: low ? 500 : 2600, vol: vol * 0.35 }); };
setSounds({
  crack: (n) => { noise(0, 0.09, { f: 2300 + (n % 5) * 160, to: 500, q: 0.7, vol: 0.75 }); tone(170 - (n % 4) * 9, 0, 0.11, { type: 'triangle', vol: 0.55, slide: 0.55 }); noise(0.05, 0.16, { f: 900, to: 300, vol: 0.2 }); },
  polish: (n) => { tone(step(7 + (n % 7)) * 2, 0, 0.32, { type: 'sine', vol: 0.3 }); noise(0, 0.12, { f: 5200, to: 8200, q: 2, vol: 0.13 }); },
  chain: (n) => bar(step(Math.min(24, n)), 0, 0.4),
  big: (n) => { const k = Math.min(14, 4 + n); [0, 2, 4, 7].forEach((q, i) => bar(step(k + q), i * 0.07, 0.36)); drum(0, true, 0.55); },
  wrong: () => { tone(1250, 0, 0.16, { type: 'square', vol: 0.16, slide: 0.72 }); tone(1730, 0.01, 0.1, { type: 'square', vol: 0.1, slide: 0.6 }); noise(0, 0.12, { f: 3600, to: 1400, vol: 0.4 }); tone(90, 0.02, 0.25, { type: 'sine', vol: 0.6 }); },
  proof: () => { pluck(step(4), 0, 0.26); pluck(step(7), 0.09, 0.26); },
  read: () => { [0, 2, 4, 6, 7, 9, 11].forEach((q, i) => pluck(step(q), i * 0.07, 0.32)); bar(step(14), 0.55, 0.3); },
  nope: () => { pluck(step(1), 0, 0.3); pluck(step(0) / 2, 0.16, 0.34); },
  rumble: () => { noise(0, 1.1, { f: 220, to: 90, q: 0.6, vol: 0.9, type: 'lowpass' }); for (let i = 0; i < 6; i++) noise(0.1 + i * 0.13, 0.08, { f: 1500 - i * 130, to: 400, vol: 0.32 }); },
  wake: () => { drum(0); drum(0.18, false, 0.35); drum(0.3); [0, 4, 7, 9, 11, 14].forEach((q, i) => bar(step(q), 0.55 + i * 0.09, 0.42)); [7, 11, 14].forEach((q) => tone(step(q), 1.12, 1.1, { type: 'triangle', vol: 0.2 })); },
  gold: () => { [7, 9, 11, 14, 16, 18, 21].forEach((q, i) => bar(step(q) * 1.0, i * 0.06, 0.3)); },
  shut: () => { noise(0, 0.7, { f: 700, to: 120, q: 0.5, vol: 0.8 }); [4, 3, 1, 0].forEach((q, i) => pluck(step(q) / 2, 0.15 + i * 0.16, 0.36)); },
  tick: () => { tone(620, 0, 0.05, { type: 'triangle', vol: 0.24, slide: 0.8 }); noise(0, 0.03, { f: 2400, vol: 0.2 }); },
  peel: (n) => { noise(0, 0.13, { f: 700 + n * 130, to: 1300 + n * 130, q: 1.6, vol: 0.34 }); },
  turn: () => { noise(0, 0.22, { f: 260, to: 420, q: 1.2, vol: 0.34 }); },
  end: () => { drum(0); drum(0.35); [0, 4, 7, 11, 14, 18, 21].forEach((q, i) => { bar(step(q), 0.1 + i * 0.13, 0.36); pluck(step(q) / 2, 0.1 + i * 0.13, 0.2); }); [0, 4, 7, 11].forEach((q) => tone(step(q), 1.2, 2, { type: 'triangle', vol: 0.18 })); },
});
// 流れる節：ウードの短い歌と、間（ま）。面の時間ごとに歌がちがう。1つ歌うたびに、同じくらい休む
const SONG = {
  asa: [[7, 9, 11, 9, 7, null, 4, null, 7, 6, 4, 3, 4, null, null, null], [4, 6, 7, null, 9, 7, 6, 4, 3, null, 1, null, 0, null, null, null]],
  hiru: [[4, 4, 7, 4, 6, 4, 3, null, 1, 3, 4, 6, 4, null, null, null], [7, null, 7, 9, 8, 7, 6, null, 4, 6, 3, 4, 0, null, null, null]],
  yuu: [[11, 9, 8, null, 7, 6, 4, null, 6, 4, 3, 1, 0, null, null, null], [0, 3, 4, null, 7, 6, 7, null, 8, 7, 4, 3, 4, null, null, null]],
  yoru: [[0, null, 4, null, 7, null, 6, 4, 3, null, 1, null, 0, null, null, null], [7, null, null, 6, 4, null, 3, null, 4, null, null, 1, 0, null, null, null]],
  shin: [[0, 4, 7, 11, 9, 7, 6, 4, 3, 4, 6, 7, 4, null, null, null], [7, 8, 9, 11, 13, 11, 9, 8, 7, 6, 4, 3, 0, null, null, null]],
};
export function makeMusic() {
  let id = 'asa';
  const tune = makeTune({ beat: (i) => (id === 'yoru' ? 0.42 : 0.31) * (i % 2 ? 0.94 : 1.06), play: (i, at, voice) => {
    const S = SONG[id]; const bar16 = Math.floor(i / 16) % 4; const q = i % 16; const b = bgmOut(); if (!b) return;
    if (bar16 < 2) { const n = S[bar16][q]; if (n !== null && n !== undefined) { voice(step(n - 7), at, 0.9, { type: 'triangle', vol: 0.3, attack: 0.006 }); voice(step(n - 7) * 2.004, at, 0.35, { type: 'sine', vol: 0.09, attack: 0.004 }); } }
    if (bar16 < 3 && (q % 8 === 0 || q % 8 === 6)) voice(q % 8 ? 98 : 73.4, at, 0.4, { type: 'sine', vol: q % 8 ? 0.16 : 0.26, attack: 0.004 });
    if (bar16 === 2 && q % 4 === 2) voice(step(q === 14 ? 4 : 0) , at, 0.5, { type: 'sine', vol: 0.07 });
  } });
  return { set(v) { if (SONG[v]) id = v; }, tick: () => tune.tick() };
}
