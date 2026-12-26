# ほりだしキメラ Chisel Chimera

大きな立方体に眠る獣20ぴきを彫り起こす、立体の推理パズルです。
ふつうの数字の間に、意味の分からない「古い字」が混ざっています。彫れた列を証拠に、字の意味を見抜きます。
読めた字と、彫り出した獣が、次の石を彫る手つだいをします。マウスだけで遊べます（1366×657 から。スマホの大きさでも動きます）。

- 遊ぶ：https://stm28355-ux.github.io/chisel-chimera/
- 遊び方：ゲームの中の「遊び方」

## 中身

- 石 21（朝・昼・夕・夜の面に5つずつ、まん中に1つ）：`src/core/stones.js`（`tools/gen.mjs` で作る）
- 古い字 13：`src/core/clues.js`（決まり）・`src/core/ideas.js`（外れの考え。言い当ての並び4つは、これで選ぶ）・`src/gfx/glyphs.js`（形）
- 獣 21：`src/core/beasts.js`（受け持ち）・`src/gfx/build.js`（形）・`src/gfx/glaze.js`（色）
- 進み方・手数・保存：`src/core/game.js`。金になる手数：`src/core/par.js`（`tools/par.mjs` で測る）
- 画面：`src/ui/`（彫る `carve.js`・地図 `map.js`・帖 `book.js`）、立体の絵：`src/gfx/`
- 立体の絵は three.js 0.188（同梱、MIT ライセンス）

## 道具

| 道具 | すること |
|---|---|
| `npm test` | 心臓部・書き方・見せる物の総点検・用語集・画面の顔と目当て（0.2.0 から）・画面の採点（0.2.0 から数、1.0.0 から全部）のテスト |
| `npm run serve` | 確かめ用のサーバー（http://localhost:5300/、`?test=場面名` で場面から始める） |
| `npm run bot` | 通しのボット（遊びの区切りごとの手数。`--mono` で単調さの記録） |
| `node tools/shots.mjs <フォルダ>` | 全部の場面を4つの大きさで撮り、はみ出しを測る |
| `npm run ui` | よくやる操作（`tools/ops.mjs`）の手数・近さ・ずれ・つまんだ時のとびを測り、`docs/plan.md` の「画面の採点」に書く |
| `node tools/snap.mjs <出力> "場面@@押す式"` | 1枚・何枚かだけ、押してから撮る |
| `npm run gains` | 書いてある得（`src/core/gains.js`）を「有り ÷ 無し」で測り、`docs/plan.md` に書く |
| `node tools/replay.mjs <記録.json>` | 遊んだ人の回を、種と手から組み立て直して読む |
| `node tools/monkey.mjs [秒] [種] [場面]` | でたらめに押して、エラーや止まる所を探す |
| `node tools/par.mjs`・`node tools/gen.mjs` | 金になる手数を測り直す・石を作り直す |
| `npm run check` | 本物のブラウザで押して通す（窓を閉じる道・保存・エラー） |

遊んだ人の操作の記録は、ゲームの設定の「操作の記録を書き出す」で出る（押した物・キー・画面と窓の移り・時刻と、遊んだ回の種と手だけ）。

## 版

- 1.0.0 2回の確かめを受けて、石の字・言い当て・手数の数え方・画面を直した
- 0.2.0 全部の石・獣・字を入れて、終わりまで遊べる形
- 0.1.0 土台から始めた
