import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, choices, goldOf, isOpen, nextStroke, stoneOf, partyOf, knowsOf, beastsOf, findHint, LIVES, HINT, ORDER, CORE, SIDES } from '../src/core/game.js';
import { playThrough } from '../src/core/bot.js';
import { KINDS, patterns, bits, runs } from '../src/core/clues.js';
import { forced, look, solve, fresh } from '../src/core/stone.js';
import { ripple } from '../src/core/ripple.js';
import { BEASTS } from '../src/core/beasts.js';
import { PAR } from '../src/core/par.js';
import * as G from '../src/core/game.js';

const upTo = (n, o = {}) => ({ ...newGame(1), done: Object.fromEntries(ORDER.slice(0, n).map((k) => [k, { hands: 9, chain: 9, gold: !!o.gold }])), read: o.read ?? {} });
const finish = (s) => { let g = 0; while (!s.run.over && g++ < 300) { const h = nextStroke(s, true); s = act(s, ['hit', h.v, h.cells, h.axis]); } return s; };

test('act は state を書き換えず、新しい state を返す', () => {
  let s = act(newGame(1), ['open', 'piyo']); const copy = JSON.stringify(s); const h = nextStroke(s); const t = act(s, ['hit', h.v, h.cells, h.axis]);
  assert.equal(JSON.stringify(s), copy); assert.notEqual(s, t); assert.equal(t.run.hands, 1);
});
test('同じ種なら同じ結果', () => { assert.deepEqual(playThrough(7, 6), playThrough(7, 6)); });
test('できない手は、state がそのまま', () => {
  const s = newGame(1); for (const a of [['open', 'kame'], ['open', CORE], ['hit', 1, [0], 0], ['hint'], ['nani'], ['guess', 'hebi', 0]]) assert.equal(act(s, a), s, a.join());
  const t = act(s, ['open', 'piyo']); const h = nextStroke(t); const u = act(t, ['hit', h.v, h.cells, h.axis]); assert.equal(act(u, ['hit', h.v, h.cells, h.axis]), u, '決まったマスは打てない'); assert.equal(act(u, ['party', ['kame']]), u, '始めた後は入れかえられない');
});
test('まちがいは のみが1本。5本おれると石がとじ、字と証拠はのこる。もう一度で始めから', () => {
  let s = act(upTo(2), ['open', 'toguro']); const { T } = stoneOf('toguro'); for (let i = 0; i < 3; i++) { const h = nextStroke(s, true); s = act(s, ['hit', h.v, h.cells, h.axis]); } const seen = JSON.stringify(s.seen);
  const body = T.reduce((a, v, i) => (v === 2 && !s.run.cells[i] ? [...a, i] : a), []); for (let i = 0; i < LIVES; i++) { assert.equal(s.run.over, false); s = act(s, ['hit', 1, [body[i]], 0]); assert.equal(s.run.cells[body[i]], 2, 'まちがえたマスは、本当の姿になる'); }
  assert.equal(s.run.over, true); assert.equal(s.run.clear, false); assert.ok(!s.done.toguro); assert.ok(JSON.stringify(s.seen).length >= seen.length); const t = act(s, ['again']); assert.equal(t.run.hands, 0); assert.deepEqual(t.run.cells, act(upTo(2), ['open', 'toguro']).run.cells); assert.deepEqual(t.seen, s.seen);
});
test('一手の中でまちがえたら、そこで止まる', () => { let s = act(newGame(1), ['open', 'piyo']); const { T } = stoneOf('piyo'); const a = T.indexOf(1), b = T.indexOf(2), c = T.lastIndexOf(1); s = act(s, ['hit', 1, [a, b, c], 0]); assert.deepEqual([s.run.cells[a], s.run.cells[b], s.run.cells[c], s.run.miss], [1, 2, 0, 1]); });
test('開く順：始めの面は1つずつ、次の面は4つ同時、大石は4つの後、まん中は4つの大石の後', () => {
  assert.ok(isOpen(upTo(0), 'piyo') && !isOpen(upTo(0), 'kame') && isOpen(upTo(1), 'kame')); assert.ok(!isOpen(upTo(4), 'rakuda')); for (const n of SIDES[1].stones.slice(0, 4)) assert.ok(isOpen(upTo(5), n)); assert.ok(!isOpen(upTo(5), 'zou') && isOpen(upTo(9), 'zou')); assert.ok(!isOpen(upTo(19), CORE) && isOpen(upTo(20), CORE));
});
test('どの石も、読める字だけで最後まで彫れて、体の形が残る。金は手数で決まる', () => {
  for (const [i, name] of ORDER.entries()) { let s = act(upTo(i, { read: Object.fromEntries(Object.keys(KINDS).map((k) => [k, true])) }), ['open', name]); s = finish(s); assert.ok(s.run.clear, name); const { T } = stoneOf(name); assert.deepEqual([...T], s.run.cells, name); assert.equal(s.done[name].gold, s.run.hands <= goldOf(name), name); assert.ok(PAR[name] > 1, name); }
});
test('字の決まり：並びを総当たりで見る', () => {
  const P = (k, d, n) => patterns(k, d, n).length; assert.equal(P('n', 2, 4), 6); assert.equal(P('hebi', undefined, 4), 10); assert.equal(P('mon', undefined, 4), 4); assert.equal(P('tsugai', undefined, 4), 7); assert.equal(P('ishi', 1, 4), 4); assert.equal(P('ido', 2, 4), 4); assert.equal(P('nawa', 0, 4), 1);
  for (const p of patterns('ashi', undefined, 5)) assert.ok(bits(p) >= 2 && runs(p, 5).every((r) => r === 1)); for (const p of patterns('mangetsu', undefined, 5)) assert.ok(bits(p) >= 3); for (const p of patterns('mikazuki', undefined, 5)) assert.ok(bits(p) >= 1 && bits(p) <= 2);
});
test('井戸は、字のある側から数える', () => { for (const name of ORDER) { const { st, T } = stoneOf(name); for (const l of st.lines) { const c = st.clues[l.i]; if (c?.k !== 'ido') continue; const o = c.s ? [...l.cells].reverse() : l.cells; assert.equal(o.findIndex((id) => T[id] === 2) + 1, c.d, name); assert.deepEqual(st.order[l.i], o); } } });
test('連鎖：獣は、受け持ちの列だけを、残りの数の中でだけ動かす。読めない字は動かさない', () => {
  for (const id of Object.keys(BEASTS)) for (const name of ['zou', 'gurifu', CORE]) for (const gold of [false, true]) { const { st, T } = stoneOf(name); const s = fresh(st); const h = nextStroke(act({ ...upTo(20), read: Object.fromEntries(Object.keys(KINDS).map((k) => [k, true])) }, ['open', name]), true); for (const c of h.cells) s[c] = h.v; const b = Uint8Array.from(s); const k = (x) => x !== 'ishi'; const r = ripple(st, s, h.cells, [{ id, gold }], k, BEASTS, h.axis); assert.ok(s.every((v, i) => !v || v === T[i]));
    for (const w of r.waves) { for (const a of w) { assert.ok(look(st, b, a.i).open <= (gold ? BEASTS[id].gold : BEASTS[id].max), `${id} 残りの数`); assert.notEqual(st.clues[a.i].k, 'ishi'); for (const f of a.cells) b[f.id] = f.v; } } assert.deepEqual(b, s); }
});
test('はずすと、選んだ並びは ×、正しかった並びは証拠に残り、すぐ選び直せる。正しければ読める', () => {
  let s = act(upTo(2), ['open', 'toguro']); let c = null; while (!(c = choices(s, 'hebi'))) { const h = nextStroke(s, true); s = act(s, ['hit', h.v, h.cells, h.axis]); } assert.equal(c.length, 4); const no = c.findIndex((x) => !x.ok), yes = c.findIndex((x) => x.ok); const t = act(s, ['guess', 'hebi', no]); assert.deepEqual(t.no.hebi, [c[no]]); assert.equal(t.last.ok, false); assert.equal(t.seen.hebi.length, s.seen.hebi.length + 1); assert.equal(t.seen.hebi.at(-1).p, c[yes].p); assert.ok(choices(t, 'hebi')); assert.equal(t.run.hands, s.run.hands + G.NOPE); assert.ok(knowsOf(act(s, ['guess', 'hebi', yes]))('hebi'));
});
test('ヒントは手数が増え、決まる列を1つ指す。使い終わるまで2回目はない', () => {
  let s = act(newGame(1), ['open', 'piyo']); s = act(s, ['hint']); assert.equal(s.run.hands, HINT); const { st } = stoneOf('piyo'); assert.ok(forced(st, Uint8Array.from(s.run.cells), s.run.hint.i).length); assert.equal(act(s, ['hint']), s); assert.ok(findHint(s).cells.length);
});
test('連れていく獣：数の上限、まだいない獣・同じ獣2ひきは連れていけない', () => {
  let s = act(upTo(7), ['open', 'ishikui']); assert.equal(s.run.party.length, 2); s = act(s, ['party', ['piyo', 'piyo', 'lion', 'kame', 'kaba']]); assert.deepEqual(s.run.party, ['piyo', 'kame']); assert.deepEqual(partyOf(s).map((x) => x.id), ['piyo', 'kame']); assert.equal(beastsOf(s).length, 7);
});
test('字をぜんぶ知っていれば、どの石も1つに決まる', () => { for (const n of ORDER) { const { st, T } = stoneOf(n); const r = solve(st, fresh(st), () => true); assert.ok(r.done, n); assert.deepEqual([...r.s], [...T], n); } });

test('「決まる列」の数は、ヒントが出せる時だけ 1本より多い。新しい石を開いた時は、いつも打てる列がある', () => {
  for (const name of G.ORDER) { let s = G.newGame(3); for (const n of G.ORDER) { if (n === name) break; s.done[n] = { hands: 20, gold: false }; } for (const k of Object.keys(G.INTRO)) if (G.ORDER.indexOf(k) < G.ORDER.indexOf(name)) s.read[G.INTRO[k]] = true; s = G.act(s, ['open', name]); assert.ok(G.readyLines(s) > 0, name); assert.equal(!!G.findHint(s).cells, true, name); }
});

test('彫りかけの石は、地図へもどっても つづきから彫れる。「もう一度」なら始めから', () => {
  let s = act(newGame(1), ['open', 'piyo']); const h = nextStroke(s, true); s = act(s, ['hit', h.v, h.cells, h.axis]); const c = s.run.cells; s = act(s, ['leave']); assert.equal(s.run, null); assert.ok(s.kept.piyo); s = act(s, ['open', 'piyo']); assert.deepEqual(s.run.cells, c); assert.equal(s.run.hands, 1); assert.equal(s.kept.piyo, undefined); assert.equal(act(s, ['again']).run.hands, 0);
  s = act(s, ['leave']); s = act(s, ['open', 'piyo']); s = act(s, ['again']); s = act(s, ['leave']); assert.equal(s.kept.piyo, undefined); // まだ打っていない石は残さない
});
test('字が読めたら、手数なしで、その字の列から獣がつながる', () => {
  let n = 0; for (const [name, k] of Object.entries(G.INTRO)) { let s = G.newGame(5); for (const m of G.ORDER) { if (m === name) break; s.done[m] = { hands: 20, gold: true }; if (G.INTRO[m]) s.read[G.INTRO[m]] = true; } s = act(s, ['open', name]); let g = 0; while (!s.run.over && !choices(s, k) && g++ < 80) { const h = nextStroke(s, true); if (!h) break; s = act(s, ['hit', h.v, h.cells, h.axis]); } const c = !s.run.over && choices(s, k); if (!c) continue; const t = act(s, ['guess', k, c.findIndex((x) => x.ok)]); assert.equal(t.run.hands, s.run.hands); if (t.last.chain > 0) n++; }
  assert.ok(n >= 6, `${n}`);
});
test('字の行き止まりがない：でたらめな順に打ち、12回つづけてはずしても、いつも打てる手か、選べる並びがある', () => {
  for (const [name, k] of Object.entries(G.INTRO)) for (let seed = 1; seed <= 6; seed++) {
    let z = seed * 7919; const r = () => { z = (z * 16807) % 2147483647; return z / 2147483647; }; let s = G.newGame(seed); for (const m of G.ORDER) { if (m === name) break; s.done[m] = { hands: 20, gold: false }; if (G.INTRO[m]) s.read[G.INTRO[m]] = true; } s = act(s, ['open', name]); let miss = 0, g = 0;
    while (!s.run.over && g++ < 400) { const c = choices(s, k); if (c && miss < 12 && r() < 0.6) { assert.equal(c.length, 4); assert.equal(c.filter((x) => x.ok).length, 1); for (const x of c) assert.equal(KINDS[k].group ? x.p === x.q : !!KINDS[k].ok(x.p, x.n, x.d), x.ok, `${name} ${k}`); s = act(s, ['guess', k, c.findIndex((x) => !x.ok)]); miss++; continue; }
      const h = nextStroke(s, true); if (h) { const L = []; const S = stoneOf(name).st; for (const l of S.lines) for (const f of forced(S, Uint8Array.from(s.run.cells), l.i, knowsOf(s))) L.push([f.v, f.id, l.axis]); const q = L[Math.floor(r() * L.length)]; s = act(s, ['hit', q[0], [q[1]], q[2]]); continue; } // 1マスずつ、でたらめな順に
      assert.ok(c, `${name} ${k}：打てる手も、選べる並びもない（証拠 ${s.seen[k]?.length}・× ${miss}）`); s = act(s, ['guess', k, c.findIndex((x) => x.ok)]); }
    assert.ok(s.run.clear, name);
  }
});
test('打つ前の見込みは、当たっていた時に始めに動く仲間と同じ。1マスずつ打つ人の横でも、どの仲間も動く', () => {
  for (const b of Object.keys(BEASTS)) { let acted = 0, stones = 0; const at = G.ORDER.indexOf(b); for (const name of G.ORDER.slice(at + 1).filter((_, i, L) => i >= L.length - 5 || i < 3)) { let s = G.newGame(1); for (const m of G.ORDER) { if (m === name) break; s.done[m] = { hands: 20, gold: false }; } s.read = Object.fromEntries(Object.keys(KINDS).map((k) => [k, true])); s = act(s, ['open', name]); s = act(s, ['party', [b, ...s.run.party]]); let z = at * 31 + 7; const r = () => { z = (z * 16807) % 2147483647; return z / 2147483647; }; stones++;
    while (!s.run.over) { const S = stoneOf(name).st, L = []; for (const l of S.lines) for (const f of forced(S, Uint8Array.from(s.run.cells), l.i, () => true)) L.push([f.v, f.id, l.axis]); const q = L[Math.floor(r() * L.length)]; const w = G.watching(s, [q[1]], q[0], q[2]); s = act(s, ['hit', q[0], [q[1]], q[2]]); assert.deepEqual(w.map((x) => [x.i, x.beast, x.cells.length]), (s.last.waves[0] ?? []).map((x) => [x.i, x.beast, x.cells.length])); for (const x of s.last.waves.flat()) if (x.beast === b) acted++; }
    assert.equal(Object.values(s.run.help).reduce((x, y) => x + y, 0), Object.values(s.helped).reduce((x, y) => x + y, 0)); }
    assert.ok(acted >= stones, `${b}：${stones}この石で ${acted}列だけ`); }
});
test('まちがえた手は、手数が多くかかる', () => { const s = act(newGame(1), ['open', 'piyo']); const { T } = stoneOf('piyo'); const id = T.indexOf(2); const t = act(s, ['hit', 1, [id], 0]); assert.equal(t.run.hands, G.MISS); assert.equal(t.run.miss, 1); });
