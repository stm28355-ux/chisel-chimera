// 砂の国：大きな立方体（石を積んだ物）・砂・遺跡。大きな立方体の穴に、石と獣が入る。
import * as T from '../vendor/three.module.js';
import { tileOf, PICS } from './glyphs.js';
import { SIDES, CORE } from '../core/world.js';

export const N = 15, U = 2, HALF = (N * U) / 2, BASE = -1; // 1辺 15 個、1個 2
export const HOLES = [[2, 10, 3], [10, 10, 3], [2, 2, 3], [10, 2, 3], [5, 5, 5]]; // 左下の位置と大きさ（横・高さ）
export const SIDE_YAW = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
export const SITE = 47;
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(X, Y), b = hash(X + 1, Y), c = hash(X, Y + 1), d = hash(X + 1, Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export function groundY(x, z) {
  const r = Math.hypot(x, z); const far = Math.min(1, Math.max(0, (r - 74) / 90)); const a = Math.atan2(z, x);
  const dune = (Math.abs(Math.sin(x * 0.021 + noise2(x * 0.012, z * 0.012) * 4)) * 11 + noise2(x * 0.03 + 9, z * 0.03) * 9 - 3) * far;
  const drift = Math.max(0, 1 - Math.abs(Math.max(Math.abs(x), Math.abs(z)) - HALF) / 9) * (1.1 + Math.sin(a * 7) * 0.5 + noise2(x * 0.3, z * 0.3)); // 立方体のふちに吹きだまり
  return dune + drift + (noise2(x * 0.09, z * 0.09) - 0.5) * 0.9 * (r > 12 ? 1 : 0);
}
function sandMat() {
  const m = new T.MeshStandardMaterial({ roughness: 1 }); m.u = { sa: { value: new T.Color('#ffe') }, sb: { value: new T.Color('#fca') } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, m.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position,1.0)).xyz; vN2 = normalize(mat3(modelMatrix) * normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vN2; uniform vec3 sa, sb; float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float nn(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n { float d = length(vW - cameraPosition); float w = nn(vW.xz * 0.12) * 5.0; float rp = sin(vW.x * 1.7 + vW.z * 3.1 + w * 2.0); rp = smoothstep(-0.2, 0.9, rp) * exp(-d * 0.018); float hgt = smoothstep(-1.0, 14.0, vW.y); vec3 c = mix(sa, sb, clamp(0.12 + rp * 0.24 + (1.0 - vN2.y) * 1.8 + hgt * 0.22 + (nn(vW.xz * 0.05) - 0.5) * 0.25, 0.0, 1.0)); c *= 0.97 + 0.06 * hh(floor(vW.xz * 14.0)); diffuseColor.rgb = c; }`); };
  return m;
}
// 角の丸い石の束を1回の命令で描く
export function roundBox(r = 0.06) { const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4); const p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const k of ['x', 'y', 'z']) if (Math.abs(v[k]) > 0.1 && Math.abs(v[k]) < 0.45) v[k] = Math.sign(v[k]) * (0.5 - r); const h = 0.5 - r; c.set(T.MathUtils.clamp(v.x, -h, h), T.MathUtils.clamp(v.y, -h, h), T.MathUtils.clamp(v.z, -h, h)); const d = v.clone().sub(c); if (d.lengthSq() > 1e-9) d.normalize(); p.setXYZ(i, c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); n.setXYZ(i, d.x, d.y, d.z); } return g; }
const stoneMats = [];
export function stoneMat(opt = {}) {
  const m = new T.MeshStandardMaterial({ roughness: 0.95, ...opt }); m.u = { uStone: { value: new T.Color('#f3c79a') } }; stoneMats.push(m);
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, m.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 q = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vW = (modelMatrix * q).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 uStone; float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); } float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n { float g = n3(vW * 2.1) * 0.5 + n3(vW * 7.0) * 0.5; float bed = sin(vW.y * 2.2 + n3(vW * 0.35) * 5.0) * 0.5 + 0.5; diffuseColor.rgb *= uStone * (0.84 + 0.2 * g) * (0.92 + 0.1 * bed); }`); };
  return m;
}

export function makeWorld(scene, env) {
  const root = new T.Group(); scene.add(root); const mats = { sand: sandMat(), stone: stoneMat() };
  { const g = new T.PlaneGeometry(900, 900, 220, 220); g.rotateX(-Math.PI / 2); const p = g.attributes.position; // 近くを細かく
    for (let i = 0; i < p.count; i++) { const k = (v) => { const a = Math.abs(v) / 450; return Math.sign(v) * 450 * (0.35 * a + 0.65 * a * a * a); }; const x = k(p.getX(i)), z = k(p.getZ(i)); p.setXYZ(i, x, groundY(x, z), z); } g.computeVertexNormals(); const m = new T.Mesh(g, mats.sand); m.receiveShadow = true; root.add(m); }
  // 大きな立方体
  const geo = roundBox(0.045); const blocks = []; const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), col = new T.Color();
  const holeAt = (u, v) => HOLES.findIndex(([a, b, n]) => u >= a && u < a + n && v >= b && v < b + n);
  const toWorld = (side, u, v, d) => { // side の面の、左から u・下から v・奥へ d 番目のマスの真ん中
    const x = (u - (N - 1) / 2) * U, y = BASE + (v + 0.5) * U, z = HALF - (d + 0.5) * U; const a = SIDE_YAW[side]; return new T.Vector3(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)); };
  const seen = new Set(); const add = (side, u, v, d, hole = -1) => { const p = toWorld(side, u, v, d); const k = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`; if (seen.has(k)) return; seen.add(k); blocks.push({ p, side, u, v, d, hole }); };
  for (let s = 0; s < 4; s++) for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const h = holeAt(u, v); if (h < 0) add(s, u, v, 0); else { add(s, u, v, 3); add(s, u, v, 0, h); } }
  for (let s = 0; s < 4; s++) HOLES.forEach(([a, b, n]) => { for (let d = 1; d < 3; d++) for (let i = -1; i <= n; i++) for (const [u, v] of [[a + i, b - 1], [a + i, b + n], [a - 1, b + i], [a + n, b + i]]) add(s, u, v, d); });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const [v0, n] of [[2, 3], [10, 3]]) for (let q = 0; q < n; q++) { const p = new T.Vector3(x * (7 - 2) * U, BASE + (v0 + q + 0.5) * U, z * (7 - 2) * U); const k = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`; if (!seen.has(k)) { seen.add(k); blocks.push({ p, side: 0, u: 0, v: v0 + q, d: 2, hole: -1 }); } }
  const topY = BASE + (N - 0.5) * U; for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) { const pit = i >= 5 && i <= 9 && j >= 5 && j <= 9; const p = new T.Vector3((i - 7) * U, pit ? topY - U : topY, (j - 7) * U); blocks.push({ p, side: 4, u: i, v: j, d: 0, hole: -1, top: pit }); }
  const big = new T.InstancedMesh(geo, mats.stone, blocks.length); big.castShadow = big.receiveShadow = true; big.frustumCulled = false; root.add(big);
  const put = (i, fall = 0) => { const b = blocks[i]; const h = hash(b.p.x, b.p.y, b.p.z); const out = b.hole < 0 && b.side < 4 && b.d === 0 ? (h - 0.5) * 0.16 : 0; const a = SIDE_YAW[b.side] ?? 0; P.copy(b.p); P.x += Math.sin(a) * (out + (b.push ?? 0)); P.z += Math.cos(a) * (out + (b.push ?? 0)); P.y -= fall; S.setScalar(b.gone ? 0.0001 : U * (0.985 + h * 0.01)); Q.identity(); if (b.spin) Q.setFromEuler(new T.Euler(b.spin, b.spin * 0.7, 0)); M.compose(P, Q, S); big.setMatrixAt(i, M); };
  blocks.forEach((b, i) => { put(i); const h = hash(b.p.x + 3, b.p.y, b.p.z); const band = b.side < 4 && (b.v === 1 || b.v === 13) ? 0.86 : 1; col.setRGB(band * (0.92 + h * 0.14), band * (0.9 + h * 0.13), band * (0.9 + h * 0.1)); if (b.d >= 1 && b.side < 4) col.multiplyScalar(0.8); big.setColorAt(i, col); });
  // 面の字（飾り）：平らな絵を石の表に貼る
  const deco = new T.Group(); root.add(deco); const decos = [];
  for (let s = 0; s < 4; s++) for (let u = 0; u < N; u++) for (const v of [1, 13]) { if (u % 2) continue; const k = PICS[(u / 2 + s * 3 + (v > 5 ? 4 : 0)) % PICS.length]; decos.push({ s, u, v, k }); }
  // 砂の上の遺跡：柱・くずれた石・やし・岩
  const props = new T.Group(); root.add(props); const pillarG = new T.CylinderGeometry(1.15, 1.35, 1, 14, 1); const plist = []; const pilN = [];
  for (let s = 0; s < 4; s++) for (const [dx, dz, h] of [[-22, 33, 11], [22, 35, 7.5], [-30, 55, 5], [30, 54, 12], [-30, 34, 3.4], [31, 33, 6]]) { const a = SIDE_YAW[s] + (hash(s, dx) - 0.5) * 0.12; const x = dx * Math.cos(a) + dz * Math.sin(a), z = -dx * Math.sin(a) + dz * Math.cos(a); const H = h * (0.75 + hash(dx, s) * 0.5); let y = groundY(x, z) - 0.4; for (let q = 0; q * 1.9 < H; q++) pilN.push([x + (hash(q, s, dx) - 0.5) * 0.18, y + q * 1.9 + 0.95, z, 1 - q * 0.012, 1.86, hash(q, dx) * 0.2]); plist.push([x, y + Math.ceil(H / 1.9) * 1.9 + 0.35, z, H > 9 ? 3.4 : 2.7, 0.8, a, H > 6]); }
  const pil = new T.InstancedMesh(pillarG, mats.stone, pilN.length); pil.castShadow = pil.receiveShadow = true; pilN.forEach(([x, y, z, r, h, a], i) => { M.compose(P.set(x, y, z), Q.setFromEuler(new T.Euler(0, a * 9, (a - 0.1) * 0.12)), S.set(r, h, r)); pil.setMatrixAt(i, M); pil.setColorAt(i, col.setScalar(0.95 + a * 0.4)); }); pil.frustumCulled = false; props.add(pil);
  const rub = []; for (const [x, y, z, w, h, a, cap] of plist) if (cap) rub.push([x, y, z, w, h, w, a]); for (let i = 0; i < 90; i++) { const a = hash(i, 1) * 6.283, r = 24 + hash(i, 2) * 54; const x = Math.cos(a) * r, z = Math.sin(a) * r; let clear = true; for (let s = 0; s < 4; s++) if (Math.hypot(x - Math.sin(SIDE_YAW[s]) * SITE, z - Math.cos(SIDE_YAW[s]) * SITE) < 12 || Math.abs(x * Math.cos(SIDE_YAW[s]) - z * Math.sin(SIDE_YAW[s])) < 6 && r > 40) clear = false; if (!clear) continue; const w = 0.6 + hash(i, 3) ** 3 * 3; rub.push([x, groundY(x, z) + w * 0.12, z, w, w * 0.8, w * 1.1, hash(i, 4) * 6]); }
  const rm = new T.InstancedMesh(geo, mats.stone, rub.length); rm.castShadow = rm.receiveShadow = true; rm.frustumCulled = false; rub.forEach(([x, y, z, w, h, d, a], i) => { M.compose(P.set(x, y, z), Q.setFromEuler(new T.Euler(i > 11 ? (hash(i, 5) - 0.5) * 0.7 : 0, a, i > 11 ? (hash(i, 6) - 0.5) * 0.7 : 0)), S.set(w, h, d)); rm.setMatrixAt(i, M); rm.setColorAt(i, col.setScalar(0.9 + hash(i, 8) * 0.14)); }); props.add(rm);
  // やし
  const leafG = (() => { const g = new T.PlaneGeometry(1, 4.6, 4, 8); g.translate(0, 2.3, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const t = y / 4.6; const w = Math.sin(Math.min(1, t * 1.15 + 0.06) * Math.PI) * 1.05; p.setXYZ(i, x * w, y * (1 - t * 0.3), t * t * 3.4 + Math.abs(x) * -0.35); } g.computeVertexNormals(); return g; })();
  const leafM = new T.MeshStandardMaterial({ color: '#2f9d6a', roughness: 0.6, side: T.DoubleSide }); const leaves = [], trunks = [];
  for (let s = 0; s < 4; s++) for (const [dx, dz, h] of [[-27, 45, 9], [-31, 49, 7], [28, 42, 10], [34, 47, 7.5], [12, 74, 8], [-14, 78, 9]]) { const a = SIDE_YAW[s]; const x = dx * Math.cos(a) + dz * Math.sin(a), z = -dx * Math.sin(a) + dz * Math.cos(a); const y = groundY(x, z) - 0.3; const lean = (hash(dx, s) - 0.5) * 2.4; for (let q = 0; q < 9; q++) { const t = q / 9; trunks.push([x + lean * t * t, y + (t + 0.055) * h, z, 0.42 - t * 0.16, h / 8.4]); } for (let q = 0; q < 9; q++) leaves.push([x + lean, y + h, z, (q / 9) * 6.283 + hash(q, dx), 0.75 + hash(q, s) * 0.5, 0.8 + hash(q, h) * 0.3]); }
  const tm = new T.InstancedMesh(new T.CylinderGeometry(1, 0.8, 1, 9), new T.MeshStandardMaterial({ color: '#b98052', roughness: 0.9 }), trunks.length); tm.castShadow = true; trunks.forEach(([x, y, z, r, h], i) => { M.compose(P.set(x, y, z), Q.identity(), S.set(r, h, r)); tm.setMatrixAt(i, M); }); tm.frustumCulled = false; props.add(tm);
  const lm = new T.InstancedMesh(leafG, leafM, leaves.length); lm.castShadow = true; lm.frustumCulled = false; const eu = new T.Euler(); eu.order = 'YXZ'; const leafAt = (t) => leaves.forEach(([x, y, z, a, tilt, s], i) => { eu.set(tilt + Math.sin(t * 1.1 + i) * 0.05, a, 0); M.compose(P.set(x, y, z), Q.setFromEuler(eu), S.setScalar(s)); lm.setMatrixAt(i, M); }); leafAt(0); props.add(lm);
  env.onChange((n) => { mats.sand.u.sa.value.copy(n.sandA); mats.sand.u.sb.value.copy(n.sandB); for (const m of stoneMats) m.u.uStone.value.copy(n.stone); });
  // 穴の開け閉め
  const holeOf = new Map(); blocks.forEach((b, i) => { if (b.hole >= 0) { const k = `${b.side}:${b.hole}`; (holeOf.get(k) ?? holeOf.set(k, []).get(k)).push(i); } });
  const falling = [];
  const pitI = blocks.map((b, i) => (b.top ? i : -1)).filter((i) => i >= 0);
  return {
    root, mats, blocks, big, props, toWorld, N,
    slot(name) { // 石・獣を置く所（真ん中の下）と大きさ・向き
      if (name === CORE) return { p: new T.Vector3(0, topY - U / 2, 0), size: 9, yaw: 0, side: 4 };
      const s = SIDES.findIndex((x) => x.stones.includes(name)), h = SIDES[s].stones.indexOf(name); const [a, b, n] = HOLES[h]; const c = toWorld(s, a + (n - 1) / 2, b, 1.0); return { p: c.setY(BASE + b * U), size: n * U, yaw: SIDE_YAW[s], side: s };
    },
    hole(side, h, open, anim = false) { for (const i of holeOf.get(`${side}:${h}`)) { const b = blocks[i]; if (!!b.gone === open && !b.fall) continue; if (open && anim) { b.fall = { t: -hash(i) * 0.7 - (b.v - HOLES[h][1]) * 0.08, v: 0, y: 0 }; falling.push(i); } else { b.gone = open; b.push = 0; b.spin = 0; b.fall = null; put(i); } } big.instanceMatrix.needsUpdate = true; },
    tick(dt, t) {
      if (Math.floor(t * 20) % 2 === 0) { leafAt(t); lm.instanceMatrix.needsUpdate = true; }
      for (let k = falling.length - 1; k >= 0; k--) { const i = falling[k], b = blocks[i]; const f = b.fall; if (!f) { falling.splice(k, 1); continue; } f.t += dt; if (f.t > 0) { b.push = Math.min(2.6, f.t * 5); if (f.t > 0.25) { f.v += 30 * dt; f.y += f.v * dt; b.spin = (f.t - 0.25) * (1 + hash(i)); } put(i, f.y); if (b.p.y - f.y < -3) { b.gone = true; b.fall = null; b.push = b.spin = 0; put(i); falling.splice(k, 1); } } }
      if (falling.length) big.instanceMatrix.needsUpdate = true; return falling.length > 0;
    },
    pit(v) { for (const i of pitI) { blocks[i].gone = false; put(i, v); } big.instanceMatrix.needsUpdate = true; },
  };
}
void tileOf;
