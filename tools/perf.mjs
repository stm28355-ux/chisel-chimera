// 1コマを描く時間（付録 立体の T11）。node tools/perf.mjs [--soft] [場面 場面 …]（--soft：絵の部品がない、とても遅い機械のまね）
// 画面の側に window.__frame = () => { … 1コマ描いて、WebGL の gl を返す } を置く（返した gl から1点読み返し、描き終わるまでを測る）
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';

const soft = process.argv.includes('--soft');
const only = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const server = await serve(); const { port } = server.address();
const conn = await launch(soft ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank', newWindow: true });
  const p = await attach(conn, targetId);
  const open = async (name) => {
    const t0 = Date.now();
    await p.send('Page.navigate', { url: `http://localhost:${port}/?test=${encodeURIComponent(name)}` }); await sleep(50);
    for (let i = 0; i < 1500 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(40);
    return ((Date.now() - t0) / 1000).toFixed(1);
  };
  for (const [w, h] of soft ? [[812, 375]] : [[1366, 657], [1920, 1080]]) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    for (const name of only.length ? only : ['start', 'play']) {
      const sec = await open(name);
      const ms = await p.evaluate(`(() => { if (!window.__frame) return null; const px = new Uint8Array(4); const one = () => { const g = window.__frame(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; one(); const n = ${soft ? 5 : 50}; const t = performance.now(); for (let i = 0; i < n; i++) one(); return (performance.now() - t) / n; })()`);
      console.log(`${w}×${h} ${name}：開くまで ${sec} 秒・1コマ ${ms === null ? '測れない（window.__frame がない）' : `${ms.toFixed(1)} ミリ秒`}`);
    }
  }
} finally { await conn.close(); server.close(); }
