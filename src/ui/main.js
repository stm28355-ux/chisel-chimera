// ほりだしキメラ：画面のつなぎ（題名 → 地図 → 彫る → 地図）
import * as G from '../core/game.js';
import { makeView } from '../gfx/view.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, addCount, setMax } from './store.js';
import { TEST, SCENE, SCENES, scene, loop } from './test.js';
import { startPlaylog, note, runStart, runResume, runInput } from './playlog.js';
import { setAudio, wake, play } from './audio.js';
import { makeMusic } from './sounds.js';
import { startMenu, menuTick } from './menu.js';
import { closeDialog } from './dialog.js';
import { makeCarve } from './carve.js';
import { makeMap } from './map.js';
import { openBook, openSettings } from './book.js';
import { BEAST, GOAL } from './words.js';
import { time } from './format.js';
import { nudge, watch } from '../core/features.js';

const app = document.getElementById('app'); app.innerHTML = '<canvas id="gl"></canvas>'; const v = makeView(document.getElementById('gl'));
if (!v) { app.innerHTML = '<p class="nogl">この機械では 立体の絵が出せない。ほかのブラウザで開いてください</p>'; window.__ready = true; } else {
  let settings = loadSettings(); setAudio(settings); const rec = loadRecords(); const music = makeMusic();
  let s = load(); const fresh = !s; if (!s) { s = G.newGame(Math.floor(Math.random() * 1e9)); if (!SCENE) runStart(s.seed, s); } else if (!SCENE) runResume(s, s.seed);
  const get = () => s; let since = performance.now(), at = null;
  const send = (a) => { const o = s; s = G.act(s, a); if (s !== o) { runInput(a, s); save(s); rec.miss = watch(rec.miss, o, a); if (a[0] === 'hit') { addCount(rec, 'hands'); setMax(rec, 'chain', s.last.chain); } if (s.last.clear) { rec.laps.push({ name: s.run.name, hands: s.run.hands, sec: Math.round((performance.now() - since) / 1000) }); saveRecords(rec); } } return s; };
  // 獣の顔の絵（立体を小さく撮る）。できるまでは無地
  const pics = new Map(), busy = new Map(); const BLANK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
  // 獣の絵：できた物から1枚ずつ出す
  const faces = { url: (n) => pics.get(n) ?? BLANK, want(ns, done) { for (const n of ns) { if (pics.has(n)) continue; if (!busy.has(n)) busy.set(n, v.portrait(n).then((u) => { pics.set(n, u); })); if (done) busy.get(n).then(done); } } };
  const root = document.createElement('div'); root.id = 'ui'; app.append(root);
  const carve = makeCarve({ v, root, get, send, faces, tip: () => nudge(rec.miss, s)?.tell, leave: () => { const R = s.run; const first = R?.clear && s.last?.first; const from = R?.name; send(['leave']); go('map', { from: R?.clear ? from : null, first, to: from ? sideNo(from) : null }); } });
  const sideNo = (n) => (n === G.CORE ? 4 : G.SIDES.findIndex((x) => x.stones.includes(n)));
  const map = makeMap({ v, root, get, music, pickStone: (n) => { send(['open', n]); if (s.run) go('carve'); } });
  const title = document.createElement('section'); title.id = 'title'; title.hidden = true; title.innerHTML = `<p>${GOAL}</p><button data-act="start"><svg viewBox="0 0 40 40"><path d="m7 30 14-14M18 8l14 14-5 5L13 13z"/></svg><span>石を割って はじめる</span></button>`; root.append(title);
  const hud = document.createElement('div'); hud.id = 'hud'; hud.innerHTML = '<button class="knob" data-act="book" aria-label="石工の帖"><svg viewBox="0 0 24 24"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6" fill="none" stroke="currentColor" stroke-width="2.6"/></svg></button><button class="knob" data-act="set" aria-label="設定"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.200" fill="none" stroke="currentColor" stroke-width="3.4"/><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4M4.600 4.600l2.800 2.800M16.600 16.600l2.800 2.800M19.400 4.600l-2.800 2.800M7.400 16.600l-2.800 2.800" stroke="currentColor" stroke-width="3.6"/></svg></button>'; root.append(hud);
  const records = () => [['彫った石', `${Object.keys(s.done).length}`], ['金の獣', `${Object.values(s.done).filter((d) => d.gold).length}`], ['いちばん長い つながり', `${s.max}`], ['打った手', `${rec.counts.hands ?? 0}`], ['遊んだ時間', time(rec.playSec)]];
  hud.addEventListener('click', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return; play('tick'); if (a === 'book') openBook(s, faces); else openSettings({ get: () => settings, set: (o) => { settings = { ...settings, ...o }; setAudio(settings); saveSettings(settings); }, wipe: () => { wipe(); s = G.newGame(Math.floor(Math.random() * 1e9)); runStart(s.seed, s); save(s); go('title', { snap: true }); }, records: records() }); });

  function go(where, o = {}) {
    at = where; document.body.dataset.screen = where; title.hidden = where !== 'title'; if (where !== 'map') map.exit(); if (where !== 'carve') carve.exit();
    if (where === 'title') { v.showTitle(true); v.showMap(G.ORDER.map((name) => ({ name, open: G.isOpen(s, name) || !!s.done[name], done: !!s.done[name] }))); v.setInset({ t: 0, b: v.H < 480 ? 104 : 88 * v.Z }); v.env.set('asa', true); music.set('asa'); v.go('title', { snap: true }); }
    if (where === 'map') map.enter(o);
    if (where === 'carve') { since = performance.now(); music.set(v.env.id); carve.enter(s.run.name, o); music.set(v.env.id); }
  }
  let started = false; const begin = () => { if (started || at !== 'title') return; started = true; wake(); play('rumble'); play('crack', 1); v.breakTitle(); note('盤', '題名を割る'); setTimeout(() => { started = false; if (at === 'title') { if (s.run && !s.run.over) go('carve'); else { if (s.run) send(['leave']); go('map'); } } }, 1250); setTimeout(() => play('crack', 2), 160); setTimeout(() => play('crack', 3), 330); };
  title.addEventListener('click', begin); v.R.domElement.addEventListener('pointerdown', () => { if (at === 'title') begin(); });
  document.addEventListener('pointerdown', wake, true); document.addEventListener('keydown', (e) => { wake(); if (at === 'title' && (e.key === 'Enter' || e.key === ' ') && !document.body.dataset.dialog) begin(); }, true);
  startPlaylog(); startMenu(); addEventListener('dragstart', (e) => e.preventDefault());
  let keep = 0; loop((dt) => { if (!document.hidden) { rec.playSec += dt / 1000; keep += dt; if (keep > 10000) { keep = 0; saveRecords(rec); } } carve.tick(dt * v.speed); map.tick(dt); v.tick(dt); menuTick(dt); music.tick(); });
  if (TEST) window.__frame = () => { v.tick(16); return v.R.getContext(); };

  // ---- 確かめの場面 ----
  const fake = (n, { run = null, gold = [], read = true } = {}) => { // n この石を済ませた形
    let t = G.newGame(7); const done = {}; G.ORDER.slice(0, n).forEach((k, i) => { done[k] = { hands: 12 + i * 2, chain: 8 + i * 2, gold: gold.includes(k) || i % 3 === 0 }; }); t = { ...t, done, max: 34, read: read ? Object.fromEntries(G.ORDER.slice(0, n).map((k) => G.INTRO[k]).filter(Boolean).map((k) => [k, true])) : {} }; if (run) t = G.act(t, ['open', run]); return t;
  };
  const auto = (t, k) => { for (let i = 0; i < k; i++) { const h = G.nextStroke(t); if (!h) break; t = G.act(t, ['hit', h.v, h.cells, h.axis]); if (t.run.over) break; } return t; };
  const show = (t, where, o = {}) => { closeDialog('scene'); s = t; go(where, { snap: true, ...o }); };
  scene('start', '題名', () => show(G.newGame(7), 'title'));
  scene('map', '地図のはじめ', () => show(fake(0), 'map'));
  scene('map-mid', '地図の途中（昼の面）', () => show(fake(8), 'map'));
  scene('map-yuu', '地図（夕の面）', () => show(fake(13), 'map'));
  scene('map-all', '地図（夜の面・全部）', () => show(fake(20), 'map', { to: 3 }));
  scene('map-core', '地図（まん中）', () => show(fake(20), 'map'));
  scene('end', '終わり', () => { show(fake(21), 'map', { to: 4 }); map.finale(); });
  scene('play', '初めての石', () => show(fake(0, { run: 'piyo' }), 'carve'));
  scene('play-mid', '彫る途中（夕の面）', () => show(auto(fake(12, { run: 'usagi' }), 6), 'carve'));
  scene('play-ask', '字を言い当てる', () => { let t = fake(5, { run: 'rakuda' }); for (let i = 0; i < 60 && !G.choices(t, 'mon'); i++) { const h = G.nextStroke(t, true); if (!h) break; t = G.act(t, ['hit', h.v, h.cells, h.axis]); if (t.run.over) break; } show(t, 'carve'); carve.setOpen('mon'); });
  scene('play-read', '字が読めそう', () => { SCENES['play-ask'].setup(); carve.setOpen(null); });
  scene('play-crew', '彫り始める前', () => show(fake(16, { run: 'jackal' }), 'carve'));
  scene('play-pick', '獣を選ぶ', () => { show(fake(16, { run: 'jackal' }), 'carve'); carve.setSlot(1); });
  scene('play-core', 'キメラを彫る', () => show(auto(fake(20, { run: 'kimera' }), 5), 'carve'));
  const fin = (n, name) => { let t = fake(n, { run: name }), id = -1; const { T } = G.stoneOf(name); for (let g = 0; g < 200; g++) { id = t.run.cells.findIndex((c, i) => !c && T[i] === 1); const u = G.act(t, ['hit', 1, [id], 2]); if (u.run.over) break; t = u; } return [t, id]; }; // 最後の一手だけを残した形
  scene('won', '獣が起きた', () => { const [t, id] = fin(8, 'kubi'); show(t, 'carve'); carve.hit([id], 1, 2); });
  scene('lost', 'のみが折れた', () => { show(fake(3, { run: 'tsugai' }), 'carve'); const { T } = G.stoneOf('tsugai'); for (let i = 0; i < G.LIVES; i++) { const id = s.run.cells.findIndex((c, j) => !c && T[j] === 2); if (id >= 0) carve.hit([id], 1, 1); } });
  scene('book', '石工の帖', () => { show(fake(9), 'map'); openBook(s, faces); });
  scene('book-beast', '石工の帖（獣）', () => { show(fake(13), 'map'); openBook(s, faces, 'beast'); });
  scene('settings', '設定', () => { show(fake(3), 'map'); hud.querySelector('[data-act=set]').click(); });
  window.__scenes = Object.entries(SCENES).map(([name, x]) => ({ name, note: x.note })); window.__state = () => s; window.__v = v; window.__carve = carve; window.__G = G;
  window.__go = (n) => SCENES[n].setup(); window.__put = (n) => show(fake(G.ORDER.indexOf(n), { run: n }), 'carve');
  if (TEST && SCENES[SCENE]) SCENES[SCENE].setup(); else go('title', { snap: true }); void fresh; void BEAST;
  setTimeout(() => { window.__ready = true; }, 600);
}
