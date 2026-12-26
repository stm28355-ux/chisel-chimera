// 立体を描く土台だけ（大きさ合わせ・重い時に軽くする・出せない時の文）。光・色・影の付け方・塗りは、ゲームごとに決める。
// const view = makeRenderer(canvas, { onSize: (w, h) => { cam.aspect = w / h; cam.updateProjectionMatrix(); } });
// 毎フレーム：view.R.render(scene, cam); view.watch(dt);   // 遅いコマが続くと、描く細かさを1段ずつ下げる（一番効く。付録 立体の T11）
// canvas の大きさは CSS で決める。立体が出せない機械では null を返すので、文を出す（T12）
import * as T from '../vendor/three.module.js';

export function makeRenderer(canvas, { onSize, antialias = true, max = 2, steps = [1, 0.75, 0.55], slow = 34 } = {}) {
  let R;
  try { R = new T.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance' }); } catch { return null; }
  let level = 0; let n = 0; let sum = 0; let w = 0; let h = 0;
  const resize = (force) => {
    const [a, b] = [canvas.clientWidth, canvas.clientHeight]; if (!a || !b || (!force && a === w && b === h)) return;
    w = a; h = b; R.setPixelRatio(Math.min(max, devicePixelRatio || 1) * steps[level]); R.setSize(w, h, false); onSize?.(w, h);
  };
  new ResizeObserver(() => resize()).observe(canvas); addEventListener('resize', () => resize(true)); resize(true);
  return {
    R,
    get level() { return level; },
    setLevel(v) { level = Math.max(0, Math.min(steps.length - 1, v)); resize(true); },
    watch(dt) { // 120コマの平均で見る。隠れていた間や、読み込みの長い1コマは数えない
      if (dt > 250 || document.hidden) return false;
      sum += dt; if (++n < 120) return false;
      const late = sum / n > slow; n = sum = 0;
      if (!late || level >= steps.length - 1) return false;
      level++; resize(true); return true;
    },
  };
}
