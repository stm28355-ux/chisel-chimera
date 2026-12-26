// 遊び方の中身（図が先、文は3行まで）。図は本物の字の絵とマスで作る。
import { HINT, LIVES } from '../core/game.js';
import { GOAL } from './words.js';
const C = { o: '#f2b47c', b: '#1fb5ad', j: 'none', d: '#5a2a14' };
const cell = (x, y, k, t = '', s = 26) => `<g transform="translate(${x} ${y})"><rect width="${s}" height="${s}" rx="3" fill="${C[k]}" stroke="${k === 'j' ? '#b98052' : '#7a3517'}" stroke-width="${k === 'j' ? 1.5 : 2}" ${k === 'j' ? 'stroke-dasharray="3 3"' : ''}/>${t !== '' ? `<text x="${s / 2}" y="${s * 0.76}" text-anchor="middle" font-size="${s * 0.72}" font-weight="900" fill="${k === 'b' ? '#fff' : C.d}">${t}</text>` : ''}</g>`;
const svg = (body, w = 200, h = 110) => `<svg viewBox="0 0 ${w} ${h}" role="img">${body}</svg>`;
const line = (y, ks, t) => `<text x="14" y="${y + 20}" font-size="20" font-weight="900" fill="${C.d}">${t}</text>${[...ks].map((k, i) => cell(40 + i * 29, y, k)).join('')}`;
const mouse = (x, l, r, w) => `<g transform="translate(${x} 18)"><rect width="46" height="70" rx="22" fill="#fff3da" stroke="#5a2a14" stroke-width="3"/><path d="M23 0v28M0 28h46" stroke="#5a2a14" stroke-width="3" fill="none"/>${l ? '<path d="M3 26V22A20 20 0 0 1 21 2v24z" fill="#d8371f"/>' : ''}${r ? '<path d="M43 26V22A20 20 0 0 0 25 2v24z" fill="#1fb5ad"/>' : ''}${w ? '<rect x="18" y="10" width="10" height="20" rx="5" fill="#f2b02e" stroke="#5a2a14" stroke-width="2"/>' : ''}</g>`;
export const HOW = [
  { id: 'cycle', name: '目当て', fig: () => svg([0, 1, 2].map((y) => [0, 1, 2].map((x) => cell(18 + x * 28, 12 + y * 28, (y === 1 && x === 1) || y === 2 && x !== 1 || y === 1 ? 'b' : 'o')).join('')).join('') + '<path d="M112 54h30m-10-10 11 10-11 10" fill="none" stroke="#5a2a14" stroke-width="4"/><circle cx="172" cy="54" r="20" fill="#1fb5ad"/><circle cx="165" cy="50" r="4" fill="#1b1420"/><circle cx="179" cy="50" r="4" fill="#1b1420"/>'), text: [GOAL] },
  { id: 'number', name: '面の数字', fig: () => svg(line(8, 'jbbj', 2) + line(42, 'jjjj', 0) + line(76, 'bbbb', 4)), text: ['その面から おくへの列に、獣が何マスいるか', 'ならび方は 書いていない'] },
  { id: 'hit', name: '割る・みがく', fig: () => svg(mouse(24, 1, 0) + mouse(112, 0, 1)), text: ['左で 石を割る。右で 獣をみがく', `まちがえると のみが1本おれる。${LIVES}本おれると 石がとじる`] },
  { id: 'stroke', name: '一手', fig: () => svg(line(14, 'ooooo', 0).replace(/#f2b47c/g, '#d9a27c') + '<path d="M50 27h122m-12-10 13 10-13 10" fill="none" stroke="#d8371f" stroke-width="5"/>' + line(64, 'jjjjj', 0)), text: ['なぞると、ならんだマスを 一手で打てる', '長くおすと、おくのマスまで 一手でとどく'] },
  { id: 'view', name: '回す・めくる', fig: () => svg(mouse(24, 0, 0, 1) + '<path d="M96 54a36 22 0 1 1 20 20m-4-14 2 15 15-3" fill="none" stroke="#5a2a14" stroke-width="4"/>'), text: ['石の外を引っぱると 回る', 'ホイールで 1枚ずつめくって 中を見る'] },
  { id: 'glyph', name: '古い字', fig: () => svg('<text x="14" y="60" font-size="44" font-weight="900" fill="#d8371f">？</text>' + [0, 1, 2].map((r) => [0, 1, 2, 3].map((i) => cell(74 + i * 27, 8 + r * 32, [[1, 1, 0, 0], [0, 1, 1, 1], [0, 0, 1, 0]][r][i] ? 'b' : 'j', '', 24)).join('')).join('')), text: ['朱い字は 意味が分からない。その列がぜんぶ決まると 証拠になる', '証拠と同じ決まりの並びを 当てたら、字が読める'] },
  { id: 'beast', name: '連れてきた獣', fig: () => svg('<circle cx="40" cy="54" r="26" fill="#ffc933"/><circle cx="32" cy="50" r="4" fill="#1b1420"/><circle cx="48" cy="50" r="4" fill="#1b1420"/><path d="M36 58h8l-4 6z" fill="#f07f2e"/>' + '<path d="M74 54h22m-9-8 10 8-10 8" fill="none" stroke="#5a2a14" stroke-width="4"/>' + ['o', 'b', 'b'].map((k, i) => cell(106 + i * 29, 40, k)).join('')), text: ['受け持ちの列が あと少しになると、ひとりでに仕上げる', '仕上がった列が となりの列を動かし、つながっていく', '読めない字の列は 動かせない'] },
  { id: 'gold', name: '金の獣', fig: () => svg('<path d="m100 14 12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3z" fill="#f2b02e" stroke="#7a3517" stroke-width="3"/>'), text: ['少ない手で彫ると 金になり、受け持ちが広がる', `ヒントは ＋${HINT}手`] },
];
export const GLOSSARY = [{ cat: '遊び方', items: HOW }];
