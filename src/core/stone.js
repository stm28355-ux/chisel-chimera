// 石1つの形・列・状態と、読み（決まる所を出す）。純粋な関数だけ。
// マスの番号 id = x + nx*(y + ny*z)。x は右、y は上、z は手前。状態：0 まだ・1 割れた（石）・2 みがいた（体）
import { KINDS, patterns } from './clues.js';
import { glyphsBefore } from './world.js';

export const idOf = (dim, x, y, z) => x + dim[0] * (y + dim[1] * z);
export const posOf = (dim, id) => [id % dim[0], Math.floor(id / dim[0]) % dim[1], Math.floor(id / (dim[0] * dim[1]))];
const linesCache = new Map();
// 全部の列。axis 0=よこ(x) 1=たて(y) 2=おく(z)。cells は小さい方から
export function linesOf(dim) {
  const key = dim.join('x');
  if (linesCache.has(key)) return linesCache.get(key);
  const L = [];
  const at = Array.from({ length: dim[0] * dim[1] * dim[2] }, () => [0, 0, 0]);
  for (let a = 0; a < 3; a++) {
    const [b, c] = [0, 1, 2].filter((i) => i !== a);
    for (let j = 0; j < dim[c]; j++) for (let i = 0; i < dim[b]; i++) {
      const cells = [];
      for (let t = 0; t < dim[a]; t++) { const p = [0, 0, 0]; p[a] = t; p[b] = i; p[c] = j; cells.push(idOf(dim, ...p)); }
      const l = { i: L.length, axis: a, u: i, v: j, n: dim[a], cells, edge: (i === 0 || i === dim[b] - 1) && (j === 0 || j === dim[c] - 1), rim: i === 0 || i === dim[b] - 1 || j === 0 || j === dim[c] - 1, y: a === 0 ? i : a === 2 ? j : -1 }; // y：横に寝た列の、下からの段（縦の列は -1）
      l.top = l.y < 0 ? -1 : dim[1] - 1 - l.y;
      for (const id of cells) at[id][a] = l.i;
      L.push(l);
    }
  }
  const r = { lines: L, at };
  linesCache.set(key, r);
  return r;
}
// 石：{ dim, clues:{ 列番号:{ k, d, s } } }。s=1 は大きい番号の側から読む字
export function prepare(def) {
  const { lines, at } = linesOf(def.dim);
  const clues = lines.map((l) => def.clues[l.i] ?? null);
  const order = lines.map((l) => (clues[l.i]?.s ? [...l.cells].reverse() : l.cells)); // 読む順
  const groups = [0, 1, 2].map((a) => lines.filter((l) => l.axis === a && clues[l.i]?.k === 'futago').map((l) => l.i));
  // 「ぜんぶ石」と書いてある列（0・石が列の長さ・かたまりが0こ。もう読める字だけ）は考える所がないので、石を台に置いた時にくずれる（keep の石＝始めの2つは、自分で割って覚える）
  const old = def.keep || !def.name ? [] : glyphsBefore(def.name); const none = (c, n) => (c.k === 'n' && c.d === 0) || (c.k === 'ishi' && c.d === n && old.includes('ishi')) || (c.k === 'nawa' && c.d === 0 && old.includes('nawa'));
  const zero = def.keep ? [] : [...new Set(lines.filter((l) => clues[l.i] && none(clues[l.i], l.n)).flatMap((l) => l.cells))];
  return { ...def, size: at.length, lines, at, clues, order, groups, zero };
}
export const fresh = (st) => { const s = new Uint8Array(st.size); for (const id of st.peek ?? []) s[id] = 2; for (const id of st.zero ?? []) s[id] = 1; return s; };
// 列の今：体の印・石の印・まだの数
export function look(st, s, i) {
  let body = 0, junk = 0, open = 0; const o = st.order[i];
  for (let t = 0; t < o.length; t++) { const v = s[o[t]]; if (v === 2) body |= 1 << t; else if (v === 1) junk |= 1 << t; else open++; }
  return { body, junk, open };
}
// その列だけで決まるマス [{ id, v }]。knows(k) が false の字は読めない
export function forced(st, s, i, knows = () => true) {
  const c = st.clues[i]; if (!c || !knows(c.k)) return [];
  let { body, junk, open } = look(st, s, i); if (!open) return [];
  const n = st.lines[i].n; const o = st.order[i];
  let and = -1, or = 0;
  if (KINDS[c.k].group) { // ふたご：なかまの列で分かった所を写す
    for (const g of st.groups[st.lines[i].axis]) { const q = look(st, s, g); body |= q.body; junk |= q.junk; }
    and = body; or = ~junk;
  } else for (const p of patterns(c.k, c.d, n)) if ((p & body) === body && !(p & junk)) { and &= p; or |= p; }
  if (and === -1) return []; // 合う並びがない（起きないはず）
  const r = [];
  for (let t = 0; t < n; t++) if (!s[o[t]]) { if (and >> t & 1) r.push({ id: o[t], v: 2 }); else if (!(or >> t & 1)) r.push({ id: o[t], v: 1 }); }
  return r;
}
export const truth = (st) => { const t = new Uint8Array(st.size).fill(1); for (const id of st.body) t[id] = 2; return t; };
export const doneOf = (st, s) => { for (let i = 0; i < s.length; i++) if (!s[i]) return false; return true; };
// 石が全部割れたら、残りは体
export const junkLeft = (st, s, T) => { let c = 0; for (let i = 0; i < s.length; i++) if (!s[i] && T[i] === 1) c++; return c; };
// 読める字だけで、どこまで決まるか
export function solve(st, s0, knows) {
  const s = Uint8Array.from(s0); let moved = true, rounds = 0;
  while (moved) { moved = false; rounds++; for (let i = 0; i < st.lines.length; i++) for (const f of forced(st, s, i, knows)) { s[f.id] = f.v; moved = true; } }
  return { s, rounds, done: doneOf(st, s) };
}
