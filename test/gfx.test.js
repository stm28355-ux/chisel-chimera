// 立体の形：網目に穴がなく、数が壊れていないか。形の置き場所（枠）が狭くて切れていないか。
import test from 'node:test';
import assert from 'node:assert/strict';
import { NAMES, build } from '../src/gfx/build.js';

test('どの立体も、閉じた網目になる（枠で切れていない）', () => {
  for (const [kind, l] of Object.entries(NAMES)) for (const name of l) {
    const m = build({ kind, name, q: 0.6 });
    assert.ok(m.index.length > 100, `${name}：面がない`);
    assert.ok([...m.position, ...m.normal, ...m.color].every(Number.isFinite), `${name}：数が壊れている`);
    const edge = new Map();
    for (let i = 0; i < m.index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [p, q] = [m.index[i + a], m.index[i + b]]; const k = p < q ? `${p},${q}` : `${q},${p}`; edge.set(k, (edge.get(k) ?? 0) + 1); }
    assert.equal([...edge.values()].filter((n) => n % 2).length, 0, `${name}：穴がある（枠 min・max を広げる）`);
  }
});
