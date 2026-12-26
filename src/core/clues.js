// 字の決まり（純粋な関数）。1本の列の字は「この列の体の並びはこうだ」と言っている。
// 並びは2進の数で持つ：i 番目（読む側から）のマスが体なら 1<<i。
const bits = (p) => { let c = 0; while (p) { c += p & 1; p >>= 1; } return c; };
const runs = (p, n) => { const r = []; let c = 0; for (let i = 0; i < n; i++) { if (p >> i & 1) c++; else if (c) { r.push(c); c = 0; } } if (c) r.push(c); return r; };
const rev = (p, n) => { let q = 0; for (let i = 0; i < n; i++) if (p >> i & 1) q |= 1 << (n - 1 - i); return q; };

// k：種類。ok(並び, 長さ, 数) が決まり。num：数字と組む字。side：見る面で意味が変わる字
export const KINDS = {
  n: { ok: (p, n, d) => bits(p) === d, num: true, plain: true },
  hebi: { ok: (p, n) => runs(p, n).length === 1 },
  ashi: { ok: (p, n) => bits(p) >= 2 && runs(p, n).every((r) => r === 1) },
  mon: { ok: (p, n) => (p & 1) && (p >> (n - 1) & 1) },
  chou: { ok: (p, n) => p > 0 && rev(p, n) === p },
  ishi: { ok: (p, n, d) => n - bits(p) === d, num: true },
  tou: { ok: (p, n, d) => Math.max(0, ...runs(p, n)) === d, num: true },
  ido: { ok: (p, n, d) => p > 0 && (p & -p) === 1 << (d - 1), num: true, side: true },
  futago: { ok: () => true, group: true }, // 同じ向きの同じ字の列は、みんな同じ並び
  mangetsu: { ok: (p, n) => bits(p) * 2 > n },
  nawa: { ok: (p, n, d) => runs(p, n).length === d, num: true },
  sakasa: { ok: (p, n, d) => bits(p) !== d, num: true },
  tsugai: { ok: (p) => { const b = bits(p); return b > 0 && b % 2 === 0; } },
  mikazuki: { ok: (p, n) => p > 0 && bits(p) * 2 < n },
};
export const GLYPHS = Object.keys(KINDS).filter((k) => k !== 'n');
const cache = new Map();
export function patterns(k, d, n) {
  const key = `${k}:${d}:${n}`;
  let r = cache.get(key);
  if (!r) { r = []; for (let p = 0; p < 1 << n; p++) if (KINDS[k].ok(p, n, d)) r.push(p); cache.set(key, r); }
  return r;
}
export const fits = (c, p, n) => !!KINDS[c.k].ok(p, n, c.d);
// その並びに付けられる数（数字と組む字）
export const digitOf = (k, p, n) => ({ n: bits(p), ishi: n - bits(p), tou: Math.max(0, ...runs(p, n)), ido: p ? Math.log2(p & -p) + 1 : 0, nawa: runs(p, n).length })[k];
export { bits, runs, rev };
