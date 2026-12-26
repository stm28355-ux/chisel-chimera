// 画面に出す言葉は、ここだけに書く（呼び方をそろえる）。獣＝のこすマス、石＝割るマス。
import { BEASTS } from '../core/beasts.js';
export const GOAL = '大きな立方体に眠る獣20ぴきを彫り起こし、まん中のキメラを起こす';
export const BEAST = {
  piyo: 'ピヨスナ', kame: 'コロガメ', toguro: 'トグロン', tsugai: 'ツガイドリ', kaba: 'ハスカバ', rakuda: 'ラクダン', chou: 'ヒラリア', ishikui: 'バリボリン', kubi: 'ノビリン', zou: 'ドスゾウ',
  ido: 'イドガエル', futago: 'フタゴドラ', usagi: 'ツキウサ', sasori: 'ハリサソ', lion: 'ユウヒジシ', koumori: 'サカサモリ', jackal: 'ホエジャル', tako: 'スナダコ', mimi: 'ミミズナ', gurifu: 'ソラグリフ', kimera: 'キメラ',
};
// 受け持ち（どの列を、ひとりでに仕上げるか）
export const ROLE = {
  piyo: 'どの列でも', kame: '1と2の列', toguro: '打った向きの列', tsugai: '2こ打った時', kaba: '3こ以上打った時', rakuda: '石のかどの列', chou: 'よこ向きの列', ishikui: '0と「石」の字の列', kubi: 'たて向きの列', zou: 'つながり6から',
  ido: 'おく向きの列', futago: '数字つきの字の列', usagi: 'みがいた時', sasori: '割った時', lion: '絵の字の列', koumori: '石の内がわの列', jackal: '手つかずの列', tako: 'つながり10から', mimi: '1こ打った時', gurifu: 'どの列でも',
};
export const limitText = (id, gold) => { const n = gold ? BEASTS[id].gold : BEASTS[id].max; return n >= 6 ? '残りいくつでも' : `残り${n}マスまで`; };
// 字の名前と意味
export const GLYPH = { n: '数字', hebi: 'へび', tsugai: 'さくらんぼ', mon: '門', chou: '蝶', ishi: '石', tou: '塔', ido: '井戸', futago: 'ふたご', mangetsu: '満月', nawa: '縄', sakasa: 'さかさ', mikazuki: '三日月', ashi: '足あと' };
const M = {
  n: (d) => (d ? `獣が ${d}マス` : '獣は いない'),
  hebi: () => '獣が ひとつながり', tsugai: () => '獣が 2・4・6マス', mon: () => '両はしが 獣', chou: () => '左右が 同じならび',
  ishi: (d) => `石が ${d}マス`, tou: (d) => `いちばん長い つながりが ${d}マス`, ido: (d) => (d === 1 ? '手前から 1ばんめが 獣' : `手前から ${d}ばんめで はじめて獣`), futago: () => '同じ向きの ふたごと 同じならび',
  mangetsu: () => '獣が 半分より多い', nawa: (d) => `獣の かたまりが ${d}こ`, sakasa: (d) => `獣が ${d}マス ではない`, mikazuki: () => '獣が 半分より少ない', ashi: () => '獣どうしが となり合わない',
  x_hashi: () => 'どちらかの はしが 獣', x_naka: () => 'まん中が 獣', x_hitotsu: () => '獣が 1マスだけ', x_futatsu: () => '獣が 2マスだけ', x_mittsu: () => '獣が 3マスだけ', x_kisuu: () => '獣が 1・3・5マス', x_hashinashi: () => '両はしが 石', x_zenbu: () => 'ぜんぶ 獣', x_ishi1: () => '石が 1マスだけ',
  x_kazu: (d) => `獣が ${d}マス`, x_oku: (d) => `おくから ${d}ばんめで はじめて獣`, x_bansan: (d) => `手前から ${d}ばんめが 獣`, x_banishi: (d) => `手前から ${d}ばんめが 石`, x_ijou: (d) => `獣が ${d}マスより多い`, x_ika: (d) => `獣が ${d}マスより少ない`, x_hajime: (d) => `手前から ${d}マスは 獣`,
};
// d がない時（字そのものの説明）は、数を「その数」と言う
export const mean = (k, d) => (d === undefined ? M[k]('◯') : M[k](d));
export const SIDE = { asa: '朝の面', hiru: '昼の面', yuu: '夕の面', yoru: '夜の面', shin: 'まん中' };
