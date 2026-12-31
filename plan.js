// Planritning i SVG: dra för att flytta, nyp eller scrolla för att zooma, tryck på ett hål för att öppna det.
import { lage, slagKod, slagKort } from './delad.js';
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; return e; };
export function skapaPlan(yta, { valj, plats }) {
  const svg = el('svg', { class: 'plan', role: 'group', 'aria-label': 'Planritning' }); yta.append(svg);
  const gB = el('g'), gR = el('g'), gH = el('g'); svg.append(gB, gR, gH);
  let P = null, hal = [], vald = null, v = { x: 0, y: 0, k: 10 }, placera = false; const pek = new Map(); let start = null;
  const W = () => svg.clientWidth || 1, H = () => svg.clientHeight || 1;
  const rita = () => { gB.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`); const sma = hal.length > 150 && v.k < 14, sk = sma ? Math.max(.4, v.k / 18) : 1; svg.classList.toggle('sma', sma); // många hål på en liten bild: mindre prickar
    for (const m of gH.children) m.setAttribute('transform', `translate(${v.x + m.__h.x * v.k} ${v.y + (P.djup - m.__h.y) * v.k}) scale(${m.__h.id === vald ? 1 : sk})`); etiketter(); };
  const skarm = (x, y) => [v.x + x * v.k, v.y + (P.djup - y) * v.k];
  /** Rumsnamn och hålnamn visas bara där de får plats, så att de aldrig ligger på varandra. */
  function etiketter() {
    const tagna = [], fri = (r) => !tagna.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
    const nara = v.k > 24, mm = [...gH.children].map(m => { const [x, y] = skarm(m.__h.x, m.__h.y); return { m, x, y }; }).filter(o => o.x > -90 && o.y > -20 && o.x < W() + 90 && o.y < H() + 20);
    if (nara) for (const o of mm) tagna.push([o.x - 12, o.y - 11, o.x + 12, o.y + 11]);
    for (const { m, x, y } of mm.sort((a, b) => (b.m.__h.id === vald) - (a.m.__h.id === vald))) {
      const t = m.__t, b = m.__b, arV = m.__h.id === vald, hoger = [x + 14, y - 8, x + 18 + b, y + 8], vanster = [x - 18 - b, y - 8, x - 14, y + 8];
      const r = !nara && !arV ? null : fri(hoger) || arV ? hoger : fri(vanster) ? vanster : null; t.style.display = r ? '' : 'none';
      if (r) { tagna.push(r); t.setAttribute('x', r === hoger ? 15 : -15); t.style.textAnchor = r === hoger ? 'start' : 'end'; }
    }
    for (const g of gR.children) {
      const r = g.__r, [x, y] = skarm(r.x, r.y), plats = r.bredd * v.k, bn = r.namn.length * 7.2, bb = (r.nr || '').length * 7.2;
      g.setAttribute('transform', `translate(${x} ${y})`); const hela = plats > bn + 4, bara = plats > bb + 4 && !!r.nr, w = hela ? Math.max(bn, bb) : bb, ruta = [x - w / 2, y - 12, x + w / 2, y + (hela ? 18 : 6)];
      const ok = (hela || bara) && v.k * r.hojd > 16 && (!nara || fri(ruta)); g.style.display = ok ? '' : 'none'; g.lastChild.style.display = hela ? '' : 'none'; if (ok) tagna.push(ruta);
    }
  }
  const passa = () => { if (!P) return; const pad = 34; v.k = Math.min((W() - pad * 2) / P.bredd, (H() - pad * 2) / P.djup); if (!(v.k > 0)) v.k = 1; v.x = (W() - P.bredd * v.k) / 2; v.y = (H() - P.djup * v.k) / 2; rita(); };
  const zooma = (f, x, y) => { const k = Math.min(200, Math.max(3, v.k * f)); f = k / v.k; v = { k, x: x - (x - v.x) * f, y: y - (y - v.y) * f }; rita(); };
  let sistW = 0; const ro = new ResizeObserver(() => { if (W() < 20) return; if (Math.abs(W() - sistW) > 60 || !sistW) { sistW = W(); passa(); } else rita(); }); ro.observe(svg);
  svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(); zooma(Math.exp(-e.deltaY * .0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  const pos = (e) => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  svg.addEventListener('pointerdown', e => { pek.set(e.pointerId, pos(e)); if (pek.size === 1) start = { ...pos(e), rort: 0 }; else if (start) start.rort = 99; });
  svg.addEventListener('pointermove', e => {
    const f = pek.get(e.pointerId); if (!f) return; const n = pos(e);
    if (pek.size === 1) { start.rort += Math.hypot(n.x - f.x, n.y - f.y); if (start.rort > 8) { svg.setPointerCapture(e.pointerId); v.x += n.x - f.x; v.y += n.y - f.y; rita(); } }
    else { const [a, b] = [...pek.entries()].filter(([i]) => i !== e.pointerId)[0] ?? []; if (b) { const d0 = Math.hypot(f.x - b.x, f.y - b.y), d1 = Math.hypot(n.x - b.x, n.y - b.y); v.x += (n.x - f.x) / 2; v.y += (n.y - f.y) / 2; if (d0 > 4) zooma(d1 / d0, (n.x + b.x) / 2, (n.y + b.y) / 2); } }
    pek.set(e.pointerId, n);
  });
  const slut = (e) => {
    const n = pos(e); const klick = e.type === 'pointerup' && pek.size === 1 && start && start.rort <= 8; pek.delete(e.pointerId); if (!klick || !P) return;
    if (placera) { const x = (n.x - v.x) / v.k, y = P.djup - (n.y - v.y) / v.k; if (x >= -1 && y >= -1 && x <= P.bredd + 1 && y <= P.djup + 1) plats(+x.toFixed(2), +y.toFixed(2)); return; }
    const tr = hal.map(h => { const [x, y] = skarm(h.x, h.y); return [Math.hypot(x - n.x, y - n.y), h.id]; }).filter(([d]) => d < 26).sort((a, b) => a[0] - b[0]);
    if (tr.length) valj(tr.filter(([d]) => d < Math.max(18, tr[0][0] + 10)).map(([, id]) => id));
  };
  svg.addEventListener('pointerup', slut); svg.addEventListener('pointercancel', slut);
  return {
    satt(plan, lista, valt) {
      const nytt = P !== plan; P = plan; hal = lista; vald = valt;
      if (nytt) {
        gB.replaceChildren(el('rect', { x: 0, y: 0, width: P.bredd, height: P.djup, class: 'golv' }));
        for (const r of P.rum) if (r.yta) gB.append(el('path', { d: r.yta.map(l => 'M' + l.map(([x, y]) => `${x} ${+(P.djup - y).toFixed(3)}`).join('L') + 'Z').join(''), class: 'rumyta' }));
        for (const [x, n] of P.natX) gB.append(el('line', { x1: x, x2: x, y1: -1.2, y2: P.djup, class: 'nat' }), el('text', { x, y: -1.6, class: 'nattext' }, n));
        for (const [y, n] of P.natY) gB.append(el('line', { x1: -1.2, x2: P.bredd, y1: P.djup - y, y2: P.djup - y, class: 'nat' }), el('text', { x: -1.8, y: P.djup - y + .35, class: 'nattext' }, n));
        for (const [a, b, c, d, t] of P.vaggar) gB.append(el('line', { x1: a, y1: P.djup - b, x2: c, y2: P.djup - d, class: 'vagg', 'stroke-width': t }));
        gR.replaceChildren(...P.rum.map(r => { const xx = r.yta?.[0].map(p => p[0]) ?? [r.x - 2, r.x + 2], yy = r.yta?.[0].map(p => p[1]) ?? [r.y - 2, r.y + 2], g = el('g', { class: 'rum' }); g.__r = { ...r, bredd: Math.max(...xx) - Math.min(...xx), hojd: Math.max(...yy) - Math.min(...yy) }; g.append(el('text', { y: 0, class: 'rnr' }, r.nr || ''), el('text', { y: r.nr ? 14 : 0 }, r.namn)); return g; }));
      }
      gH.replaceChildren(...hal.map(h => {
        const s = lage(h), g = el('g', { class: 'mark' + (h.id === vald ? ' vald' : '') + (h.status ? '' : h.foto === 'ok' ? ' ej fotook' : ' ej') + (h.konflikt ? ' konflikt' : ''), style: `--s:${s.farg}` });
        g.__h = h; g.append(el('circle', { r: 17, class: 'ring' }), h.i === 'vägg' ? el('circle', { r: 9.5, class: 'prick' }) : el('rect', { x: -9, y: -9, width: 18, height: 18, rx: 3, class: 'prick' }), el('text', { y: 4, class: 'tecken' }, slagKod(h.system)));
        if (h.status) g.append(el('circle', { cx: 9, cy: -9, r: 7, class: 'mbrick' }), el('text', { x: 9, y: -5.5, class: 'mtecken' }, s.tecken));
        const namn = `${slagKort(h.system)} ${h.b ? (h.typ === 'Runt' ? 'Ø' + h.b : h.h ? h.b + '×' + h.h : h.b) : h.id}`; g.__b = namn.length * 7.4; g.__t = el('text', { x: 15, y: 4.5, class: 'namn' }, namn); g.append(g.__t); return g;
      }));
      nytt && W() > 20 ? passa() : rita();
    },
    visa(h, k = 26) { v.k = Math.max(v.k, k); v.x = W() / 2 - h.x * v.k; v.y = H() / 2 - (P.djup - h.y) * v.k; rita(); },
    placera(p) { placera = p; svg.classList.toggle('placera', p); }, zooma: (f) => zooma(f, W() / 2, H() / 2), passa,
  };
}
