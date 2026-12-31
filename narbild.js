// Närbild: hålet och dess grannar i rätt storlek och på rätt avstånd, som man ser dem på plats.
import { STATUS, slagKort } from './delad.js';
const NS = 'http://www.w3.org/2000/svg', RADIE = 1.5;
const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
const nr = (n) => n.toFixed(2).replace('.', ',');
/** Åt vilket håll x ökar när man står på väggens ena sida. sida '+' = där koordinaten tvärs väggen är störst. */
const riktning = (x, sida) => ((x.langs === 'y') === (sida === '+') ? 1 : -1);

/** Hål inom 1,5 m som sitter i samma vägg eller samma bjälklag, närmast först. */
export function grannar(x, alla, sida) {
  if (x.i === 'vägg' && !x.langs || x.nytt && x.i === 'vägg') return [];
  const vagg = x.i === 'vägg', tvars = x.langs === 'y' ? 'x' : 'y', langs = x.langs === 'y' ? 'y' : 'x', r = vagg ? riktning(x, sida) : 1, ut = [];
  for (const g of alla) {
    if (g.id === x.id || g.i !== x.i) continue; let u, v;
    if (vagg) { if (g.nytt || g.langs !== x.langs || Math.abs(g[tvars] - x[tvars]) > .5) continue; u = (g[langs] - x[langs]) * r; v = g.z - x.z; }
    else { if (Math.abs(g.z - x.z) > .6) continue; u = g.x - x.x; v = g.y - x.y; }
    const d = Math.hypot(u, v); if (d <= RADIE) ut.push({ g, u, v, d });
  }
  return ut.sort((a, b) => a.d - b.d || a.g.id.localeCompare(b.g.id)).slice(0, 12);
}
const mot = (nat, v, plus) => (plus ? nat.find(([p]) => p > v + .01) : nat.findLast(([p]) => p < v - .01))?.[1];
/** Avståndet i ord: "0,35 m till höger, 0,10 m högre" eller "0,35 m mot linje D". */
export function avstand(x, { u, v }, P) {
  const d = [];
  if (Math.abs(u) >= .02) { const l = x.i === 'vägg' ? null : mot(P.natX, x.x, u > 0); d.push(`${nr(Math.abs(u))} m ${l ? 'mot linje ' + l : u > 0 ? 'till höger' : 'till vänster'}`); }
  if (Math.abs(v) >= .02) { const l = x.i === 'vägg' ? null : mot(P.natY, x.y, v > 0); d.push(`${nr(Math.abs(v))} m ${x.i === 'vägg' ? (v > 0 ? 'högre upp' : 'längre ner') : l ? 'mot linje ' + l : v > 0 ? 'uppåt på ritningen' : 'nedåt på ritningen'}`); }
  return d.join(', ') || 'Samma läge';
}
export function narbild(x, gg) {
  const m = (h) => { const b = Math.max(.04, (h.b || 100) / 1000), k = h.typ === 'Runt' ? b : Math.max(.04, (h.h || h.b || 100) / 1000); return x.i !== 'vägg' && h.langs === 'y' ? [k, b] : [b, k]; };
  const alla = [{ g: x, u: 0, v: 0 }, ...gg]; let a = [0, 0, 0, 0];
  for (const { g, u, v } of alla) { const [b, k] = m(g); a = [Math.min(a[0], u - b / 2), Math.min(a[1], -v - k / 2), Math.max(a[2], u + b / 2), Math.max(a[3], -v + k / 2)]; }
  // skala: 340 punkter bred bild, aldrig högre än 230
  const s = Math.min(270 / (a[2] - a[0] || .1), 180 / (a[3] - a[1] || .1), 700), B = 340, H = Math.max(110, (a[3] - a[1]) * s + 50), ox = B / 2 - (a[0] + a[2]) / 2 * s, oy = H / 2 - (a[1] + a[3]) / 2 * s;
  const svg = el('svg', { viewBox: `0 0 ${B} ${H}`, role: 'img', 'aria-label': `Närbild på ${x.id} och ${gg.length} hål intill` }), former = el('g'), ord = el('g'), tagna = [];
  const fri = (r) => r[0] > 1 && r[2] < B - 1 && r[1] > 1 && r[3] < H - 1 && !tagna.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
  const lagen = alla.map(({ g, u, v }, i) => { const [b, k] = m(g).map(t => Math.max(7, t * s)); return { g, i, x: ox + u * s, y: oy - v * s, b, k }; });
  for (const o of [...lagen].sort((a, b) => !a.i - !b.i || b.b * b.k - a.b * a.k)) { const c = o.i ? '' : ' den'; former.append(o.g.typ === 'Runt' ? el('circle', { cx: o.x, cy: o.y, r: o.b / 2, class: 'hal' + c, 'stroke-width': 1.5 }) : el('rect', { x: o.x - o.b / 2, y: o.y - o.k / 2, width: o.b, height: o.k, class: 'hal' + c, 'stroke-width': 1.5 })); }
  for (const o of lagen) tagna.push([o.x - o.b / 2, o.y - o.k / 2, o.x + o.b / 2, o.y + o.k / 2]);
  for (const o of lagen) {
    const korta = o.i ? String(o.i) : 'Det här', langa = o.i ? `${o.i} ${slagKort(o.g.system)}` : korta; let klar = false;
    for (const t of [langa, korta]) { const w = t.length * 7.6; for (const [dx, dy] of [[o.b / 2 + 4 + w / 2, 0], [-o.b / 2 - 4 - w / 2, 0], [0, -o.k / 2 - 9], [0, o.k / 2 + 9], [o.b / 2 + w / 2, -o.k / 2 - 6], [o.b / 2 + w / 2, o.k / 2 + 6], [-o.b / 2 - w / 2, -o.k / 2 - 6], [-o.b / 2 - w / 2, o.k / 2 + 6]]) { const r = [o.x + dx - w / 2, o.y + dy - 7, o.x + dx + w / 2, o.y + dy + 7]; if (!fri(r)) continue; tagna.push(r); ord.append(el('text', { x: o.x + dx, y: o.y + dy + 4.5, 'text-anchor': 'middle', 'font-size': 13, 'stroke-width': 3, ...(o.i ? {} : { class: 'dentext' }) }, t)); klar = true; break; } if (klar) break; }
    if (!klar) ord.append(el('text', { x: o.x, y: o.y + 4.5, 'text-anchor': 'middle', 'font-size': 13, 'stroke-width': 3 }, korta));
  }
  svg.append(former, ord); return svg;
}
