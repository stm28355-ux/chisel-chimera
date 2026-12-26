// 通しのボットを何回か回し、遊びの区切りごとの手数を出す。--mono <ファイル> で単調さの記録も書く。人ごと・種ごとに分けて同時に回す。
// node tools/bot.mjs [--seeds 10] [--mono <scratchpad>/mono.json]
// 単調さは：node ~/.claude/skills/game-build/道具/単調さ.mjs <scratchpad>/mono.json
import { writeFileSync } from 'node:fs';
import { PLAYERS, playThrough } from '../src/core/bot.js';
import { par, seedsOf, worker } from './pool.mjs';

const job = ({ who, seed }) => { const r = playThrough(seed, 21, who); delete r.s; return r; };
if (!worker(job)) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const seeds = Number(arg('--seeds', 10)); const mono = arg('--mono', null); const all = Object.keys(PLAYERS);
  const jobs = all.flatMap((who) => seedsOf(who === '上手な人' ? Math.min(seeds, 4) : seeds).map((seed) => ({ who, seed }))); const done = await par(jobs, import.meta.url, job); const of = (who) => done.filter((_, i) => jobs[i].who === who);
  const mid = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)]; const avg = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
  for (const who of all) { const rs = of(who); const end = rs.filter((r) => r.over).length; console.log(`${who}：終わりまで ${end}/${rs.length} 回、のべ ${mid(rs.map((r) => r.turns))} 手、金 ${mid(rs.map((r) => r.golds))}/21、彫った石 ${mid(rs.map((r) => r.stones.filter((x) => x.hands).length))}${end < rs.length ? `、止まる所 ${[...new Set(rs.map((r) => r.stuck).filter(Boolean))].slice(0, 3).join('・')}` : ''}`); }
  const one = of('まっすぐな人'), good = of('上手な人'); console.log('石ごとの手数（まっすぐな人／上手な人／金）：' + one[0].stones.map((x, i) => `${x.name} ${avg(one.map((r) => r.stones[i]?.hands ?? 0)).toFixed(0)}/${avg(good.map((r) => r.stones[i]?.hands ?? 0)).toFixed(0)}/${x.par}`).join('　'));
  const segs = one[0].segs.map((g, i) => ({ name: g.name, turns: avg(one.map((r) => r.segs[i]?.turns ?? 0)), actions: {} })); for (const r of one) r.segs.forEach((g, i) => { for (const [k, v] of Object.entries(g.actions)) segs[i].actions[k] = (segs[i].actions[k] ?? 0) + v; });
  for (const g of segs) { const sum = Object.values(g.actions).reduce((a, b) => a + b, 0); console.log(`  ${g.name}  ${g.turns.toFixed(0)} 手  ${Object.entries(g.actions).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / sum) * 100)}%`).join('・')}`); }
  if (mono) { writeFileSync(mono, JSON.stringify({ game: 'ほりだしキメラ Chisel Chimera', unit: '面', segments: segs.map(({ name, actions }) => ({ name, actions })) }, null, 1)); console.log(`単調さの記録：${mono}`); }
}
