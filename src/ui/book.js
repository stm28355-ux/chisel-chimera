// 石工の帖（遊び方・古い字・獣）と、設定。1枚の長い巻物に全部ならべる（選んで開く形にしない）。
import * as G from '../core/game.js';
import { GLYPHS } from '../core/clues.js';
import { STONES } from '../core/stones.js';
import { GLAZE } from '../gfx/glaze.js';
import { glyphURL, INK } from '../gfx/glyphs.js';
import { openDialog, closeDialog, setDialogFace } from './dialog.js';
import { HOW } from './glossary-data.js';
import { proofHTML } from './carve.js';
import { BEAST, GLYPH, ROLE, limitText, mean } from './words.js';
import { exportPlaylog } from './playlog.js';
import { play } from './audio.js';
import { VERSION } from '../version.js';

setDialogFace(({ title }) => `<header><h2>${title}</h2><button class="shut" data-act="close" aria-label="とじる">×</button></header><div class="roll" data-dlg="body"></div><footer data-dlg="foot"></footer>`);
const NUMS = ['ishi', 'tou', 'ido', 'nawa', 'sakasa'];
export function openBook(s, faces, at = 'how') {
  const b = openDialog({ title: '石工の帖', kind: 'book', body: (el) => {
    el.innerHTML = `<nav>${[['how', '遊び方'], ['glyph', '古い字'], ['beast', '獣']].map(([k, n]) => `<button data-act="to:${k}">${n}</button>`).join('')}</nav>
    <section id="b-how"><h3>遊び方</h3><div class="how">${HOW.map((h) => `<figure>${h.fig()}<figcaption><b>${h.name}</b>${h.text.map((t) => `<span>${t}</span>`).join('')}</figcaption></figure>`).join('')}</div></section>
    <section id="b-glyph"><h3>古い字</h3><div class="dic">${GLYPHS.map((k) => { const E = s.seen[k] ?? []; const r = s.read[k]; const met = r || E.length || Object.keys(s.done).some((n) => Object.values(STONES[n].clues).some((c) => c.k === k)); return `<div class="${r ? 'has' : ''}">${met ? `<img alt="${GLYPH[k]}" src="${glyphURL({ k, d: NUMS.includes(k) ? 2 : undefined }, r ? INK.read : INK.no, 112)}">` : '<i class="q">？</i>'}<b>${r ? mean(k) : met ? 'まだ 読めない' : '出会っていない'}</b><p>${E.slice(0, 3).map((e) => proofHTML(k, e)).join('')}</p></div>`; }).join('')}</div></section>
    <section id="b-beast"><h3>獣</h3><div class="zoo">${G.ORDER.map((n) => { const d = s.done[n]; return d ? `<div class="has" style="--g:${GLAZE[n]}" data-id="${n}"><img alt="" src="${faces.url(n)}"><b>${BEAST[n]}${d.gold ? '<i class="star on"></i>' : ''}</b><span>${ROLE[n] ?? 'すべての獣の王'}</span><small>${n === G.CORE ? '' : `${limitText(n, d.gold)}<br>`}最少 ${d.hands}手</small></div>` : `<div><i class="q">？</i><b>眠っている</b></div>`; }).join('')}</div></section>`;
    faces.want(Object.keys(s.done), () => { for (const d of el.querySelectorAll('.zoo [data-id]')) d.querySelector('img').src = faces.url(d.dataset.id); });
    el.addEventListener('click', (e) => { const x = e.target.closest('[data-act^="to:"]'); if (!x) return; play('tick'); el.querySelector(`#b-${x.dataset.act.slice(3)}`).scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    if (at !== 'how') requestAnimationFrame(() => el.querySelector(`#b-${at}`)?.scrollIntoView({ block: 'start' }));
  } }); return b;
}
export function openSettings({ set, get, wipe, records }) {
  const o = get(); let sure = 0;
  openDialog({ title: '設定', kind: 'settings', body: (el) => {
    el.innerHTML = `<label>石と獣の音<input type="range" min="0" max="1" step="0.05" value="${o.volume}" data-k="volume"></label><label>音楽<input type="range" min="0" max="1" step="0.05" value="${o.bgm}" data-k="bgm"></label><label class="ck"><input type="checkbox" data-k="mute" ${o.mute ? 'checked' : ''}>音を消す</label>
    <dl>${records.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
    <p class="btns"><button data-act="log">操作の記録を書き出す</button><button data-act="wipe">はじめから</button></p><small>v${VERSION}</small>`;
    el.addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; set({ [k]: k === 'mute' ? e.target.checked : Number(e.target.value) }); if (k === 'volume') play('chain', 5); });
    el.addEventListener('click', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'log') exportPlaylog(); if (a === 'wipe') { if (!sure) { sure = 1; e.target.closest('button').textContent = 'もう一度おすと 全部消える'; } else { closeDialog('wipe'); wipe(); } } });
  } });
}
