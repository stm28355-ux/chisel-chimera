// 仕組みの一覧と、「まだ使っていない」の知らせ。使えるのに使わない手番が wait 回たまったら、nudge が知らせる文を1つ返す（1回使えば、もう出ない）。
// 遊んだ記録（tools/replay.mjs）も、この一覧で「使えたのに使わなかった物」を数える。
import { beastsOf, SLOTS } from './game.js';
const hit = (a) => a[0] === 'hit';
export const FEATURES = [
  { id: 'swipe', name: 'なぞる', can: (s) => !!s.run && !s.run.over, did: (a) => hit(a) && a[2].length > 1, wait: 9, tell: 'ならんだマスは、なぞると 一手で打てる' },
  { id: 'polish', name: 'みがく', can: (s) => !!s.run?.started && !s.run.over, did: (a) => hit(a) && a[1] === 2, wait: 26, tell: '獣のマスは みがける。みがくと、ほかの列の手がかりになる' },
  { id: 'party', name: '獣の入れかえ', can: (s) => !!s.run && !s.run.started && beastsOf(s).filter((b) => b !== s.run.name).length > SLOTS(s.run.name), did: (a) => a[0] === 'party', wait: 2, tell: '左の獣を押すと、連れていく獣を 入れかえられる' },
  { id: 'hint', name: 'ヒント', can: (s) => !!s.run?.started && !s.run.over, did: (a) => a[0] === 'hint', wait: 140, tell: '行きづまったら「ヒント」。決まるマスのある列が光る' },
];

// mem：{ 仕組み: 使えるのに使わなかった手番。1度使ったら -1 }。手番ごとに1回呼ぶ
export function watch(mem, before, input, list = FEATURES) {
  const out = { ...mem };
  for (const f of list) {
    if (out[f.id] === -1) continue;
    if (f.did(input, before)) out[f.id] = -1;
    else if (f.can(before)) out[f.id] = (out[f.id] ?? 0) + 1;
  }
  return out;
}
// 今知らせる文（なければ null）。一度に1つだけ、一番長く気付かれていない物
export function nudge(mem, s, list = FEATURES) {
  const l = list.filter((f) => (mem[f.id] ?? 0) >= f.wait && f.can(s)).sort((a, b) => mem[b.id] / b.wait - mem[a.id] / a.wait);
  return l[0] ?? null;
}
// 使えたのに、一度も使わなかった物
export const unused = (mem, list = FEATURES) => list.filter((f) => (mem[f.id] ?? 0) > 0);
