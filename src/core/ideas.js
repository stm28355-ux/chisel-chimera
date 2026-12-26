// 字の意味の考え（本当の決まりと、外れの考え）。言い当ての3つと、石の総点検に使う。
import { KINDS, bits, runs } from './clues.js';
const first = (p) => (p ? Math.log2(p & -p) + 1 : 0);
// t(証拠の並び [{ p, n, d, a }]) が、その考えと食い違わないか
const each = (f) => (E) => E.every((e) => f(e.p, e.n, e.d));
export const IDEAS = Object.fromEntries(Object.entries(KINDS).filter(([k]) => k !== 'n').map(([k, K]) => [k, { real: true, num: !!K.num, t: K.group ? (E) => { const m = new Map(); return E.every((e) => { const q = `${e.a}:${e.n}`; if (!m.has(q)) m.set(q, e.p); return m.get(q) === e.p; }); } : each(K.ok) }]));
Object.assign(IDEAS, {
  x_hashi: { t: each((p, n) => (p & 1) || (p >> (n - 1) & 1)) }, // どちらかのはしが体
  x_naka: { t: each((p, n) => n % 2 === 0 ? true : !!(p >> ((n - 1) / 2) & 1)) }, // まんなかが体
  x_hitotsu: { t: each((p) => bits(p) === 1) },
  x_futatsu: { t: each((p) => bits(p) === 2) },
  x_mittsu: { t: each((p) => bits(p) === 3) },
  x_kisuu: { t: each((p) => bits(p) % 2 === 1) },
  x_hashinashi: { t: each((p, n) => !(p & 1) && !(p >> (n - 1) & 1)) }, // はしは石
  x_zenbu: { t: each((p, n) => bits(p) === n) },
  x_ishi1: { t: each((p, n) => n - bits(p) === 1) },
  x_kazu: { num: true, t: each((p, n, d) => bits(p) === d) }, // 体が d こ
  x_oku: { num: true, t: each((p, n, d) => p > 0 && n - Math.floor(Math.log2(p)) === d) }, // むこうから d ばんめがはじめての体
  x_bansan: { num: true, t: each((p, n, d) => !!(p >> (d - 1) & 1)) }, // d ばんめは体
  x_banishi: { num: true, t: each((p, n, d) => !(p >> (d - 1) & 1)) }, // d ばんめは石
  x_ijou: { num: true, t: each((p, n, d) => bits(p) > d) },
  x_ika: { num: true, t: each((p, n, d) => bits(p) < d) },
  x_hajime: { num: true, t: each((p, n, d) => (p & ((1 << d) - 1)) === (1 << d) - 1) }, // はじめの d こが体
});
void runs; void first;
