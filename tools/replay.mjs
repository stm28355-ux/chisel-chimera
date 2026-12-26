// 遊んだ人の記録（設定の「操作の記録を書き出す」）の runs を、心臓部で丸ごと組み立て直して読む。
// node tools/replay.mjs <記録.json> [--steps 回の番号]
// 出す物：回ごとの手数と点・使った手の割合・使えたのに一度も使わなかった仕組み（src/core/features.js）・画面と同じ終わりになったか
// 中身に合わせて足す：一番の一手・外した所と訳・やめた所の盤。押した時刻や迷った所は、game-build の 道具/操作の記録を読む.mjs で読む。
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { act, newGame, BEASTS } from '../src/core/game.js';
import { digest, rebuild } from '../src/core/replay.js';
import { unused, watch } from '../src/core/features.js';
import { BEAST, GLYPH, mean } from '../src/ui/words.js';

export function read(run) {
  const used = {}; const steps = []; let mem = {}; const stones = []; const guesses = [];
  const s = rebuild(run, { start: newGame, step: act }, (before, x, after) => {
    const k = x[0] === 'hit' ? (x[1] === 1 ? '割る' : 'みがく') : { open: '石を選ぶ', party: '獣を選ぶ', guess: '言い当て', hint: 'ヒント', again: 'もう一度', leave: '地図へ' }[x[0]]; used[k] = (used[k] ?? 0) + 1; mem = watch(mem, before, x); steps.push([x, after]);
    if (x[0] === 'hit' && after.run?.over && !before.run.over) stones.push({ name: after.run.name, clear: after.run.clear, hands: after.run.hands, miss: after.run.miss, best: after.run.best, hints: after.run.hints, party: after.run.party, gold: !!after.done[after.run.name]?.gold });
    if (x[0] === 'guess') guesses.push(`${GLYPH[x[1]]}→${mean(x[2])} ${after.last.ok ? '○' : '×'}`);
  });
  return { s, used, steps, stones, guesses, never: unused(mem), same: run.end === null || run.end === digest(s) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const data = JSON.parse(readFileSync(process.argv[2], 'utf8')); const runs = data.runs ?? []; const at = process.argv.indexOf('--steps'); if (!runs.length) console.log('回の記録（runs）がない');
  runs.forEach((run, i) => {
    const r = read(run); const n = r.steps.length;
    console.log(`${i + 1}回目 版${run.v} 種${run.seed}${run.from ? '（途中から）' : ''}：${n} 手・彫った石 ${Object.keys(r.s.done).length}　${r.same ? '○ 画面と同じ終わり' : '× 画面と合わない（版が違うか、心臓部の外で決めている物がある）'}`);
    console.log(`  使った手：${Object.entries(r.used).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k} ${c}`).join('・') || 'なし'}`);
    for (const x of r.stones) console.log(`  ${x.clear ? '○' : '×'} ${BEAST[x.name]} ${x.hands}手（金は ${x.gold ? 'とれた' : 'まだ'}）まちがい${x.miss} つながり${x.best} ヒント${x.hints} 連れた獣 ${x.party.map((b) => BEAST[b]).join('・') || 'なし'}`);
    if (r.guesses.length) console.log(`  言い当て：${r.guesses.join('、')}`); if (n) console.log(`  使えたのに使わなかった物：${r.never.map((f) => f.name).join('・') || 'なし'}`);
    if (at > 0 && Number(process.argv[at + 1]) === i + 1) r.steps.forEach(([x], k) => console.log(`    ${k + 1} ${JSON.stringify(x)}`));
  });
}
void BEASTS;
