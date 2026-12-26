// 人のまねのボット（手順20）。画面と同じ act だけで、始めの石からキメラまで通す。
import { act, newGame, choices, nextStroke, stoneOf, knowsOf, beastsOf, partyOf, goldOf, ORDER, SLOTS, CORE, SIDES, KINDS, sideOf } from './game.js';
import { strokes, ripple } from './ripple.js';
import { forced } from './stone.js';
import { BEASTS } from './beasts.js';
import { rand } from './rng.js';

const rng = (seed) => { let s = seed; return () => { const [v, n] = rand(s); s = n; return v; }; };
export const zone = (st, id) => { const B = BEASTS[id]; return st.lines.filter((l) => { const c = st.clues[l.i]; return c && [1, 2].some((by) => [1, 2, 3].some((size) => B.on(l, c, { chain: 99, by, size, axis: l.axis, known: 0 }))); }).length; };
const some = (s, r) => { const { st } = stoneOf(s.run.name); const L = strokes(st, Uint8Array.from(s.run.cells), knowsOf(s)); if (!L.length) return null; const k = L[Math.floor(r() * L.length)]; return { v: k.v, cells: k.cells, axis: st.lines[k.i].axis }; };
// その石に合う組をえらぶ：いくつか思いうかべ、頭の中で通して一番短い組
function best(s, r, n) {
  const { st, T } = stoneOf(s.run.name); const have = beastsOf(s).filter((b) => b !== s.run.name); let top = null;
  for (let i = 0; i < n; i++) { const p = [...have].sort(() => r() - 0.5).slice(0, SLOTS(s.run.name)); let t = act({ ...s, read: Object.fromEntries(Object.keys(KINDS).map((k) => [k, true])) }, ['party', p]); let g = 0; while (!t.run.over && g++ < 120) { const h = some(t, r); if (!h) break; t = act(t, ['hit', h.v, h.cells, h.axis]); } if (!top || t.run.hands < top.h) top = { h: t.run.hands, p }; } void T; return top?.p ?? [];
}
const wide = (s) => { const { st } = stoneOf(s.run.name); return beastsOf(s).filter((b) => b !== s.run.name).map((b) => [b, zone(st, b)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, SLOTS(s.run.name)); };
const keep = (s) => s.run.party; // 前の組のまま（足りなければ新しい獣）
// crew 組のえらび方、move 一手、tries 金になるまで彫り直す回数、read 言い当て方（known：もう全部しっている）
export const PLAYERS = {
  まっすぐな人: { crew: keep, move: some },
  全部盛りの人: { crew: wide, move: some },
  '1種類だけの人': { crew: (s) => ['piyo', 'kame', 'toguro', 'tsugai'].filter((b) => beastsOf(s).includes(b)).slice(0, SLOTS(s.run.name)), move: some },
  押すだけの人: { crew: keep, move: (s, r) => { const { st } = stoneOf(s.run.name); const L = s.run.cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0); void st; return { v: 1, cells: [L[Math.floor(r() * L.length)]], axis: 2 }; }, tries: 3, blind: true },
  やり直す人: { crew: (s, r, k) => (k ? [...beastsOf(s)].filter((b) => b !== s.run.name).sort(() => r() - 0.5).slice(0, SLOTS(s.run.name)) : keep(s)), move: some, tries: 8 },
  手がかりだけの人: { crew: keep, hint: true, move: (s, r) => (s.run.hint?.cells ? (() => { const { st, T } = stoneOf(s.run.name); const left = s.run.hint.cells.filter((x) => !s.run.cells[x]); const v = T[left[0]]; const c = left.filter((x) => T[x] === v); return { v, cells: c, axis: st.lines[s.run.hint.i].axis }; })() : some(s, r)) },
  はじめての人: { crew: keep, move: (s, r) => { const h = some(s, r); return h && { ...h, cells: h.cells.slice(0, 1) }; }, late: true }, // なぞると一手、を知らない。字は行きづまるまで読まない
  上手な人: { crew: (s, r) => best(s, r, 10), move: (s) => nextStroke(s) },
};
// 一手を決めた列の字（単調さの記録で「何を考えたか」）
const why = (s, h) => { const { st } = stoneOf(s.run.name); const a = Uint8Array.from(s.run.cells); const K = knowsOf(s); let top = null; for (const l of st.lines) { const c = st.clues[l.i]; if (!c || !h.cells.every((id) => l.cells.includes(id))) continue; const F = forced(st, a, l.i, K); if (!h.cells.every((id) => F.some((f) => f.id === id))) continue; const t = c.k === 'n' ? (c.d === 0 ? '0 の列' : c.d === l.n ? '全部の列' : l.cells.some((id) => a[id]) ? '数字と、決まったマス' : '数字の重なり') : `字 ${c.k}`; if (!top || c.k !== 'n') top = t; } return top ?? 'てきとう'; };
// 始めからキメラまで。maxStones で途中まで。返す物：石ごとの手数・金・彫り直し
export function playThrough(seed = 1, maxStones = 21, who = 'まっすぐな人') {
  const P = PLAYERS[who]; const r = rng(seed * 101 + 7); let s = newGame(seed); const stones = [], segs = []; let turns = 0, stuck = null;
  for (const name of ORDER.slice(0, maxStones)) {
    const k = name === CORE ? 4 : sideOf(name); segs[k] ??= { name: name === CORE ? 'まん中' : SIDES[k].name, turns: 0, actions: {} }; const add = (a) => { segs[k].actions[a] = (segs[k].actions[a] ?? 0) + 1; }; let tries = 0;
    for (;;) {
      s = tries ? act(s, ['again']) : act(s, ['open', name]); const p = P.crew(s, r, tries); if (p.join() !== s.run.party.join()) { s = act(s, ['party', p]); add('獣を選ぶ'); } tries++; let g = 0;
      while (!s.run.over && g++ < 400) {
        const un = P.blind ? null : Object.keys(KINDS).find((q) => q !== 'n' && !s.read[q] && stoneOf(name).st.clues.some((c) => c?.k === q) && choices(s, q)); const free = P.late && un ? some(s, r) : null;
        if (un && !free) { const c = choices(s, un); const wrongFirst = who === 'はじめての人' && !s.wrong[un]; s = act(s, ['guess', un, wrongFirst ? c.find((x) => x !== un) : un]); add('字を見抜く'); continue; }
        if (P.hint && !s.run.hint) { const o = s; s = act(s, ['hint']); if (s === o) break; add('ヒント'); }
        const h = P.move(s, r); if (!h) break; add(P.blind ? 'てきとう' : why(s, h)); turns++; segs[k].turns++; s = act(s, ['hit', h.v, h.cells, h.axis]);
      }
      if (!s.run.over) { stuck = `${name}：手がない`; break; }
      if (s.run.clear && (!P.tries || s.done[name].gold || tries >= P.tries)) break; if (!s.run.clear && tries >= 12) { stuck = `${name}：${tries}回とじた`; break; }
    }
    stones.push({ name, hands: s.done[name]?.hands ?? s.run.hands, gold: !!s.done[name]?.gold, tries, best: s.run.best, last: s.run.hands, par: goldOf(name) }); if (stuck) break; s = act(s, ['leave']);
  }
  return { over: !!s.done[CORE], turns, golds: stones.filter((x) => x.gold).length, stones, segs, stuck, s };
}
export { ripple, partyOf };
