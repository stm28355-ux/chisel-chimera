// 獣の受け持ち。列がさわられた時（その列のマスが割れた・みがかれた時）、受け持ちの列なら、決まった所を自分で仕上げる。
// on(列, 字, x)：受け持ちの列か。max：まだのマスがこの数までの列だけ。gold：金になった時の max（6 から上は全部）
// x：{ chain いまのつながり, by さわったのが石(1)か体(2)か, axis 打った向き, known もう決まったマスの数 }
// 受け持ちは「石の上で見える物」で決める。一度に打った数で決める役（2マス・3マス以上・1マス）は、1マスずつ打つ人の横で36手ずっと動かなかったので、やめた（1.1.0）
const PLAIN = ['n'], FRAME = ['ishi', 'tou', 'ido', 'nawa', 'sakasa'];
export const isPic = (k) => !PLAIN.includes(k) && !FRAME.includes(k);
export const isFrame = (k) => FRAME.includes(k);
export const BEASTS = {
  piyo: { on: () => true, max: 1, gold: 2 },
  kame: { on: (l, c) => c.d === 1 || c.d === 2, max: 4, gold: 5 },
  toguro: { on: (l, c, x) => l.axis === x.axis, max: 4, gold: 5 },
  tsugai: { on: (l) => l.top === 0 || l.top === 1, max: 3, gold: 4 },
  kaba: { on: (l, c) => c.d >= 3, max: 4, gold: 6 },
  rakuda: { on: (l) => l.rim, max: 2, gold: 3 },
  chou: { on: (l) => l.axis === 0, max: 3, gold: 4 },
  ishikui: { on: (l, c) => (c.k === 'n' && c.d <= 1) || c.k === 'ishi', max: 4, gold: 6 },
  kubi: { on: (l) => l.axis === 1, max: 3, gold: 4 },
  zou: { on: (l, c, x) => x.chain >= 6, max: 3, gold: 4 },
  ido: { on: (l) => l.axis === 2, max: 3, gold: 4 },
  futago: { on: (l, c) => isFrame(c.k), max: 3, gold: 4 },
  usagi: { on: (l, c, x) => x.by === 2, max: 3, gold: 4 },
  sasori: { on: (l, c, x) => x.by === 1, max: 2, gold: 3 },
  lion: { on: (l, c) => isPic(c.k), max: 3, gold: 4 },
  koumori: { on: (l) => !l.rim, max: 4, gold: 6 },
  jackal: { on: (l, c, x) => x.known <= 1, max: 4, gold: 6 },
  tako: { on: (l, c, x) => x.chain >= 10, max: 4, gold: 5 },
  mimi: { on: (l) => l.y === 0 || l.y === 1, max: 3, gold: 5 },
  gurifu: { on: () => true, max: 2, gold: 3 },
};
