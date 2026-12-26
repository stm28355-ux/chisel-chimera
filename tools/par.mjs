// 金になる手数（src/core/par.js）を決める。獣の組を総当たり（多い時は間引き）し、毎回いちばん長くつながる一手を打つ人で測る。
// 金でない組と、全部金の組を半分ずつ混ぜて、良い方から4分の1がとどく手数＋1。金の獣がいなくても、かならずとどく数にする。node tools/par.mjs で書きかえ、表も出す（約2秒）
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { par, worker } from './pool.mjs';
import { STONES } from '../src/core/stones.js';
import { prepare, truth } from '../src/core/stone.js';
import { play } from '../src/core/ripple.js';
import { ORDER, beastsBefore, SLOTS } from '../src/core/world.js';
const comb = (a, k) => (k === 0 ? [[]] : a.flatMap((x, i) => comb(a.slice(i + 1), k - 1).map((c) => [x, ...c])));
export const crewsOf = (n, max = 400) => { const bs = beastsBefore(n); let ps = comb(bs, Math.min(bs.length, SLOTS(n))); if (ps.length > max) { const st = ps.length / max; ps = Array.from({ length: max }, (_, i) => ps[Math.floor(i * st)]); } return ps; };
const job = ({ name, ps }) => { const st = prepare(STONES[name]), T = truth(st); return ps.flatMap((p) => [false, true].map((gold) => { const r = play(st, T, p.map((id) => ({ id, gold })), () => true); return { p, gold, h: r.hands, c: r.best, stuck: r.stuck }; })); };
export async function survey(names = ORDER, max = 400) { const jobs = []; for (const n of names) { const ps = crewsOf(n, max); for (let i = 0; i < ps.length; i += 40) jobs.push({ name: n, ps: ps.slice(i, i + 40) }); } const out = await par(jobs, new URL(import.meta.url), job); const by = {}; jobs.forEach((j, i) => (by[j.name] ??= []).push(...out[i])); for (const n of names) by[n].sort((a, b) => a.h - b.h || b.c - a.c); return by; }
if (process.argv[1] === fileURLToPath(import.meta.url)) if (!worker(job)) {
  const by = await survey(); const P = {}; const use = {}, seen = {};
  for (const n of ORDER) { const M = by[n], L = M.filter((x) => !x.gold), Q = M.filter((x) => x.gold); P[n] = Math.max(M[Math.floor(M.length / 4)].h + (n === 'piyo' ? 0 : 1), L[Math.min(L.length - 1, Math.floor(L.length * 0.04))].h, Math.ceil(L[Math.floor(L.length / 2)].h * 0.6)); console.log(n.padEnd(8), `金 ${P[n]}`, `一番 ${L[0].h}（${L[0].p.join('+') || 'なし'}・つながり ${L[0].c}）`, `真ん中 ${L[Math.floor(L.length / 2)].h}（金の組 ${Q[0].h}・${Q[Math.floor(Q.length / 2)].h}）`, `最悪 ${L.at(-1).h}`, L.some((x) => x.stuck) ? '× 止まる' : ''); const k = Math.max(1, Math.round(L.length * 0.05)); if (L.length > 5) { for (const x of L.slice(0, k)) for (const b of x.p) use[b] = (use[b] ?? 0) + 1 / k; for (const b of new Set(L.flatMap((x) => x.p))) seen[b] = (seen[b] ?? 0) + 1; } }
  P.piyo = STONES.piyo.dim.reduce((a, b) => a * b); // 始めの石：1マスずつでも、まちがえなければ金
  console.log('上位5%の組に入る割合：' + Object.keys(seen).sort((a, b) => (use[b] ?? 0) / seen[b] - (use[a] ?? 0) / seen[a]).map((b) => `${b} ${((use[b] ?? 0) / seen[b]).toFixed(2)}`).join('、'));
  writeFileSync(new URL('../src/core/par.js', import.meta.url), `// tools/par.mjs が書く（手で直さない）：金になる手数\nexport const PAR = ${JSON.stringify(P)};\n`);
}
