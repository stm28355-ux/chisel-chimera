// 一手と、獣の連鎖（ひびき）。純粋な関数。
import { forced, fresh } from './stone.js';
import { BEASTS } from './beasts.js';

// s を書きかえながら、started（いま変わったマスの番号）から連鎖を広げる。
// party：[{ id, gold }]。knows：読める字か。返す物：波の並び [{ i 列, beast, cells:[{id,v}] }]
export function ripple(st, s, started, party, knows, table = BEASTS, axis = -1, lines = null, once = false) { // lines：字が読めた時。マスでなくその字の列から始まり、始めの波だけは受け持ちに関係なく動く
  const waves = []; let front = started.map((id) => ({ id, by: s[id] })); let chain = started.length; let wave = 0; if (lines) front = [{ id: -1 }];
  while (front.length && party.length) {
    const seen = new Map(); wave++;
    if (lines && wave === 1) for (const li of lines) seen.set(li, 3); else for (const f of front) for (const li of st.at[f.id]) { if (!st.clues[li]) continue; if (!seen.has(li)) seen.set(li, f.by); else if (seen.get(li) !== f.by) seen.set(li, 3); }
    const next = []; const acts = [];
    for (const [li, by] of seen) {
      const c = st.clues[li]; if (!knows(c.k)) continue;
      const l = st.lines[li]; let open = 0; for (const id of l.cells) if (!s[id]) open++;
      if (!open) continue;
      for (const b of party) {
        const B = table[b.id]; if (open > (b.gold ? B.gold : B.max)) continue;
        const x = { chain, by, axis, known: l.n - open };
        if (!(lines && wave === 1) && !(by === 3 ? B.on(l, c, { ...x, by: 1 }) || B.on(l, c, { ...x, by: 2 }) : B.on(l, c, x))) continue;
        const F = forced(st, s, li, knows); if (!F.length) break;
        for (const f of F) { s[f.id] = f.v; next.push({ id: f.id, by: f.v }); }
        chain += F.length; acts.push({ i: li, beast: b.id, cells: F, chain });
        break;
      }
    }
    if (acts.length) waves.push(acts);
    if (once) break;
    front = next;
  }
  return { waves, chain };
}
// 打つ前の見込み：この一手が当たっていたら、だれがどの列を仕上げるか（始めの波だけ。続きは打ってのお楽しみ）
export function preview(st, s, cells, v, party, knows, axis = -1, table = BEASTS) { const t = Uint8Array.from(s); const L = cells.filter((id) => !t[id]); if (!L.length) return []; for (const id of L) t[id] = v; return ripple(st, t, L, party, knows, table, axis, null, true).waves[0] ?? []; }
// 人の一手の候補：読める列で決まる所を、となりどうしの1続きごとに
export function strokes(st, s, knows, lines = null) {
  const r = [];
  for (const i of lines ?? st.lines.keys()) {
    const F = forced(st, s, i, knows); if (!F.length) continue;
    const o = st.order[i]; const m = new Map(F.map((f) => [f.id, f.v])); let cur = null;
    for (const id of o) { if (s[id]) continue; const v = m.get(id); if (v && cur && cur.v === v) cur.cells.push(id); else if (v) { cur = { i, v, cells: [id] }; r.push(cur); } else cur = null; } // もう決まったマスは、なぞって越えられる
  }
  return r;
}
export function apply(st, s, stroke, party, knows, table) { for (const id of stroke.cells) s[id] = stroke.v; return ripple(st, s, stroke.cells, party, knows, table, st.lines[stroke.i].axis); }
// 石が全部割れたか（体はひとりでに仕上がる）
export function cleared(st, s, T) { for (let i = 0; i < s.length; i++) if (!s[i] && T[i] === 1) return false; return true; }
// 上手な人：毎回、いちばん長くつながる一手。まっすぐな人（rand を渡す）：決まる所からてきとうに
export function play(st, T, party, knows, { rand = null, start = null, table } = {}) {
  const s = start ? Uint8Array.from(start) : fresh(st);
  let hands = 0, best = 0; const log = []; let auto = 0;
  while (!cleared(st, s, T) && hands < 400) {
    const S = strokes(st, s, knows); if (!S.length) return { hands, best, stuck: true, s, log, auto };
    let pick = null, top = -1, topS = null;
    if (rand) { pick = S[Math.floor(rand() * S.length)]; topS = Uint8Array.from(s); top = apply(st, topS, pick, party, knows, table).chain; }
    else for (const k of S) { const t = Uint8Array.from(s); const c = apply(st, t, k, party, knows, table).chain; if (c > top) { top = c; pick = k; topS = t; } }
    s.set(topS); hands++; best = Math.max(best, top); auto += top - pick.cells.length; log.push({ n: S.length, lines: new Set(S.map((x) => x.i)).size, chain: top });
  }
  return { hands, best, stuck: false, s, log, auto };
}
