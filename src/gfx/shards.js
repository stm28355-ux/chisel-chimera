// 石のかけら・ほこり・釉薬の光。前もって作った数だけを使い回す。
import * as T from '../vendor/three.module.js';
export function makeShards(scene, max = 700) {
  const g = new T.IcosahedronGeometry(0.5, 0); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 0.75 + 0.5 * Math.abs(Math.sin(Math.round(x * 50) * 1.3 + Math.round(y * 50) * 2.1 + Math.round(z * 50) * 3.7)); p.setXYZ(i, x * k, y * k * 0.8, z * k); } g.computeVertexNormals(); }
  const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), max); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = true; m.frustumCulled = false; m.count = max; const L = []; let at = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), E = new T.Euler(); M.makeScale(0, 0, 0);
  for (let i = 0; i < max; i++) { m.setMatrixAt(i, M); m.setColorAt(i, new T.Color('#fff')); L.push(null); } scene.add(m); const col = new T.Color();
  let seed = 1; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return {
    burst(p, { n = 7, color = '#f3c79a', size = 0.3, speed = 3, dir = null, floor = 0, up = 2.2, life = 1.1 } = {}) {
      for (let k = 0; k < n; k++) { const i = at; at = (at + 1) % max; const s = size * (0.35 + r() * 0.8); L[i] = { p: p.clone().add(new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(size * 2)), v: new T.Vector3(r() - 0.5, r() * 0.7, r() - 0.5).multiplyScalar(speed * 2), s, a: new T.Euler(r() * 6, r() * 6, r() * 6), w: new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(14), t: 0, life: life * (0.7 + r() * 0.6), floor }; L[i].v.y += up; if (dir) L[i].v.addScaledVector(dir, speed); col.set(color).multiplyScalar(0.8 + r() * 0.35); m.setColorAt(i, col); }
      m.instanceColor.needsUpdate = true;
    },
    tick(dt) { let any = false; for (let i = 0; i < max; i++) { const q = L[i]; if (!q) continue; any = true; q.t += dt; q.v.y -= 13 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < q.floor + q.s * 0.4) { q.p.y = q.floor + q.s * 0.4; q.v.y *= -0.35; q.v.x *= 0.6; q.v.z *= 0.6; q.w.multiplyScalar(0.5); } q.a.x += q.w.x * dt; q.a.y += q.w.y * dt; q.a.z += q.w.z * dt; const k = q.t / q.life; if (k >= 1) { L[i] = null; M.makeScale(0, 0, 0); m.setMatrixAt(i, M); continue; } S.setScalar(q.s * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1)); M.compose(q.p, Q.setFromEuler(E.copy(q.a)), S); m.setMatrixAt(i, M); } if (any) m.instanceMatrix.needsUpdate = true; },
  };
}

// 獣から石へ飛ぶ光（だれがどこを仕上げたか）。弧をえがき、尾を引く
export function makeBolts(scene, max = 40, tail = 7) {
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshBasicMaterial({ toneMapped: false }), max * tail); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), col = new T.Color(), white = new T.Color('#fff'); const L = Array(max).fill(null); let at = 0; M.makeScale(0, 0, 0);
  for (let i = 0; i < max * tail; i++) { m.setMatrixAt(i, M); m.setColorAt(i, white); } scene.add(m);
  return {
    shoot(from, to, color, dur, size) { const i = at; at = (at + 1) % max; L[i] = { a: from.clone(), b: to.clone(), h: Math.max(0.5, from.distanceTo(to) * 0.1), t: 0, dur, size }; col.set(color).lerp(white, 0.08); for (let j = 0; j < tail; j++) m.setColorAt(i * tail + j, j ? col : white); m.instanceColor.needsUpdate = true; },
    tick(dt) { let any = false; for (let i = 0; i < max; i++) { const q = L[i]; if (!q) continue; any = true; q.t += dt; const end = q.t > q.dur * 1.5; for (let j = 0; j < tail; j++) { const k = Math.min(1, Math.max(0, q.t / q.dur - j * 0.075)); P.lerpVectors(q.a, q.b, k); P.y += Math.sin(k * Math.PI) * q.h; const s = end || k <= 0 || k >= 1 ? 0 : q.size * (1 - j / (tail + 1)); M.compose(P, Q, S.setScalar(s)); m.setMatrixAt(i * tail + j, M); } if (end) L[i] = null; } if (any) m.instanceMatrix.needsUpdate = true; },
  };
}
