// Svaret på frågan "är alla hål tagna här?" för ett rum, ett plan eller hela huset.
export const slagAv = (h) => h.konflikt ? 'olika' : h.status === 'OK' ? 'klar' : h.status === 'Saknas' ? 'saknas' : h.status === 'Går ej att se' ? 'ejsett' : h.status ? 'fel' : h.foto === 'ok' ? 'foto' : h.foto === 'fel' ? 'fotofel' : h.foto === 'oritad' ? 'oritad' : 'ej';
export const GRUPP = {
  klar: ['Tagna och kontrollerade på plats', '#1f9d55'], saknas: ['Saknas på plats', '#d97700'], fel: ['Avvikelse på plats', '#e8251a'], olika: ['Olika svar', '#d11d13'],
  fotofel: ['Ser fel ut eller saknas i foto', '#b4560f'], oritad: ['Ledning utan hål på ritningen', '#8a3ffc'], foto: ['Ser rätt ut i foto', '#8fd3ad'], ejsett: ['Går inte att se eller nå', '#4f6f8c'], ej: ['Inte kontrollerade', '#aab2b9'],
};
const ORDNING = Object.keys(GRUPP);
export function summera(hal) {
  const n = Object.fromEntries(ORDNING.map(k => [k, 0])), kvar = []; let sist = null; const namn = new Set();
  for (const h of hal) { const g = slagAv(h); n[g]++; if (g !== 'klar') kvar.push(h); if (h.status) { namn.add(h.av); if (!sist || h.tid > sist) sist = h.tid; } }
  kvar.sort((a, b) => ORDNING.indexOf(slagAv(a)) - ORDNING.indexOf(slagAv(b)) || a.id.localeCompare(b.id, 'sv'));
  return { tot: hal.length, n, kvar, sist, namn: [...namn].sort() };
}
const hl = (n) => `${n} hål`;
/** Kort svar och en förklarande mening. Säger bara ja när varje hål är kontrollerat på plats. */
export function svar({ tot, n }) {
  if (!tot) return ['Inga hål i underlaget här', ''];
  if (n.klar === tot) return ['Ja, alla hål är tagna', `${tot === 1 ? 'Hålet är kontrollerat' : `Alla ${tot} hål är kontrollerade`} på plats.`];
  const d = [];
  if (n.saknas) d.push(`${n.saknas} saknas på plats`); if (n.fel) d.push(`${n.fel} har en avvikelse`); if (n.olika) d.push(`${n.olika} har olika svar`);
  if (n.fotofel) d.push(`${n.fotofel} ser fel ut eller saknas i foto`); if (n.oritad) d.push(n.oritad === 1 ? '1 är en ledning utan hål på ritningen' : `${n.oritad} är ledningar utan hål på ritningen`); if (n.foto) d.push(`${n.foto} ser rätt ut i foto men är inte ${n.foto === 1 ? 'kontrollerat' : 'kontrollerade'} på plats`);
  if (n.ejsett) d.push(`${n.ejsett} går inte att se`); if (n.ej) d.push(`${n.ej} är inte ${n.ej === 1 ? 'kontrollerat' : 'kontrollerade'}`);
  const rubrik = n.saknas ? 'Nej, det saknas hål' : n.fel || n.olika ? 'Inte helt, det finns avvikelser' : 'Det går inte att svara ja än', lista = d.length > 1 ? d.slice(0, -1).join(', ') + ' och ' + d.at(-1) : d[0];
  return [rubrik, `${n.klar} av ${hl(tot)} är tagna och kontrollerade på plats. ${tot - n.klar} återstår: ${lista}.`];
}
/** Rummen på ett plan med sina hål. Hål som inte ligger i något rum hamnar i "Utan rum", så att inget faller bort. */
export function rumMedHal(byggnad, hal) {
  const m = new Map(); const nyckel = (p, n) => p + '|' + n;
  for (const p of byggnad.plan) for (const r of p.rum ?? []) { const namn = [r.nr, r.namn].filter(Boolean).join(' '); if (!m.has(nyckel(p.namn, namn))) m.set(nyckel(p.namn, namn), { plan: p.namn, namn, hal: [] }); }
  const utan = new Map(byggnad.plan.map(p => [p.namn, { plan: p.namn, namn: 'Utan rum', utan: true, hal: [] }]));
  for (const h of hal) {
    const s = new Set((h.rum ?? []).map(r => nyckel(r.p ?? h.plan, r.namn)).filter(k => m.has(k)));
    if (s.size) for (const k of s) m.get(k).hal.push(h); else utan.get(h.plan)?.hal.push(h);
  }
  return [...[...m.values()].sort((a, b) => a.namn.localeCompare(b.namn, 'sv')), ...[...utan.values()].filter(u => u.hal.length)];
}
