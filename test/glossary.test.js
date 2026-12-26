// 言葉と遊び方：名前・意味・図のもれがないか。
import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY, HOW } from '../src/ui/glossary-data.js';
import { BEAST, GLYPH, GOAL, ROLE, limitText, mean } from '../src/ui/words.js';
import { BEASTS, IDEAS, KINDS, ORDER, CORE } from '../src/core/game.js';

const items = GLOSSARY.flatMap((g) => g.items);
test('遊び方の項目は、図があり、説明は3行まで。先頭は目当て', () => {
  for (const it of items) { assert.match(it.fig(), /<(svg|img|canvas)/, it.name); assert.ok(it.text.length >= 1 && it.text.length <= 3, it.name); }
  assert.equal(items[0].id, 'cycle'); assert.ok(items[0].text.includes(GOAL)); assert.equal(HOW.length, new Set(HOW.map((x) => x.id)).size);
});
test('獣・字・考えの全部に、言葉がある。同じ言葉が2つない', () => {
  for (const n of ORDER) { assert.ok(BEAST[n], n); if (n !== CORE) { assert.ok(ROLE[n], n); assert.ok(limitText(n, true) && limitText(n, false)); assert.ok(BEASTS[n].gold > BEASTS[n].max, `${n} は金で広がる`); } }
  assert.equal(new Set(ORDER.map((n) => BEAST[n])).size, ORDER.length); for (const k of Object.keys(KINDS)) assert.ok(GLYPH[k], k);
  for (const num of [true, false]) { const l = Object.entries(IDEAS).filter(([, v]) => !!v.num === num).map(([id]) => mean(id, num ? 2 : undefined)); assert.equal(new Set(l).size, l.length, l.join('・')); for (const x of l) assert.ok(x && !/undefined/.test(x)); }
});
