// 本物のマウスで彫る手（確かめ用）。心臓部がえらんだ一手を、石を回し・めくり・なぞり・長おしして打つ。
import { sleep } from './cdp.mjs';

// ページの中で走る：その一手を、どこからどうなぞれば打てるか。{ turn, peel, from:{x,y}, to:{x,y}, wheel, cells }
const FIND = `window.__find = (h) => { const v = window.__v, b = v.block, G = window.__G; const T = v.T; const st = b.st, dim = st.dim; const cells = h.cells; const nx = dim[0], ny = dim[1];
  const cw = document.getElementById('gl').getBoundingClientRect(); const top = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.tagName === 'CANVAS'; };
  const face = (id, axis, side) => { const p = b.worldOf(id); const n = new T.Vector3(axis === 0 ? side : 0, axis === 1 ? side : 0, axis === 2 ? side : 0); const s = b.root.getWorldScale(new T.Vector3()).x; n.transformDirection(b.root.matrixWorld); return p.addScaledVector(n, 0.5 * s); };
  const seen = (id, axis, side) => { const q = v.toScreen(face(id, axis, side)); if (q.x < 4 || q.y < 4 || q.x > cw.width - 4 || q.y > cw.height - 4 || !top(q.x, q.y)) return null; const p = b.pick(v.rayAt(q.x, q.y)); return p && p.id === id && p.axis === axis && p.side === side ? q : null; };
  let part = null; const L = st.lines[st.at[cells[0]][h.axis]].cells; // その列を、外から長おしでつらぬく（決まったマスは通りぬける）
  const drill = (side) => { const o = side > 0 ? [...L].reverse() : L; const k = o.findIndex((id) => b.cells[id] !== 1 && !b.hidden(id)); if (k < 0) return null; const e = Math.max(...cells.map((id) => o.indexOf(id))); if (e < k) return null; for (let i = k; i <= e; i++) if (!cells.includes(o[i]) && !b.cells[o[i]]) return null; if (cells.some((id) => o.indexOf(id) < k)) return null; const p = seen(o[k], h.axis, side); return p && (e === k ? { from: p, kind: '押す' } : { from: p, wheel: e - k, kind: '長おし' }); };
  for (let a = 0; a < 3; a++) for (const side of [1, -1]) { if (cells.length > 1 && a !== h.axis) { const p = seen(cells[0], a, side), q = seen(cells.at(-1), a, side); if (p && q) return { from: p, to: q, kind: 'なぞる' }; }
    if (a === h.axis) { const d = drill(side); if (d) return d; }
    if (cells.length === 1) { const o = [cells[0], cells.at(-1)]; for (const s0 of o) { const p = seen(s0, a, side); if (p && cells.length === 1) return { from: p, kind: '押す' }; } }
    for (const id of cells) { const p = seen(id, a, side); if (p) part ??= { from: p, kind: '1つだけ', one: id }; } }
  return part; }; 1`;

export function makeHand(p, { log = {} } = {}) {
  const mouse = (type, x, y, o = {}) => p.send('Input.dispatchMouseEvent', { type, x, y, button: 'none', buttons: 0, ...o });
  const count = (k) => { log[k] = (log[k] ?? 0) + 1; }; let ready = false;
  // 画面が落ち着くまで（演出を終わらせて、石の向きがぴたりと止まるまで）
  const settle = async () => { await p.evaluate(`(async () => { const v = window.__v; for (let i = 0; i < 400; i++) { if (!window.__carve.busy && v.block && v.arrived && Math.abs(v.carve.yaw - v.carve.tYaw) < 0.004 && Math.abs(v.carve.pitch - v.carve.tPitch) < 0.004) return true; if (!v.block) return false; await new Promise((r) => setTimeout(r, 12)); } return null; })()`); };
  // 石の外を引っぱって回す（dx・dy は px）
  const turn = async (dx, dy) => { const s = await p.evaluate(`(() => { const v = window.__v; const W = innerWidth, H = innerHeight; for (const [a, b] of [[0.62, 0.8], [0.4, 0.82], [0.33, 0.8], [0.7, 0.75], [0.3, 0.5], [0.7, 0.5], [0.5, 0.2]]) { const x = W * a, y = H * b; if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && !v.block.pick(v.rayAt(x, y))) return { x, y }; } return null; })()`); if (!s) return false; await mouse('mousePressed', s.x, s.y, { button: 'left', buttons: 1, clickCount: 1 }); await mouse('mouseMoved', s.x + dx / 2, s.y + dy / 2, { button: 'left', buttons: 1 }); await mouse('mouseMoved', s.x + dx, s.y + dy, { button: 'left', buttons: 1 }); await mouse('mouseReleased', s.x + dx, s.y + dy, { button: 'left', clickCount: 1 }); count('回す'); return true; };
  const wheel = (x, y, d) => p.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: d });
  async function stroke(h) { // 1手。戻り：打てたか
    if (!ready) { await p.evaluate(FIND); ready = true; } await settle(); const q = JSON.stringify(h); let f = null, best = null;
    const look = async () => { const r = await p.evaluate(`JSON.stringify(window.__find(${q}))`); return r && r !== 'null' ? JSON.parse(r) : null; };
    f = await look(); if (f && f.kind !== '1つだけ') best = f; let part = f; if (!best && (await p.evaluate('window.__v.block.cut.k'))) { await p.evaluate('window.__carve.peel(-9); 1'); await settle(); f = await look(); if (f && f.kind !== '1つだけ') best = f; }
    for (let peel = 0; !best && peel < 5; peel++) { // 見えなければ、回す（8つの向き）→ めくる
      for (const [dx, dy] of [[185, 0], [185, 0], [185, 0], [0, 110], [185, 0], [185, 0], [185, 0], [0, -110]]) { if (!(await turn(dx, dy))) break; await settle(); f = await look(); if (f && f.kind !== '1つだけ') { best = f; break; } part ??= f && { ...f, stale: true }; }
      if (!best && peel < 4) { await p.evaluate(`window.__carve.peel(1); 1`); count('めくる'); await settle(); f = await look(); if (f && f.kind !== '1つだけ') best = f; }
    }
    if (!best) { f = await look(); if (!f) { count('打てない'); return false; } best = f; }
    void part; const b = h.v === 1 ? { button: 'left', buttons: 1 } : { button: 'right', buttons: 2 }; await mouse('mouseMoved', best.from.x, best.from.y); await mouse('mousePressed', best.from.x, best.from.y, { ...b, clickCount: 1 });
    if (best.to) for (let i = 1; i <= 6; i++) await mouse('mouseMoved', best.from.x + ((best.to.x - best.from.x) * i) / 6, best.from.y + ((best.to.y - best.from.y) * i) / 6, b); if (best.wheel) for (let i = 0; i < best.wheel; i++) await wheel(best.from.x, best.from.y, 100);
    const e = best.to ?? best.from; await mouse('mouseReleased', e.x, e.y, { button: b.button, clickCount: 1 }); count(best.kind); return true;
  }
  return { stroke, settle, turn, mouse, wheel, log };
}
void sleep;
