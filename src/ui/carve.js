// 彫る画面：石を回す・めくる・割る・磨く・字を言い当てる・仲間の連鎖を見せる。
import * as G from '../core/game.js';
import { look } from '../core/stone.js';
import { BEASTS } from '../core/beasts.js';
import { IDEAS } from '../core/ideas.js';
import { GLYPHS } from '../core/clues.js';
import { GLAZE } from '../gfx/glaze.js';
import { glyphURL, INK } from '../gfx/glyphs.js';
import { BEAST, ROLE, GLYPH, limitHTML, limitOf, limitText, mean } from './words.js';
import { play } from './audio.js';
import { note } from './playlog.js';

const TOUCH = matchMedia('(pointer: coarse)').matches;
const strip = (p, n, cls = '') => `<span class="strip ${cls}">${Array.from({ length: n }, (_, i) => `<i class="${p >> i & 1 ? 'b' : 'j'}"></i>`).join('')}</span>`;
export const proofHTML = (k, e, cls = '') => `<span class="proof ${cls} ${e.q !== undefined ? 'pair' : ''}">${e.d !== undefined ? `<b>${e.d}</b>` : ''}${strip(e.p, e.n)}${e.q !== undefined ? strip(e.q, e.n) : ''}</span>`;
const WIDE = ['piyo', 'toguro', 'zou', 'usagi', 'sasori', 'tako', 'gurifu']; // 打ち方や流れしだいで、どの列でも受け持つ仲間（全部光るので、いま動ける列だけを光らせる）
const LATE = { zou: 6, tako: 10 }; // つながりがこの数になってから動く仲間
const onLine = (id, l, c, known) => [1, 2].some((by) => BEASTS[id].on(l, c, { chain: 99, by, axis: l.axis, known }));

export function makeCarve({ v, root, get, send, leave, faces, tip }) {
  const el = document.createElement('section'); el.id = 'carve'; el.hidden = true; root.append(el);
  el.innerHTML = `
    <button class="knob back" data-act="back" aria-label="地図へ戻る"><svg viewBox="0 0 24 24"><path d="M14 4 6 12l8 8" fill="none" stroke="currentColor" stroke-width="3.4"/></svg></button>
    <button class="knob redo" data-act="redo" aria-label="最初から彫り直す" hidden><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.300-5.200M17.500 2v5.500H12" fill="none" stroke="currentColor" stroke-width="3"/></svg><span>もう一度押すと最初から</span></button>
    <div class="tally"><div class="hands"><b></b><small>手</small></div><div class="gold"></div><div class="blades"></div></div>
    <p class="say"></p><div class="chain" aria-hidden="true"></div>
    <div class="crew"></div><aside class="stele"></aside>
    <footer class="bench"><div class="modes"><button data-act="mode1" class="m1"><svg viewBox="0 0 40 40"><path d="m7 30 14-14M18 8l14 14-5 5L13 13z"/></svg><span>割る</span></button><button data-act="mode2" class="m2"><svg viewBox="0 0 40 40"><path d="M20 5c7 9 10 13 10 19a10 10 0 0 1-20 0c0-6 3-10 10-19z"/></svg><span>磨く</span></button></div>
      <div class="slot"></div>
      <div class="peel"><button data-act="peel1" aria-label="1枚戻す">−</button><span>めくる</span><button data-act="peel0" aria-label="1枚めくる">＋</button></div>
      <button class="hint" data-act="hint"><span>ヒント</span><small>＋${G.HINT}手</small></button></footer>
    <div class="row"></div><div class="tray" hidden></div><div class="ribbon" hidden></div>`;
  const $ = (q) => el.querySelector(q); const cv = v.R.domElement;
  let mode = 1, hover = null, press = null, turn = null, beastHot = null, open = null, slot = -1, busy = false, shown = null, notice = null, sure = 0; const flags = { turned: false, peeled: false, drilled: false, swiped: false };
  const Q = []; let qt = 0; const at = (t, f) => { Q.push({ t: qt + t, f }); Q.sort((a, b) => a.t - b.t); };
  const flush = () => { while (Q.length) Q.shift().f(); };
  const knows = () => G.knowsOf(get()); const st = () => v.block?.st;

  // ---- 描く ----
  function tally() {
    const R = get().run; $('.redo').hidden = !R.started || R.over; if (!sure) $('.redo').classList.remove('sure'); $('.hands b').textContent = R.hands; const g = G.goldOf(R.name); const had = get().done[R.name]?.gold;
    $('.gold').innerHTML = `<i class="star ${had ? 'on' : R.hands <= g ? '' : 'off'}"></i><b>${g}</b><small>手で金</small>`; $('.gold').classList.toggle('lost', R.hands > g && !had);
    $('.blades').innerHTML = Array.from({ length: G.LIVES }, (_, i) => `<i class="${i < G.LIVES - (shown?.miss ?? R.miss) ? '' : 'gone'}"></i>`).join(''); $('.blades').title = 'のみの刃。間違えると1本折れる';
  }
  const LB = TOUCH ? '押す' : '左クリック', RB = TOUCH ? '「磨く」にして押す' : '右クリック'; const TURN = TOUCH ? '石の外を引っぱると、石が回る' : 'ホイールを押したまま動かすと、石が回る';
  // 今やること（1文）と、光らせる列
  function coach() {
    const s = get(), R = s.run; if (!R || R.over || !v.block) return { text: '' }; const S = st(); const a = v.block.cells; const first = !s.done[R.name];
    if (R.hint?.cells) return { text: '光っている列だけで決まるマスがある', lines: [R.hint.i] };
    if (R.hint && 'read' in R.hint) return { text: R.hint.read ? `「${GLYPH[R.hint.read]}」の字が読めると、先へ進める` : '見えている字を、もう一度比べる' };
    const num = (d) => S.lines.filter((l) => S.clues[l.i]?.k === 'n' && S.clues[l.i].d === (d === 'all' ? l.n : 0) && look(S, a, l.i).open).map((l) => l.i);
    if (R.name === 'piyo' && first) {
      if (R.hands >= 2 && !flags.turned) return { text: `${TURN}。裏の面も見る` };
      const z = num(0); if (z.length) return { text: `0 の面は、奥まで全部石。${LB}で割る`, lines: z };
      const f = num('all'); if (f.length) return { text: `数字が列の長さと同じなら、全部獣。${RB}で磨く`, lines: f };
      return { text: '数字は「その列に獣が何マスいるか」。横の面とも合わせて決める' };
    }
    const ready = G.readyLines(s); const u = GLYPHS.find((k) => !s.read[k] && S.clues.some((c) => c?.k === k) && G.choices(s, k)); // 証拠が少ないうちは急がせない。打てる手がなければ、すぐ知らせる
    if (u && !ready) return { text: `決まる列がもうない。「${GLYPH[u]}」の「読めた！」で1つ選ぶと、外れても正しい並びが分かる`, read: u }; if (u && s.seen[u].length >= 4) return { text: `「${GLYPH[u]}」の決まりが分かったら、石碑の「読めた！」で同じ決まりの列を当てる`, read: u };
    if (R.name === 'kame' && first) { if (!R.started) return { text: `ピヨスナが仲間になった。打ったマスを通る列が${limitText('piyo', s.done.piyo?.gold)}なら、仕上げてくれる` }; if (!R.help?.piyo) return { text: 'マスに合わせて黄色く光った列は、打つとピヨスナが仕上げる' }; if (!flags.swiped) return { text: '並んだマスは、なぞると一手で割れる' }; if (!flags.drilled) return { text: '長く押すと、奥のマスまで一手で割れる' }; if (!flags.peeled) return { text: TOUCH ? '「めくる」で、石を1枚ずつめくって中を見る' : 'ホイールで、石を1枚ずつめくって中を見る' }; }
    if (R.name === 'toguro' && first && !s.read.hebi) return { text: '朱い字は、まだ読めない古い字。その列が全部決まると、石碑に証拠が残る' };
    const t = tip(); if (t) return { text: t };
    if (!R.started && G.beastsOf(s).length > G.SLOTS(R.name)) return { text: '連れていく仲間は、最初の一手まで入れかえられる' };
    const left = a.reduce((q, c, i) => q + (!c && G.stoneOf(R.name).T[i] === 1 ? 1 : 0), 0); if (left <= 2 && R.name !== 'piyo') { const L = S.lines.filter((l) => S.clues[l.i] && G.linesReady(s, l.i)).map((l) => l.i); if (L.length) return { text: 'あと少し。残りの石は、光っている列にある', lines: L }; }
    return { text: ready ? `いま決まるマスのある列が${ready}本` : 'いま読める字だけでは決まらない。石碑の「読めた！」で字を当てる' };
  }
  let hintLines = [];
  const tell = (text, sec = 3.2) => { notice = { text, until: qt + sec }; say(); };
  function say() { const c = coach(); const t = notice?.text ?? c.text; $('.say').textContent = t; $('.say').hidden = !t; $('.say').classList.toggle('hot', !!notice); hintLines = c.lines ?? []; $('.stele').classList.toggle('call', !!c.read && !open); glow(); }
  // 打つ前の見込み：この一手が当たっていたら、だれがどの列を仕上げるか。by：1 割れば・2 磨けば・3 どちらでも
  function foresee() {
    const s = get(), R = s.run; if (!R || R.over || busy || !v.block || !R.party.length) return []; const at = press ? press.cells : hover ? [hover.id] : []; if (!at.length || v.block.cells[at[0]]) return []; const m = new Map();
    for (const val of press ? [press.v] : [1, 2]) for (const a of G.watching(s, at, val, press ? press.ax : hover.axis)) { const o = m.get(a.i); if (o && o.beast === a.beast) o.by |= val; else if (!o) m.set(a.i, { i: a.i, beast: a.beast, by: val, cells: a.cells.map((f) => f.id) }); }
    const L = [...m.values()]; if (press) for (const a of L) a.by = 3; return L;
  }
  let ahead = [];
  function glow() {
    if (!v.block || busy) return; const S = st(), cells = v.block.cells, P = get().run?.party ?? []; const m = new Map(), c = new Map(); for (const i of hintLines) m.set(i, 2);
    if (beastHot) { const k = P.indexOf(beastHot), lim = limitOf(beastHot, get().done[beastHot]?.gold); for (const l of S.lines) { const q = S.clues[l.i], o = look(S, cells, l.i).open; if (!q || !o || !knows()(q.k) || !onLine(beastHot, l, q, l.n - o)) continue; const near = o - 1 <= lim; if (near || !WIDE.includes(beastHot)) m.set(l.i, k < 0 ? 3 : near ? 5 + k : 15 + k); } }
    if (hover) m.set(hover.li, 1); ahead = foresee(); for (const a of ahead) { const k = P.indexOf(a.beast); m.set(a.i, (a.by === 3 ? 5 : 15) + k); for (const id of a.cells) if (!c.has(id)) c.set(id, k); }
    v.block.glow(m, press ? -1 : hover?.li ?? -1, c); mates();
  }
  // 仲間の札の下の1行：いま打つと何列動くか。合わせていない時は、この石で仕上げた数
  function mates() {
    const R = get().run; if (!R) return; for (const m of el.querySelectorAll('.mate')) { const L = ahead.filter((a) => a.beast === m.dataset.id); const u = m.querySelector('u'); m.classList.toggle('on', !!L.length); const by = L.reduce((a, x) => a & x.by, 3) || 3; const t = L.length ? `${['', '割れば', '磨けば', ''][by]}${L.length}列仕上げる` : `この石で${(R.help?.[m.dataset.id] ?? 0) - (late[m.dataset.id] ?? 0)}マス`; if (u.textContent !== t) u.textContent = t; }
  }
  let late = {}; // まだ見せていない分（連鎖の途中で、札の数が先に増えないように）
  // 見ている列と、仲間の関わり（1行）
  function aid(li) {
    const s = get(), R = s.run, S = st(); if (!R || R.over || !R.party.length || busy) return ''; const c = S.clues[li], l = S.lines[li], o = look(S, v.block.cells, li).open; if (!c || !o) return ''; if (!knows()(c.k)) return '読めるまで仲間は動けない';
    const a = ahead.find((x) => x.i === li); if (a) return `${['', '割れば', '磨けば', ''][a.by]}${BEAST[a.beast]}が仕上げる`; let top = null;
    for (const b of R.party) { if (!onLine(b, l, c, l.n - o)) continue; const need = o - 1 - limitOf(b, s.done[b]?.gold); if (!top || need < top.need) top = { b, need }; }
    return !top ? '仲間の受け持ちではない' : LATE[top.b] ? `つながり${LATE[top.b]}から${BEAST[top.b]}` : top.need > 0 ? `あと${top.need}マス決まると${BEAST[top.b]}` : `${BEAST[top.b]}でもまだ決まらない`;
  }
  const tile = (c, px = 56) => { const k = knows(); return `<img alt="${GLYPH[c.k]}" src="${glyphURL(c, c.k === 'n' ? INK.n : k(c.k) ? INK.read : INK.no, 112)}" width="${px}" height="${px}">`; };
  // 見ている列：広い画面では、石のすぐ右（指した高さ）に出す。せまい画面では、下の道具の間
  let my = 0, aside = null;
  function sideRow() { if (!aside) return; const b = $('.row'), B = v.block; if (!B) return; const [X, Y, Z] = B.st.dim; let r = 0; for (const id of [0, X - 1, X * (Y - 1), X * Y - 1]) for (const z of [0, Z - 1]) r = Math.max(r, v.toUi(B.worldOf(id + X * Y * z)).x); const x = Math.min(r + v.UH * 0.075, v.UW - 16 - 286 - 150); b.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(118, Math.min(v.UH - 260, my / v.Z - 60)))}px)`; }
  function row() {
    const b = $('.row'); if (!v.block) return; const wide = v.W >= 1240 && v.H >= 560; if (wide !== aside) { aside = wide; b.classList.toggle('aside', wide); (wide ? el : $('.slot')).append(b); b.style.transform = ''; } const S = st(); const li = hover?.li ?? get().run?.hint?.i ?? -1;
    b.classList.toggle('off', li < 0); if (!hover) my = v.H * 0.42; sideRow(); if (li < 0) { b.innerHTML = `<p class="none">石の面に合わせると、その面から奥への列がここに出る</p>`; b.dataset.k = ''; return; }
    const l = S.lines[li], c = S.clues[li]; const ids = hover ? (hover.side > 0 ? [...l.cells].reverse() : l.cells) : S.order[li]; const pr = new Map((press?.cells ?? []).map((id) => [id, press.v]));
    b.dataset.k = c ? (c.k === 'n' ? 'n' : knows()(c.k) ? 'read' : 'no') : 'none';
    b.innerHTML = `<span class="face">${c ? tile(c) : ''}</span><span class="cells">${ids.map((id) => { const q = v.block.cells[id]; return `<i class="${q === 2 ? 'b' : q === 1 ? 'j' : 'o'}${pr.has(id) ? ` p${pr.get(id)}` : ''}"></i>`; }).join('')}</span><span class="mean">${!c ? 'この列に字はない' : c.k === 'n' || knows()(c.k) ? mean(c.k, c.d) : '？？？'}</span>${get().run.party.length ? `<span class="aid">${aid(li)}</span>` : ''}`;
  }
  function stele(fresh = {}, same = []) {
    const s = get(), R = s.run; const S = st(); if (!R || !S) return; const box = $('.stele'); const ks = GLYPHS.filter((k) => S.clues.some((c) => c?.k === k)); const un = ks.filter((k) => !s.read[k]).sort((a, b) => (s.seen[b]?.length ?? 0) - (s.seen[a]?.length ?? 0)); const rd = ks.filter((k) => s.read[k]); box.hidden = !ks.length;
    const lens = (k) => { const c = S.clues.find((x) => x?.k === k); return { k, d: c.d === undefined ? undefined : 0 }; };
    const part = (k, i) => { const E = s.seen[k] ?? []; const C = G.choices(s, k); const say3 = open === k && C; const list = E.slice(-(un.length > 1 && !say3 ? 4 : 10)); const no = (s.no?.[k] ?? []).slice(-3); const again = (e) => same.some((x) => x.k === k && x.key.startsWith(`${e.p}:${e.n}:${e.d ?? ''}:`));
      const act = say3 ? `<div class="ask">${C.map((c, i) => `<button data-act="guess:${k}:${i}" aria-label="${i + 1}つ目の並び">${proofHTML(k, c)}</button>`).join('')}</div>` : C ? `<button class="eureka" data-act="read:${k}">読めた！</button>` : `<small class="wait">${E.length ? 'もう少し証拠がいる' : 'この字の列が全部決まると、証拠が残る'}</small>`;
      return i > 2 ? '' : `<div class="rune" data-k="${k}"><div class="head">${`<img alt="${GLYPH[k]}" src="${glyphURL(lens(k).d === undefined ? { k } : { k, d: S.clues.find((x) => x?.k === k).d }, INK.no, 112)}">`}<span>${say3 ? '同じ決まりの列は、どれ？' : 'この字の列は…？'}</span></div><div class="proofs">${list.map((e, j) => proofHTML(k, e, `${j >= list.length - (fresh[k] ?? 0) ? 'new' : ''} ${again(e) ? 'again' : ''} ${e.told ? 'told' : ''}`)).join('') + no.map((e) => proofHTML(k, e, 'ng')).join('') || '<em></em><em></em><em></em>'}</div>${act}</div>`; };
    box.innerHTML = `${un.map(part).join('')}${rd.length ? `<ul class="known">${rd.map((k) => `<li><img alt="${GLYPH[k]}" src="${glyphURL({ k, d: IDEAS[k].num ? S.clues.find((x) => x?.k === k).d : undefined }, INK.read, 112)}"><span>${mean(k)}</span></li>`).join('')}</ul>` : ''}`;
    box.dataset.n = un.length; box.classList.toggle('asking', !!open && !!G.choices(s, open)); box.classList.toggle('full', rd.length > 6 && un.length > 0);
  }
  function crew() {
    const s = get(), R = s.run; const swap = !R.started && G.beastsOf(s).filter((b) => b !== R.name).length > R.party.length;
    $('.crew').innerHTML = R.party.map((id, i) => `<button class="mate" data-act="mate:${i}" data-id="${id}" style="--g:${GLAZE[id]}"><img alt="" src="${faces.url(id)}"><b>${BEAST[id]}${s.done[id]?.gold ? '<i class="star on"></i>' : ''}</b><span>${ROLE[id]}</span><small>${limitHTML(id, s.done[id]?.gold)}</small><u></u><s></s>${swap ? '<em>入れかえ</em>' : ''}</button>`).join('');
    v.block?.setMates(R.party.map((id) => GLAZE[id])); mates(); faces.want(R.party, crewPics); place();
  }
  const crewPics = () => { for (const m of el.querySelectorAll('.mate, .tray button[data-id]')) { const u = faces.url(m.dataset.id); const im = m.querySelector('img'); if (im.src !== u) im.src = u; } };
  // 石が、右の石碑・左の獣・下の道具にかくれないように、目の真ん中をずらす
  function fit() { const low = v.H < 480, tall = v.W < v.H && v.W < 700, z = v.Z; v.setInset(tall ? { t: 196, b: 178 + v.H * 0.3, l: 0, r: 0 } : low ? { t: 40, b: 64, l: 92, r: 236 } : v.W < 1240 ? { t: 66, b: 104, l: 150, r: 256 } : { t: 66 * z, b: 104 * z, l: 0, r: 0 }); }
  function place() { fit(); el.classList.toggle('fly', !v.arrived && v.mode === 'carve'); const flat = v.W < 1000 || v.H < 480 || v.W < v.H; el.classList.toggle('flat', flat); const L = []; el.querySelectorAll('.mate').forEach((m, i) => { if (flat) { m.style.transform = ''; return; } const p = v.seatOf(i); if (!p) return; const q = v.toUi(p); L.push({ m, x: Math.max(96, Math.min(v.UW - 96, q.x)), y: Math.min(v.UH - 190, q.y), h: m.offsetHeight + 4 }); });
    L.sort((a, b) => b.y - a.y); L.forEach((a, i) => { for (const b of L.slice(0, i)) if (Math.abs(a.x - b.x) < 180 && a.y + a.h > b.y) a.y = b.y - a.h; a.m.style.transform = `translate(${Math.round(a.x)}px, ${Math.round(a.y)}px) translate(-50%, 0)`; }); } // 札どうしは重ねない（下の札から順に、上へずらす）
  function tray() {
    const s = get(), R = s.run; const t = $('.tray'); t.hidden = slot < 0; if (slot < 0) return; const have = G.beastsOf(s).filter((b) => b !== R.name); faces.want(have, crewPics);
    t.innerHTML = `<h3>誰を連れていく？</h3><p>打ったマスを通る列が受け持ちで、残りが少なければ、仕上げてくれる</p><button class="shut" data-act="tray:x" aria-label="とじる">×</button><div>${have.map((id) => `<button data-act="take:${id}" data-id="${id}" ${R.party.includes(id) ? 'data-in' : ''} style="--g:${GLAZE[id]}"><img alt="" src="${faces.url(id)}"><b>${BEAST[id]}${s.done[id]?.gold ? '<i class="star on"></i>' : ''}</b><span>${ROLE[id]}</span><small>${limitHTML(id, s.done[id]?.gold)}</small></button>`).join('')}</div>`;
  }
  function modes() { $('.m1').toggleAttribute('data-on', mode === 1); $('.m2').toggleAttribute('data-on', mode === 2); cv.dataset.mode = mode; }
  function all() { tally(); crew(); stele(); say(); row(); modes(); }

  // ---- 手を見せる ----
  function chainShow(n) { const c = $('.chain'); c.innerHTML = `<small>つながり</small><b>${n}</b>`; c.classList.remove('pop', 'off'); void c.offsetWidth; c.classList.add('pop'); c.style.setProperty('--k', Math.min(1, n / 40)); }
  function resolveCell(id, val, color, n = 0) { if (!v.block) return; if (val === 1) v.smash(id, 1); else v.sparkle(id, color); v.block.resolve(id, val); void n; }
  function showHit(last, name) {
    busy = true; let t = 0; const S = st(); const col = GLAZE[name];
    last.ok.forEach((id, i) => { at(t + i * 0.045, () => { resolveCell(id, last.v, col); play(last.v === 1 ? 'crack' : 'polish', i); }); }); t += last.ok.length * 0.045;
    if (last.bad >= 0) { at(t + 0.02, () => { play('wrong'); const T = G.stoneOf(name).T; if (!v.block) return; tell(`そこは${T[last.bad] === 2 ? '獣' : '石'}だった。のみが1本折れて${G.MISS}手分`); v.block.resolve(last.bad, T[last.bad]); v.block.shake(last.bad, 2.2); for (const i of last.ok.slice(-2)) v.block.shake(i, 0.8); shown = null; tally(); $('.blades').classList.remove('hit'); void $('.blades').offsetWidth; $('.blades').classList.add('hit'); el.classList.remove('jolt'); void el.offsetWidth; el.classList.add('jolt'); }); t += 0.4; }
    tail(last, name, t);
  }
  // 仲間のつながりと、手の後始末。始めのうち（仲間が仕上げたマスが 30 まで）は、ゆっくり見せる
  function tail(last, name, t) {
    const s1 = get(), P = s1.run.party; const slow = Object.values(s1.helped ?? {}).reduce((a, b) => a + b, 0) - last.waves.flat().reduce((a, w) => a + w.cells.length, 0) < 30; const got = {}, rows = {}; late = {}; for (const a of last.waves.flat()) { late[a.beast] = (late[a.beast] ?? 0) + a.cells.length; rows[a.beast] = (rows[a.beast] ?? 0) + 1; } mates();
    const col = GLAZE[name]; let ch = last.g ? 0 : last.ok.length; const gap = Math.min(slow ? 0.62 : 0.36, (slow ? 4.4 : 3.0) / Math.max(1, last.waves.length)), FLY = slow ? 0.42 : 0.24; if (last.waves.length) t += 0.12; // 獣がはねて光を飛ばし、FLY 秒後に石へとどく
    for (const w of last.waves) { const start = t, lit = new Map(), mark = new Map(); w.forEach((a, j) => { const tt = start + (j / w.length) * gap * 0.75, k = P.indexOf(a.beast); at(tt, () => { if (!v.block) return; lit.set(a.i, 5 + k); for (const f of a.cells) mark.set(f.id, k); v.block.glow(lit, -1, mark); v.hop(a.beast, 0.9); v.shoot(a.beast, a.cells.map((f) => f.id), GLAZE[a.beast], FLY); const m = el.querySelector(`.mate[data-id="${a.beast}"]`); if (m) { m.classList.remove('go'); void m.offsetWidth; m.classList.add('go'); } }); at(tt + FLY, () => { if (!v.block) return; a.cells.forEach((f, q) => { mark.delete(f.id); resolveCell(f.id, f.v, GLAZE[a.beast], q); }); v.block.glow(lit, -1, mark); got[a.beast] = (got[a.beast] ?? 0) + a.cells.length; late[a.beast] -= a.cells.length; const m = el.querySelector(`.mate[data-id="${a.beast}"]`); if (m) { const p = m.querySelector('s'); p.textContent = `＋${got[a.beast]}`; p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); } mates(); ch += a.cells.length; play('chain', a.chain); chainShow(ch); }); }); t = start + gap; } if (last.waves.length) t += FLY;
    if (last.chain >= 12) { at(t, () => { play('big', Math.floor(last.chain / 8)); $('.chain').classList.add('big'); }); t += 0.3; }
    at(t + 0.05, () => { busy = false; late = {}; if (v.block) v.block.clues(knows()); shown = null; tally(); glow(); row(); if (last.waves.length && !last.clear && !notice && last.bad < 0) { const d = last.debut?.[0]; if (d) tell(`${BEAST[d]}が仕上げた。受け持ちは「${ROLE[d]}」で、${limitText(d, get().done[d]?.gold)}`, 5); else tell(`${Object.entries(rows).map(([b, n]) => `${BEAST[b]} ${n}列`).join('・')}を仕上げた`, 2.6); } if (last.found) { const s = get(); const fresh = {}; for (const k of GLYPHS) fresh[k] = Math.max(0, (s.seen[k]?.length ?? 0) - (seenN[k] ?? 0)); stele(fresh); if (Object.entries(fresh).some(([k, n]) => n && !s.read[k])) { play('proof'); stele(fresh); } } else if (last.same?.length && !last.g) { stele({}, last.same); if (!notice) tell('前と同じ証拠だった', 2); } countSeen(); say(); });
    at(t + 1.1, () => $('.chain').classList.add('off'));
    if (last.clear) { last.rest.forEach((id, i) => at(t + 0.1 + i * 0.03, () => { resolveCell(id, 2, col); play('polish', i); })); at(t + 0.35 + last.rest.length * 0.03, () => finish(name, last)); }
    if (last.shut) at(t + 0.5, () => shut());
  }
  // 字が読めた：その字の列が全部光り、連れてきた仲間が手数なしで動き出す
  function showRead(last, name) {
    busy = true; shown = { miss: get().run.miss }; const S = st(); v.paint(knows()); v.block.clues(knows()); play('read'); const m = new Map(S.lines.filter((l) => S.clues[l.i]?.k === last.g).map((l) => [l.i, 2])); [...m.keys()].forEach((i, q) => at(0.08 + q * 0.05, () => { if (!v.block) return; for (const id of S.lines[i].cells) if (!v.block.cells[id]) v.sparkle(id, '#ffe27a'); })); tell(`「${GLYPH[last.g]}」が読めた：${mean(last.g)}`, 4.5);
    for (const t of [0, 0.3, 0.6]) at(t, () => v.block?.glow(m)); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); tail(last, name, last.waves.length ? 0.75 : 0.9);
  }
  let seenN = {}; const countSeen = () => { const s = get(); seenN = Object.fromEntries(GLYPHS.map((k) => [k, s.seen[k]?.length ?? 0])); };
  function finish(name, last) {
    if (!v.block) return; el.classList.add('done'); hover = null; hintLines = []; v.block.setCut({ k: 0 }); v.go('wake', { len: 1.1 }); v.wake(name); play('wake'); if (last.gold) at(1.6, () => play('gold'));
    at(1.0, () => { const s = get(), R = s.run, d = s.done[name]; const g = G.goldOf(name); const b = $('.ribbon'); b.hidden = false; b.className = 'ribbon ok';
      b.innerHTML = `<div class="who"><b>${BEAST[name]}</b><span>が目を覚ました</span></div><div class="got">${BEASTS[name] ? `<span class="role">次の石から仲間になる：${ROLE[name]}を、${limitText(name, d.gold)}仕上げる</span>` : '<span class="role">これで21匹みんなが起きた</span>'}<span class="cnt"><b>${R.hands}</b>手　つながり<b>${R.best}</b>${R.party.length ? `　仲間が仕上げた<b>${Object.values(R.help ?? {}).reduce((a, b) => a + b, 0)}</b>マス` : ''}</span>${d.gold ? `<span class="au"><i class="star on"></i>金の獣${last.gold && BEASTS[name] ? '：残りが多くても仕上げる' : ''}</span>` : `<span class="au no"><i class="star"></i>${g}手までで金の獣</span>`}</div><div class="btns"><button data-act="again">もう一度彫る</button><button data-act="out" data-main>地図へ</button></div>`; });
  }
  function shut() { play('shut'); el.classList.add('done'); v.block?.setCut({ k: 0 }); const b = $('.ribbon'); b.hidden = false; b.className = 'ribbon ng'; b.innerHTML = `<div class="who"><b>のみが折れた</b><span>石は元に戻る。読めた字と証拠は残る</span></div><div class="btns"><button data-act="out">地図へ</button><button data-act="again" data-main>もう一度彫る</button></div>`; }

  // ---- 手 ----
  function hit(cells, val, axis) {
    flush(); notice = null; ahead = []; const s0 = get(); const R = s0.run; if (!R || R.over || !cells.length) return; shown = { miss: R.miss }; const s = send(['hit', val, cells, axis]); note('盤', `打つ:${val === 1 ? '割る' : '磨く'}:${cells.length}:${axis}`); if (slot >= 0) { slot = -1; tray(); } if (!R.started) crew(); tally(); showHit(s.last, R.name); say();
  }
  function guess(k, i) {
    flush(); ahead = []; const n = get().run.name; const s = send(['guess', k, Number(i)]); if (s.last.k !== 'guess') return; note('盤', `言い当て:${k}:${i}:${s.last.ok ? '○' : '×'}`); open = null;
    if (s.last.ok) { stele(); crew(); showRead(s.last, n); return; }
    play('nope'); stele({ [k]: 1 }); countSeen(); tally(); crew(); tell(`違う並びだった。正しい並びが証拠に加わった。＋${G.NOPE}手`, 4);
  }
  function begin(e) {
    const h = v.block?.pick(v.rayAt(e.clientX, e.clientY)); if (!h) return null; const val = e.button === 2 ? 3 - mode : mode; const a = v.block.cells;
    return { v: val, id: h.id, axis: h.axis, side: h.side, layer: h.layer, c0: h.c, cells: a[h.id] ? [] : [h.id], dir: -1, deep: 0, t: 0, ax: h.axis, pid: e.pointerId, solid: !!a[h.id] };
  }
  const idAt = (c) => c[0] + st().dim[0] * (c[1] + st().dim[1] * c[2]);
  function show() { const b = v.block; if (!b) return; for (let i = 0; i < b.cells.length; i++) if (b.mark?.has(i)) b.press(i, 0); b.mark = new Set(press?.cells ?? []); for (const i of b.mark) b.press(i, press.v === 1 ? 0.75 : 0.35); b.setGhost(press && press.deep ? press.path.slice(0, press.deep) : []); glow(); row(); }
  function swipe(e) {
    const q0 = v.block.pickLayer(v.rayAt(e.clientX, e.clientY), press.axis, press.side, press.layer); if (!q0) return; if (q0.out > 1.1) { if (!press.off) { press.off = true; press.dir = 99; press.deep = 0; press.t = -99; press.cells = []; show(); tell('ここで離すと、打たない', 1.6); } return; } press.off = false; const c = q0.c; const d = c.map((x, i) => x - press.c0[i]); let ax = -1; for (let i = 0; i < 3; i++) if (i !== press.axis && Math.abs(d[i]) > (ax < 0 ? 0 : Math.abs(d[ax]))) ax = i;
    if (ax < 0) { if (press.dir >= 0) { press.dir = -1; press.ax = press.axis; press.cells = v.block.cells[press.id] ? [] : [press.id]; show(); } return; }
    if (press.deep) { press.deep = 0; } press.dir = ax; press.ax = ax; press.t = -99; const L = []; const q = [...press.c0]; const sg = Math.sign(d[ax]);
    for (let k = 0; k <= Math.abs(d[ax]); k++) { q[ax] = press.c0[ax] + sg * k; const id = idAt(q); if (v.block.hidden(id) || v.block.covered(id, press.axis, press.side)) break; if (!v.block.cells[id]) L.push(id); }
    if (L.length !== press.cells.length || L.at(-1) !== press.cells.at(-1)) { if (L.length > press.cells.length) play('tick'); press.cells = L; show(); }
  }
  function deeper(n) { // 長くおす：打った面からおくへ
    const D = st().dim[press.axis]; if (!press.path) { press.path = []; const q = [...press.c0]; for (let k = press.layer; k >= 0 && k < D; k -= press.side) { q[press.axis] = k; press.path.push(idAt(q)); } }
    const to = Math.max(0, Math.min(press.path.length - 1, press.deep + n)); if (to === press.deep) return; press.deep = to; press.cells = press.path.slice(0, to + 1).filter((id) => !v.block.cells[id]); play('tick'); show();
  }
  const cancel = () => { if (!press) return; press = null; show(); };
  function peel(n) {
    const b = v.block; if (!b || el.classList.contains('done')) return; const c = b.cut; let { axis, side, k } = c;
    if (!k) { if (n < 0) return; if (hover) { axis = hover.axis; side = hover.side; } else { const y = v.carve.yaw; const p = v.carve.pitch; if (p > 0.95) { axis = 1; side = 1; } else { const zx = [Math.sin(-y), Math.cos(-y)]; if (Math.abs(zx[0]) > Math.abs(zx[1])) { axis = 0; side = Math.sign(zx[0]); } else { axis = 2; side = Math.sign(zx[1]); } } } }
    const to = Math.max(0, Math.min(b.st.dim[axis] - 1, k + n)); if (to === k && axis === c.axis) return; b.setCut({ axis, side, k: to }); flags.peeled = true; play('peel', to); hover = null; row(); say(); $('.peel').dataset.k = to;
  }
  // ---- 入力 ----
  cv.addEventListener('pointerdown', (e) => {
    if (el.hidden) return; if (slot >= 0) { slot = -1; tray(); return; } if (press) { cancel(); return; } if (busy) flush(); const R = get().run; if (el.classList.contains('done')) { turn = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); return; }
    my = e.clientY; press = e.button === 1 || !R || R.over ? null : begin(e); cv.setPointerCapture(e.pointerId); if (press) { hover = { li: st().at[press.id][press.axis], axis: press.axis, side: press.side, id: press.id }; show(); play('tick'); } else { turn = { x: e.clientX, y: e.clientY, d: 0 }; }
  });
  cv.addEventListener('pointermove', (e) => {
    if (el.hidden) return; if (turn) { const dx = e.clientX - turn.x, dy = e.clientY - turn.y; turn.x = e.clientX; turn.y = e.clientY; turn.d += Math.abs(dx) + Math.abs(dy); v.carve.tYaw += dx * 0.0085; v.carve.tPitch = Math.max(0.02, Math.min(1.25, v.carve.tPitch + dy * 0.006)); if (turn.d > 60 && !flags.turned) { flags.turned = true; say(); } return; }
    if (press) { if (e.pointerId === press.pid) swipe(e); return; } if (e.pointerType === 'touch') return; aim(e);
  });
  function aim(e) { my = e.clientY; if (aside && hover) sideRow(); const h = v.block?.pick(v.rayAt(e.clientX, e.clientY)); const li = h && !get().run?.over ? st().at[h.id][h.axis] : -1; cv.style.cursor = li >= 0 ? 'pointer' : 'grab'; if (li < 0) { if (hover) { hover = null; glow(); row(); } return; } if (hover && hover.li === li && hover.side === h.side) return; hover = { li, axis: h.axis, side: h.side, id: h.id }; glow(); row(); }
  const up = (e) => { if (turn) { turn = null; return; } if (!press || e.pointerId !== press.pid) return; const p = press; press = null; show(); if (e.type === 'pointercancel') return; if (p.cells.length) { if (p.dir >= 0 && p.cells.length > 1) flags.swiped = true; if (p.deep) flags.drilled = true; hit(p.cells, p.v, p.ax); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { if (el.hidden) return; e.preventDefault(); if (turn) return; const n = e.deltaY > 0 ? 1 : -1; if (press) { press.t = -99; if (press.dir < 0) deeper(n); } else { const t = performance.now(); if (t - wheelT < 70) return; wheelT = t; peel(n); aim(e); } }, { passive: false }); let wheelT = 0;
  addEventListener('keydown', (e) => {
    if (!el.hidden && slot >= 0 && e.key === 'Escape' && !document.body.dataset.dialog) { slot = -1; tray(); return; }
    if (el.hidden || document.body.dataset.dialog || slot >= 0 || e.target.closest?.('input')) return; const k = e.key; if (k === 'Escape') { cancel(); if (open) { open = null; stele(); say(); } return; }
    const d = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.3], ArrowDown: [0, -0.3] }[k]; if (d) { e.preventDefault(); v.carve.tYaw += d[0]; v.carve.tPitch = Math.max(0.02, Math.min(1.25, v.carve.tPitch + d[1])); flags.turned = true; say(); return; }
    if (k === 'x' || k === 'X') { mode = 3 - mode; modes(); play('tick'); } else if (k === 'c' || k === 'C') peel(1); else if (k === 'z' || k === 'Z') peel(-1); else if (k === 'h' || k === 'H') $('.hint').click();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const [a, x, y] = b.dataset.act.split(':'); const s = get(); if (slot >= 0 && !['mate', 'tray', 'take'].includes(a)) { slot = -1; tray(); }
    if (a === 'back' || a === 'out') { flush(); play('turn'); leave(); } else if (a === 'again') { flush(); play('tick'); const n = s.run.name; send(['again']); enter(n, { snap: false }); }
    else if (a === 'redo') { flush(); play('tick'); if (!sure) { sure = 2.6; b.classList.add('sure'); return; } sure = 0; const n = s.run.name; send(['again']); enter(n, { snap: false }); }
    else if (a === 'mode1' || a === 'mode2') { mode = Number(a[4]); modes(); play('tick'); } else if (a === 'peel0') peel(1); else if (a === 'peel1') peel(-1);
    else if (a === 'hint') { if (s.run.over || s.run.hint) return; flush(); send(['hint']); note('盤', 'ヒント'); play('tick'); hover = null; tally(); crew(); say(); row(); if (get().run.hint?.i !== undefined) face(get().run.hint.i); }
    else if (a === 'read') { open = x; play('tick'); stele(); say(); } else if (a === 'guess') guess(x, y);
    else if (a === 'mate') { if (s.run.started) return; if (G.beastsOf(s).filter((q) => q !== s.run.name).length <= s.run.party.length) return; slot = slot === Number(x) ? -1 : Number(x); play('tick'); tray(); }
    else if (a === 'tray') { slot = -1; tray(); }
    else if (a === 'take') { const p = [...s.run.party]; const j = p.indexOf(x); if (j >= 0) { if (j !== slot) [p[j], p[slot]] = [p[slot], p[j]]; } else p[slot] = x; send(['party', p]); note('盤', `連れる:${p.join('+')}`); play('polish', 2); v.setParty(p); slot = -1; tray(); crew(); beastHot = null; glow(); }
  });
  const hot = (id) => { if (beastHot === id) return; beastHot = id; glow(); }; el.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; hot(e.target.closest('[data-id]')?.dataset.id ?? null); }); el.addEventListener('pointerleave', () => hot(null)); cv.addEventListener('pointerenter', () => hot(null));
  // 列の字が見える向きに石を回す
  function face(li) { const S = st(), l = S.lines[li]; if (l.axis === 1) { v.carve.tPitch = 1.0; return; } const base = l.axis === 0 ? (S.clues[li].s ? -Math.PI / 2 : Math.PI / 2) : (S.clues[li].s ? 0 : Math.PI); const side = S.clues[li].k === 'ido' ? base : l.axis === 0 ? -Math.PI / 2 : 0; const want = side + 0.45; const y = v.carve.tYaw; v.carve.tYaw = want + Math.round((y - want) / (Math.PI * 2)) * Math.PI * 2; v.carve.tPitch = 0.4; }

  function enter(name, { snap = false } = {}) {
    const s = get(), R = s.run; el.hidden = false; el.classList.remove('done', 'flash', 'jolt'); $('.ribbon').hidden = true; hover = press = turn = null; open = null; late = {}; ahead = []; slot = -1; busy = false; shown = null; Q.length = 0; mode = 1; beastHot = null; notice = null; sure = 0; $('.chain').className = 'chain off';
    const Z0 = snap || R.started ? [] : [...G.stoneOf(name).st.zero].sort((a, b) => b - a); const was = v.mode === 'carve' ? 0.35 : 1.45; const C0 = Uint8Array.from(R.cells); for (const i of Z0) C0[i] = 0;
    v.openStone(name, C0, knows()); fit(); v.go('carve', { snap, len: 1.5 }); v.setParty(R.party); countSeen(); $('.peel').dataset.k = 0; tray(); all(); note('盤', `始める:${name}:${s.seed}:${R.party.join('+')}`);
    if (Z0.length) { busy = true; const g = Math.min(0.05, 1.1 / Z0.length); tell('0 の列は、ひとりでに崩れる', was + 2.4); Z0.forEach((id, i) => at(was + i * g, () => { resolveCell(id, 1); if (i % 2 === 0) play('crack', i % 9); })); at(was + Z0.length * g + 0.05, () => { busy = false; v.block?.clues(knows()); row(); glow(); }); } // 0の列は、台に置いたとたんにくずれる
  }
  return {
    el, enter, all, flush, get busy() { return busy || Q.length > 0; }, get mode() { return mode; },
    exit() { flush(); Q.length = 0; el.hidden = true; press = hover = turn = null; v.closeStone(); v.setParty([]); v.setInset({ t: 0, b: 0, l: 0, r: 0 }); },
    tick(dt) { if (el.hidden) return; const d = dt / 1000; qt += d; while (Q.length && Q[0].t <= qt) Q.shift().f(); if (sure > 0) { sure -= d; if (sure <= 0) { sure = 0; $('.redo').classList.remove('sure'); } } if (notice && notice.until < qt) { notice = null; say(); } if (press && press.dir < 0 && !(get().run?.name === 'piyo' && !get().done.piyo)) { press.t += d; while (press && press.t > 0.62) { press.t -= 0.17; deeper(1); } } place(); },
    hit, guess, peel, setOpen(k) { open = k; stele(); say(); }, setSlot(i) { slot = i; tray(); },
  };
}
