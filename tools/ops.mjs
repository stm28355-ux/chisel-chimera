// 画面の採点（手順34、game-ui の U2〜U7）で測る物の一覧。測るのは npm run ui。結果は docs/plan.md の「画面の採点」に書かれる。
// 場所の書き方：CSS のセレクタ、または canvas の中の物は '@名前'（下の spots が返す）。
export const SAMPLE = false;

// よくやる操作（1回通す間に多い順。回数は、まっすぐな人のボット 352 手と、マウスで彫るボットのうちわけから）
export const OPS = [
  { name: '面を押す・長くおす', scene: 'play', times: 240, steps: ['@字の面'], look: ['@列の札'] },
  { name: 'なぞる', scene: 'play', times: 110, steps: [{ from: '@なぞる始め', to: '@なぞる終わり' }], look: ['@列の札'] },
  { name: '石を回す', scene: 'play-mid', times: 160, steps: [{ from: '@空き地', to: '@空き地の右' }], look: ['@石'] },
  { name: 'めくる', scene: 'play-mid', times: 40, steps: ['[data-act="peel0"]'], look: ['@石'] },
  { name: '割るとみがくを切りかえる', scene: 'play-mid', times: 30, steps: ['[data-act="mode2"]'], look: ['[data-act="mode1"]'] },
  { name: '字の意味を言い当てる', scene: 'play-read', times: 16, steps: ['[data-act^="read:"]', '[data-act^="guess:"]'], look: ['.proofs'] },
  { name: '獣を入れかえる', scene: 'play-crew', times: 14, steps: ['[data-act="mate:0"]', '.tray [data-act^="take:"]:not([data-in])'], look: ['.tray [data-act^="take:"]:not([data-in]) span'] },
  { name: '石を選ぶ', scene: 'map-mid', times: 24, steps: ['.pin.open'], look: ['.plate'] },
];

// 自分の状態。何も押さずに見えるはずの物を、全部書く
export const STATE = [
  { name: '打った手数', scene: 'play-mid', at: '.hands' },
  { name: '金になる手数', scene: 'play-mid', at: '.gold' },
  { name: 'のみの残り', scene: 'play-mid', at: '.blades' },
  { name: '連れてきた獣と受け持ち', scene: 'play-mid', at: '.mate' },
  { name: '読めた字の意味', scene: 'play-mid', at: '.known' },
  { name: '字の証拠', scene: 'play-mid', at: '.proofs' },
  { name: '起こした獣の数', scene: 'map-mid', at: '.goal b' },
];

// つまんで運ぶ絵はない（なぞる・回すは、OPS で測る）
export const DRAG = [];

// canvas の中の物の場所。列の札は、面に合わせた時に石のすぐ右へ出る所（画面の px、x・y は真ん中）。ページの中で走る
export const spots = () => { const v = window.__v, b = v.block; if (!b) return {}; const T = v.T; const s = b.root.getWorldScale(new T.Vector3()).x; const at = (x, y, z, n) => { const id = x + b.st.dim[0] * (y + b.st.dim[1] * z); const q = new T.Vector3(...n).transformDirection(b.root.matrixWorld); const p = v.toScreen(b.worldOf(id).addScaledVector(q, 0.5 * s)); const w = Math.abs(v.toScreen(b.worldOf(id).add(new T.Vector3(0, s / 2, 0))).y - v.toScreen(b.worldOf(id).add(new T.Vector3(0, -s / 2, 0))).y); return { x: p.x, y: p.y, w, h: w }; }; const [X, Y, Z] = b.st.dim; const c = v.toScreen(b.root.position.clone().set(0, Y / 2, 0).applyMatrix4(b.root.matrixWorld)); let right = 0; for (let i = 0; i < b.st.size; i++) right = Math.max(right, v.toScreen(b.worldOf(i)).x); const face = at(X - 1, Y - 1, Z - 1, [0, 0, 1]); return { 列の札: { x: right + v.H * 0.075 + 73 * v.Z, y: face.y, w: 146 * v.Z, h: 118 * v.Z }, 字の面: at(X - 1, Y - 1, Z - 1, [0, 0, 1]), なぞる始め: at(0, Y - 1, Z - 1, [0, 0, 1]), なぞる終わり: at(X - 1, Y - 1, Z - 1, [0, 0, 1]), 石: { x: c.x, y: c.y, w: 200, h: 200 }, 空き地: { x: innerWidth * 0.36, y: innerHeight * 0.74 }, 空き地の右: { x: innerWidth * 0.36 + 120, y: innerHeight * 0.74 } }; };
