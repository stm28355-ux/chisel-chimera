// 遊びの進み（純粋な関数）。act(s, 手) が新しい状態を返す。画面・ボット・テスト・組み立て直しが同じ物を使う。
import { STONES } from './stones.js';
import { prepare, fresh, truth, look, forced } from './stone.js';
import { ripple, cleared, strokes, preview } from './ripple.js';
import { BEASTS } from './beasts.js';
import { KINDS, bits } from './clues.js';
import { IDEAS } from './ideas.js';
import { SIDES, CORE, INTRO, ORDER, SLOTS, sideOf } from './world.js';
import { PAR } from './par.js';
import { rand } from './rng.js';

export const SAVE_VERSION = 1;
export const LIVES = 5; // のみの刃。打ちまちがえると1つ欠け、なくなると石がとじる
export const HINT = 2; // ヒントの手数
export const MISS = 3; // まちがえた一手は、3手ぶんかかる
export const NOPE = 1; // 言い当てをはずすと、かかる手数
const cacheS = new Map();
export const stoneOf = (name) => { if (!cacheS.has(name)) { const st = prepare(STONES[name]); cacheS.set(name, { st, T: truth(st) }); } return cacheS.get(name); };
export const goldOf = (name) => PAR[name] ?? 99;

export const newGame = (seed = 1) => ({ v: SAVE_VERSION, seed, done: {}, read: {}, seen: {}, no: {}, helped: {}, kept: {}, run: null, last: null, max: 0, total: 0 });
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
  return { name, party: p, cells: Array.from(fresh(stoneOf(name).st)), hands: 0, miss: 0, best: 0, hint: null, hints: 0, help: {}, over: false, started: false };
}
export const partyOf = (s) => s.run.party.map((id) => ({ id, gold: !!s.done[id]?.gold }));

// 証拠：古い字の列が、全部決まったら帖に残る
function note(s, run, before) {
  const { st } = stoneOf(run.name); const a = Uint8Array.from(run.cells); let seen = s.seen, add = 0; const same = [];
  for (const l of st.lines) {
    const c = st.clues[l.i]; if (!c || c.k === 'n') continue;
    const q = look(st, a, l.i); if (q.open) continue; if (before && !look(st, before, l.i).open) continue;
    const e = { p: q.body, n: l.n, a: `${run.name}${l.axis}` }; if (c.d !== undefined) e.d = c.d;
    const list = seen[c.k] ?? []; const key = (x) => `${x.p}:${x.n}:${x.d ?? ''}:${c.k === 'futago' ? x.a : ''}`;
    if (c.k !== 'futago' && list.some((x) => key(x) === key(e))) { if (!s.read[c.k]) same.push({ k: c.k, key: key(e) }); continue; }
    if (list.length >= 60) continue; seen = { ...seen, [c.k]: [...list, e] }; add++;
  }
  return { seen, add, same };
}
// 言い当て：4つの並びから「この字の列」を選ぶ。まだ選べない時は null。返す物：[{ p, n, d, q, ok }]（q は、ふたごのもう1本）
// はずしても、正しかった並びが証拠に残る（行き止まりにしない。1.0.0 では、証拠が5つ・×が3つで並びを作れなくなり、トグロンで止まった）
// 公平さ：証拠と食い違わない考え（読めた字の意味や「獣は1〜2マス」も）で合う はずれ があるなら、正しい並びも、その考えに合う。だから、一番多くの考えに合う並びが、いつも正しい
export function choices(s, k) {
  if (s.read[k]) return null; const E = s.seen[k] ?? [], no = s.no?.[k] ?? []; const stuck = !!s.run && !s.run.over && !nextStroke(s, true); // 打てる手がない時は、証拠が少なくても選べる
  if (E.length < 2 && !stuck) return null;
  const num = !!KINDS[k].num, same = Object.entries(IDEAS).filter(([id, v]) => id !== k && !!v.num === num);
  if (!stuck && !no.length && same.filter(([id, v]) => !s.read[id] && !v.t(E)).length < 2) return null;
  const n0 = Math.min(5, Math.max(4, ...E.map((e) => e.n))); // 同じ長さで もう作れなければ、長い列で作る。それでもなければ、はずれの選び方をゆるめる
  for (const loose of [false, true]) for (const n of [n0, n0 + 1, n0 + 2]) { const c = ask(s, k, E, no, same, n, loose); if (c) return c; }
  return null;
}
function ask(s, k, E, no, same, n, loose) {
  const K = KINDS[k], num = !!K.num;
  let z = E.length * 31 + no.length * 101 + k.length * 7 + k.charCodeAt(0); const r = () => { const [v, n] = rand(z); z = n; return v; }; const pick = (l) => l.splice(Math.floor(r() * l.length), 1)[0];
  const mix = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const all = Array.from({ length: (1 << n) - 1 }, (_, i) => i + 1); const near = (x, y) => bits(x ^ y);
  if (K.group) { const P = all.filter((p) => bits(p) > 1 && bits(p) < n); const c = pick(P); const out = [{ p: c, q: c, n, ok: true }]; const W = P.filter((p) => p !== c); for (let i = 0; i < 3; i++) { const p = pick(W); const Q = P.filter((q) => q !== p && near(p, q) <= 2); out.push({ p, q: pick(Q), n, ok: false }); } return mix(out); }
  const range = (f) => { if (!E.length) return () => true; const L = E.map((e) => f(e.p, e.n)); const lo = Math.min(...L), hi = Math.max(...L); return (p) => { const v = f(p, n); return v >= lo && v <= hi; }; };
  const alive = [...same.filter(([, v]) => v.t(E) && no.every((e) => !v.t([e]))).map(([, v]) => (p, d) => v.t([{ p, n, d, a: '' }])), range((p) => bits(p)), range((p, m) => m - bits(p))], dead = same.filter(([, v]) => !v.t(E)).map(([, v]) => v);
  if (k === 'sakasa') { // 「dマス ではない」：はずれは、どれも「ちょうど dマス」。数を1つずつ変えて、仲間はずれ探しにならないようにする
    const sat = (p, d) => alive.map((f) => !!f(p, d)); const free = (p, d) => ![...E, ...no].some((e) => e.p === p && e.n === n && e.d === d); let top = null;
    for (const d of [1, 2, 3]) for (const c of all) { if (bits(c) === d || bits(c) > 3 || !free(c, d)) continue; const C = sat(c, d); const v = C.filter(Boolean).length + r() * 1.5; if (top && v <= top.v) continue; const out = [1, 2, 3].map((x) => mix(all.filter((p) => bits(p) === x && p !== c && free(p, x) && sat(p, x).every((y, i) => !y || C[i])))[0]); if (out.every(Boolean)) top = { v, l: [{ p: c, n, d, ok: true }, ...out.map((p, i) => ({ p, n, d: i + 1, ok: false }))] }; }
    if (top) return mix(top.l);
  }
  const used = (p, d) => [...E, ...no].some((e) => e.p === p && e.n === n && e.d === d); let best = null;
  for (const d of num ? mix([1, 2, 3]) : [undefined]) {
    const fit = new Map(all.map((p) => [p, alive.map((f) => !!f(p, d))])); const inside = (p, c) => fit.get(p).every((x, i) => !x || fit.get(c)[i]); const sum = (p) => fit.get(p).filter(Boolean).length;
    const bads = all.filter((p) => !K.ok(p, n, d) && !used(p, d));
    for (const c of all) {
      if (!K.ok(c, n, d) || used(c, d)) continue; const L = bads.filter((p) => loose || inside(p, c)).map((p) => ({ p, v: dead.filter((v) => v.t([{ p, n, d, a: '' }])).length * 0.3 - near(p, c) * 0.4 + sum(p) * 0.25 + r() * 1.6 })).sort((x, y) => y.v - x.v); if (L.length < 3) continue;
      // はずれの獣の数を散らす：1つだけ数がちがう物・一番多い物・一番少ない物が、いつも答えにならないように
      const C = bits(c), out = []; const take = (f) => { const i = L.findIndex((x) => f(bits(x.p))); if (i >= 0 && out.length < 3) out.push(L.splice(i, 1)[0].p); }; const w = r(); if (w < 0.6) take((q) => q === C); if (r() < 0.6) take((q) => (w < 0.5 ? q > C : q < C)); while (out.length < 3) { const o = out.map(bits); if (out.length === 2 && o[0] === o[1] && o[0] !== C && L.some((x) => bits(x.p) !== o[0])) take((q) => q !== o[0]); else take(() => true); }
      const v = sum(c) + (seenD(E, d) ? 0.6 : 0) + r() * 1.5; if (!best || v > best.v) best = { v, l: [{ p: c, n, d, ok: true }, ...out.map((p) => ({ p, n, d, ok: false }))] };
    }
  }
  return best && mix(best.l);
}
const seenD = (E, d) => d === undefined || E.some((e) => e.d === d);
// ヒント：いま読める字で決まる列を1つ。数字 → 古い字の順、のこりの少ない列から
// いま、その列の字だけで決まるマスがある列の数（迷った時の目安。どの列かは言わない）
export const readyLines = (s) => { const { st } = stoneOf(s.run.name), kn = knowsOf(s), c = Uint8Array.from(s.run.cells); let n = 0; for (const l of st.lines) if (st.clues[l.i] && forced(st, c, l.i, kn)?.length) n++; return n; };
export const linesReady = (s, i) => forced(stoneOf(s.run.name).st, Uint8Array.from(s.run.cells), i, knowsOf(s)).length > 0;
export function findHint(s) {
  const { st } = stoneOf(s.run.name); const a = Uint8Array.from(s.run.cells); const know = knowsOf(s); let best = null;
  for (const l of st.lines) { const c = st.clues[l.i]; if (!c) continue; const F = forced(st, a, l.i, know); if (!F.length) continue; const v = (c.k === 'n' ? 0 : 10) + look(st, a, l.i).open - F.length * 0.5; if (!best || v < best.v) best = { v, i: l.i, cells: F.map((f) => f.id) }; }
  if (best) return { i: best.i, cells: best.cells };
  const u = [...new Set(st.lines.filter((l) => st.clues[l.i] && !know(st.clues[l.i].k) && look(st, a, l.i).open).map((l) => st.clues[l.i].k))];
  return { read: u[0] ?? null };
}

// 打つ前の見込み：[{ i 列, beast, cells }]（この一手が当たっていた時に、始めに動く仲間と列）
export const watching = (s, cells, v, axis) => preview(stoneOf(s.run.name).st, Uint8Array.from(s.run.cells), cells, v, partyOf(s), knowsOf(s), axis);
// 手：['open', 石] ['party', [獣…]] ['hit', 種類 1割る・2みがく, [マス…], 打った向き] ['guess', 字, 選んだ並びの番号] ['hint'] ['again'] ['leave']
export function act(s, a) {
  const [k] = a;
  if (k === 'open') { // 彫りかけが残っていれば、つづきから
    if (!isOpen(s, a[1])) return s; const { [a[1]]: old, ...kept } = s.kept ?? {}; const run = old ?? start(s, a[1]); return { ...s, kept, run, seen: old ? s.seen : note(s, run, null).seen, last: { k, back: !!old } };
  }
  if (k === 'guess') {
    const c = choices(s, a[1])?.[a[2]]; if (!c) return s; const g = a[1];
    if (!c.ok) { // はずれ：選んだ並びは ×、正しかった並びは 証拠に加わる
      const no = [...(s.no?.[g] ?? []), c], r = choices(s, g).find((x) => x.ok); const e = { p: r.p, n: r.n, a: `答え${no.length}`, told: true }; if (r.d !== undefined) e.d = r.d; if (r.q !== undefined) e.q = r.q;
      return { ...s, run: s.run && !s.run.over ? { ...s.run, hands: s.run.hands + NOPE, started: true } : s.run, no: { ...s.no, [g]: no }, seen: { ...s.seen, [g]: [...(s.seen[g] ?? []), e] }, last: { k, ok: false, g, c, e } };
    }
    const n = { ...s, read: { ...s.read, [g]: true }, run: s.run?.hint?.read === g ? { ...s.run, hint: null } : s.run }; const last = { k, ok: true, g, c, v: 1, waves: [], chain: 0 }; if (!s.run || s.run.over) return { ...n, last };
    // 読めた字の列を、獣たちが一度に見る
    const { st } = stoneOf(s.run.name); const cells = Uint8Array.from(s.run.cells), before = Uint8Array.from(cells); const rip = ripple(st, cells, [], partyOf(n), knowsOf(n), BEASTS, -1, st.lines.filter((l) => st.clues[l.i]?.k === g).map((l) => l.i));
    return settle(n, { ...n.run, started: n.run.started || rip.chain > 0, best: Math.max(n.run.best, rip.chain) }, cells, before, { ...last, waves: rip.waves, chain: rip.chain });
  }
  const R = s.run; if (!R) return s;
  if (k === 'leave') return { ...s, run: null, kept: R.started && !R.over ? { ...s.kept, [R.name]: R } : s.kept, lastParty: R.party, last: { k } };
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
  const miss = bad >= 0; const run = { ...R, started: true, hands: R.hands + (miss ? MISS : 1), miss: R.miss + (miss ? 1 : 0), best: Math.max(R.best, rip.chain) };
  return settle(s, run, cells, before, { k, v: a[1], ok, bad, waves: rip.waves, chain: rip.chain });
}
// 手の後始末：彫り終えたか・石がとじたか・証拠
function settle(s, run0, cells, before, part) {
  const { st, T } = stoneOf(run0.name); let run = { ...run0, cells: Array.from(cells) };
  if (run.hint?.cells?.every((id) => cells[id])) run.hint = null;
  const last = { ok: [], bad: -1, clear: false, shut: false, rest: [], ...part };
  // 仲間ごとに、仕上げたマスの数（この石・これまで）。first：初めて動いた仲間
  const help = { ...run.help }, helped = { ...s.helped }; last.debut = []; for (const a of part.waves.flat()) { if (!helped[a.beast] && !last.debut.includes(a.beast)) last.debut.push(a.beast); help[a.beast] = (help[a.beast] ?? 0) + a.cells.length; } for (const a of part.waves.flat()) helped[a.beast] = (helped[a.beast] ?? 0) + a.cells.length; run.help = help;
  let n = { ...s, helped, total: s.total + part.chain, max: Math.max(s.max, part.chain) };
  if (cleared(st, cells, T)) {
    last.clear = true; for (let i = 0; i < cells.length; i++) if (!cells[i]) { cells[i] = 2; last.rest.push(i); }
    const old = s.done[run.name]; const gold = !!old?.gold || run.hands <= goldOf(run.name); last.gold = gold && !old?.gold; last.first = !old;
    run = { ...run, cells: Array.from(cells), over: true, clear: true };
    n = { ...n, lastParty: run.party, done: { ...s.done, [run.name]: { hands: Math.min(old?.hands ?? 1e9, run.hands), chain: Math.max(old?.chain ?? 0, run.best), gold } } };
  } else if (run.miss >= LIVES) { last.shut = true; run = { ...run, over: true, clear: false }; }
  const e = note(n, run, before); last.found = e.add; last.same = e.same;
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
  if (!s.run) return ended(s) ? { id: 'end', text: 'キメラが起きた' } : isOpen(s, CORE) ? { id: 'core', text: '真ん中のキメラを彫り起こす' } : { id: 'pick', text: '光っている石を選ぶ' };
  if (s.run.over) return { id: 'over', text: s.run.clear ? '次の石へ' : 'もう一度彫る' };
  const { st } = stoneOf(s.run.name); const u = st.clues.find((c) => c && c.k !== 'n' && !s.read[c.k] && choices(s, c.k));
  if (u) return { id: 'read', text: '古い字の意味を言い当てる', g: u.k };
  return { id: 'carve', text: '要らない石を割って、中の獣を彫り出す' };
}
export { INTRO, SIDES, SLOTS, sideOf, CORE, ORDER, BEASTS, KINDS, IDEAS };
