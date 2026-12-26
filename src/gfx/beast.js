// 獣の材質（釉薬）と、置き方・動き
import * as T from '../vendor/three.module.js';
import { load, got } from './assets.js';
let mat = null;
export function glazeMat() {
  if (mat) return mat; mat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.6 });
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;'); // 貫入（細かいひび）と、ふちの光
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); } float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n { float c = smoothstep(0.03, 0.0, abs(n3(vO * 3.2 + 4.0) - 0.5)); diffuseColor.rgb *= 1.0 - c * 0.10; diffuseColor.rgb *= 0.94 + 0.12 * n3(vO * 1.4); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float f = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 3.0); totalEmissiveRadiance += (diffuseColor.rgb * 0.6 + 0.12) * f * 0.55; }'); };
  return mat;
}
export async function beastMesh(name) { const g = await load('獣', name); const m = new T.Mesh(g, glazeMat()); m.castShadow = m.receiveShadow = true; const o = new T.Group(); o.add(m); o.userData = { name, mesh: m, t0: (name.charCodeAt(0) * 7 + name.length * 3) % 10, jump: 0 }; return o; }
export const ready = (name) => !!got('獣', name);
// 息をするように少しのびちぢみ。jump：はねる（秒）
export function live(o, dt, t) { const u = o.userData, m = u.mesh; const b = Math.sin((t + u.t0) * 2.1) * 0.018; let y = 0, s = 1; if (u.jump > 0) { u.jump = Math.max(0, u.jump - dt * 1.9); const k = 1 - u.jump; y = Math.sin(k * Math.PI) * (u.high ?? 0.9); s = 1 + Math.sin(k * Math.PI * 2) * 0.12; } m.scale.set(1 / Math.sqrt(s) * (1 - b * 0.5), s * (1 + b), 1 / Math.sqrt(s) * (1 - b * 0.5)); m.position.y = y; m.rotation.y = Math.sin((t + u.t0) * 0.7) * 0.05; }
