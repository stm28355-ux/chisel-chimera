// 遊びの進み（純粋な関数）。act(s, 手) が新しい状態を返す。画面・ボット・テスト・組み立て直しが同じ物を使う。
import { STONES } from './stones.js';
import { prepare, fresh, truth, look, forced } from './stone.js';
import { ripple, cleared, strokes } from './ripple.js';
import { BEASTS } from './beasts.js';
import { KINDS } from './clues.js';
import { IDEAS } from './ideas.js';
import { SIDES, CORE, INTRO, ORDER, SLOTS, sideOf } from './world.js';
import { PAR } from './par.js';
import { rand } from './rng.js';

export const SAVE_VERSION = 1;
export const LIVES = 5; // のみの刃。打ちまちがえると1つ欠け、なくなると石がとじる
export const HINT = 2; // ヒントの手数
const cacheS = new Map();
export const stoneOf = (name) => { if (!cacheS.has(name)) { const st = prepare(STONES[name]); cacheS.set(name, { st, T: truth(st) }); } return cacheS.get(name); };
export const goldOf = (name) => PAR[name] ?? 99;

export const newGame = (seed = 1) => ({ v: SAVE_VERSION, seed, done: {}, read: {}, seen: {}, wrong: {}, run: null, last: null, max: 0, total: 0 });
export const knowsOf = (s) => (k) => k === 'n' || !!s.read[k];

// ---- 開いている所 ----
export const isOpen = (s, name) => {
  if (name === CORE) return SIDES.every((x) => s.done[x.stones[4]]);
  const k = sideOf(name); if (k < 0) return false; const at = SIDES[k].stones.indexOf(name);
  if (k === 0) return at === 0 || !!s.done[SIDES[0].stones[at - 1]];
  if (!s.done[SIDES[k - 1].stones[4]]) return false;
  return at < 4 || SIDES[k].stones.slice(0, 4).every((n) => s.done[n]);
};
export const beastsOf = (s) => ORDER.filter((n) => s.done[n] && BEASTS[n]);
export const slotsOf = (s, name) => Math.min(SLOTS(name), beastsOf(s).length);
export const woke = (s) => beastsOf(s).length;
export const ended = (s) => !!s.done[CORE];

// ---- 1つの石 ----
function start(s, name, party) {
  const have = beastsOf(s).filter((b) => b !== name); const n = Math.min(SLOTS(name), have.length);
  let p = (party ?? s.lastParty ?? []).filter((b) => have.includes(b)); p = [...new Set(p)].slice(0, n);
  for (const b of [...have].reverse()) if (p.length < n && !p.includes(b)) p.push(b);
  return { name, party: p, cells: Array.from(fresh(stoneOf(name).st)), hands: 0, miss: 0, best: 0, hint: null, hints: 0, over: false, started: false };
}
export const partyOf = (s) => s.run.party.map((id) => ({ id, gold: !!s.done[id]?.gold }));

// 証拠：古い字の列が、全部決まったら帖に残る
function note(s, run, before) {
  const { st } = stoneOf(run.name); const a = Uint8Array.from(run.cells); let seen = s.seen, add = 0;
  for (const l of st.lines) {
    const c = st.clues[l.i]; if (!c || c.k === 'n') continue;
    const q = look(st, a, l.i); if (q.open) continue; if (before && !look(st, before, l.i).open) continue;
    const e = { p: q.body, n: l.n, a: `${run.name}${l.axis}` }; if (c.d !== undefined) e.d = c.d;
    const list = seen[c.k] ?? []; const key = (x) => `${x.p}:${x.n}:${x.d ?? ''}:${c.k === 'futago' ? x.a : ''}`;
    if (c.k !== 'futago' && list.some((x) => key(x) === key(e))) continue;
    if (list.length >= 60) continue; seen = { ...seen, [c.k]: [...list, e] }; add++;
  }
  return { seen, add };
}
// 言い当ての3つ：本当の意味と、見せている証拠で違うと分かる2つ。まだ選べない時は null
export function choices(s, k) {
  const E = s.seen[k] ?? []; if (s.read[k] || E.length < 2) return null;
  if (s.wrong[k] === E.length && !(s.run && !s.run.over && !nextStroke(s, true))) return null; // はずれた後は、新しい証拠が出るまで待つ（ほかに打てる手がなければ、すぐ選び直せる）
  const num = !!KINDS[k].num; const bad = Object.entries(IDEAS).filter(([id, v]) => id !== k && !!v.num === num && !s.read[id] && !v.t(E)).map(([id]) => id);
  if (bad.length < 2) return null;
  let z = E.length * 31 + k.length * 7 + k.charCodeAt(0); const r = () => { const [v, n] = rand(z); z = n; return v; };
  // ちがいが1本だけの、まぎらわしい考えから
  const miss = (id) => E.filter((e) => !IDEAS[id].t([e])).length || 9; bad.sort((a, b) => miss(a) - miss(b) || (a < b ? -1 : 1));
  const pool = bad.slice(0, 5); const a = pool.splice(Math.floor(r() * pool.length), 1)[0]; const b = pool.splice(Math.floor(r() * pool.length), 1)[0];
  const out = [k, a, b]; for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
// ヒント：いま読める字で決まる列を1つ。数字 → 古い字の順、のこりの少ない列から
// いま、その列の字だけで決まるマスがある列の数（迷った時の目安。どの列かは言わない）
export const readyLines = (s) => { const { st } = stoneOf(s.run.name), kn = knowsOf(s), c = Uint8Array.from(s.run.cells); let n = 0; for (const l of st.lines) if (st.clues[l.i] && forced(st, c, l.i, kn)?.length) n++; return n; };
export function findHint(s) {
  const { st } = stoneOf(s.run.name); const a = Uint8Array.from(s.run.cells); const know = knowsOf(s); let best = null;
  for (const l of st.lines) { const c = st.clues[l.i]; if (!c) continue; const F = forced(st, a, l.i, know); if (!F.length) continue; const v = (c.k === 'n' ? 0 : 10) + look(st, a, l.i).open - F.length * 0.5; if (!best || v < best.v) best = { v, i: l.i, cells: F.map((f) => f.id) }; }
  if (best) return { i: best.i, cells: best.cells };
  const u = [...new Set(st.lines.filter((l) => st.clues[l.i] && !know(st.clues[l.i].k) && look(st, a, l.i).open).map((l) => st.clues[l.i].k))];
  return { read: u[0] ?? null };
}

// 手：['open', 石] ['party', [獣…]] ['hit', 種類 1割る・2みがく, [マス…], 打った向き] ['guess', 字, 考え] ['hint'] ['again'] ['leave']
export function act(s, a) {
  const [k] = a;
  if (k === 'open') { if (!isOpen(s, a[1])) return s; return { ...s, run: start(s, a[1]), last: { k } }; }
  if (k === 'guess') {
    const c = choices(s, a[1]); if (!c || !c.includes(a[2])) return s;
    if (a[2] === a[1]) return { ...s, read: { ...s.read, [a[1]]: true }, run: s.run && s.run.hint?.read === a[1] ? { ...s.run, hint: null } : s.run, last: { k, ok: true, g: a[1] } };
    return { ...s, wrong: { ...s.wrong, [a[1]]: s.seen[a[1]].length }, last: { k, ok: false, g: a[1] } };
  }
  const R = s.run; if (!R) return s;
  if (k === 'leave') return { ...s, run: null, lastParty: R.party, last: { k } };
  if (k === 'again') return { ...s, run: start(s, R.name, R.party), last: { k } };
  if (R.over) return s;
  if (k === 'party') { if (R.started) return s; const have = beastsOf(s).filter((b) => b !== R.name); const p = [...new Set(a[1])].filter((b) => have.includes(b)).slice(0, SLOTS(R.name)); return { ...s, run: { ...R, party: p }, lastParty: p, last: { k } }; }
  if (k === 'hint') { if (R.hint) return s; const h = findHint(s); return { ...s, run: { ...R, hint: h, hands: R.hands + HINT, hints: R.hints + 1, started: true }, last: { k, h } }; }
  if (k !== 'hit') return s;
  const { st, T } = stoneOf(R.name); const cells = Uint8Array.from(R.cells); const before = Uint8Array.from(cells);
  const ok = []; let bad = -1;
  for (const id of a[2]) { if (cells[id]) continue; if (T[id] === a[1]) { cells[id] = a[1]; ok.push(id); } else { cells[id] = T[id]; bad = id; break; } }
  if (!ok.length && bad < 0) return s;
  const rip = ok.length ? ripple(st, cells, ok, partyOf(s), knowsOf(s), BEASTS, a[3] ?? -1) : { waves: [], chain: 0 };
  let run = { ...R, started: true, cells: Array.from(cells), hands: R.hands + 1, miss: R.miss + (bad >= 0 ? 1 : 0), best: Math.max(R.best, rip.chain) };
  if (run.hint?.cells?.every((id) => cells[id])) run.hint = null;
  const last = { k, v: a[1], ok, bad, waves: rip.waves, chain: rip.chain, clear: false, shut: false, rest: [] };
  let n = { ...s, total: s.total + rip.chain, max: Math.max(s.max, rip.chain) };
  if (cleared(st, cells, T)) {
    last.clear = true; for (let i = 0; i < cells.length; i++) if (!cells[i]) { cells[i] = 2; last.rest.push(i); }
    const old = s.done[R.name]; const gold = !!old?.gold || run.hands <= goldOf(R.name); last.gold = gold && !old?.gold; last.first = !old;
    run = { ...run, cells: Array.from(cells), over: true, clear: true };
    n = { ...n, lastParty: run.party, done: { ...s.done, [R.name]: { hands: Math.min(old?.hands ?? 1e9, run.hands), chain: Math.max(old?.chain ?? 0, run.best), gold } } };
  } else if (run.miss >= LIVES) { last.shut = true; run = { ...run, over: true, clear: false }; }
  const e = note(s, run, before); last.found = e.add;
  return { ...n, seen: e.seen, run, last };
}
// 読める字で決まる、つぎの一手（ヒントの元・確かめのボット）。plain なら連鎖を見ずに始めの1つ
export function nextStroke(s, plain = false) {
  const { st } = stoneOf(s.run.name); const a = Uint8Array.from(s.run.cells); const know = knowsOf(s); const L = strokes(st, a, know); if (!L.length) return null; let top = L[0], best = -1;
  if (!plain) for (const k of L) { const t = Uint8Array.from(a); for (const id of k.cells) t[id] = k.v; const c = ripple(st, t, k.cells, partyOf(s), know, BEASTS, st.lines[k.i].axis).chain; if (c > best) { best = c; top = k; } }
  return { v: top.v, cells: top.cells, axis: st.lines[top.i].axis };
}
export const segmentOf = (s) => Object.keys(s.done).length;
// 今やること（1文）
export function nextTask(s) {
  if (!s.run) return ended(s) ? { id: 'end', text: 'キメラが起きた' } : isOpen(s, CORE) ? { id: 'core', text: 'まん中のキメラを彫り起こす' } : { id: 'pick', text: '光っている石を選ぶ' };
  if (s.run.over) return { id: 'over', text: s.run.clear ? 'つぎの石へ' : 'もう一度彫る' };
  const { st } = stoneOf(s.run.name); const u = st.clues.find((c) => c && c.k !== 'n' && !s.read[c.k] && choices(s, c.k));
  if (u) return { id: 'read', text: '古い字の意味を言い当てる', g: u.k };
  return { id: 'carve', text: 'いらない石を割って、中の獣を彫り出す' };
}
export { INTRO, SIDES, SLOTS, sideOf, CORE, ORDER, BEASTS, KINDS, IDEAS };
