// 見せる物の総点検（手順22）。石・字・獣・金の手数に、うそ・行き止まり・使えない物がないかを調べる。問題の一覧を返す（空ならよい）。
import { STONES } from './stones.js';
import { BEASTS } from './beasts.js';
import { KINDS, patterns, fits } from './clues.js';
import { fresh, look, solve } from './stone.js';
import { act, choices, goldOf, newGame, nextStroke, stoneOf } from './game.js';
import { ORDER, INTRO, CORE, SIDES, SLOTS, beastsBefore, glyphsBefore } from './world.js';
import { zone } from './bot.js';

const gate = (name) => { let s = newGame(1); const before = ORDER.slice(0, ORDER.indexOf(name)); s = { ...s, done: Object.fromEntries(before.map((n) => [n, { hands: 9, chain: 9, gold: false }])), read: Object.fromEntries(glyphsBefore(name).map((k) => [k, true])) }; return act(s, ['open', name]); };
export function auditShown() {
  const out = [];
  if (new Set(ORDER).size !== 21 || SIDES.some((x) => x.stones.length !== 5)) out.push('石の数がちがう');
  for (const name of ORDER) {
    if (!STONES[name]) { out.push(`${name}：石がない`); continue; }
    const { st, T } = stoneOf(name); const G = INTRO[name]; const may = new Set(['n', G, ...glyphsBefore(name)]);
    for (const l of st.lines) { const c = st.clues[l.i]; if (!c) continue; let p = 0; st.order[l.i].forEach((id, t) => { if (T[id] === 2) p |= 1 << t; }); if (c.k !== 'futago' && !fits(c, p, l.n)) out.push(`${name} 列${l.i}：字がうそ`); if (!may.has(c.k)) out.push(`${name}：まだ習わない字 ${c.k}`); if (c.k !== 'n' && c.k !== 'futago' && !patterns(c.k, c.d, l.n).length) out.push(`${name} 列${l.i}：合う並びがない`); }
    const full = solve(st, fresh(st), () => true); if (!full.done) out.push(`${name}：読めても決まりきらない`); if (full.s.some((v, i) => v && v !== T[i])) out.push(`${name}：答えがずれる`);
    // その石に入れる人が、行き止まりにならないか（新しい字は、その石の証拠だけで見抜ける）
    let s = gate(name); if (!s.run) { out.push(`${name}：開かない`); continue; } let g = 0; while (!s.run.over && g++ < 300) { const h = nextStroke(s, true); if (h) { s = act(s, ['hit', h.v, h.cells, h.axis]); continue; } const c = G && choices(s, G); if (!c) { out.push(`${name}：行き止まり`); break; } if (c.length !== 4 || c.filter((x) => x.ok).length !== 1) out.push(`${name}：言い当ての並びが4つ・正しい物1つ でない`); for (const x of c) if (G !== 'futago' ? !!KINDS[G].ok(x.p, x.n, x.d) !== x.ok : (x.p === x.q) !== x.ok) out.push(`${name}：言い当ての○×がちがう`); s = act(s, ['guess', G, c.findIndex((x) => !x.ok)]); const c2 = choices(s, G); if (!c2) { out.push(`${name}：1回はずすと、もう進めない`); break; } s = act(s, ['guess', G, c2.findIndex((x) => x.ok)]); }
    if (s.run?.over && !s.run.clear) out.push(`${name}：正しく彫っても終わらない`); if (G && s.run?.over && !s.read[G]) { const a = solve(st, fresh(st), (k) => k !== G); if (a.done) out.push(`${name}：新しい字を読まずに終わる`); }
    if (!(goldOf(name) < 99)) out.push(`${name}：金の手数がない`);
    if (name !== 'piyo' && beastsBefore(name).length < SLOTS(name) && name !== 'kame') out.push(`${name}：連れる獣が足りない`);
  }
  for (const id of Object.keys(BEASTS)) { const L = ORDER.filter((n) => beastsBefore(n).includes(id)); const no = L.filter((n) => !zone(stoneOf(n).st, id)); if (no.length > L.length / 4) out.push(`${id}：受け持ちの列がない石が多い（${no.join('・')}）`); const B = BEASTS[id]; if (B.gold <= B.max && B.max < 9) out.push(`${id}：金にしても広がらない`); }
  if (BEASTS[CORE]) out.push('キメラは連れていけないはず'); void look;
  return out;
}
