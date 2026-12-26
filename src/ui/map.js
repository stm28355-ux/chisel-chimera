// 地図：大きな立方体そのもの。穴の石を直に押す。下の展開図で面をめくる。
import * as G from '../core/game.js';
import { STONES } from '../core/stones.js';
import { glyphURL, INK } from '../gfx/glyphs.js';
import { BEAST, GLYPH, GOAL, ROLE, SIDE } from './words.js';
import { play } from './audio.js';

const SIDES = G.SIDES, CORE = G.CORE, LEAN = 0.36;
const near = (yaw, k) => { const w = k * Math.PI / 2 + LEAN; return w + Math.round((yaw - w) / (Math.PI * 2)) * Math.PI * 2; };
export function makeMap({ v, root, get, pickStone, music }) {
  const el = document.createElement('section'); el.id = 'map'; el.hidden = true; root.append(el);
  el.innerHTML = `<div class="goal"><p>${GOAL}</p><b></b></div><div class="pins"></div><button class="side prev" data-act="prev" aria-label="となりの面"></button><button class="side next" data-act="next" aria-label="となりの面"></button><div class="plate"></div><nav class="net" aria-label="展開図"></nav><div class="finale" hidden></div>`;
  const $ = (q) => el.querySelector(q); const cv = v.R.domElement; let side = 0, drag = null, over = null; let soon = new Set(); // soon：これから壁が落ちる石（まだ押せない）
  const list = (s) => G.ORDER.map((name) => ({ name, open: G.isOpen(s, name) || !!s.done[name], done: !!s.done[name] }));
  const sideOpen = (s, k) => k === 4 || G.isOpen(s, SIDES[k].stones[0]);
  function net() { // 立方体の展開図：4つの面と、上（まん中）
    const s = get(); const sq = (k, stones) => `<button class="sq s${k}" data-act="side:${k}" ${k === side ? 'data-on' : ''} aria-label="${k === 4 ? SIDE.shin : SIDES[k].name}">${stones.map((n) => `<i class="${s.done[n] ? (s.done[n].gold ? 'g' : 'd') : G.isOpen(s, n) ? 'o' : ''}"></i>`).join('')}</button>`;
    $('.net').innerHTML = sq(4, [CORE]) + SIDES.map((x, k) => sq(k, x.stones)).join('');
  }
  function pins() {
    const s = get(); const names = side === 4 ? [CORE] : SIDES[side].stones; const nx = G.nextTask(s);
    $('.pins').innerHTML = names.map((n) => { const d = s.done[n], o = (G.isOpen(s, n) || d) && !soon.has(n); const g = G.INTRO[n]; return `<button class="pin ${d ? 'done' : o ? 'open' : 'lock'}" data-act="stone:${n}" ${o ? '' : 'disabled'} aria-label="${d ? BEAST[n] : 'まだ眠っている石'}">${d ? `<span class="tag">${d.gold ? '<i class="star on"></i>' : ''}<b>${BEAST[n]}</b></span>` : o ? `<span class="tag new">${g && !s.read[g] ? `<img alt="${GLYPH[g]}" src="${glyphURL(pic(g), INK.no, 96)}">` : ''}<b>${s.kept?.[n] ? 'つづき' : '彫る'}</b></span>` : ''}</button>`; }).join(''); void nx; plate();
  }
  const pic = (g) => ({ k: g, d: ['ishi', 'tou', 'ido', 'nawa', 'sakasa'].includes(g) ? 2 : undefined });
  function plate(n = over) {
    const s = get(); const p = $('.plate'); const nm = side === 4 ? SIDE.shin : SIDES[side].name;
    if (!n) { const need = side === 4 ? (G.isOpen(s, CORE) ? '' : '4つの面の 大石を ぜんぶ起こすと 彫れる') : !sideOpen(s, side) ? '前の面の 大石を起こすと、壁がくずれる' : side > 0 && !G.isOpen(s, SIDES[side].stones[4]) ? 'まわりの4つを起こすと、まん中の大石が出る' : ''; p.innerHTML = `<b>${nm}</b><span>${need || (G.ended(s) ? '金の獣を あつめる' : G.nextTask(s).text)}</span>`; return; }
    const d = s.done[n]; const dim = STONES[n].dim.join('×'); const o = G.isOpen(s, n); const g = G.INTRO[n];
    p.innerHTML = d ? `<b>${BEAST[n]}</b><span>${ROLE[n] ?? 'すべての獣の王'}　最少 ${d.hands}手${d.gold ? '' : `　金は ${G.goldOf(n)}手まで`}</span>` : o ? `<b>${dim}の石</b><span>${g && !s.read[g] ? '新しい字が 彫ってある　' : ''}${s.kept?.[n] ? `彫りかけ ${s.kept[n].hands}手　` : ''}金は ${G.goldOf(n)}手まで</span>` : `<b>${dim}の石</b><span>まだ 壁の中</span>`;
  }
  function setSide(k, snap = false) { side = k; v.map.tPitch = k === 4 ? 0.72 : 0.17; if (k < 4) v.map.tYaw = near(v.map.tYaw, k); v.map.tZoom = G.ended(get()) ? 1.16 : 1; v.map.tLift = G.ended(get()) ? 3.2 : 0; if (k === 4 && G.ended(get())) v.map.tPitch = 0.34; if (snap) { v.map.yaw = v.map.tYaw; v.map.pitch = v.map.tPitch; v.map.zoom = v.map.tZoom; v.map.lift = v.map.tLift; } v.env.set(k === 4 ? 'shin' : SIDES[k].id, snap); music.set(k === 4 ? 'shin' : SIDES[k].id); over = null; net(); pins(); }
  function corners(n) { const sl = v.world.slot(n); const { T } = v; const c = Math.cos(sl.yaw), z = Math.sin(sl.yaw); const h = sl.size / 2; const P = []; if (n === CORE) { for (const a of [-h, h]) for (const b of [-h, h]) for (const y of [0, sl.size]) P.push(v.toUi(new T.Vector3(sl.p.x + a * c + b * z, sl.p.y + y, sl.p.z - a * z + b * c))); } else for (const a of [-h, h]) for (const y of [0, sl.size]) P.push(v.toUi(new T.Vector3(sl.p.x + a * c + z * 1.8, sl.p.y + y, sl.p.z - a * z + c * 1.8))); const xs = P.map((p) => p.x), ys = P.map((p) => p.y); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  function place() { const ps = el.querySelectorAll('.pin'); const still = Math.abs(v.map.yaw - v.map.tYaw) < 0.12 && Math.abs(v.map.pitch - v.map.tPitch) < 0.1 && v.arrived && !drag; $('.pins').classList.toggle('move', !still); if (!still) return; const names = side === 4 ? [CORE] : SIDES[side].stones; ps.forEach((p, i) => { const [a, b, c, d] = corners(names[i]).map(Math.round); const k = `${a},${b},${c},${d}`; if (p.dataset.k === k) return; p.dataset.k = k; p.style.cssText = `left:${a}px;top:${b}px;width:${c - a}px;height:${d - b}px`; }); }
  cv.addEventListener('pointerdown', (e) => { if (el.hidden) return; drag = { x: e.clientX, d: 0 }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (el.hidden || !drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; drag.d += Math.abs(dx); v.map.tYaw -= dx * 0.006; });
  const up = () => { if (el.hidden || !drag) return; const d = drag; drag = null; if (d.d < 8) return; const k = ((Math.round((v.map.tYaw - LEAN) / (Math.PI / 2)) % 4) + 4) % 4; play('turn'); setSide(k); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const go = (n) => { const k = side === 4 ? (n > 0 ? 0 : 3) : ((side + n) % 4 + 4) % 4; play('turn'); setSide(k); };
  addEventListener('keydown', (e) => { if (el.hidden || document.body.dataset.dialog) return; if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowUp') setSide(4); else if (e.key === 'ArrowDown' && side === 4) setSide(0); else if (/^[1-5]$/.test(e.key)) el.querySelectorAll('.pin')[Number(e.key) - 1]?.click(); else return; e.preventDefault(); });
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; const [a, x] = b.dataset.act.split(':'); if (a === 'prev') go(-1); else if (a === 'next') go(1); else if (a === 'side') { play('turn'); setSide(Number(x)); } else if (a === 'stone') { play('tick'); pickStone(x); } });
  el.addEventListener('pointerover', (e) => { const n = e.target.closest('.pin')?.dataset.act?.slice(6) ?? null; if (n !== over) { over = n; plate(); } });
  return {
    el, setSide, get side() { return side; }, exit() { el.hidden = true; },
    // from：いま彫り終えた石（なければ null）
    enter({ snap = false, from = null, first = false, to = null } = {}) {
      const s = get(); el.hidden = false; v.setInset({ t: v.H < 480 ? 30 : 52 * v.Z, b: v.H < 480 ? 46 : 96 * v.Z, l: 0, r: 0 }); const L = list(s); const n = G.beastsOf(s).length; const au = Object.values(s.done).filter((d) => d.gold).length; $('.goal p').textContent = G.ended(s) ? (au < 21 ? 'キメラは起きた。のこりの獣も、少ない手で彫って 金にする' : 'ぜんぶの獣が 金になった') : GOAL; $('.goal b').innerHTML = G.ended(s) ? `<i class="star on"></i>${au} / 21` : `${n} / 20`; $('.finale').hidden = true; el.classList.remove('fin');
      let k = from ? (from === CORE ? 4 : G.sideOf?.(from) ?? SIDES.findIndex((x) => x.stones.includes(from))) : to ?? Math.max(0, SIDES.findIndex((x) => x.stones.some((m) => G.isOpen(s, m) && !s.done[m]))); if (!from && to === null && G.isOpen(s, CORE) && !G.ended(s)) k = 4;
      const old = { ...s, done: Object.fromEntries(Object.entries(s.done).filter(([n]) => n !== from)) }; soon = new Set(first && from ? L.filter((q) => q.open && !q.done && !G.isOpen(old, q.name)).map((q) => q.name) : []); const near1 = (q) => (k === 4 ? q.name === CORE : SIDES[k].stones.includes(q.name)) ? 0 : 1; v.showMap(L.map((q) => ({ ...q, open: q.open && (!soon.has(q.name) || q.name === CORE) })).sort((a, b) => near1(a) - near1(b))); setSide(k, snap); // 見ている面の獣から先に作る
      v.go('map', { snap, len: 1.7 });
      if (first && from) { v.later(1.8, () => { v.hopHome(from); play('polish', 4); });
        const big = SIDES.findIndex((x) => x.stones[4] === from); const nk = big >= 0 && big < 3 ? big + 1 : big === 3 || G.isOpen(s, CORE) && from !== CORE && !G.ended(s) ? 4 : k;
        const newOnes = soon.size > 0; v.later(2.2, () => { if (el.hidden) { soon = new Set(); return; } if (nk !== k) setSide(nk); v.later(nk !== k ? 1.1 : 0, () => { v.showMap(L.filter((q) => soon.has(q.name)), true); soon = new Set(); if (newOnes) play('rumble'); pins(); }); });
        if (from === CORE) finale(); }
    },
    finale, refresh() { net(); pins(); },
    tick(dt) { if (el.hidden) return; place(); if (!$('.finale').hidden && !drag) v.map.tYaw += dt * 0.00012; if (G.ended(get())) { party -= dt / 1000; if (party < 0) { party = 0.5; const q = G.ORDER[Math.floor(Math.random() * 21)]; v.hopHome(q, 0.8 + Math.random()); } } },
  };
  function finale() { const s = get(); const f = $('.finale'); const g = Object.values(s.done).filter((d) => d.gold).length; const h = Object.values(s.done).reduce((a, d) => a + d.hands, 0); play('end'); el.classList.add('fin'); f.hidden = false; f.innerHTML = `<div><h2>キメラが 目をさました</h2><p>20ぴきの獣と いっしょに、砂の国が 朝になる</p></div><ul><li><b>${h}</b>手で 21の石</li><li>つながり 最大 <b>${s.max}</b></li><li><i class="star on"></i><b>${g}</b> / 21</li></ul><button data-act="fin">砂の国を ながめる</button>`; f.querySelector('button').onclick = () => { f.hidden = true; el.classList.remove('fin'); play('tick'); }; }
}
let party = 1;
