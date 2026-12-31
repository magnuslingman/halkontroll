// Skickar det som väntar och hämtar det andra har sparat. Allt sparas på enheten först.
import * as L from './lager.js';
import { rumVid, rumNamn } from './delad.js';
const T = globalThis.__HALAPP ?? { fetch: (u, o) => fetch(u, o), fotoUrl: (id) => '/api/foto/' + id };
export const fotoUrl = T.fotoUrl, MOLN = !!T.moln, kopia = T.kopia;
/** Visar ett foto. I molnet måste det hämtas med inloggning, annars räcker adressen. */
export const visaFoto = (img, id) => { if (T.bild) T.bild(id).then(u => { img.src = u; }).catch(() => { img.alt = 'Fotot är inte hämtat till den här enheten än'; }); else img.src = fotoUrl(id); return img; };
export async function api(vag, { metod = 'GET', data, kropp, typ = 'image/jpeg', tid = 20000 } = {}) {
  let r; const av = new AbortController(), t = setTimeout(() => av.abort(), tid);
  try {
    r = await T.fetch(vag, { method: metod, signal: av.signal, credentials: 'same-origin', headers: { ...(metod !== 'GET' && { 'X-Halapp': '1' }), ...(data && { 'Content-Type': 'application/json' }), ...(kropp && { 'Content-Type': typ }) }, body: data ? JSON.stringify(data) : kropp });
    const svar = await r.json(); if (!r.ok) throw Object.assign(new Error(svar.fel || 'Något gick fel'), { kod: r.status }); return svar;
  } catch (e) { if (e.kod) throw e; throw Object.assign(new Error('Ingen kontakt med servern.'), { kod: r && !r.ok ? r.status : 0 }); } finally { clearTimeout(t); }
}

export const S = { jag: null, grund: null, rader: new Map(), ko: [], seq: 0, lage: 'startar', senast: null, serverVersion: null };
let vidAndring = () => {}, pagar = null, igen = false;
export const stilla = async () => { while (pagar) await pagar; };
export const lyssna = (f) => { vidAndring = f; };
export const mina = () => S.ko.filter(p => p.anvandare === S.jag?.id);
export const vantar = () => mina().filter(p => !p.fel);

export async function ladda() {
  await L.oppnaLager();
  S.jag = await L.hamta('jag') ?? null; S.grund = await L.hamta('grund') ?? null; S.seq = await L.hamta('seq') ?? 0; S.senast = await L.hamta('senast') ?? null;
  S.rader = new Map(); for (const r of await L.allaRader()) S.rader.set(r.id, r); S.ko = await L.koAlla();
}
export async function loggaIn(login, losen) {
  const jag = await api('/api/login', { metod: 'POST', data: { login, losen } });
  S.jag = jag; await L.satt('jag', jag); await synka();
}
export async function loggaUt() {
  await api('/api/logout', { metod: 'POST' }); await rensa();
}
/** Tömmer hämtade uppgifter. Det som väntar på att skickas ligger kvar tills rätt person loggar in igen. */
export async function rensa() { await L.tomHamtat(); await globalThis.caches?.delete('halapp-foton').catch(() => {}); await globalThis.caches?.delete('halapp-modell').catch(() => {}); Object.assign(S, { jag: null, grund: null, rader: new Map(), seq: 0, senast: null, lage: 'utloggad' }); }

export async function spara(poster) {
  const pp = poster.map(p => ({ ...p, anvandare: S.jag.id, namn: S.jag.namn }));
  await L.koLagg(pp); S.ko = await L.koAlla(); vidAndring(); synka();
}
export async function slang(p) { await L.koBort(p.nr); S.ko = await L.koAlla(); vidAndring(); }
export async function forsokIgen(p) { delete p.fel; await L.koAndra(p); S.ko = await L.koAlla(); vidAndring(); synka(); }

const taIn = async (rr) => { if (!rr.length) return; await L.sparaRader(rr); for (const r of rr) { S.rader.set(r.id, r); if (r.slag === 'foto-borta') globalThis.caches?.open('halapp-foton').then(c => c.delete(fotoUrl(r.ref))).catch(() => {}); } };
async function skicka() {
  S.ko = await L.koAlla();
  for (let i; (i = vantar()).length;) {
    const forsta = i[0];
    if (forsta.slag === 'foto') {
      try { const r = await api(`/api/foto/${forsta.id}?hal=${encodeURIComponent(forsta.hal)}&ref=${forsta.ref || ''}&tid=${encodeURIComponent(forsta.tid)}`, { metod: 'PUT', kropp: forsta.bild, tid: 120000 }); await taIn([r]); await L.koBort(forsta.nr); }
      catch (e) { if (![400, 404, 409, 413].includes(e.kod)) throw e; await L.koAndra({ ...forsta, fel: e.message }); }
    } else {
      const grupp = []; for (const p of i) { if (p.slag === 'foto' || grupp.length === 50) break; grupp.push(p); }
      const { svar } = await api('/api/poster', { metod: 'POST', data: { poster: grupp.map(({ id, slag, hal, tid, status, text, bas, data }) => ({ id, slag, hal, tid, status, text, bas, data })) } });
      if (svar.length !== grupp.length) throw Object.assign(new Error('Oväntat svar'), { kod: 500 });
      await taIn(svar.filter(s => s.rad).map(s => s.rad));
      for (const [k, p] of grupp.entries()) if (svar[k].rad) await L.koBort(p.nr); else await L.koAndra({ ...p, fel: svar[k].fel || 'Servern tog inte emot posten' });
    }
    S.ko = await L.koAlla(); vidAndring();
  }
}
/** Byggnaden till 3D-vyn. Hämtas en gång och ligger sedan kvar på enheten tills ägaren lägger in en ny. */
export async function modell(namn) {
  const m = S.grund?.modeller?.[namn]; if (!m) return null; const r = await T.fetch('/api/modell/' + m.id, { credentials: 'same-origin' }); if (!r.ok) throw new Error('Byggnaden kunde inte hämtas.'); return { id: m.id, data: await r.arrayBuffer() };
}
const stadaModeller = () => globalThis.caches?.open('halapp-modell').then(async c => { const nu = Object.values(S.grund.modeller ?? {}).map(m => m.id); for (const r of await c.keys()) if (!nu.some(i => r.url.includes(i))) await c.delete(r); }).catch(() => {});
async function hamtaNytt() {
  for (;;) {
    const a = await api('/api/andringar?efter=' + S.seq); S.serverVersion = a.version;
    if (!S.grund || S.grund.version !== a.grund) { S.grund = await api('/api/grund', { tid: 120000 }); await L.satt('grund', S.grund); stadaModeller(); }
    if (!a.rader.length) break;
    await taIn(a.rader); S.seq = a.rader.at(-1).seq; await L.satt('seq', S.seq);
  }
}
export function synka() {
  if (pagar) { igen = true; return pagar; }
  if (!S.jag) return Promise.resolve();
  pagar = (async () => {
    try {
      do { igen = false; await skicka(); await hamtaNytt(); } while (igen);
      S.lage = 'ok'; S.senast = Date.now(); await L.satt('senast', S.senast);
    } catch (e) { S.lage = e.kod === 401 ? 'login' : e.kod ? 'fel' : 'utan-nat'; if (!('kod' in e)) console.error(e); }
    finally { pagar = null; vidAndring(); }
  })();
  return pagar;
}

/** Hålen med nuvarande status: serverns rader plus det som väntar på den här enheten. */
export function berakna() {
  const m = new Map();
  for (const h of S.grund?.hal ?? []) m.set(h.id, { ...h, hist: [], foton: [], bas: 0 });
  const rader = [...S.rader.values()].sort((a, b) => a.seq - b.seq); const sedda = new Set(S.rader.keys());
  const borta = new Set(rader.filter(r => r.slag === 'foto-borta').map(r => r.ref));
  for (const r of [...rader, ...mina().filter(p => !sedda.has(p.id)).map(p => ({ ...p, lokal: true }))]) {
    if (r.slag === 'hal' && !m.has(r.hal)) m.set(r.hal, { ...r.data, id: r.hal, nytt: true, hist: [], foton: [], bas: 0, avNamn: r.namn });
    const h = m.get(r.hal); if (!h) continue;
    if (r.slag === 'kontroll') { h.hist.push(r); if (r.status) { h.status = r.status; h.konflikt = !!r.konflikt; h.av = r.namn; h.tid = r.tid; if (r.seq) h.bas = r.seq; } }
    if (r.slag === 'foto' && !borta.has(r.id)) h.foton.push(r);
    if (r.lokal) h.vantar = true;
  }
  for (const h of m.values()) if (!h.rum && h.nytt) { const r = rumVid(S.grund?.byggnad?.plan.find(p => p.namn === h.plan), h.x, h.y); if (r) h.rum = [{ namn: rumNamn(r), p: h.plan }]; }
  for (const h of m.values()) { h.klar = !!h.status && !h.konflikt && h.status !== 'Går ej att se'; h.kvar = !h.klar && !!(h.kontrollera || h.konflikt || h.status); h.avvik = !!h.status && !['OK', 'Går ej att se'].includes(h.status) || !!h.konflikt; }
  return m;
}
