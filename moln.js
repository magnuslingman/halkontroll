// Kopplar appen till Supabase i stället för till den egna servern. Svarar på samma adresser som server.js,
// så resten av appen är likadan. Nyckeln i adressen är den öppna: skyddet ligger i databasens funktioner.
import { felIPost } from './delad.js';
export function skapaMoln(bas, nyckel) {
  const LADA = 'halapp-inloggning'; let s = JSON.parse(localStorage.getItem(LADA) ?? 'null');
  const satt = (t) => { s = t && { access_token: t.access_token, refresh_token: t.refresh_token, till: Date.now() + (t.expires_in ?? 3600) * 1000 }; if (s) localStorage.setItem(LADA, JSON.stringify(s)); else localStorage.removeItem(LADA); };
  const fel = (kod, text) => Object.assign(new Error(text), { kod });
  const ropa = (vag, o = {}, token) => fetch(bas + vag, { ...o, credentials: 'omit', headers: { apikey: nyckel, ...(token && { Authorization: 'Bearer ' + token }), ...o.headers } });
  const auth = async (vag, data, token, metod = 'POST') => { const r = await ropa('/auth/v1/' + vag, { method: metod, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }, token); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(fel(r.status, j.msg || j.error_description || j.message || 'Något gick fel'), { slag: j.error_code }); return j; };
  /** En förnyelse i taget, även om appen är öppen i flera flikar. Bara ett tydligt nej loggar ut, aldrig dåligt nät. */
  let pagar = null; const fornya = (gammal) => pagar ??= (async () => { const gor = async () => { const nu = JSON.parse(localStorage.getItem(LADA) ?? 'null'); if (nu && nu.access_token !== gammal) { s = nu; return; } try { satt(await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token })); } catch (e) { if ([400, 401, 403].includes(e.kod)) { satt(null); throw fel(401, 'Logga in igen.'); } throw e; } }; try { await (navigator.locks ? navigator.locks.request(LADA, gor) : gor()); } finally { pagar = null; } })();
  const med = async (vag, o) => { if (!s) throw fel(401, 'Logga in igen.'); if (s.till < Date.now() + 60e3) await fornya(s.access_token); let t = s.access_token, r = await ropa(vag, o, t); if (r.status === 401) { await fornya(t); r = await ropa(vag, o, s.access_token); } return r; };
  const rpc = async (namn, data = {}, signal) => { const r = await med('/rest/v1/rpc/hal_' + namn, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); const j = await r.json().catch(() => null); if (!r.ok) throw fel(r.status, r.status >= 500 && !j?.message ? 'Något gick fel på servern.' : j?.message ?? 'Något gick fel'); return j; };
  const fil = (lada, namn, o) => med(`/storage/v1/object/${lada}/${namn}`, o);
  const laddaUpp = async (lada, namn, kropp, typ, signal) => { const r = await fil(lada, namn, { method: 'POST', signal, headers: { 'Content-Type': typ }, body: kropp }); if (r.ok) return; const j = await r.json().catch(() => ({})); if (r.status === 409 || j.statusCode === '409' || j.error === 'Duplicate') return; throw fel(r.status === 413 || j.statusCode === '413' ? 413 : r.status >= 500 ? r.status : 503, 'Filen kunde inte laddas upp.'); };
  const hex = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
  const packa = (b, S) => new Response(new Blob([b]).stream().pipeThrough(new S('gzip'))).arrayBuffer();
  const LOGIN = { invalid_credentials: 'Fel e-post eller lösenord.', email_not_confirmed: 'Öppna mejlet du har fått och bekräfta din e-post först.', over_request_rate_limit: 'För många försök. Vänta en stund och prova igen.', over_email_send_rate_limit: 'För många mejl har skickats. Vänta en timme och prova igen.', weak_password: 'Lösenordet är för enkelt. Välj ett längre.', user_already_exists: 'Det finns redan ett konto med den e-posten.', signup_disabled: 'Nya konton är avstängda just nu.' };
  const svenska = (e) => { if (e.slag) throw fel(e.kod, LOGIN[e.slag] ?? e.message); throw e; };
  /** Kort kod som den nya personen säger till ägaren, så att ingen släpps in under någon annans namn. */
  const kod = (id) => (id ?? '').slice(0, 4).toUpperCase();
  const jag = async () => { const j = await rpc('jag'); if (!j?.aktiv) throw fel(403, 'Ditt konto finns, men ägaren behöver släppa in dig innan du kan se något.' + (j ? ` Säg koden ${kod(j.id)} till ägaren.` : '')); return j; };

  async function svara(vag, { method: m = 'GET', body, signal } = {}) {
    const u = new URL(vag, 'http://x'), v = u.pathname, q = u.searchParams, data = () => JSON.parse(body);
    if (v === '/api/login') { const d = data(); satt(await auth('token?grant_type=password', { email: d.login.trim(), password: d.losen }).catch(svenska)); try { return await jag(); } catch (e) { satt(null); throw e; } }
    if (v === '/api/konto') { const d = data(), r = await auth('signup?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email: d.login.trim(), password: d.losen, data: { namn: d.namn.trim() } }).catch(svenska); return { bekrafta: !r.access_token && !!r.confirmation_sent_at, kod: kod(r.user?.id ?? r.id) }; }
    if (v === '/api/logout') { const t = s?.access_token; await ropa('/auth/v1/logout?scope=local', { method: 'POST' }, t).catch(() => {}); satt(null); return { ok: true }; }
    if (v === '/api/losen') { const d = data(), j = await rpc('jag'); satt(await auth('token?grant_type=password', { email: j.login, password: d.gammalt }).catch(() => { throw fel(400, 'Det nuvarande lösenordet stämmer inte.'); })); await auth('user', { password: d.nytt }, s.access_token, 'PUT').catch(svenska); await ropa('/auth/v1/logout?scope=others', { method: 'POST' }, s.access_token).catch(() => {}); return { ok: true }; }
    if (v === '/api/grund') return rpc('grund', {}, signal);
    if (v === '/api/andringar') return rpc('andringar', { efter: +q.get('efter') }, signal);
    if (v === '/api/poster') { const p = data().poster, f = p.map(felIPost), ok = p.filter((_, i) => !f[i]), r = ok.length ? await rpc('poster', { poster: ok }, signal) : []; let n = 0; return { svar: p.map((x, i) => (f[i] ? { id: x?.id, fel: f[i] } : r[n++])) }; }
    const foto = /^\/api\/foto\/([0-9a-f-]{36})$/.exec(v)?.[1];
    if (foto && m === 'PUT') { await laddaUpp('halfoton', foto + '.jpg', body, 'image/jpeg', signal); return rpc('foto', { foto, till_hal: q.get('hal'), till_post: q.get('ref') || null, nar: q.get('tid') }, signal); }
    if (foto && m === 'DELETE') { const r = await rpc('foto_bort', { foto }); await fil('halfoton', foto + '.jpg', { method: 'DELETE' }).catch(() => {}); return r; }
    if (v === '/api/underlag') return rpc('importera', { u: JSON.parse(await new Response(body).text()) }, signal);
    if (v === '/api/modell') {
      const b = await new Response(body).arrayBuffer(); let plan; try { plan = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, new DataView(b).getUint32(0, true)))).plan; } catch { throw fel(400, 'Filen är inte en byggnadsfil från bygg_modell.py.'); }
      const id = await hex(b); await laddaUpp('halbyggnad', id + '.gz', await packa(b, CompressionStream), 'application/octet-stream', signal); return rpc('modell', { plan, fil: id, storlek: b.byteLength });
    }
    if (v === '/api/anvandare') return (await rpc('anvandare')).map(p => ({ ...p, kod: kod(p.id) }));
    const person = /^\/api\/anvandare\/(.+)$/.exec(v)?.[1]; if (person) return rpc('andra', { vem: person, slapp_in: data().aktiv });
    throw fel(404, 'Finns inte');
  }
  /** Foton och byggnadsfiler sparas på enheten första gången de visas. */
  const sparad = async (lada, namn, minne, packad) => { const c = await caches.open(minne).catch(() => null), k = new URL('./' + minne + '/' + namn, location.href).href, f = await c?.match(k); if (f) return f; const r = await fil(lada, namn); if (!r.ok) throw fel(r.status, 'Filen kunde inte hämtas.'); const b = await r.arrayBuffer(), ut = new Response(packad ? await packa(b, DecompressionStream) : b, { headers: { 'Content-Type': packad ? 'application/octet-stream' : 'image/jpeg' } }); await c?.put(k, ut.clone()).catch(() => {}); return ut; };
  const url = new Map();
  return {
    moln: true, fotoUrl: (id) => 'halapp-foton/' + id + '.jpg',
    bild: async (id) => { if (!url.has(id)) url.set(id, sparad('halfoton', id + '.jpg', 'halapp-foton').then(r => r.blob()).then(b => URL.createObjectURL(b)).catch(e => { url.delete(id); throw e; })); return url.get(id); },
    kopia: () => rpc('kopia'),
    async fetch(vag, o) {
      const mo = /^\/api\/modell\/([0-9a-f]{32})$/.exec(vag)?.[1]; if (mo) return sparad('halbyggnad', mo + '.gz', 'halapp-modell', true);
      try { return new Response(JSON.stringify(await svara(vag, o)), { headers: { 'Content-Type': 'application/json' } }); }
      catch (e) { if (!e.kod) throw e; return new Response(JSON.stringify({ fel: e.message }), { status: e.kod }); }
    },
  };
}
