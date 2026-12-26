// 彫る石：マスの集まりを1つの命令で描く。面には、その面に直角な列の字が出る。
import * as T from '../vendor/three.module.js';
import { tileOf, paintAtlas, GRID } from './glyphs.js';
import { posOf } from '../core/stone.js';

const lin = (s) => new T.Color(s);
let atlas = null, atlasCv = null;
export function getAtlas(reads) {
  if (!atlas) { atlasCv = document.createElement('canvas'); atlasCv.width = atlasCv.height = 1024; atlas = new T.CanvasTexture(atlasCv); atlas.flipY = false; atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = 8; atlas.generateMipmaps = true; atlas.minFilter = T.LinearMipmapLinearFilter; }
  paintAtlas(atlasCv, reads); atlas.needsUpdate = true; return atlas;
}
// 角を落とした立方体（面の番号と、面の中の位置つき）
function cellGeo(r = 0.055, seg = 3) {
  const g = new T.BoxGeometry(1, 1, 1, seg * 2, seg * 2, seg * 2); const p = g.attributes.position, n = g.attributes.normal; const face = new Float32Array(p.count), uv = new Float32Array(p.count * 2); const v = new T.Vector3(), c = new T.Vector3(); const per = p.count / 6;
  for (let i = 0; i < p.count; i++) {
    face[i] = Math.floor(i / per); uv[i * 2] = g.attributes.uv.getX(i); uv[i * 2 + 1] = g.attributes.uv.getY(i);
    v.fromBufferAttribute(p, i); // 細かい分け目を角に寄せる
    for (const k of ['x', 'y', 'z']) { const a = Math.abs(v[k]); const s = Math.sign(v[k]); if (a > 0.49) continue; if (a > 0.17) v[k] = s * (a > 0.3 ? 0.5 - r * 0.3 : 0.5 - r); }
    const h = 0.5 - r; c.set(T.MathUtils.clamp(v.x, -h, h), T.MathUtils.clamp(v.y, -h, h), T.MathUtils.clamp(v.z, -h, h)); const d = v.clone().sub(c); if (d.lengthSq() > 1e-9) d.normalize(); p.setXYZ(i, c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); n.setXYZ(i, d.x, d.y, d.z);
    const q = [p.getX(i) + 0.5, p.getY(i) + 0.5, p.getZ(i) + 0.5]; const f = face[i]; const [a, b] = f === 0 ? [1 - q[2], q[1]] : f === 1 ? [q[2], q[1]] : f === 2 ? [q[0], 1 - q[2]] : f === 3 ? [q[0], q[2]] : f === 4 ? [q[0], q[1]] : [1 - q[0], q[1]]; uv[i * 2] = a; uv[i * 2 + 1] = b;
  }
  g.setAttribute('aFace', new T.BufferAttribute(face, 1)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
let GEO = null;
function material(tex, col) {
  const m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0 });
  m.uniforms2 = { uAtlas: { value: tex }, uStone: { value: lin('#f3c79a') }, uGlaze: { value: lin(col) }, uGlaze2: { value: lin(col).multiplyScalar(0.55) }, uTime: { value: 0 }, uTop: { value: 0 }, uFade: { value: 0 }, uMate: { value: [0, 1, 2, 3].map(() => lin('#ffffff')) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms2);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aFace; attribute vec3 aLow, aHigh, aHi; attribute vec4 aState;
      flat varying float vTile, vDone, vHi, vRed, vFace; flat varying vec4 vS; varying vec2 vQ; varying vec3 vP; uniform float uTop;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { float t = aFace < 0.5 ? aHigh.x : aFace < 1.5 ? aLow.x : aFace < 2.5 ? aHigh.y : aFace < 3.5 ? aLow.y : aFace < 4.5 ? aHigh.z : aLow.z;
        vHi = aFace < 1.5 ? aHi.x : aFace < 3.5 ? aHi.y : aHi.z; vDone = 0.0; vRed = 0.0; if (t >= 256.0) { vRed = 1.0; t -= 256.0; } if (t >= 128.0) { vDone = 1.0; t -= 128.0; }
        vTile = t; vS = aState; vFace = aFace; vP = position + instanceMatrix[3].xyz; vec2 q = uv - 0.5; if (aFace > 1.5 && aFace < 2.5) { float a = uTop; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); } vQ = q + 0.5; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      flat varying float vTile, vDone, vHi, vRed, vFace; flat varying vec4 vS; varying vec2 vQ; varying vec3 vP; uniform sampler2D uAtlas; uniform vec3 uStone, uGlaze, uGlaze2; uniform float uTime, uFade; uniform vec3 uMate[4]; float gInk = 0.0, vGlow = 0.0; vec3 gMate = vec3(0.0);
      float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vP * 3.0; float gr = n3(q * 7.0) * 0.5 + n3(q * 19.0) * 0.5; float bed = sin(vP.y * 9.0 + n3(q * 0.6) * 3.0) * 0.5 + 0.5;
        vec3 st = uStone * (0.86 + 0.14 * vS.z) * (0.9 + 0.16 * gr) * (0.95 + 0.07 * bed); st = mix(st, st * vec3(0.86, 0.72, 0.66), smoothstep(0.7, 0.85, n3(q * 2.3)) * 0.35);
        float crack = smoothstep(0.035, 0.0, abs(n3(vP * 6.0 + 7.0) - 0.5)); vec3 gz = mix(uGlaze, uGlaze2, smoothstep(0.35, 0.9, n3(vP * 1.7)) * 0.55); gz *= 1.0 - crack * 0.12;
        vec2 e = min(vQ, 1.0 - vQ); float edge = min(e.x, e.y); gz = mix(gz * 1.25, gz, smoothstep(0.0, 0.1, edge));
        st *= mix(0.8, 1.0, smoothstep(0.0, 0.06, edge));
        vec3 c = mix(st, gz, vS.x);
        if (vTile >= 0.0) { vec2 b = vec2(mod(vTile, ${GRID}.0), floor(vTile / ${GRID}.0)); vec2 uv = (b + vec2(vQ.x, 1.0 - vQ.y)) / ${GRID}.0; vec4 g = texture2D(uAtlas, uv); float up = texture2D(uAtlas, uv - vec2(0.0, 0.0022)).a, dn = texture2D(uAtlas, uv + vec2(0.0, 0.0022)).a;
          vec3 ink = g.a > 0.001 ? g.rgb : vec3(0.0); float k = vDone > 0.5 ? 0.16 : 1.0; if (vS.x > 0.5) ink = mix(ink, vec3(0.99, 0.97, 0.88), 0.86);
          c = mix(c, ink, g.a * k); c += (up - g.a) * 0.0 + max(0.0, up - g.a) * 0.0; c *= 1.0 - max(0.0, dn - g.a) * 0.22 * k; c += max(0.0, up - g.a) * 0.22 * k; gInk = g.a * k * vRed; }
        if (vHi > 4.5) { // 仲間の列：5〜8 仕上げる列（太いふち）、15〜18 割るか磨くかの片方なら仕上げる列（細いふち）、25〜28 仕上げるマス
          float b = floor(vHi / 10.0); float k = vHi - b * 10.0; vec3 hc = k < 5.5 ? uMate[0] : k < 6.5 ? uMate[1] : k < 7.5 ? uMate[2] : uMate[3]; float w = b < 0.5 ? 0.17 : 0.1; float beat = 0.5 + 0.5 * sin(uTime * 6.0);
          if (b > 1.5) { c = mix(c, hc, 0.4 + 0.14 * beat); gMate = hc * 0.16; }
          else { if (b < 0.5) c = mix(c, hc, 0.2); c = mix(c, vec3(0.2, 0.08, 0.03), smoothstep(w + 0.045, w + 0.025, edge) * 0.9); c = mix(c, hc, smoothstep(w, w - 0.02, edge)); c = mix(c, vec3(1.0), smoothstep(0.045, 0.03, edge)); gMate = hc * smoothstep(w, w - 0.02, edge) * (b < 0.5 ? 0.35 + 0.35 * beat : 0.2); } }
        else if (vHi > 3.5) { c = mix(c, vec3(1.0, 0.95, 0.75), 0.3); } else if (vHi > 0.5) { float fr = smoothstep(0.1, 0.045, edge); vec3 hc = vHi > 2.5 ? vec3(0.75, 1.0, 0.92) : vHi > 1.5 ? vec3(1.0, 0.82, 0.15) : vec3(1.0, 1.0, 1.0); if (vHi > 2.5) fr = smoothstep(0.17, 0.09, edge); c = mix(c, hc, fr * 0.95); c = mix(c, hc, vHi > 2.5 ? 0.12 : 0.16); if (vHi > 2.5) vGlow = fr; }
        c = mix(c, vec3(1.0), clamp(vS.y, 0.0, 1.0)); c = mix(c, c * 0.72, clamp(vS.w, 0.0, 1.0)); diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.93, 0.13, vS.x); if (vHi > 0.5) roughnessFactor = max(roughnessFactor, 0.4);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (vS.y * 0.8 + gInk * (0.35 + 0.3 * sin(uTime * 3.0)) + (vHi > 3.5 ? 0.08 : vHi > 2.5 ? 0.12 + vGlow * (0.9 + 0.35 * sin(uTime * 5.0)) : vHi > 1.5 ? 0.22 : 0.0)) + gMate;');
  };
  return m;
}

export function makeBlock(st, { color = '#1fb5ad', reads, scale = 1 } = {}) {
  GEO ??= cellGeo(); const geo = GEO.clone(); const n = st.size; const A = (k, i) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * i), i); a.setUsage(T.DynamicDrawUsage); geo.setAttribute(k, a); return a; };
  const low = A('aLow', 3), high = A('aHigh', 3), hi = A('aHi', 3), state = A('aState', 4);
  const mat = material(getAtlas(reads), color); const mesh = new T.InstancedMesh(geo, mat, n); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const root = new T.Group(); root.add(mesh); root.scale.setScalar(scale);
  const [nx, ny, nz] = st.dim; const off = new T.Vector3(-(nx - 1) / 2, 0.5, -(nz - 1) / 2); const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3();
  const pos = Array.from({ length: n }, (_, i) => posOf(st.dim, i)); const cells = new Uint8Array(n); const pop = new Float32Array(n).fill(1); const anim = new Map(); let cut = { axis: 2, side: 1, k: 0 }; let marks = new Map(); const ghost = new Set(); let white = 0;
  for (let i = 0; i < n; i++) state.setXYZW(i, 0, 0, (Math.sin(i * 12.9) * 43758.5) % 1 * 0.5 + 0.5, 0);
  const hidden = (i) => cut.k > 0 && (cut.side > 0 ? pos[i][cut.axis] >= st.dim[cut.axis] - cut.k : pos[i][cut.axis] < cut.k);
  const place = (i) => { const p = pos[i]; const on = cells[i] !== 1 && !hidden(i); const a = anim.get(i); const s = on ? pop[i] * (a?.s ?? 1) * (ghost.has(i) ? 0.34 : 1) : 0; P.set(p[0] + off.x, p[1] + off.y, p[2] + off.z); if (a?.dx) P.add(a.dx); S.setScalar(Math.max(s, 1e-4)); M.compose(P, Q, S); mesh.setMatrixAt(i, M); };
  const all = () => { for (let i = 0; i < n; i++) place(i); mesh.instanceMatrix.needsUpdate = true; };
  function clues(knows) { // 面の字。決まり切った列はうすく
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) {
      const li = st.at[i][a]; const c = st.clues[li]; let t = -1; if (c) { t = tileOf(c); let open = false; for (const id of st.lines[li].cells) if (!cells[id]) { open = true; break; } if (!open) t += 128; else if (c.k !== 'n' && !knows(c.k)) t += 256; }
      const side = c && (c.k === 'ido'); low.setComponent(i, a, side && c.s ? -1 : t); high.setComponent(i, a, side && !c.s ? -1 : t);
    }
    low.needsUpdate = high.needsUpdate = true;
  }
  const box = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(nx, ny, nz)), new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.0 })); box.position.set(0, ny / 2, 0); root.add(box);
  const self = {
    root, mesh, mat, st, cells, pos, center: new T.Vector3(0, ny / 2, 0), get white() { return white; }, covered(i, axis, side) { const p = pos[i]; const d = st.dim[axis]; const step = axis === 0 ? 1 : axis === 1 ? nx : nx * ny; for (let q = p[axis] + side, j = i + side * step; q >= 0 && q < d; q += side, j += side * step) if (cells[j] !== 1 && !hidden(j)) return true; return false; },
    set(list, knows) { for (let i = 0; i < n; i++) { cells[i] = list[i]; state.setX(i, cells[i] === 2 ? 1 : 0); state.setY(i, 0); } anim.clear(); state.needsUpdate = true; clues(knows); all(); },
    clues, get cut() { return cut; }, setCut(c) { cut = { ...cut, ...c }; all(); box.material.opacity = cut.k ? 0.55 : 0; },
    hidden, worldOf: (i, v = new T.Vector3()) => root.localToWorld(v.set(pos[i][0] + off.x, pos[i][1] + off.y, pos[i][2] + off.z)),
    setMates(colors) { colors.forEach((c, i) => mat.uniforms2.uMate.value[i]?.set(c)); },
    // 列の光。lines：Map(列番号 → 1 見ている・2 ヒント・3 受け持ち・5〜8 と 15〜18 は仲間の番号)。marked：Map(マス → 仲間の番号)＝その仲間が仕上げるマス
    glow(map, row = -1, marked = null) { marks = map; for (let i = 0; i < n; i++) { const soft = row >= 0 && st.at[i].includes(row); const k = marked?.get(i); for (let a = 0; a < 3; a++) hi.setComponent(i, a, marks.get(st.at[i][a]) ?? (k !== undefined ? 25 + k : soft ? 4 : 0)); } hi.needsUpdate = true; },
    setGhost(ids) { const old = [...ghost]; ghost.clear(); for (const i of ids) ghost.add(i); if (!old.length && !ghost.size) return; for (const i of [...old, ...ghost]) place(i); mesh.instanceMatrix.needsUpdate = true; },
    setWhite(v) { white = v; for (let i = 0; i < n; i++) state.setY(i, v); state.needsUpdate = true; },
    press(i, v) { state.setW(i, v); state.needsUpdate = true; },
    // 1マス決まる：割れたら消す（かけらは呼ぶ側）、体なら釉薬の色に
    resolve(i, v, dt = 0) { cells[i] = v; state.setW(i, 0); if (v === 2) { state.setX(i, 1); state.setY(i, 1); anim.set(i, { t: -dt, kind: 'glaze', s: 1 }); } state.needsUpdate = true; place(i); mesh.instanceMatrix.needsUpdate = true; },
    shake(i, v = 1) { anim.set(i, { t: 0, kind: 'shake', s: 1, v, dx: new T.Vector3(), y: state.getY(i) }); },
    pick(ray) { // 光線が最初に当たるマスと面
      const inv = root.matrixWorld.clone().invert(); const o = ray.origin.clone().applyMatrix4(inv), d = ray.direction.clone().transformDirection(inv); o.sub(off).addScalar(0.5); // マスの角を整数に
      let t0 = -Infinity, t1 = Infinity, ax = 0; for (let a = 0; a < 3; a++) { const O = o.getComponent(a), D = d.getComponent(a); if (Math.abs(D) < 1e-9) { if (O < 0 || O > st.dim[a]) return null; continue; } let p = -O / D, q = (st.dim[a] - O) / D; if (p > q) [p, q] = [q, p]; if (p > t0) { t0 = p; ax = a; } t1 = Math.min(t1, q); }
      if (t0 > t1 || t1 < 0) return null; let t = Math.max(t0, 0); const c = [0, 1, 2].map((a) => Math.max(0, Math.min(st.dim[a] - 1, Math.floor(o.getComponent(a) + d.getComponent(a) * t + (a === ax ? Math.sign(d.getComponent(a)) * 1e-4 : 0)))));
      for (let g = 0; g < 30; g++) { const i = c[0] + nx * (c[1] + ny * c[2]); if (cells[i] !== 1 && !hidden(i)) return { id: i, axis: ax, side: -Math.sign(d.getComponent(ax)) || 1, c: [...c], layer: c[ax] };
        let bt = Infinity, ba = 0; for (let a = 0; a < 3; a++) { const D = d.getComponent(a); if (Math.abs(D) < 1e-9) continue; const e = ((D > 0 ? c[a] + 1 : c[a]) - o.getComponent(a)) / D; if (e < bt) { bt = e; ba = a; } } t = bt; ax = ba; c[ba] += Math.sign(d.getComponent(ba)); if (c[ba] < 0 || c[ba] >= st.dim[ba]) return null; }
      return null;
    },
    pickLayer(ray, axis, side, layer) { // なぞっている間：始めの面の高さの平らな所で当てる
      const inv = root.matrixWorld.clone().invert(); const o = ray.origin.clone().applyMatrix4(inv), d = ray.direction.clone().transformDirection(inv); o.sub(off).addScalar(0.5); const D = d.getComponent(axis); if (Math.abs(D) < 1e-6) return null; const t = ((side > 0 ? layer + 1 : layer) - o.getComponent(axis)) / D; if (t < 0) return null; let out = 0; const c = [0, 1, 2].map((a) => { if (a === axis) return layer; const f = o.getComponent(a) + d.getComponent(a) * t; out = Math.max(out, -f, f - st.dim[a]); return Math.max(0, Math.min(st.dim[a] - 1, Math.floor(f))); }); return { c, out }; // out：石の外へ何マスぶん出たか
    },
    tick(dt, time, yaw = 0) {
      mat.uniforms2.uTime.value = time; mat.uniforms2.uTop.value = -Math.round(yaw / (Math.PI / 2)) * Math.PI / 2; let mv = false;
      for (const [i, a] of anim) { a.t += dt; const k = Math.max(0, a.t); mv = true; if (a.kind === 'glaze') { const q = Math.min(1, k / 0.45); a.s = 1 + Math.sin(q * Math.PI) * 0.16; state.setY(i, 1 - q); if (q >= 1) anim.delete(i); } else { const q = Math.min(1, k / 0.4); state.setY(i, a.y * (1 - q)); a.dx.set(Math.sin(k * 90), Math.sin(k * 77 + 1), Math.cos(k * 83)).multiplyScalar(0.05 * (1 - q) * a.v); if (q >= 1) { a.dx.set(0, 0, 0); anim.delete(i); } } place(i); }
      if (mv) { mesh.instanceMatrix.needsUpdate = true; state.needsUpdate = true; }
    },
    dispose() { root.removeFromParent(); geo.dispose(); mat.dispose(); mesh.dispose(); box.geometry.dispose(); },
  };
  return self;
}
