// 書いてある得（手順16）：遊び方・帖にある「〜すると得」を1行ずつ。tools/gains.mjs が「有り ÷ 無し」を測る。
// on と off は、同じ石・同じ種で、その得だけを変えて彫った時の「1000 ÷ 手数」（大きいほど少ない手）。
import { ORDER, CORE, SLOTS, beastsBefore } from './world.js';
import { stoneOf, HINT } from './game.js';
import { play } from './ripple.js';
import { solve, fresh } from './stone.js';
import { rand } from './rng.js';
const rng = (seed) => { let s = seed; return () => { const [v, n] = rand(s); s = n; return v; }; };
const later = ORDER.slice(5); const all = () => true; const V = (h) => 1000 / h;
const at = (seed, L = later) => { const name = L[seed % L.length]; return { name, ...stoneOf(name), r: rng(seed * 31 + 5) }; };
const pick = (name, r) => [...beastsBefore(name)].sort(() => r() - 0.5).slice(0, SLOTS(name));
const run = (x, party, gold = false) => play(x.st, x.T, party.map((id) => ({ id, gold })), all, { rand: x.r }).hands;
const ones = (x) => x.T.reduce((a, v, i) => a + (v === 1 && !(x.st.peek ?? []).includes(i) ? 1 : 0), 0); // 石を1マスずつ割る手数
const top = (seed, n) => { const x = at(seed); let b = 999; for (let i = 0; i < n; i++) b = Math.min(b, play(x.st, x.T, pick(x.name, x.r).map((id) => ({ id })), all).hands); return V(b); };
export const GAINS = [
  { text: 'なぞると、並んだマスを一手で打てる', what: '獣なしの手数', on: (s) => V(run(at(s, ORDER), [])), off: (s) => V(ones(at(s, ORDER))) },
  { text: '打ったマスを通る列が受け持ちで、残りが少なければ、決まる所を仕上げる', what: '獣あり と 獣なしの手数', on: (s) => { const x = at(s); return V(run(x, pick(x.name, x.r))); }, off: (s) => V(run(at(s), [])) },
  { text: '少ない手で彫ると金になり、残りがもっと多くても仕上げる', what: '同じ組が 金の時と 金でない時の手数', on: (s) => { const x = at(s); return V(run(x, pick(x.name, x.r), true)); }, off: (s) => { const x = at(s); return V(run(x, pick(x.name, x.r))); } },
  { text: '連れていく仲間は、最初の一手まで入れかえられる', what: '6組から選んだ時と 1組のままの手数', on: (s) => top(s, 6), off: (s) => top(s, 1) },
  { text: '証拠と同じ決まりの並びを当てたら、字が読める', what: 'その面の字が 読める時と 読めない時の、決まるマスの数', on: (s) => { const x = at(s, [CORE, 'lion', 'gurifu', 'mimi']); return solve(x.st, fresh(x.st), all).s.filter(Boolean).length; }, off: (s) => { const x = at(s, [CORE, 'lion', 'gurifu', 'mimi']); return solve(x.st, fresh(x.st), (k) => k === 'n').s.filter(Boolean).length; } },
];
void HINT;
