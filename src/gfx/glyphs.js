// 石に彫る字の絵（数字・古い字）。石のタイル（立体の表面）と、画面の札の両方が同じ絵を使う。
// 100×100 の枠に、のみで切ったような角ばった線で描く。
const DIGIT = [
  [[50, 13, 76, 30, 76, 70, 50, 87, 24, 70, 24, 30, 50, 13]],
  [[32, 30, 53, 14, 53, 87], [36, 87, 70, 87]],
  [[25, 32, 50, 14, 74, 30, 72, 46, 26, 85, 77, 85]],
  [[26, 15, 74, 15, 47, 43, 74, 58, 73, 73, 50, 87, 24, 77]],
  [[62, 88, 62, 14, 21, 64, 82, 64]],
  [[73, 15, 33, 15, 28, 46, 54, 41, 75, 55, 73, 74, 50, 87, 25, 78]],
  [[68, 14, 38, 34, 25, 62, 37, 83, 62, 86, 76, 68, 63, 49, 38, 50, 27, 62]],
];
export const NUMS = ['ishi', 'tou', 'ido', 'nawa', 'sakasa'];
export const PICS = ['hebi', 'tsugai', 'mon', 'chou', 'futago', 'mangetsu', 'mikazuki', 'ashi'];
const poly = (g, p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const disc = (g, x, y, r, r2 = r, a = 0) => { g.beginPath(); g.ellipse(x, y, r, r2, a, 0, 7); g.fill(); };
function digit(g, d, w = 15) { g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.miterLimit = 3; for (const p of DIGIT[d]) poly(g, p); }
const small = (g, d, x, y, s, turn = 0) => { g.save(); g.translate(x, y); g.scale(s, s); g.rotate(turn); g.translate(-50, -50); digit(g, d, 17); g.restore(); };
const PIC = {
  hebi(g) { g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(10, 74); g.bezierCurveTo(26, 96, 34, 60, 42, 46); g.bezierCurveTo(52, 26, 62, 82, 74, 62); g.bezierCurveTo(84, 44, 70, 34, 72, 26); g.stroke(); disc(g, 75, 22, 14, 10, -0.2); g.save(); g.globalCompositeOperation = 'destination-out'; disc(g, 79, 20, 3.4); g.restore(); g.lineWidth = 4; poly(g, [88, 22, 96, 18]); poly(g, [88, 22, 96, 27]); },
  tsugai(g) { g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(30, 58); g.quadraticCurveTo(36, 22, 62, 12); g.quadraticCurveTo(66, 36, 70, 58); g.stroke(); disc(g, 28, 70, 18); disc(g, 72, 70, 18); g.beginPath(); g.moveTo(62, 12); g.quadraticCurveTo(84, 8, 90, 26); g.quadraticCurveTo(70, 32, 62, 12); g.fill(); },
  mon(g) { g.beginPath(); g.moveTo(10, 90); g.lineTo(15, 34); g.lineTo(34, 34); g.lineTo(35, 90); g.fill(); g.beginPath(); g.moveTo(65, 90); g.lineTo(66, 34); g.lineTo(85, 34); g.lineTo(90, 90); g.fill(); g.fillRect(6, 14, 88, 14); },
  chou(g) { for (const s of [1, -1]) { g.save(); g.translate(50, 50); g.scale(s, 1); g.beginPath(); g.moveTo(5, -2); g.quadraticCurveTo(12, -44, 42, -36); g.quadraticCurveTo(50, -8, 5, 3); g.fill(); g.beginPath(); g.moveTo(5, 6); g.quadraticCurveTo(44, 4, 36, 32); g.quadraticCurveTo(16, 42, 5, 10); g.fill(); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(2, -20); g.quadraticCurveTo(4, -38, 14, -44); g.stroke(); g.restore(); } g.fillRect(47, 26, 6, 60); },
  futago(g) { for (const x of [28, 72]) { disc(g, x, 24, 13); g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 18, 90); g.lineTo(x - 18, 90); g.fill(); } g.fillRect(28, 52, 44, 8); },
  mangetsu(g) { disc(g, 50, 50, 25); g.lineWidth = 8; g.beginPath(); g.arc(50, 50, 39, 0, 7); g.stroke(); },
  mikazuki(g) { g.beginPath(); g.arc(46, 50, 38, -1.15, 1.15, true); g.quadraticCurveTo(28, 50, 46 + 38 * Math.cos(1.15), 50 - 38 * Math.sin(1.15)); g.fill(); disc(g, 76, 50, 6); },
  ashi(g) { for (const [x, y] of [[24, 76], [52, 48], [80, 20]]) { disc(g, x, y + 4, 10, 8); for (const k of [-1, 0, 1]) disc(g, x + k * 9, y - 9 + Math.abs(k) * 3, 4, 5); } },
  ishi(g, d) { g.beginPath(); [[5, 36], [27, 7], [73, 6], [96, 38], [92, 76], [68, 94], [23, 93], [5, 67]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; small(g, d, 50, 51, 0.72); g.restore(); }, // 塗りつぶした岩に、数を抜く
  tou(g, d) { g.lineWidth = 8; g.lineJoin = 'miter'; poly(g, [14, 93, 27, 30, 20, 30, 20, 8, 36, 8, 36, 18, 44, 18, 44, 8, 56, 8, 56, 18, 64, 18, 64, 8, 80, 8, 80, 30, 73, 30, 86, 93]); small(g, d, 50, 62, 0.6); },
  ido(g, d) { g.lineWidth = 9; g.lineJoin = 'miter'; poly(g, [4, 12, 18, 12, 18, 92, 82, 92, 82, 12, 96, 12]); g.lineWidth = 5; poly(g, [30, 10, 70, 10]); g.beginPath(); g.moveTo(40, 14); g.lineTo(60, 14); g.lineTo(50, 27); g.fill(); small(g, d, 50, 58, 0.6); },
  nawa(g, d) { g.lineWidth = 11; g.lineCap = 'butt'; g.setLineDash([15, 5]); g.beginPath(); g.arc(50, 50, 40, 0, 7); g.stroke(); g.setLineDash([]); small(g, d, 50, 50, 0.6); },
  sakasa(g, d) { g.fillRect(6, 5, 88, 9); g.lineWidth = 5; poly(g, [50, 12, 50, 28]); small(g, d, 50, 59, 0.76, Math.PI); },
};
// 字を描く（色は fillStyle・strokeStyle のまま）。c：{ k, d }
export function drawGlyph(g, c) { if (c.k === 'n') digit(g, c.d); else PIC[c.k](g, c.d ?? 0); }
// タイルの番号
const TILES = []; for (let d = 0; d <= 6; d++) TILES.push({ k: 'n', d });
for (const k of PICS) TILES.push({ k }); for (const k of NUMS) for (let d = 0; d <= 6; d++) TILES.push({ k, d });
const at = new Map(TILES.map((c, i) => [`${c.k}${c.d ?? ''}`, i]));
export const tileOf = (c) => at.get(`${c.k}${c.d ?? ''}`);
export const GRID = 8;
// 石のタイル1枚の絵。読めた字は るり色、まだの字は 朱
export const INK = { n: '#4a2412', read: '#0f5fa8', no: '#d8371f' };
export function paintAtlas(cv, reads) {
  const S = cv.width / GRID; const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  TILES.forEach((c, i) => {
    g.save(); g.translate((i % GRID) * S, Math.floor(i / GRID) * S); g.scale(S / 100, S / 100); g.translate(14, 14); g.scale(0.72, 0.72);
    const col = c.k === 'n' ? INK.n : reads(c.k) ? INK.read : INK.no; g.fillStyle = g.strokeStyle = col; drawGlyph(g, c); g.restore();
  });
}
// 画面の札に使う絵（SVG でなく canvas を data URL に。大きさごとに1回だけ作る）
const urls = new Map();
export function glyphURL(c, color = INK.n, px = 96) {
  const key = `${c.k}${c.d ?? ''}${color}${px}`; if (urls.has(key)) return urls.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d'); g.scale(px / 100, px / 100); g.fillStyle = g.strokeStyle = color; drawGlyph(g, c);
  const u = cv.toDataURL(); urls.set(key, u); return u;
}
