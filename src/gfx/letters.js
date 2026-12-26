// 題名の字：のみで切ったような、角ばった線（書体のファイルは使わない）
export const TITLE = ['ほ', 'り', 'だ', 'し', 'キ', 'メ', 'ラ'];
const L = {
  ほ: [[24, 14, 18, 52, 24, 88], [42, 22, 88, 22], [42, 46, 88, 46], [67, 22, 67, 72, 58, 86, 44, 82, 44, 70, 58, 66, 90, 86]],
  り: [[28, 14, 24, 50, 38, 42], [70, 12, 74, 50, 66, 74, 42, 92]],
  だ: [[10, 30, 62, 26], [36, 10, 12, 90], [48, 50, 84, 47], [44, 72, 54, 87, 90, 84], [70, 8, 78, 22], [86, 4, 94, 18]],
  し: [[32, 12, 30, 70, 44, 87, 66, 84, 86, 62]],
  キ: [[12, 36, 84, 26], [8, 64, 92, 53], [40, 10, 60, 92]],
  メ: [[80, 12, 62, 50, 14, 90], [26, 34, 78, 78]],
  ラ: [[24, 17, 78, 17], [12, 42, 86, 42, 76, 68, 40, 92]],
};
export function drawLetter(g, ch, w = 14) { g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.miterLimit = 2.5; for (const p of L[ch]) { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); } }
// 石の面に彫った絵（色をかけ算で乗せるので、地は白）
export function letterCanvas(ch, S = 256) { // すき通った地に、彫ったみぞと釉薬
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.scale(S / 100, S / 100); g.translate(12, 12); g.scale(0.76, 0.76);
  g.save(); g.translate(1.2, 2.6); g.strokeStyle = '#fff0cf'; drawLetter(g, ch, 16); g.restore(); g.strokeStyle = '#6b2c12'; drawLetter(g, ch, 16); g.save(); g.translate(0.6, 1.6); g.strokeStyle = '#14b0a7'; drawLetter(g, ch, 10.5); g.restore(); return c;
}
export function titleURL(px = 60, color = '#1b8f95') { const c = document.createElement('canvas'); c.width = px * TITLE.length; c.height = px; const g = c.getContext('2d'); TITLE.forEach((ch, i) => { g.save(); g.translate(i * px, 0); g.scale(px / 100, px / 100); g.strokeStyle = color; drawLetter(g, ch, 14); g.restore(); }); return c.toDataURL(); }
