// 遊んだ回の記録：種と手から、画面で遊んだのと同じ形に組み立て直せるか。使っていない仕組みを数えられるか。
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, newGame, nextStroke, choices, KINDS } from '../src/core/game.js';
import { digest, inputs, newRun, push, rebuild } from '../src/core/replay.js';
import { FEATURES, nudge, unused, watch } from '../src/core/features.js';
import { read } from '../tools/replay.mjs';

const play = (list, seed, s = newGame(seed), run = newRun({ seed })) => { for (const x of list) { s = act(s, x); push(run, x); } run.end = digest(s); return { s, run }; };
// 種ごとに、まちがい・ヒント・言い当て・入れかえの混ざった手の並び
const mixed = (seed) => { const L = []; let s = newGame(seed); const go = (a) => { const t = act(s, a); if (t !== s) { s = t; L.push(a); } return t; }; for (const n of ['piyo', 'kame', 'toguro', 'tsugai']) { go(['open', n]); if (n === 'tsugai') go(['party', [['piyo', 'kame', 'toguro'][seed % 3]]]); for (let i = 0; i < 60 && !s.run.over; i++) { if ((i + seed) % 9 === 4) go(['hint']); if ((i * 7 + seed) % 23 === 3) go(['hit', 1, [s.run.cells.findIndex((c) => !c)], 0]); const k = Object.keys(KINDS).find((q) => q !== 'n' && choices(s, q)); if (k) go(['guess', k, choices(s, k).findIndex((x) => x.ok === !!((i + seed) % 2))]); if (s.run.over) break; const h = nextStroke(s, i % 2 === 0); if (h) go(['hit', h.v, h.cells, h.axis]); } if (s.run.over && !s.run.clear) { go(['again']); while (!s.run.over) { const h = nextStroke(s, true); if (!h) { const k = Object.keys(KINDS).find((q) => q !== 'n' && choices(s, q)); go(['guess', k, choices(s, k).findIndex((x) => x.ok)]); continue; } go(['hit', h.v, h.cells, h.axis]); } } go(['leave']); } return L; };

test('種と手から、同じ形に組み立て直せる（文字列にして戻しても）', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { s, run } = play(mixed(seed), seed);
    const back = JSON.parse(JSON.stringify(run));
    assert.deepEqual(rebuild(back, { start: newGame, step: act }), s);
    assert.equal(read(back).same, true);
  }
});

test('途中から始めた回（読み込んだ保存）も、組み立て直せる', () => {
  const L = mixed(3); const half = play(L.slice(0, 20), 3).s;
  const { s, run } = play(L.slice(20), null, half, newRun({ seed: null, from: half }));
  assert.deepEqual(rebuild(run, { start: newGame, step: act }), s);
});

test('手が1つ抜けたら、合わないと分かる', () => {
  const L = mixed(1); const { run } = play(L, 1);
  run.in.splice(2, 2);
  assert.equal(read(run).same, false);
});

test('同じ手が続く間は、数だけ増える。配列の手も使える', () => {
  const run = newRun({ seed: 1 });
  for (const x of ['a', 'a', 'a', [1, 'b'], [1, 'b'], 'a']) push(run, x);
  assert.deepEqual(run.in, ['a', 3, [1, 'b'], 2, 'a', 1]);
  assert.deepEqual([...inputs(run)], ['a', 'a', 'a', [1, 'b'], [1, 'b'], 'a']);
});

test('使えるのに使わない仕組みは、wait 回たまると知らせ、1回使えば消える', () => {
  const list = [{ id: 'hint', name: 'ヒント', can: (s) => s.ok, did: (a) => a === 'hint', wait: 3, tell: 'ヒントがある' }];
  let mem = {};
  for (let i = 0; i < 2; i++) mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list), null);
  mem = watch(mem, { ok: false }, 'push', list); // 使えない時は数えない
  assert.equal(nudge(mem, { ok: true }, list), null);
  mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list).id, 'hint');
  assert.equal(nudge(mem, { ok: false }, list), null);
  assert.deepEqual(unused(mem, list).map((f) => f.id), ['hint']);
  mem = watch(mem, { ok: true }, 'hint', list);
  for (let i = 0; i < 9; i++) mem = watch(mem, { ok: true }, 'push', list);
  assert.equal(nudge(mem, { ok: true }, list), null);
  assert.deepEqual(unused(mem, list), []);
});

test('仕組みの一覧：名前と知らせの文があり、同じ印がない', () => {
  assert.equal(new Set(FEATURES.map((f) => f.id)).size, FEATURES.length);
  for (const f of FEATURES) assert.ok(f.name && f.tell && f.wait > 0 && f.can && f.did, f.id);
});
