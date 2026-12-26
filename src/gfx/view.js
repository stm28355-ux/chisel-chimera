// 画面の立体の全部をつなぐ：目（カメラ）の動き・彫る石・連鎖の見せ方・大きな立方体の地図。
import * as T from '../vendor/three.module.js';
import { makeRenderer } from './renderer.js';
import { makeEnv, TIMES } from './env.js';
import { makeWorld, SIDE_YAW, SITE, HOLES } from './world.js';
import { makeSite, TABLE } from './site.js';
import { makeBlock, getAtlas } from './block.js';
import { makeShards, makeBolts } from './shards.js';
import { prepare } from '../core/stone.js';
import { STONES } from '../core/stones.js';
import { SIDES, CORE, ORDER, sideOf } from '../core/world.js';
import { GLAZE } from './glaze.js';
import { beastMesh, live } from './beast.js';
import { stoneMat, roundBox } from './world.js';
import { TITLE, letterCanvas } from './letters.js';

const SIDEWAYS = ['kame', 'kaba', 'rakuda', 'ishikui', 'kubi', 'zou', 'jackal', 'gurifu']; // 左を向いた獣は、少し回して顔を見せる
const PALE = new T.Color('#ffe9c8');
const faceYaw = (n) => (SIDEWAYS.includes(n) ? 0.8 : 0.12);
const SEAT = [[-8.5, -1.5], [-15.2, -9.2], [-8.6, -14.4], [-16.4, -22]]; // 連れてきた獣が立つ所（台のまわり）

const lerp = (a, b, t) => a + (b - a) * t; const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export function makeView(canvas) {
  const cam = new T.PerspectiveCamera(36, 1, 0.3, 1600); let W = 1, H = 1, Z = 1; // Z：大きな画面では、板と字を画面に合わせて大きくする
  let inset = { l: 0, r: 0, t: 0, b: 0 }; const insNow = { x: 0, y: 0 };
  const rend = makeRenderer(canvas, { onSize: (w, h) => { W = w; H = h; Z = Math.max(1, Math.min(1.6, w / 1366, h / 680)); document.documentElement.style.setProperty('--z', Z.toFixed(3)); cam.aspect = w / h; cam.updateProjectionMatrix(); } }); if (!rend) return null;
  const R = rend.R; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 0.92; R.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(); const env = makeEnv(scene, R); const world = makeWorld(scene, env); const site = makeSite(scene); const shards = makeShards(scene), bolts = makeBolts(scene);
  env.set('asa', true);
  let mode = 'map', block = null, clock = 0; const focus = new T.Vector3();
  const map = { yaw: 0, tYaw: 0, pitch: 0.2, tPitch: 0.2, zoom: 1, tZoom: 1, lift: 0, tLift: 0 }; const carve = { yaw: 0.6, tYaw: 0.6, pitch: 0.45, tPitch: 0.45, side: 0, lift: 0 };
  const cur = { p: new T.Vector3(0, 30, 90), l: new T.Vector3(0, 12, 0) }; const want = { p: new T.Vector3(), l: new T.Vector3() }; let fly = 1, from = null, flyLen = 1.4; const ray = new T.Raycaster();
  const jobs = []; const later = (t, f) => jobs.push({ t, f }); let speed = 1;
  function goal() {
    const inW = Math.max(0.35, (W - inset.l - inset.r) / W), inH = Math.max(0.3, (H - inset.t - inset.b) / H); const tan = Math.tan((cam.fov * Math.PI) / 360);
    if (mode === 'carve' || mode === 'wake') {
      const a = SIDE_YAW[carve.side]; const c = new T.Vector3(Math.sin(a) * SITE, 0, Math.cos(a) * SITE); const h = 4.6; const rad = 3.9; const D = Math.max(rad / (tan * inH), rad * 1.1 / (tan * cam.aspect * inW)) * (mode === 'wake' ? 1.02 : 1); const y = TABLE + h * 0.5 + 0.1; const p = mode === 'wake' ? 0.16 : carve.pitch;
      want.l.set(c.x, y, c.z); const d = Math.cos(p) * D; want.p.set(c.x + Math.sin(a) * d, y + Math.sin(p) * D, c.z + Math.cos(a) * d); focus.set(c.x, TABLE, c.z); return 12;
    }
    if (mode === 'title') { const D = Math.max(8.6 / (tan * inH), 13.2 / (tan * cam.aspect)); want.l.set(0, 5.4, 42); want.p.set(0, 7.2, 42 + D); focus.set(0, 5, 40); return 24; }
    const D = Math.max(18.6 / (tan * inH), 20 / (tan * cam.aspect * inW)) * map.zoom; const p = map.pitch; const up = Math.max(0, Math.min(1, (p - 0.2) / 0.5)); const ly = 14.6 + up * 9 + map.lift; const D2 = D * (1 + up * 0.12); want.l.set(0, ly, 0); want.p.set(Math.sin(map.yaw) * Math.cos(p) * D2, ly + Math.sin(p) * D2, Math.cos(map.yaw) * Math.cos(p) * D2); focus.set(0, 8, 0); return 42;
  }
  function placeSite() { const a = SIDE_YAW[carve.side]; site.root.position.set(Math.sin(a) * SITE, 0, Math.cos(a) * SITE); site.root.rotation.y = a; }
  placeSite();
  // ---- 題名の石 ----
  const title = new T.Group(); scene.add(title); const letters = []; { const g = roundBox(0.05); const side = stoneMat({ color: '#ffe2c0' }); const S = 5.4;
    const pl = new T.PlaneGeometry(0.98, 0.98); [...TITLE, null].forEach((ch, i) => { const m = new T.Mesh(g, side); const c = i % 4, r = i < 4 ? 1 : 0; m.position.set((c - 1.5) * S * 1.01, r * S * 1.01 + S / 2 - 0.4, 42 + (i % 3) * 0.12); m.scale.setScalar(S); m.rotation.y = ((i * 37) % 5 - 2) * 0.012; m.castShadow = m.receiveShadow = true; if (ch) { const tex = new T.CanvasTexture(letterCanvas(ch)); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const q = new T.Mesh(pl, new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.22, envMapIntensity: 1.4 })); q.position.z = 0.503; q.receiveShadow = true; m.add(q); } title.add(m); letters.push(m); });
    letters[7].scale.setScalar(S * 0.8); letters[7].position.y -= S * 0.1; }
  // ---- 地図：穴の石と獣 ----
  const homes = new Map(); const miniG = roundBox(0.05), miniM = new T.MeshStandardMaterial({ color: '#ffe3b8', roughness: 0.8, emissive: '#c98a4a', emissiveIntensity: 0.32 }), coreM = new T.MeshPhysicalMaterial({ color: '#16b3a9', roughness: 0.22, clearcoat: 1, envMapIntensity: 1.8 });
  const mini = (name) => { const [a, b, c] = STONES[name].dim; const L = []; for (let z = 0; z < c; z++) for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) if (!x || !y || !z || x === a - 1 || y === b - 1 || z === c - 1) L.push([x - (a - 1) / 2, y + 0.5, z - (c - 1) / 2]); const m = new T.InstancedMesh(miniG, name === CORE ? coreM : miniM, L.length); const M = new T.Matrix4(); const col = new T.Color(); L.forEach((p, i) => { M.makeScale(0.97, 0.97, 0.97); M.setPosition(...p); m.setMatrixAt(i, M); m.setColorAt(i, col.setScalar(0.86 + ((i * 7919) % 13) / 60)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const homeOf = (name) => { if (homes.has(name)) return homes.get(name); const sl = world.slot(name); const g = new T.Group(); g.position.copy(sl.p); g.rotation.y = sl.yaw; const d = Math.max(...STONES[name].dim); const st = mini(name); st.scale.setScalar((sl.size * 0.8) / d); st.position.z = name === CORE ? 0 : 0.9; st.visible = false; g.add(st); scene.add(g); const h = { g, stone: st, beast: null, want: false, k: (sl.size * 0.96) / d, name, side: sl.side }; homes.set(name, h); return h; };
  ORDER.forEach(homeOf);
  const party = []; const plinthG = new T.CylinderGeometry(1.55, 1.75, 0.8, 8), plinthM = stoneMat({ color: '#ffe4c4' }); let waking = null;
  // 「よこ向き」「おく向き」の獣を連れている時：回る台の上に、その獣の色の両向き矢印を置く（石を回しても、どの向きか分かる）
  const arrows = []; const ARROW = (() => { const L = 1.35, w = 0.13, h = 0.34, t = 0.42; const s = new T.Shape([[-L, 0], [-L + t, h], [-L + t, w], [L - t, w], [L - t, h], [L, 0], [L - t, -h], [L - t, -w], [-L + t, -w], [-L + t, -h]].map(([x, y]) => new T.Vector2(x, y))); const g = new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; })();
  function axes(ids) {
    for (const a of arrows.splice(0)) { a.removeFromParent(); a.material.dispose(); } if (!block) return; const s = block.root.scale.x; const [nx, , nz] = block.st.dim;
    for (const [id, ax] of [['chou', 0], ['ido', 2]]) if (ids.includes(id)) for (const k of [1, -1]) { const m = new T.Mesh(ARROW, new T.MeshStandardMaterial({ color: GLAZE[id], roughness: 0.4 })); m.position.y = TABLE + 0.01; if (ax === 0) m.position.z = k * (nz * s / 2 + 0.55); else { m.position.x = k * (nx * s / 2 + 0.55); m.rotation.y = Math.PI / 2; } m.receiveShadow = true; site.turn.add(m); arrows.push(m); }
  }
  const self = {
    T, scene, cam, R, env, world, site, shards, map, carve, later, get mode() { return mode; }, get arrived() { return fly >= 1; }, get block() { return block; }, get W() { return W; }, get H() { return H; }, get Z() { return Z; }, get UW() { return W / Z; }, get UH() { return H / Z; },
    setInset(o) { inset = { ...inset, ...o }; }, setSpeed(v) { speed = v; }, get speed() { return speed; },
    go(m, { snap = false, len = 1.5 } = {}) { if (m === mode && !snap) return; mode = m; site.root.visible = m !== 'title'; title.visible = m === 'title' || letters.some((x) => x.visible) && m === 'map' && fly < 1; from = { p: cur.p.clone(), l: cur.l.clone() }; fly = snap ? 1 : 0; flyLen = len; },
    openStone(name, cells, reads) {
      self.closeStone(); carve.side = name === CORE ? 0 : sideOf(name); placeSite(); env.set(name === CORE ? 'shin' : SIDES[carve.side].id); carve.yaw = carve.tYaw = 0.62; carve.pitch = carve.tPitch = 0.42;
      const st = prepare(STONES[name]); block = makeBlock(st, { color: '#12aaa2', reads, scale: 5.0 / Math.max(...st.dim, 4.4) }); block.root.position.y = TABLE; site.turn.add(block.root); block.set(cells, reads); return block;
    },
    closeStone() { axes([]); block?.dispose(); block = null; if (waking) { waking.root.removeFromParent(); waking = null; } },
    // 地図のようす。list：[{ name, open, done }]。anim なら、新しく開いた壁が落ちる
    showMap(list, anim = false) {
      for (const { name, open, done } of list) {
        const h = homeOf(name); if (name !== CORE) { const s = sideOf(name); world.hole(s, SIDES[s].stones.indexOf(name), open, anim && open); }
        h.stone.visible = name === CORE ? !done : open && !done; h.want = done; if (h.beast) h.beast.visible = done;
        if (done && !h.beast && !h.loading) { h.loading = true; beastMesh(name).then((o) => { h.loading = false; h.beast = o; const top = name === CORE; o.scale.setScalar(h.k * (top ? 1.55 : 1)); o.rotation.y = faceYaw(name); o.position.set(0, top ? 0.6 : 0, top ? 0 : 1.3); o.visible = h.want; h.g.add(o); }); }
      }
    },
    homeBeast: (name) => homes.get(name)?.beast ?? null,
    hopHome(name, high = 0.9) { const b = homes.get(name)?.beast; if (b) { b.userData.jump = 1; b.userData.high = high; } },
    // 連れてきた獣（台のまわりの石の上に立つ）
    async setParty(ids) {
      axes(ids);
      for (const p of party.splice(0)) p.root.removeFromParent();
      ids.forEach((id, i) => { const root = new T.Group(); const z = SEAT[i][1], x = SEAT[i][0] * Math.max(0.84, Math.min(1, W / H / 2.06)); // 縦に長い画面では、石の方へ寄せる
        root.position.set(x, 0, z); const pl = new T.Mesh(plinthG, plinthM); pl.position.y = 0.3; pl.castShadow = pl.receiveShadow = true; root.add(pl); site.root.add(root); const q = { id, root, beast: null }; party.push(q); beastMesh(id).then((o) => { if (!party.includes(q)) return; const d = STONES[id].dim; o.scale.setScalar(3.1 / Math.max(d[0], d[1], d[2] * 0.9)); o.position.y = 0.7; o.rotation.y = Math.atan2(-x, 7 - z) * 0.75 + (SIDEWAYS.includes(id) ? 1.3 : 0); q.beast = o; root.add(o); }); });
    },
    seatOf(i) { const p = party[i]; return p ? p.root.localToWorld(new T.Vector3(0, -0.1, 1.6)) : null; },
    shoot(id, cells, color, dur) { const p = party.find((x) => x.id === id); if (!p || !block) return; const a = p.root.localToWorld(new T.Vector3(0, 2.4, 0)); for (const c of cells) bolts.shoot(a, block.worldOf(c), color, dur, 0.42 * block.root.scale.x); },
    hop(id, high = 0.8) { const p = party.find((x) => x.id === id); if (p?.beast) { p.beast.userData.jump = 1; p.beast.userData.high = high; } },
    // 石から獣が目をさます
    async wake(name) {
      const o = await beastMesh(name); if (!block) return; const s = block.root.scale.x; waking = { root: new T.Group(), beast: o, t: 0, s }; waking.root.position.y = TABLE; waking.root.add(o); o.scale.setScalar(0.001); site.turn.add(waking.root); carve.tYaw = Math.round((carve.yaw - (SIDEWAYS.includes(name) ? 0.9 : 0.2)) / (Math.PI * 2)) * Math.PI * 2 + (SIDEWAYS.includes(name) ? 0.9 : 0.2);
    },
    breakTitle() { const col = '#' + env.now.stone.getHexString(); letters.forEach((m, i) => later(i * 0.07, () => { if (!m.visible) return; m.visible = false; for (let k = 0; k < 5; k++) shards.burst(m.position.clone().add(new T.Vector3((k % 3 - 1) * 1.6, (k % 2) * 2 - 1, 0)), { n: 11, color: k % 4 ? col : '#1b8f95', size: 1.35, speed: 5.5, floor: 0, up: 5, life: 1.7 }); })); },
    showTitle(on) { title.visible = on; letters.forEach((m) => { m.visible = on; }); },
    portrait(name) { return beastMesh(name).then((o) => { const d = STONES[name].dim; const ps = new T.Scene(); ps.background = new T.Color(GLAZE[name]).lerp(new T.Color('#fff3da'), 0.72); ps.environment = scene.environment; ps.environmentIntensity = 0.5; const l = new T.DirectionalLight('#fff4dc', 2.4); l.position.set(-3, 6, 7); ps.add(l, new T.HemisphereLight('#dff2ff', '#e8b080', 1.5)); o.scale.setScalar(1 / Math.max(d[0] * 0.95, d[1], d[2] * 0.8)); o.rotation.y = faceYaw(name) + (SIDEWAYS.includes(name) ? 0.1 : 0.25); o.traverse((q) => { q.castShadow = q.receiveShadow = false; }); ps.add(o); const pc = new T.PerspectiveCamera(26, 1, 0.1, 20); pc.position.set(0, 0.72, 2.75); pc.lookAt(0, 0.47, 0); const S = Math.min(168, W, H), pr = R.getPixelRatio(); R.setViewport(0, 0, S, S); R.setScissor(0, 0, S, S); R.setScissorTest(true); R.render(ps, pc); const cv = document.createElement('canvas'); cv.width = cv.height = 168; cv.getContext('2d').drawImage(canvas, 0, canvas.height - S * pr, S * pr, S * pr, 0, 0, 168, 168); R.setScissorTest(false); R.setViewport(0, 0, W, H); return cv.toDataURL('image/webp', 0.9); }); },
    rayAt(x, y) { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new T.Vector2(((x - b.left) / b.width) * 2 - 1, -((y - b.top) / b.height) * 2 + 1), cam); return ray.ray; },
    toUi(v) { const p = self.toScreen(v); return { x: p.x / Z, y: p.y / Z }; },
    toScreen(v) { const q = v.clone().project(cam); return { x: (q.x * 0.5 + 0.5) * W, y: (-q.y * 0.5 + 0.5) * H, z: q.z }; },
    paint(reads) { getAtlas(reads); },
    smash(id, strong = 1) { const p = block.worldOf(id); const s = block.root.scale.x; const col = '#' + env.now.stone.getHexString(); shards.burst(p, { n: Math.round(6 * strong), color: col, size: 0.3 * s, speed: 2.4, floor: 0.1 }); },
    sparkle(id, color) { const p = block.worldOf(id); shards.burst(p, { n: 4, color, size: 0.16 * block.root.scale.x, speed: 2.2, floor: 0.1, life: 0.7 }); },
    tick(dt) {
      const d = Math.min(0.05 * Math.max(1, speed), (dt / 1000) * speed); clock += d; for (let i = jobs.length - 1; i >= 0; i--) { const j = jobs[i]; j.t -= d; if (j.t <= 0) { jobs.splice(i, 1); j.f(); } }
      const e = 1 - Math.exp(-d * 14); map.yaw += wrap(map.tYaw - map.yaw) * (1 - Math.exp(-d * 5)); map.pitch = lerp(map.pitch, map.tPitch, e); map.zoom = lerp(map.zoom, map.tZoom, e * 0.3); map.lift = lerp(map.lift, map.tLift, e * 0.3); carve.yaw = lerp(carve.yaw, carve.tYaw, e); carve.pitch = lerp(carve.pitch, carve.tPitch, e); site.turn.rotation.y = carve.yaw;
      const size = goal(); if (fly < 1) { fly = Math.min(1, fly + d / flyLen); const k = fly * fly * (3 - 2 * fly); cur.p.lerpVectors(from.p, want.p, k); cur.l.lerpVectors(from.l, want.l, k); cur.p.y += Math.sin(k * Math.PI) * 4; } else { cur.p.copy(want.p); cur.l.copy(want.l); }
      const ix = (inset.r - inset.l) / 2, iy = (inset.b - inset.t) / 2; insNow.x = lerp(insNow.x, ix, fly < 1 ? 0.08 : 0.25); insNow.y = lerp(insNow.y, iy, fly < 1 ? 0.08 : 0.25);
      cam.position.copy(cur.p); cam.lookAt(cur.l); if (Math.abs(insNow.x) + Math.abs(insNow.y) > 0.5) cam.setViewOffset(W, H, insNow.x, insNow.y, W, H); else cam.clearViewOffset();
      env.sky.position.copy(cam.position); env.tick(d, clock, focus, size); world.tick(d, clock); shards.tick(d); bolts.tick(d); for (const h of homes.values()) if (h.beast?.visible) live(h.beast, d, clock); for (const p of party) if (p.beast) live(p.beast, d, clock);
      if (waking) { waking.t += d; const k = waking.t; if (block) { block.setWhite(Math.min(1, k / 0.55)); const q = k < 0.55 ? 1 + Math.sin(k * 60) * 0.012 : Math.max(0.001, 1 - (k - 0.55) / 0.22); block.root.scale.setScalar(waking.s * q); if (k > 0.8) { block.dispose(); block = null; const c = waking.root.getWorldPosition(new T.Vector3()); c.y += 2; for (const col of [GLAZE[waking.beast.userData.name], '#fff3c0']) shards.burst(c, { n: 34, color: col, size: 0.42, speed: 5, floor: 0.1, up: 4, life: 1.3 }); waking.beast.userData.jump = 1; waking.beast.userData.high = 1.1; } } const g = Math.min(1, Math.max(0, (k - 0.55) / 0.4)); const e2 = g < 1 ? 1 - Math.pow(1 - g, 3) * Math.cos(g * 9) : 1; waking.beast.scale.setScalar(Math.max(0.001, waking.s * e2)); live(waking.beast, d, clock); }
      if (block) { block.mat.uniforms2.uStone.value.copy(env.now.stone).lerp(PALE, env.id === 'yuu' ? 0.62 : 0.4); block.tick(d, clock, carve.yaw); } self.onTick?.(d, clock);
      R.render(scene, cam); rend.watch(dt);
    },
  };
  void TIMES; void HOLES; void ORDER; return self;
}
