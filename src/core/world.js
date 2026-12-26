// 大きな立方体の中身：4つの面（朝・昼・夕・夜）に石が5つずつ、まん中にキメラ。
// intro：その石で初めて出る古い字。big：面のまとめの石（前の4つが済むと開く）
export const SIDES = [
  { id: 'asa', name: '朝の面', stones: ['piyo', 'kame', 'toguro', 'tsugai', 'kaba'] },
  { id: 'hiru', name: '昼の面', stones: ['rakuda', 'chou', 'ishikui', 'kubi', 'zou'] },
  { id: 'yuu', name: '夕の面', stones: ['ido', 'futago', 'usagi', 'sasori', 'lion'] },
  { id: 'yoru', name: '夜の面', stones: ['koumori', 'jackal', 'tako', 'mimi', 'gurifu'] },
];
export const CORE = 'kimera';
export const INTRO = {
  toguro: 'hebi', tsugai: 'tsugai',
  rakuda: 'mon', chou: 'chou', ishikui: 'ishi', kubi: 'tou',
  ido: 'ido', futago: 'futago', usagi: 'mangetsu', sasori: 'nawa',
  koumori: 'sakasa', jackal: 'mikazuki', tako: 'ashi',
};
export const ORDER = [...SIDES.flatMap((s) => s.stones), CORE];
export const sideOf = (id) => SIDES.findIndex((s) => s.stones.includes(id));
// その石に入るまでに、かならず会っている字（同じ面の4つは好きな順なので、前の面までと自分の字だけ）
export function glyphsBefore(id) {
  if (id === CORE) return Object.values(INTRO);
  const k = sideOf(id), S = SIDES[k]; const big = S.stones[4] === id;
  const r = SIDES.slice(0, k).flatMap((x) => x.stones).filter((x) => INTRO[x]).map((x) => INTRO[x]);
  if (big) r.push(...S.stones.filter((x) => INTRO[x]).map((x) => INTRO[x]));
  if (k === 0 && id !== 'kaba') return []; // 始めの面は順番に進む
  return r;
}
export function beastsBefore(id) {
  if (id === CORE) return SIDES.flatMap((s) => s.stones);
  const k = sideOf(id), S = SIDES[k]; const at = S.stones.indexOf(id);
  const r = SIDES.slice(0, k).flatMap((x) => x.stones);
  if (k === 0) return S.stones.slice(0, at);
  if (at === 4) r.push(...S.stones.slice(0, 4));
  return r;
}
export const SLOTS = (id) => (id === CORE ? 4 : [1, 2, 3, 3][sideOf(id)]);
