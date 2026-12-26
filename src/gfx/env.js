// 空・光・時間（朝・昼・夕・夜）。1つの世界を、時間の色で塗りかえる。
import * as T from '../vendor/three.module.js';
const C = (s) => new T.Color(s);
export const TIMES = {
  asa: { top: '#3f9fd8', mid: '#ffc3a6', low: '#ffe9b8', sun: '#ffd9a0', dir: [-0.6, 0.5, 0.62], sunI: 2.5, amb: '#a9c4f2', ambI: 0.95, sandA: '#ffc489', sandB: '#e07f63', fog: '#ffcfae', stone: '#f2b47c', star: 0 },
  hiru: { top: '#0f86cf', mid: '#5fd0e6', low: '#d6f6ea', sun: '#fff2d0', dir: [0.35, 0.8, 0.55], sunI: 2.7, amb: '#a8dcf2', ambI: 0.95, sandA: '#ffd98a', sandB: '#e8a052', fog: '#bfeae6', stone: '#f7c586', star: 0 },
  yuu: { top: '#5a3fa0', mid: '#ff8a5c', low: '#ffd27a', sun: '#ffc78a', dir: [0.72, 0.46, 0.5], sunI: 2.7, amb: '#cba4f0', ambI: 1.35, sandA: '#ffb476', sandB: '#c4608a', fog: '#ff9d78', stone: '#f0a878', star: 0.15 },
  yoru: { top: '#101a4e', mid: '#2b4a92', low: '#5a86b8', sun: '#cfe0ff', dir: [-0.4, 0.75, 0.5], sunI: 1.9, amb: '#6f8cf0', ambI: 1.25, sandA: '#7f93d6', sandB: '#414f96', fog: '#36549a', stone: '#b9b2d6', star: 1 },
  shin: { top: '#0a3a52', mid: '#18a29a', low: '#ffe08a', sun: '#fff0c0', dir: [0.1, 0.8, 0.6], sunI: 2.6, amb: '#86e0d2', ambI: 1.0, sandA: '#ffd07a', sandB: '#c9744c', fog: '#5fc0b0', stone: '#f5bf74', star: 0.6 },
};
// 日の光は、その時間の面が明るく見える向きに回しておく（朝の面は手前、昼の面は右 …）
['asa', 'hiru', 'yuu', 'yoru'].forEach((k, i) => { const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][i]; const [x, y, z] = TIMES[k].dir; TIMES[k].dir = [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]; });
const skyMat = () => new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: C('#fff') }, mid: { value: C('#fff') }, low: { value: C('#fff') }, sun: { value: C('#fff') }, dir: { value: new T.Vector3(0, 1, 0) }, star: { value: 0 }, t: { value: 0 } },
  vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec3 v; uniform vec3 top, mid, low, sun, dir; uniform float star, t;
  float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
  void main(){ vec3 d = normalize(v); float y = d.y;
    vec3 c = mix(low, mid, smoothstep(-0.02, 0.22, y)); c = mix(c, top, smoothstep(0.16, 0.75, y));
    float s = max(dot(d, normalize(dir)), 0.0); c += sun * (pow(s, 900.0) * 6.0 + pow(s, 30.0) * 0.25 + pow(s, 5.0) * 0.12);
    // うすい横雲
    float w = sin(d.x * 9.0 + d.z * 4.0 + t * 0.02) * 0.5 + sin(d.x * 23.0 - d.z * 11.0) * 0.25; float band = smoothstep(0.10, 0.0, abs(y - 0.17 - w * 0.035)) * smoothstep(0.2, 0.9, 0.5 + w); c = mix(c, vec3(1.0), band * 0.28 * (1.0 - star * 0.7));
    if (star > 0.0) { vec3 g = floor(d * 90.0); float r = h(g); float q = smoothstep(0.992, 1.0, r) * smoothstep(0.05, 0.5, y); vec3 f = fract(d * 90.0) - 0.5; c += vec3(1.0, 0.96, 0.85) * q * star * smoothstep(0.35, 0.0, length(f)) * (1.3 + sin(t * 2.0 + r * 900.0) * 0.6) * 1.6; }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`,
});
export function makeEnv(scene, R) {
  const sky = new T.Mesh(new T.SphereGeometry(900, 32, 24), skyMat()); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  const sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const amb = new T.HemisphereLight('#fff', '#e0a070', 1.2); scene.add(amb);
  scene.fog = new T.Fog('#fff', 60, 420);
  const pm = new T.PMREMGenerator(R); const maps = new Map();
  const bake = (id) => { // 釉薬に映る空。時間ごとに1枚
    if (maps.has(id)) return maps.get(id); const P = TIMES[id]; const s = new T.Scene(); const m = skyMat();
    for (const k of ['top', 'mid', 'low', 'sun']) m.uniforms[k].value = C(P[k]); m.uniforms.dir.value.set(...P.dir);
    s.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), m)); const g = new T.Mesh(new T.CircleGeometry(49, 24), new T.MeshBasicMaterial({ color: P.sandB })); g.rotation.x = -Math.PI / 2; g.position.y = -4; s.add(g);
    for (const [x, y, z, w, h] of [[-9, 9, 8, 7, 5], [10, 6, 10, 3, 9], [0, 14, -4, 10, 4]]) { const q = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide })); q.material.color.multiplyScalar(3); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); }
    const e = pm.fromScene(s, 0.02).texture; maps.set(id, e); return e;
  };
  const now = {}; const tgt = {}; let cur = null; const hooks = [];
  const keys = ['top', 'mid', 'low', 'sun', 'amb', 'sandA', 'sandB', 'fog', 'stone'];
  const put = () => {
    for (const k of ['top', 'mid', 'low', 'sun']) sky.material.uniforms[k].value.copy(now[k]);
    sky.material.uniforms.dir.value.copy(now.dir); sky.material.uniforms.star.value = now.star; sun.color.copy(now.sun); sun.intensity = now.sunI; amb.color.copy(now.amb); amb.groundColor.copy(now.sandB); amb.intensity = now.ambI; scene.fog.color.copy(now.fog);
    for (const h of hooks) h(now);
  };
  return {
    sky, sun, amb, now, onChange: (h) => { hooks.push(h); if (cur) h(now); },
    set(id, snap = false) {
      if (id === cur && !snap) return; cur = id; const P = TIMES[id]; for (const k of keys) tgt[k] = C(P[k]); tgt.dir = new T.Vector3(...P.dir).normalize(); for (const k of ['sunI', 'ambI', 'star']) tgt[k] = P[k];
      scene.environment = bake(id); scene.environmentIntensity = id === 'yoru' ? 0.6 : id === 'yuu' ? 0.5 : 0.36;
      if (snap || !now.dir) { for (const k of keys) now[k] = tgt[k].clone(); now.dir = tgt.dir.clone(); for (const k of ['sunI', 'ambI', 'star']) now[k] = tgt[k]; put(); }
    },
    get id() { return cur; },
    tick(dt, t, focus, size) {
      sky.material.uniforms.t.value = t; const a = 1 - Math.exp(-dt * 2.2); let moved = false;
      if (cur) { for (const k of keys) if (Math.abs(now[k].r - tgt[k].r) + Math.abs(now[k].g - tgt[k].g) + Math.abs(now[k].b - tgt[k].b) > 0.002) { now[k].lerp(tgt[k], a); moved = true; } if (now.dir.distanceTo(tgt.dir) > 0.002) { now.dir.lerp(tgt.dir, a).normalize(); moved = true; } for (const k of ['sunI', 'ambI', 'star']) now[k] += (tgt[k] - now[k]) * a; if (moved) put(); }
      sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(now.dir, size * 3); const c = sun.shadow.camera; if (c.right !== size) { c.left = c.bottom = -size; c.right = c.top = size; c.near = 0.5; c.far = size * 7; c.updateProjectionMatrix(); }
    },
  };
}
