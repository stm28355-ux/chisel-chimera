// 石工の台：回る台・足もとの石・道具。彫る石はこの台の上に乗る。
import * as T from '../vendor/three.module.js';
import { stoneMat, roundBox } from './world.js';
export const TABLE = 1.5; // 台の上の高さ
export function makeSite(scene) {
  const g = new T.Group(); scene.add(g); const m = stoneMat(); const dark = stoneMat({ color: '#d9a27c' }); const glaze = new T.MeshStandardMaterial({ color: '#1fa7a8', roughness: 0.15 }); const gold = new T.MeshStandardMaterial({ color: '#f2b63c', roughness: 0.3, metalness: 0.6 });
  const cyl = (r1, r2, h, y, mat, seg = 48) => { const c = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), mat); c.position.y = y + h / 2; c.castShadow = c.receiveShadow = true; return c; };
  g.add(cyl(5.6, 6.0, 0.5, -0.15, m), cyl(4.9, 5.2, 0.45, 0.32, dark));
  const turn = new T.Group(); g.add(turn); turn.add(cyl(4.35, 4.35, 0.62, 0.78, m), cyl(4.42, 4.42, 0.1, 1.05, glaze), cyl(4.2, 4.3, 0.1, 1.4, dark));
  const box = roundBox(0.1); const nt = 24; const teeth = new T.InstancedMesh(box, glaze, nt); const M = new T.Matrix4(); for (let i = 0; i < nt; i++) { const a = (i / nt) * Math.PI * 2; M.makeRotationY(a); M.setPosition(Math.sin(a) * 4.36, 0.92, Math.cos(a) * 4.36); M.multiply(new T.Matrix4().makeScale(i % 6 ? 0.22 : 0.5, 0.18, 0.16)); teeth.setMatrixAt(i, M); } turn.add(teeth);
  const arrow = new T.Group(); g.add(arrow); // 台を回せる印
  const tools = new T.Group(); g.add(tools); { const h = new T.Mesh(new T.CylinderGeometry(0.16, 0.2, 2.6, 10), new T.MeshStandardMaterial({ color: '#a8663c', roughness: 0.7 })); h.rotation.z = 1.25; h.position.set(6.7, 0.75, 1.6); const k = new T.Mesh(box, new T.MeshStandardMaterial({ color: '#8d97a8', roughness: 0.35, metalness: 0.7 })); k.scale.set(0.9, 1.5, 0.9); k.position.set(7.9, 1.0, 1.6); k.rotation.z = 1.25; for (const q of [h, k]) { q.castShadow = true; tools.add(q); } }
  void gold;
  return { root: g, turn, tools, dispose() { g.removeFromParent(); } };
}
