// 石の字を作る道具。形（shapes.js）から、読めば必ず1つに決まり、新しい字の意味がその石の中で見抜ける字の並びを探す。
// node tools/gen.mjs [石の名前…] [--seeds 60] → src/core/stones.js を書きかえる
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { par, worker, chunk, seedsOf } from './pool.mjs';
import { rand } from '../src/core/rng.js';
import { voxels } from '../src/core/shapes.js';
import { KINDS, digitOf, fits } from '../src/core/clues.js';
import { linesOf, prepare, fresh, solve, truth, look } from '../src/core/stone.js';
import { IDEAS } from '../src/core/ideas.js';
import { play, ripple, strokes, apply, cleared } from '../src/core/ripple.js';
import { INTRO, ORDER, glyphsBefore, beastsBefore, SLOTS, sideOf, CORE } from '../src/core/world.js';

const rng = (seed) => { let s = seed; return () => { const [v, n] = rand(s); s = n; return v; }; };
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function patternOf(l, B, s = 0) { let p = 0; const o = s ? [...l.cells].reverse() : l.cells; o.forEach((id, t) => { if (B.has(id)) p |= 1 << t; }); return p; }
const rank = (c, k) => (c.k === 'n' ? (k > 0 && c.d === 0 ? 0 : 1) : 2); // 抜く順：後の面では、すぐ割れる 0 の列から
// その列にその字を付けられるか。付けられるなら { k, d, s }
function clueFor(k, l, B, r) {
  const s = KINDS[k].side && (l.axis === 1 || r() < 0.5) ? 1 : 0; const p = patternOf(l, B, s); const n = l.n; let d;
  if (k === 'sakasa') { const b = digitOf('n', p, n); const c = [b - 1, b + 1].filter((x) => x >= 0 && x <= n); d = c[Math.floor(r() * c.length)]; } else if (KINDS[k].num) d = digitOf(k, p, n);
  if (!KINDS[k].ok(p, n, d)) return null;
  if (KINDS[k].num && k !== 'n' && k !== 'sakasa' && !d && k !== 'ishi') return null;
  const c = { k }; if (d !== undefined) c.d = d; if (s) c.s = 1; return c;
}
// 証拠：その字の列で、全部のマスが決まった物
export function evidence(st, s, k) {
  const E = [];
  for (const l of st.lines) { const c = st.clues[l.i]; if (c?.k !== k) continue; const q = look(st, s, l.i); if (!q.open) E.push({ p: q.body, n: l.n, d: c.d, a: l.axis }); }
  return E;
}
export const fitIdeas = (E, k) => Object.entries(IDEAS).filter(([, v]) => !!v.num === !!KINDS[k].num && v.t(E)).map(([id]) => id);

function make(name, seed) {
  const r = rng(seed * 7919 + 13); const v = voxels(name); const { lines } = linesOf(v.dim); const B = new Set(v.body);
  const G = INTRO[name]; const olds = glyphsBefore(name); const k = sideOf(name); const big = name === CORE || name === 'kaba' || name === 'zou' || name === 'lion' || name === 'gurifu';
  const peek = [];
  const cl = {}; for (const l of lines) cl[l.i] = clueFor('n', l, B, r);
  // 古い字を配る
  const nG = G ? Math.round(lines.length * (0.2 + 0.1 * r())) : 0;
  const nOld = olds.length ? Math.round(lines.length * (name === CORE ? 0.62 : name === 'mimi' ? 1 : k === 3 ? 0.55 : big ? 0.42 : 0.26)) : 0;
  let twinAxis = Math.floor(r() * 3), twinPat = null;
  const put = (kind, want) => {
    let c = 0; const L = shuffle(lines, r);
    if (kind === 'futago') { // 同じ並びが3本以上ある向きを選ぶ
      const m = new Map(); for (const l of L) if (l.axis === twinAxis && cl[l.i].k === 'n') { const p = patternOf(l, B); if (!p) continue; (m.get(p) ?? m.set(p, []).get(p)).push(l); }
      const best = twinPat ? [twinPat, m.get(twinPat) ?? []] : [...m.entries()].sort((a, b) => b[1].length - a[1].length)[0]; if (!best || (best[1].length < 3 && !twinPat)) return 0;
      const twinPat0 = twinPat; twinPat = best[0]; for (const l of best[1].slice(0, twinPat0 ? want : Math.max(3, want))) { cl[l.i] = { k: 'futago' }; c++; } return c;
    }
    for (const l of L) { if (c >= want) break; if (cl[l.i].k !== 'n') continue; const p = patternOf(l, B); if (!p && r() < 0.8) continue; if (kind === 'sakasa' && r() < 0.3) continue; const x = clueFor(kind, l, B, r); if (!x) continue; cl[l.i] = x; c++; }
    return c;
  };
  if (G) {
    if (G === 'futago') { let ok = 0; for (let a = 0; a < 3 && ok < 5; a++) { twinAxis = a; const m = new Map(); for (const l of lines) if (l.axis === a) { const p = patternOf(l, B); if (p) m.set(p, (m.get(p) ?? 0) + 1); } ok = Math.max(0, ...m.values()); if (ok >= 5) break; } }
    if (!put(G, nG)) return null;
  }
  for (let i = 0; i < nOld; i++) put(olds[Math.floor(r() * olds.length)], 1);
  const build = () => prepare({ ...v, name, keep: name === 'piyo' || name === 'kame', clues: cl, peek });
  let st = build(); let res = solve(st, fresh(st), () => true);
  for (let g = 0; g < 60 && !res.done; g++) { // 解けなければ、決まらない所の古い字を数字へ戻す
    const bad = lines.filter((l) => cl[l.i].k !== 'n' && l.cells.some((id) => !res.s[id])); if (!bad.length) return null;
    const back = shuffle(bad.filter((l) => cl[l.i].k !== G).length ? bad.filter((l) => cl[l.i].k !== G) : bad, r)[0]; cl[back.i] = clueFor('n', back, B, r);
    st = build(); res = solve(st, fresh(st), () => true);
  }
  if (!res.done) return null;
  { const T0 = truth(st); if (res.s.some((x, i) => x !== T0[i])) throw new Error(`${name} 答えがずれる`); }
  // 字を抜く
  const keep = Math.round(lines.length * (name === 'mimi' ? 0.72 : name === 'piyo' ? 0.8 : name === 'kame' ? 0.72 : k === 0 ? 0.64 : k === 1 ? 0.58 : name === CORE ? 0.56 : 0.54));
  let have = lines.length, lastNeed = 0;
  for (const l of shuffle(lines, r).sort((a, b) => rank(cl[a.i], k) - rank(cl[b.i], k))) {
    if (have <= keep) break; const c = cl[l.i]; cl[l.i] = null; const t = build();
    let ok = solve(t, fresh(t), () => true).done;
    if (ok && G) { const s1 = solve(t, fresh(t), (x) => x !== G); const E = evidence(t, s1.s, G); let open = 0; for (const x of s1.s) if (!x) open++; if (E.length < (G === 'futago' ? 2 : 3) || fitIdeas(E, G).length > (G === 'futago' ? 14 : 6) || open / t.size < Math.min(0.1, lastNeed)) ok = false; else lastNeed = Math.max(lastNeed, open / t.size); }
    if (!ok) cl[l.i] = c; else have--;
  }
  // 後の面では、数字を古い字に着せかえる（解ける物だけ。新しく覚えた字ほど多く）。夜の面には数字が1つもない：どの字でも解けない所だけ「石が ○マス」（数字と同じ意味）にする
  if (k >= 2 || name === CORE) for (const l of shuffle(lines, r)) {
    const c = cl[l.i]; if (c?.k !== 'n' || !c.d || (k !== 3 && r() < (name === CORE ? 0.25 : 0.45))) continue; let done = false;
    const W = shuffle([...olds, ...olds.slice(-4), ...olds.slice(-4)].filter((x) => x !== 'futago' && x !== 'ishi' && x !== G), r); const tried = new Set();
    for (const w of W) { if (tried.has(w)) continue; tried.add(w); const x = clueFor(w, l, B, r); if (!x) continue; cl[l.i] = x; const t = build(); if (!solve(t, fresh(t), () => true).done) continue; if (G) { const s1 = solve(t, fresh(t), (y) => y !== G); if (evidence(t, s1.s, G).length < (G === 'futago' ? 2 : 3)) continue; } done = true; break; }
    if (!done) cl[l.i] = k === 3 ? { k: 'ishi', d: l.n - c.d } : c;
  }
  if (k === 3) for (const l of lines) { const c = cl[l.i]; if (c?.k === 'n') cl[l.i] = { k: 'ishi', d: l.n - c.d }; }
  st = build();
  for (const l of lines) if (!cl[l.i]) delete cl[l.i];
  for (const [i, c] of Object.entries(cl)) if (c.k !== 'futago' && !fits(c, patternOf(lines[i], B, c.s), lines[i].n)) throw new Error('字がうそ');
  const T = truth(st); const out = { name, seed, dim: v.dim, clues: cl, have };
  if (G) {
    const s1 = solve(st, fresh(st), (x) => x !== G); const E = evidence(st, s1.s, G); let open = 0; for (const x of s1.s) if (!x) open++;
    out.ev = E.length; out.fit = fitIdeas(E, G); out.need = open / st.size; out.gl = Object.values(cl).filter((c) => c.k === G).length;
  }
  const m = play(st, T, [], () => true); const z = play(st, T, [], () => true, { rand: rng(5) });
  out.hands = m.hands; out.loose = z.hands; out.min = Math.min(...m.log.slice(0, -2).map((x) => x.lines)); out.rounds = res.rounds;
  out.mix = Object.values(cl).reduce((o, c) => { o[c.k] = (o[c.k] ?? 0) + 1; return o; }, {});
  // 良さ：新しい字が要る・証拠が3〜5・考えが絞れる・いつも2か所以上で決まる
  let q = 0; if (G) { q += Math.min(out.need, 0.45) * 40 - Math.abs(out.ev - 4) * 1.5 - (out.fit.length - 1) * 5; if (out.need < 0.12) q -= 30; if (out.ev < 2) q -= 30; }
  const zero = Object.values(cl).filter((c) => c.k === 'n' && c.d === 0).length; out.zero = zero; const isi = (out.mix.ishi ?? 0) / have; if (k >= 2 || name === CORE) q -= Math.max(0, isi - 0.15) * 40; q -= (st.zero.length / st.size) * 14; const kinds = Object.keys(out.mix).length; q += kinds * 1.5 - (out.min < 2 ? 4 : 0) - have / lines.length * 20 + out.rounds * 1.2; out.q = q; return out;
}
// 人の通し：字 G は、証拠が3つそろうか行きづまったら読む（読めた字の列から、手数なしでつながる）。返す物：手数
export function flow(st, T, party, G, r) {
  const s = fresh(st); let know = (k) => k !== G, h = 0, gone = !G;
  while (!cleared(st, s, T) && h < 200) {
    const L = strokes(st, s, know); if (!gone && (!L.length || evidence(st, s, G).length >= 3)) { gone = true; know = () => true; ripple(st, s, [], party, know, undefined, -1, st.lines.filter((l) => st.clues[l.i]?.k === G).map((l) => l.i)); continue; } if (!L.length) return 200;
    apply(st, s, L[Math.floor(r() * L.length)], party, know); h++;
  }
  return h;
}
// 獣の組をいくつか試し、すぐ終わってしまう石を下げる
function crews(o) {
  const k = o.name === CORE ? 4 : sideOf(o.name); if (o.name === 'piyo' || o.name === 'kame') return o; const st = prepare({ ...voxels(o.name), name: o.name, clues: Object.fromEntries(Object.entries(o.clues).filter(([, c]) => c)), peek: [] }); const T = truth(st); const bs = beastsBefore(o.name); const r = rng(77); const H = [];
  for (let i = 0; i < 32; i++) { const p = shuffle(bs, r).slice(0, SLOTS(o.name)).map((id) => ({ id })); H.push(flow(st, T, p, INTRO[o.name], r)); } H.sort((a, b) => a - b);
  const want = [12, 16, 18, 20, 36][k]; o.crew = [H[0], H[4], H[16]]; o.q -= Math.max(0, 6 - H[0]) * 4 + Math.max(0, want * 0.6 - H[4]) * 3 + Math.max(0, want - H[16]) * 2; return o;
}
const job = ({ name, seeds }) => seeds.map((s) => make(name, s)).filter(Boolean).sort((a, b) => b.q - a.q).slice(0, 14).map(crews).sort((a, b) => b.q - a.q)[0] ?? null;
if (process.argv[1] === fileURLToPath(import.meta.url) || !process.argv[1]) if (!worker(job)) {
  const args = process.argv.slice(2); const si = args.indexOf('--seeds'); const N = si >= 0 ? Number(args.splice(si, 2)[1]) : 64;
  const names = args.length ? args : ORDER; const file = new URL('../src/core/stones.js', import.meta.url);
  const old = existsSync(file) ? (await import(file.href)).STONES : {};
  const jobs = names.flatMap((name) => chunk(seedsOf(N), 8).map((seeds) => ({ name, seeds })));
  const res = await par(jobs, import.meta.url, job); const best = {};
  res.forEach((o) => { if (o && (!best[o.name] || o.q > best[o.name].q)) best[o.name] = o; });
  for (const n of names) { const o = best[n]; if (!o) { console.log('×', n, 'できない'); continue; }
    old[n] = { dim: o.dim, clues: o.clues };
    console.log(n.padEnd(9), o.dim.join('x'), `字 ${o.have}/${linesOf(o.dim).lines.length}`, `手 ${o.hands}/${o.loose}`, `せまい所 ${o.min}`, `回 ${o.rounds}`, INTRO[n] ? `新 ${INTRO[n]} ${o.gl}本 証拠${o.ev} 要る${(o.need * 100).toFixed(0)}% 合う考え ${o.fit.join(',')}` : '', `組 ${o.crew ?? ''} 0が${o.zero}`, JSON.stringify(o.mix)); }
  const enc = (c) => `${c.k}${c.d ?? ''}${c.s ? '!' : ''}`;
  const txt = ORDER.filter((n) => old[n]).map((n) => `  ${n}: {${n === 'piyo' || n === 'kame' ? ' keep: 1,' : ''} dim: [${old[n].dim}], c: '${Object.entries(old[n].clues).map(([i, c]) => `${i}=${enc(c)}`).join(' ')}' },`).join('\n');
  writeFileSync(file, `// tools/gen.mjs が書く（手で直さない）。列の番号=字。! は大きい番号の側から読む字\nimport { voxels } from './shapes.js';\nconst R = {\n${txt}\n};\nconst dec = (s) => Object.fromEntries(s.split(' ').map((x) => { const [, i, k, d, r] = /^(\\d+)=([a-z]+?)(\\d*)(!?)$/.exec(x); const c = { k }; if (d) c.d = Number(d); if (r) c.s = 1; return [i, c]; }));\nexport const STONES = Object.fromEntries(Object.entries(R).map(([n, o]) => [n, { name: n, keep: o.keep, ...voxels(n), clues: dec(o.c) }]));\n`);
}
