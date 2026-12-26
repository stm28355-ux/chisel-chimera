// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、本物のマウスだけを使って通し、エラーがないかを見る。3つの道を同時に回す。
// 道1：題名を割る → 地図 → 3つの石を彫る（字の見抜きも）→ もう一度・途中でやめる → 記録の組み立て直し
// 道2：帖・設定（×・Esc・窓の外）→ 続きから → 全部消す → 入れかえ・ヒント・めくる → 折れた後 → 終わりの後
// 道3：石の外で離すと打たず、石も回らない・ホイールを押すと回る・始めの石は長おしで奥へ行かない・彫りかけの続き・はじめから・0の列のくずれ・字が読めた時の連鎖・獣の窓の閉じ方・まちがいの文
// node tools/check.mjs（合わない所があれば終わりの番号が 1）
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { read } from './replay.mjs';
import { makeHand } from './hand.mjs';

const server = await serve(); const conn = await launch(); const errors = [], bad = [];
const ok = (name, v) => { console.log(`${v ? '○' : '×'} ${name}`); if (!v) bad.push(name); };
async function page() { // 入れ物を分けるので、保存がぶつからない
  const { browserContextId } = await conn.send('Target.createBrowserContext'); const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true }); const p = await attach(conn, targetId); await p.send('Runtime.enable');
  conn.on((m) => { if (m.sessionId && m.sessionId !== p.sessionId) return; if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' ')); });
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 0.35, mobile: false });
  const open = async (q) => { await p.send('Page.navigate', { url: `http://localhost:${server.address().port}/${q}` }); await sleep(100); for (let i = 0; i < 100 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(60); await p.evaluate('window.__v.setSpeed(4); 1'); };
  const has = (sel) => p.evaluate(`!!document.querySelector('${sel}')`);
  const key = async (k) => { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: { Escape: 27, Enter: 13, ArrowDown: 40, ArrowRight: 39, ArrowLeft: 37 }[k] }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); };
  const S = (q) => p.evaluate(`JSON.stringify((() => { const s = window.__state(); return ${q}; })() ?? null)`).then(JSON.parse);
  const till = async (q, ms = 6000) => { for (let t = 0; t < ms; t += 40) { if (await p.evaluate(`!!(${q})`).catch(() => false)) return true; await sleep(40); } return false; };
  // 本物のマウスで、その物の真ん中を押す（かぶさっている物があれば、押せない）
  const tap = async (sel) => { const r = await p.evaluate(`JSON.stringify((() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const t = document.elementFromPoint(x, y); return { x, y, ok: !!t && (e === t || e.contains(t)) && !e.disabled }; })())`).then(JSON.parse); if (!r?.ok) { ok(`押せる：${sel}`, false); return false; } await hand.mouse('mouseMoved', r.x, r.y); await hand.mouse('mousePressed', r.x, r.y, { button: 'left', buttons: 1, clickCount: 1 }); await hand.mouse('mouseReleased', r.x, r.y, { button: 'left', clickCount: 1 }); return true; };
  const log = {}; const hand = makeHand(p, { log });
  // 画面のボタンと石だけで、1つの石を彫りきる
  const carveAll = async () => { for (let i = 0; i < 90; i++) { const q = await S(`({ over: s.run?.over, un: window.__G.KINDS && Object.keys(window.__G.KINDS).find((k) => k !== 'n' && window.__G.stoneOf(s.run.name).st.clues.some((c) => c?.k === k) && window.__G.choices(s, k)), h: s.run.over ? null : window.__G.nextStroke(s) })`); if (q.over) return i; if (q.un) { await hand.settle(); await till(`document.querySelector('[data-act="read:${q.un}"]')`); await tap(`[data-act="read:${q.un}"]`); await till(`document.querySelector('[data-act^="guess:${q.un}"]')`); await tap(`[data-act="guess:${q.un}:${await S(`window.__G.choices(s, '${q.un}').findIndex((x) => x.ok)`)}"]`); await sleep(40); continue; } if (!q.h) return -1; const n = await S('s.run.hands'); if (!(await hand.stroke(q.h))) return -2; if ((await S('s.run.hands')) === n) { log.空振り = (log.空振り ?? 0) + 1; if (log.空振り > 8) return -3; } } return -4; };
  return { p, open, has, key, S, till, tap, hand, log, carveAll };
}
async function one() {
  const { p, open, key, S, till, tap, log, carveAll } = await page();
  await open('?test');
  await tap('#title button'); ok('題名を割ると、地図へ', await till('document.body.dataset.screen === "map" && window.__v.arrived'));
  await till('document.querySelector(".pin.open")?.style.width'); await tap('.pin.open'); ok('光っている石を押すと、彫る画面へ', await till('document.body.dataset.screen === "carve"'));
  const w0 = await carveAll(); ok(`1つ目の石を、マウスだけで彫れる（${await S('s.run.hands')} 手）`, w0 > 0 && (await S('s.run.clear')) && (await S('s.run.miss')) === 0);
  ok('結果の帯が出る', await till('!document.querySelector(".ribbon").hidden')); await tap('.ribbon [data-act=out]'); ok('地図へもどると、つぎの石が光る', await till('document.querySelector(\'[data-act="stone:kame"]:not(:disabled)\')?.style.width', 9000));
  await tap('[data-act="stone:kame"]'); await till('document.body.dataset.screen === "carve"'); await carveAll(); ok('2つ目の石（仲間が手伝う）', (await S('s.run.clear')) && (await S('s.run.best')) > 5); await till('!document.querySelector(".ribbon").hidden'); await tap('.ribbon [data-act=out]'); await till('document.querySelector(\'[data-act="stone:toguro"]:not(:disabled)\')?.style.width', 9000);
  await tap('[data-act="stone:toguro"]'); await till('document.body.dataset.screen === "carve"'); await carveAll(); ok('3つ目の石（古い字を見抜く）', (await S('s.run.clear')) && (await S('s.read.hebi')) === true); await till('!document.querySelector(".ribbon").hidden');
  await tap('.ribbon [data-act=again]'); ok('もう一度彫る', await till('window.__state().run.hands === 0 && window.__v.block && document.querySelector(".ribbon").hidden')); await key('Escape');
  await tap('[data-act=back]'); ok('途中でも 地図へもどれる', await till('document.body.dataset.screen === "map" && !window.__state().run')); console.log('  手のうちわけ', JSON.stringify(log));
  const runs = await p.evaluate('JSON.parse(localStorage.getItem("chisel-chimera-test-runs") || "[]")'); ok(`遊んだ回を組み立て直せる（${runs.length} 回）`, runs.length > 0 && runs.every((x) => read(x).same) && read(runs.at(-1)).stones.length === 3);

}
async function two() {
  const { p, open, has, key, S, till, tap, hand } = await page();
  await open('?test=map'); await p.evaluate(`(() => { const s = { ...window.__state(), done: Object.fromEntries(['piyo', 'kame', 'toguro'].map((n) => [n, { hands: 9, chain: 9, gold: false }])) }; localStorage.setItem('chisel-chimera-test', JSON.stringify(s)); })(); 1`);
  // 帖・設定：×・Esc・窓の外
  await tap('[data-act=book]'); ok('帖が開く', await has('.dlg[data-kind=book]')); await tap('.dlg [data-act=close]'); ok('× で閉じる', !(await has('.dlg'))); await tap('[data-act=book]'); await key('Escape'); ok('Esc で閉じる', !(await has('.dlg')));
  await tap('[data-act=set]'); await hand.mouse('mousePressed', 6, 330, { button: 'left', buttons: 1, clickCount: 1 }); await hand.mouse('mouseReleased', 6, 330, { button: 'left', clickCount: 1 }); ok('窓の外で閉じる', !(await has('.dlg')));
  await open('?test'); await sleep(100); ok('読み込み直すと続きから', Object.keys(await S('s.done')).length === 3);
  await tap('#title button'); await till('document.body.dataset.screen === "map"'); await tap('[data-act=set]'); await tap('[data-act=wipe]'); ok('消すボタンは1回では効かない', Object.keys(await S('s.done')).length === 3); await tap('[data-act=wipe]'); ok('2回目で消えて、題名へ', Object.keys(await S('s.done')).length === 0 && !(await has('.dlg')) && (await p.evaluate('document.body.dataset.screen')) === 'title');
  // 場面ごとの押し所
  await p.evaluate('window.__go("play-pick"); 1'); await till('window.__v.block'); await p.evaluate('window.__carve.setSlot(-1); 1'); await till('window.__v.arrived'); await sleep(200); const p0 = await S('s.run.party'); await tap('[data-act="mate:0"]'); const other = await p.evaluate('document.querySelector(".tray button[data-id]:not([data-in])").dataset.id'); await tap(`[data-act="take:${other}"]`); ok(`獣を入れかえられる（${p0[0]} → ${other}）`, (await S('s.run.party'))[0] === other);
  await tap('.hint'); ok('ヒントで +2手、列が光る', (await S('s.run.hands')) === 2 && (await S('s.run.hint.cells.length')) > 0); await tap('[data-act=mode2]'); ok('磨くに切りかわる', (await p.evaluate('window.__carve.mode')) === 2); await tap('[data-act=peel0]'); ok('めくれる', (await p.evaluate('window.__v.block.cut.k')) === 1); await tap('[data-act=peel1]'); ok('戻せる', (await p.evaluate('window.__v.block.cut.k')) === 0);
  await p.evaluate('window.__go("lost"); 1'); ok('のみが折れたら、もう一度', await till('!document.querySelector(".ribbon").hidden', 9000)); await tap('.ribbon [data-act=again]'); ok('彫り直せる', await till('window.__state().run.miss === 0 && window.__state().run.hands === 0'));
  await p.evaluate('window.__go("end"); 1'); await sleep(200); await tap('[data-act=fin]'); ok('終わりの後も、地図をながめられる', await p.evaluate('document.querySelector(".finale").hidden'));
}
async function three() {
  const { p, open, has, key, S, till, tap, hand } = await page(); const M = (t, x, y, o = {}) => hand.mouse(t, x, y, { button: 'left', ...o });
  const spot = (want) => p.evaluate(`JSON.stringify((() => { const v = window.__v, c = v.R.domElement.getBoundingClientRect(); const T = window.__G.stoneOf(window.__state().run.name).T; for (let y = 150; y < 540; y += 9) for (let x = 420; x < 960; x += 9) { if (document.elementFromPoint(x, y)?.id !== 'gl') continue; const h = v.block.pick(v.rayAt(x, y)); if (h && !v.block.cells[h.id] && T[h.id] === ${want}) return { x, y, id: h.id }; } return null; })())`).then(JSON.parse);
  await open('?test=play'); await till('window.__v.arrived'); await hand.settle(); const yaw = await p.evaluate('window.__v.carve.tYaw'); let q = await spot(1);
  await M('mousePressed', q.x, q.y, { buttons: 1, clickCount: 1 }); for (let i = 1; i <= 12; i++) await M('mouseMoved', q.x + i * 36, q.y, { buttons: 1 }); await M('mouseReleased', q.x + 432, q.y); ok('石から外まで引っぱって離すと、打たず、石も回らない', (await S('s.run.hands')) === 0 && Math.abs((await p.evaluate('window.__v.carve.tYaw')) - yaw) < 0.001);
  await M('mousePressed', q.x, q.y, { button: 'middle', buttons: 4, clickCount: 1 }); await M('mouseMoved', q.x + 60, q.y, { button: 'middle', buttons: 4 }); await hand.wheel(q.x + 60, q.y, 100); await M('mouseReleased', q.x + 60, q.y, { button: 'middle', clickCount: 1 }); ok('ホイールを押したままなら、石の上からでも回る。打たず、めくれない', (await S('s.run.hands')) === 0 && Math.abs((await p.evaluate('window.__v.carve.tYaw')) - yaw) > 0.3 && (await p.evaluate('window.__v.block.cut.k')) === 0); await p.evaluate(`window.__v.carve.tYaw = ${yaw}; 1`);
  await hand.settle(); q = await spot(1); await M('mousePressed', q.x, q.y, { buttons: 1, clickCount: 1 }); await sleep(600); await M('mouseReleased', q.x, q.y); ok('始めの石は、長くおしても1マスだけ', (await S('s.run.hands')) === 1 && (await S('s.last.ok.length')) === 1);
  await tap('[data-act=back]'); await till('window.__v.arrived && document.querySelector(".pin.open")?.style.width && !document.querySelector(".pins.move")'); await sleep(120); ok('地図に「続き」と出る', await p.evaluate('document.querySelector(\'[data-act="stone:piyo"]\').textContent.includes("続き")')); await tap('[data-act="stone:piyo"]'); await till('window.__v.block'); ok('彫りかけの続きから', (await S('s.run.hands')) === 1);
  await hand.settle(); await tap('[data-act=redo]'); ok('はじめからは、1回では効かない', (await S('s.run.hands')) === 1); await tap('[data-act=redo]'); ok('2回目で はじめから', (await S('s.run.hands')) === 0);
  await hand.settle(); q = await spot(2); await M('mousePressed', q.x, q.y, { buttons: 1, clickCount: 1 }); await M('mouseReleased', q.x, q.y); ok('まちがえると、訳が文で出る', await till('document.querySelector(".say.hot")?.textContent.includes("獣だった")')); await till('!window.__carve.busy'); await sleep(200); ok('まちがえたマスが、白いまま残らない', await p.evaluate(`window.__v.block.mesh.geometry.getAttribute('aState').getY(${q.id}) < 0.05`));
  await p.evaluate('window.__go("map-mid"); 1'); await till('window.__v.arrived && document.querySelector(".pin.open")?.style.width && !document.querySelector(".pins.move")'); await sleep(120); await tap('.pin.open'); await till('window.__v.block'); const z = await p.evaluate('window.__v.block.st.zero.length'); await till('!window.__carve.busy'); ok(`0の列が ひとりでにくずれる（${z}マス）`, z > 0 && (await p.evaluate('window.__v.block.st.zero.every((i) => window.__v.block.cells[i] === 1)')));
  await p.evaluate('window.__go("play-pick"); 1'); await till('window.__v.arrived'); await key('Escape'); ok('獣の窓が Esc で閉じる', await p.evaluate('document.querySelector(".tray").hidden')); await tap('[data-act="mate:0"]'); await hand.settle(); q = await spot(1); await M('mousePressed', q.x, q.y, { buttons: 1, clickCount: 1 }); await M('mouseReleased', q.x, q.y); ok('獣の窓は、外を押しても閉じる（石は打たない）', (await p.evaluate('document.querySelector(".tray").hidden')) && (await S('s.run.hands')) === 0);
  await p.evaluate('window.__go("play-ask"); 1'); await till('window.__v.arrived'); const h0 = await S('s.run.hands'), left = await S('s.run.cells.filter((c) => !c).length'); const no = await S('window.__G.choices(s, "mon").findIndex((x) => !x.ok)'); await tap(`[data-act="guess:mon:${no}"]`); ok('はずれた並びは×、正しい並びは○の証拠になり、すぐ選び直せる', (await S('s.no.mon.length')) === 1 && (await has('.proof.ng')) && (await has('.proof.told')) && (await has('.eureka')));
  await p.evaluate('window.__go("play-ask"); 1'); await till('window.__v.arrived'); const yes = await S('window.__G.choices(s, "mon").findIndex((x) => x.ok)'); await tap(`[data-act="guess:mon:${yes}"]`); await till('!window.__carve.busy'); const now = await S('({ h: s.run.hands, c: s.run.cells.filter((c) => !c).length, n: s.last.chain })'); ok('読めた時も、つながりの数が出る', now.n > 0 && (await p.evaluate('document.querySelector(".chain b")?.textContent')) === String(now.n)); ok(`字が読めると、手数なしで獣がつながる（${now.n}マス）`, now.h === h0 && left - now.c === now.n && (await p.evaluate('window.__state().run.cells.every((c, i) => !window.__v.block || c === window.__v.block.cells[i])')));
}
try { await Promise.all([one(), two(), three()].map((q) => q.catch((e) => ok(`止まった：${String(e.message).slice(0, 300)}`, false)))); ok(`エラー 0（${errors.length}）`, !errors.length); if (errors.length) console.log(errors.slice(0, 6).join('\n')); } finally { await conn.close(); server.close(); }
process.exitCode = bad.length ? 1 : 0;
