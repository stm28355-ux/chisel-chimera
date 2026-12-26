// 画面に出す言葉は、ここだけに書く（呼び方をそろえる）。獣＝のこすマス、石＝割るマス、仲間＝連れていく獣。
// 漢字：小学校で習う字と、このゲームでよく出る字（獣・匹・磨く・崩れる）は、漢字で書く（人の感想「漢字が絶妙に足りない」）
import { BEASTS } from '../core/beasts.js';
export const GOAL = '大きな立方体に眠る獣20匹を彫り起こし、真ん中のキメラを起こす';
export const BEAST = {
  piyo: 'ピヨスナ', kame: 'コロガメ', toguro: 'トグロン', tsugai: 'ツガイドリ', kaba: 'ハスカバ', rakuda: 'ラクダン', chou: 'ヒラリア', ishikui: 'バリボリン', kubi: 'ノビリン', zou: 'ドスゾウ',
  ido: 'イドガエル', futago: 'フタゴドラ', usagi: 'ツキウサ', sasori: 'ハリサソ', lion: 'ユウヒジシ', koumori: 'サカサモリ', jackal: 'ホエジャル', tako: 'スナダコ', mimi: 'ミミズナ', gurifu: 'ソラグリフ', kimera: 'キメラ',
};
// 受け持ち（打ったマスを通る列のうち、どの列を仕上げるか）
export const ROLE = {
  piyo: 'どの列でも', kame: '1か2がつく列', toguro: '打った面の字の列', tsugai: '上の2段の列', kaba: '3以上がつく列', rakuda: '石の表面の列', chou: '横向きの列', ishikui: '0・1と「石」の列', kubi: '縦向きの列', zou: 'つながり6から全部',
  ido: '奥向きの列', futago: '数つきの古い字の列', usagi: '磨いたマスの列', sasori: '割ったマスの列', lion: '絵だけの古い字の列', koumori: '石の内側の列', jackal: '手つかずの列', tako: 'つながり10から全部', mimi: '下の2段の列', gurifu: 'どの列でも',
};
export const limitOf = (id, gold) => (gold ? BEASTS[id].gold : BEASTS[id].max);
export const limitText = (id, gold) => { const n = limitOf(id, gold); return n >= 6 ? '残りがいくつでも' : `残り${n}マスまで`; };
// 残りのマスを絵で見せる
export const limitHTML = (id, gold) => { const n = limitOf(id, gold); return n >= 6 ? '残りがいくつでも' : `残り<i class="left">${'<i></i>'.repeat(n)}</i>まで`; };
// 字の名前と意味
export const GLYPH = { n: '数字', hebi: '蛇', tsugai: 'さくらんぼ', mon: '門', chou: '蝶', ishi: '石', tou: '塔', ido: '井戸', futago: '双子', mangetsu: '満月', nawa: '縄', sakasa: '逆さ', mikazuki: '三日月', ashi: '足跡' };
const M = {
  n: (d) => (d ? `獣が${d}マス` : '獣はいない'),
  hebi: () => '獣がひと続き', tsugai: () => '獣が2・4・6マス', mon: () => '両端が獣', chou: () => '左右が同じ並び',
  ishi: (d) => `石が${d}マス`, tou: (d) => `一番長く続く獣が${d}マス`, ido: (d) => (d === 1 ? '手前から1番目が獣' : `手前から${d}番目で初めて獣`), futago: () => '同じ向きの双子と同じ並び',
  mangetsu: () => '獣が半分より多い', nawa: (d) => `獣のかたまりが${d}個`, sakasa: (d) => `獣が${d}マスではない`, mikazuki: () => '獣が半分より少ない', ashi: () => '獣どうしが隣り合わない',
  x_hashi: () => 'どちらかの端が獣', x_naka: () => '真ん中が獣', x_hitotsu: () => '獣が1マスだけ', x_futatsu: () => '獣が2マスだけ', x_mittsu: () => '獣が3マスだけ', x_kisuu: () => '獣が1・3・5マス', x_hashinashi: () => '両端が石', x_zenbu: () => '全部獣', x_ishi1: () => '石が1マスだけ',
  x_kazu: (d) => `獣が${d}マス`, x_oku: (d) => `奥から${d}番目で初めて獣`, x_bansan: (d) => `手前から${d}番目が獣`, x_banishi: (d) => `手前から${d}番目が石`, x_ijou: (d) => `獣が${d}マスより多い`, x_ika: (d) => `獣が${d}マスより少ない`, x_hajime: (d) => `手前から${d}マスは獣`,
};
// d がない時（字そのものの説明）は、数を「その数」と言う
export const mean = (k, d) => (d === undefined ? M[k]('◯') : M[k](d));
export const SIDE = { asa: '朝の面', hiru: '昼の面', yuu: '夕の面', yoru: '夜の面', shin: '真ん中' };
