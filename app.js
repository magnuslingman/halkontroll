import { STATUS, EJ, HALTYPER, MIN_LOSEN, SLAG, slagKort, harSlag, rumVid, rumNamn, FOTO_OK, lage } from './delad.js';
import * as K from './synk.js';
import { bestandigt } from './lager.js';
import { skapaPlan } from './plan.js';
import { summera, svar, rumMedHal, slagAv, GRUPP } from './summering.js';
import { grannar, avstand, narbild } from './narbild.js';
const { S } = K, FV = globalThis.__HALAPP?.prov && globalThis.__HALAPP; // FV finns bara i förhandsvisningen
const h = (n, a = {}, ...b) => { const e = document.createElement(n); for (const [k, v] of Object.entries(a)) if (v == null || v === false) continue; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k in e && !['list', 'style', 'type', 'role'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v); e.append(...b.flat(9).filter(x => x != null && x !== false)); return e; };
const $ = (s) => document.querySelector(s), rot = $('#app');
const nr = (n, d = 2) => n.toFixed(d).replace('.', ','), klocka = (t) => new Date(t).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' });
const antal = (n, en, fl) => `${n} ${n === 1 ? en : fl}`;
const matt = (x) => !x.b ? 'Mått saknas' : x.typ === 'Runt' ? `Ø ${x.b} mm` : x.h ? `${x.b} × ${x.h} mm` : `${x.b} mm`;
const uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
const V = { plan: null, vy: 'lista', filter: 'kvar', slag: '', sok: '', sida: null, lista: 'hal', omrade: null, hela: false, vald: null, nytt: null, placera: false, ga: false, max: 150, uppdatera: null };
const utkast = new Map(); let hal = new Map(), planvy = null, tre = null, treLaddas = false;
const bred = matchMedia('(min-width:760px)');
const prick = (x) => { const s = lage(x); return h('i', { class: 'prick' + (x.status ? '' : x.foto === 'ok' ? ' ej fotook' : ' ej'), style: `--s:${s.farg}`, 'aria-hidden': 'true' }, s.tecken); };
const chip = (x) => h('span', { class: 'slag' }, slagKort(x.system)), rumText = (x) => (x.rum ?? []).map(r => r.namn).join(' / ');
const ord = (x) => x.konflikt ? 'Olika svar' : x.status || (x.foto === 'ok' ? 'Ser rätt ut i foto' : 'Ej kontrollerat');
let toastT; const toast = (t, fel) => { $('.toast')?.remove(); document.body.append(h('div', { class: 'toast' + (fel ? ' fel' : ''), role: 'status' }, t)); clearTimeout(toastT); toastT = setTimeout(() => $('.toast')?.remove(), fel ? 7000 : 3200); };

/* ---------- inloggning ---------- */
function ritaLogin(medd) {
  const kvar = S.ko.length;
  const f = h('form', { class: 'login', onsubmit: async (e) => {
    e.preventDefault(); const k = f.querySelector('button'), m = f.querySelector('.medd'); k.disabled = true; m.textContent = 'Loggar in…';
    try { await K.loggaIn(f.login.value, f.losen.value); start(); } catch (x) { m.textContent = x.message; k.disabled = false; }
  } }, h('h1', {}, 'Hålkontroll'), h('p', {}, K.MOLN ? 'Första gången trycker du på Skapa konto.' : 'Logga in med uppgifterna du har fått.'),
  h('label', {}, K.MOLN ? 'E-post' : 'Användarnamn', h('input', { name: 'login', type: K.MOLN ? 'email' : 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: false, required: true })),
  h('label', {}, 'Lösenord', h('input', { name: 'losen', type: 'password', autocomplete: 'current-password', required: true })),
  h('button', { class: 'stor' }, 'Logga in'), h('p', { class: 'medd', role: 'alert' }, medd || ''), K.MOLN ? h('button', { type: 'button', class: 'lank', onclick: nyttKonto }, 'Skapa konto') : null,
  kvar ? h('p', { class: 'lapp' }, `${antal(kvar, 'ändring väntar', 'ändringar väntar')} på den här enheten. De skickas när samma person loggar in igen.`) : null);
  planvy = tre = null; rot.replaceChildren(h('main', { class: 'inl' }, f));
}

function nyttKonto() {
  const m = h('p', { class: 'medd', role: 'alert' }), f = h('form', { onsubmit: async e => { e.preventDefault(); const k = f.querySelector('button'); k.disabled = true; m.textContent = 'Skapar kontot…'; try { const r = await K.api('/api/konto', { metod: 'POST', data: { namn: f.namn.value, login: f.login.value, losen: f.losen.value } }); f.replaceChildren(h('p', {}, r.bekrafta ? 'Kontot är skapat. Öppna mejlet du får och bekräfta din e-post, och logga sedan in.' : 'Kontot är skapat, och du kan logga in. Är du inte ägare behöver ägaren släppa in dig först.'), r.kod ? h('p', {}, 'Säg den här koden till ägaren: ', h('b', {}, r.kod)) : null); } catch (z) { m.textContent = z.message; k.disabled = false; } } },
    h('label', {}, 'Namn, så att andra ser vem som har kontrollerat', h('input', { name: 'namn', autocomplete: 'name', maxLength: 80, required: true })), h('label', {}, 'E-post', h('input', { name: 'login', type: 'email', autocomplete: 'email', required: true })), h('label', {}, `Lösenord, minst ${MIN_LOSEN} tecken`, h('input', { name: 'losen', type: 'password', autocomplete: 'new-password', minLength: MIN_LOSEN, required: true })), m, h('button', { class: 'stor' }, 'Skapa konto')); dialog('Skapa konto', f);
}

/* ---------- huvudvy ---------- */
function start() {
  if (!S.jag) return ritaLogin();
  if (!S.grund?.byggnad) { rot.replaceChildren(h('main', { class: 'inl' }, h('div', { class: 'login' }, h('h1', {}, S.lage === 'utan-nat' ? 'Ingen kontakt' : 'Inget underlag än'), h('p', {}, S.lage === 'utan-nat' ? 'Hålen måste hämtas en gång med nät innan appen kan användas utan.' : S.jag.roll === 'admin' ? 'Läs in filen med hålen, så kommer appen igång.' : 'Ägaren behöver läsa in hålen först.'), S.jag.roll === 'admin' && !FV ? h('button', { class: 'stor', onclick: lasIn }, 'Läs in underlag') : null, h('button', { class: 'stor', onclick: async () => { await K.synka(); start(); } }, 'Försök igen')))); return; }
  V.plan = S.grund.byggnad.plan.some(p => p.namn === V.plan) ? V.plan : S.grund.byggnad.plan[0].namn;
  planvy = tre = null; treLaddas = false; V.placera = V.ga = false;
  rot.replaceChildren(h('div', { class: 'ram' },
    h('header', {}, h('select', { id: 'planval', 'aria-label': 'Plan', onchange: e => { V.plan = e.target.value; V.max = 150; stang(); rita(); } }), h('b', { class: 'hus' }, S.grund.byggnad.namn), h('button', { id: 'synk', onclick: () => meny() }), h('button', { id: 'menyk', 'aria-label': 'Meny', onclick: () => meny() }, S.jag.namn.slice(0, 1).toUpperCase())),
    h('div', { id: 'band' }),
    h('section', { id: 'lista', 'aria-label': 'Lista' },
      h('div', { class: 'topp' }, h('div', { class: 'flikar', role: 'group', 'aria-label': 'Visa' }, h('button', { id: 'fhal', onclick: () => { V.lista = 'hal'; V.max = 150; rita(); } }, 'Hål'), h('button', { id: 'frum', onclick: () => { V.lista = 'rum'; V.max = 150; rita(); } }, 'Är alla hål tagna?')), h('div', { id: 'framsteg' }), h('div', { class: 'sokrad' }, h('input', { id: 'sok', type: 'search', placeholder: 'Sök rum, hål, status', 'aria-label': 'Sök rum, hål eller status', value: V.sok, oninput: e => { V.sok = e.target.value; V.max = 150; rita(); } }), h('select', { id: 'slagval', 'aria-label': 'Slag', onchange: e => { V.slag = e.target.value; V.max = 150; rita(); } })), h('div', { id: 'filter', role: 'group', 'aria-label': 'Filter' })),
      h('ul', { id: 'rader' })),
    h('section', { id: 'yta', 'aria-label': 'Karta' },
      h('div', { id: 'plany' }), h('div', { id: 'trey', hidden: true }), h('p', { id: 'trelage', role: 'status', hidden: true }),
      h('div', { class: 'vyval', role: 'group', 'aria-label': 'Vy' }, h('button', { id: 'vplan', onclick: () => satVy('plan') }, 'Planritning'), h('button', { id: 'vtre', onclick: () => satVy('tre') }, '3D')),
      h('div', { class: 'verktyg' }, h('button', { id: 'nytt', onclick: () => { V.placera = !V.placera; if (V.placera) stang(); rita(); } }), h('button', { class: 'bara-plan', 'aria-label': 'Zooma in', onclick: () => planvy.zooma(1.5) }, '+'), h('button', { class: 'bara-plan', 'aria-label': 'Zooma ut', onclick: () => planvy.zooma(1 / 1.5) }, '−'), h('button', { class: 'bara-plan', onclick: () => planvy.passa() }, 'Hela'), h('button', { id: 'helak', onclick: () => { V.hela = !V.hela; if (V.hela && V.ga) { V.ga = false; tre?.ga(false); } rita(); } }), h('button', { id: 'gak', onclick: () => { V.ga = !V.ga; if (V.ga) V.hela = false; rita(); tre?.ga(V.ga); if (V.ga && hal.has(V.vald)) tre?.visa(hal.get(V.vald)); rita(); } })),
      h('div', { class: 'gapad', hidden: true }, [['KeyW', '▲', 'Framåt'], ['KeyA', '◀', 'Vänster'], ['KeyS', '▼', 'Bakåt'], ['KeyD', '▶', 'Höger']].map(([k, t, n]) => { const b = h('button', { 'aria-label': n, class: k, onpointerdown: e => { e.preventDefault(); tre?.tang(k, true); } }, t); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, () => tre?.tang(k, false)); return b; }))),
    h('aside', { id: 'kort', hidden: true, 'aria-label': 'Hål' }),
    h('nav', {}, h('button', { id: 'nlista', onclick: () => satVy('lista') }, 'Lista'), h('button', { id: 'nplan', onclick: () => satVy('plan') }, 'Planritning'), h('button', { id: 'ntre', onclick: () => satVy('tre') }, '3D'))));
  planvy = skapaPlan($('#plany'), { valj: valjFlera, plats: (x, y) => nyttHal(x, y) });
  if (bred.matches && V.vy === 'lista') V.vy = 'plan'; rita(); if (V.vald && hal.has(V.vald)) ritaKort();
}
async function satVy(v) {
  V.vy = v; if (v === 'tre') V.placera = false; rita();
  if (v === 'tre' && !tre && !treLaddas) {
    treLaddas = true; const y = $('#trey'); y.replaceChildren(h('p', { class: 'start' }, 'Laddar 3D…'));
    try { const { skapa3d } = await import('./vy3d.js'); y.replaceChildren(); tre = skapa3d(y, { valj: valjFlera }); rita(); } catch (e) { console.error(e); treLaddas = false; y.replaceChildren(h('p', { class: 'start' }, '3D kunde inte visas på den här enheten. Använd planritningen.')); }
  }
}
const FILTER = { kvar: ['Att kontrollera', x => x.kvar], avvik: ['Avvikelser', x => x.avvik], klar: ['Klara', x => x.klar], alla: ['Alla', () => true] };
const rang = (x) => (x.konflikt ? 0 : x.bedomning ? 1 : 2);
function rita() {
  hal = K.berakna(); if (!$('#rader')) return; $('.hus').textContent = S.grund.byggnad.namn;
  const P = S.grund.byggnad.plan.find(p => p.namn === V.plan) ?? S.grund.byggnad.plan[0], paPlan = [...hal.values()].filter(x => x.plan === P.namn);
  const slagen = [...Object.keys(SLAG).map(s => [s, SLAG[s].kort]), ['?', 'Okänt slag']].map(([s, n]) => [s, n, paPlan.filter(x => harSlag(x, s)).length]).filter(([s, , n]) => n || s === V.slag);
  $('#slagval').replaceChildren(h('option', { value: '' }, 'Alla slag'), ...slagen.map(([s, n, a]) => h('option', { value: s, selected: s === V.slag }, `${n} (${a})`)));
  const pa = V.slag ? paPlan.filter(x => harSlag(x, V.slag)) : paPlan;
  $('#planval').replaceChildren(...S.grund.byggnad.plan.map(p => h('option', { value: p.namn, selected: p.namn === P.namn }, p.namn)));
  const v = K.vantar().length, f = K.mina().length - v, sk = $('#synk');
  sk.className = f || S.lage === 'fel' || S.lage === 'login' ? 'fel' : v || S.lage !== 'ok' ? 'vantar' : 'ok';
  sk.textContent = f ? `${f} kunde inte skickas` : S.lage === 'login' ? 'Logga in igen' : v ? `${v} väntar på att skickas` : S.lage === 'ok' ? 'Allt sparat' : S.lage === 'utan-nat' ? 'Utan nät' : S.lage === 'fel' ? 'Serverfel' : 'Hämtar…';
  const ny = V.uppdatera; $('#band').replaceChildren(...[ny && h('div', { class: 'ny' }, 'Ny version finns.', h('button', { onclick: ny }, 'Uppdatera')), !bestandigt && !FV && h('div', { class: 'ny fel' }, 'Enheten kan inte spara utan nät. Stäng inte appen innan allt är skickat.')].filter(Boolean));
  // lista
  const att = pa.filter(x => x.kontrollera || x.konflikt || x.status), klara = att.filter(x => x.klar).length;
  $('#framsteg').replaceChildren(h('strong', {}, String(att.length - klara)), h('span', {}, att.length - klara === 1 ? 'hål kvar att kontrollera' : 'hål kvar att kontrollera', h('small', {}, `${klara} av ${att.length} klara på ${P.namn}${V.slag ? ', ' + (SLAG[V.slag]?.kort ?? 'okänt slag') : ''}`)));
  $('#filter').replaceChildren(...Object.entries(FILTER).map(([k, [t, g]]) => h('button', { 'aria-pressed': String(V.filter === k), onclick: () => { V.filter = k; V.max = 150; rita(); } }, t, h('b', {}, String(pa.filter(g).length)))));
  $('#filter').hidden = V.lista === 'rum'; $('#framsteg').hidden = V.lista === 'rum'; $('#sok').placeholder = V.lista === 'rum' ? 'Sök rum, till exempel ett nummer' : 'Sök rum, hål, status';
  if (V.lista === 'rum') ritaRumlista(P, V.slag ? x => harSlag(x, V.slag) : () => true); else ritaHallista(pa);
  ritaKartor(P, pa);
}
function ritaHallista(pa) {
  const q = V.sok.trim().toLowerCase(), text = (x) => [x.id, x.system, slagKort(x.system), rumText(x), x.ledning, ord(x), x.typ, x.plan].join(' ').toLowerCase(), traff = q ? [...hal.values()].filter(x => (!V.slag || harSlag(x, V.slag)) && q.split(/\s+/).every(o => text(x).includes(o))) : pa.filter(FILTER[V.filter][1]);
  traff.sort((a, b) => (V.filter === 'kvar' ? rang(a) - rang(b) : 0) || a.id.localeCompare(b.id, 'sv'));
  $('#rader').replaceChildren(...traff.slice(0, V.max).map(x => h('li', {}, h('button', { class: V.vald === x.id ? 'vald' : '', onclick: () => { if (x.plan !== V.plan) V.plan = x.plan; oppna(x.id, true); } }, prick(x), h('span', { class: 'r1' }, h('span', {}, chip(x), h('b', {}, x.id)), h('span', {}, matt(x))), h('span', { class: 'r2' }, h('span', {}, rumText(x) || 'Rum saknas'), h('span', {}, utkast.has(x.id) ? 'Ej sparat' : x.vantar ? 'Väntar' : q ? x.plan : '')), x.status || x.konflikt || x.bedomning ? h('span', { class: 'r3' }, x.status || x.konflikt ? ord(x) + (x.av ? ', ' + x.av : '') : x.bedomning) : null))),
    ...(traff.length > V.max ? [h('li', {}, h('button', { class: 'fler', onclick: () => { V.max += 300; rita(); } }, `Visa fler (${traff.length - V.max})`))] : []),
    ...(traff.length ? [] : [h('li', { class: 'tomt' }, q ? 'Inget hål matchar sökningen.' : V.filter === 'kvar' ? 'Allt är kontrollerat på det här planet.' : 'Inga hål här.')]));
}
function ritaKartor(P, pa) {
  const vy = bred.matches && V.vy === 'lista' ? 'plan' : V.vy;
  const ram = $('.ram'); ram.dataset.vy = vy; $('#plany').hidden = vy === 'tre'; $('#trey').hidden = vy !== 'tre';
  for (const [id, p] of [['vplan', vy !== 'tre'], ['vtre', vy === 'tre'], ['nlista', vy === 'lista'], ['nplan', vy === 'plan'], ['ntre', vy === 'tre'], ['fhal', V.lista === 'hal'], ['frum', V.lista === 'rum']]) $('#' + id).setAttribute('aria-pressed', String(p));
  const nk = $('#nytt'); nk.hidden = vy === 'tre'; nk.textContent = V.placera ? 'Tryck där hålet sitter (avbryt)' : 'Nytt hål'; nk.classList.toggle('pa', V.placera); for (const b of document.querySelectorAll('.bara-plan')) b.hidden = vy === 'tre';
  const hk = $('#helak'); hk.hidden = vy !== 'tre'; hk.textContent = V.hela ? `Bara ${P.namn}` : 'Hela huset';
  const gk = $('#gak'); gk.hidden = vy !== 'tre'; gk.textContent = V.ga ? 'Till översikt' : 'Gå runt'; $('.gapad').hidden = vy !== 'tre' || !V.ga;
  planvy.placera(V.placera); if (vy !== 'lista') planvy.satt(P, pa, V.vald); if (tre) { if (vy === 'tre') { const n = V.hela ? 'Hela huset' : P.namn; tre.satt(S.grund.byggnad.plan, V.hela ? null : P, V.hela ? [...hal.values()].filter(x => !V.slag || harSlag(x, V.slag)) : pa, V.vald, { modellId: S.grund.modeller?.[n]?.id, hamta: () => K.modell(n), origo: S.grund.byggnad.origo, klar: t => { const e = $('#trelage'); if (e) { e.textContent = t; e.hidden = !t; } } }); } tre.kor(vy === 'tre'); }
  $('#trelage').classList.toggle('dold', vy !== 'tre'); if (V.omrade) ritaOmrade();
  if (V.vald) ritaHistorik();
}

/* ---------- hålkortet ---------- */
const linje = (n, v) => { const l = n.filter(([p]) => p <= v + .001).at(-1) ?? n[0]; const d = v - l[0]; return Math.abs(d) < .02 ? l[1] : `${l[1]} ${d < 0 ? '−' : '+'} ${nr(Math.abs(d))} m`; };
/** Ett tryck på kartan kan träffa flera hål som sitter tätt. Då får man välja i en lista. */
function valjFlera(ids) {
  if (ids.length === 1) return oppna(ids[0]);
  const d = dialog(`${ids.length} hål sitter tätt här`, h('ul', { class: 'grannar' }, ids.map(i => hal.get(i)).map(x => h('li', {}, h('button', { onclick: () => { d.close(); oppna(x.id); } }, prick(x), h('span', {}, chip(x), matt(x)), h('small', {}, [x.id, rumText(x), x.i === 'vägg' ? `${nr(x.z - S.grund.byggnad.plan.find(p => p.namn === x.plan).golv)} m över golv` : 'i ' + x.i].filter(Boolean).join(', ')))))),
    V.vy === 'tre' ? null : h('button', { class: 'andra', onclick: () => { d.close(); planvy.visa(hal.get(ids[0]), 120); } }, 'Zooma in här'));
}
function oppna(id, visa) { const g = hal.get(id); V.omrade = null; if (g && g.plan !== V.plan) V.plan = g.plan; if (V.vald !== id) V.sida = null; V.vald = id; V.nytt = null; V.placera = false; rita(); ritaKort(); if (visa && bred.matches) visaIKarta(id); }
function visaIKarta(id) { const x = hal.get(id); if (V.vy === 'tre' && tre) tre.visa(x); else requestAnimationFrame(() => planvy.visa(x)); }
function stang() { const till = V.vald && V.franOmrade; V.franOmrade = null; if (till) { V.vald = null; return oppnaOmrade(till); } V.vald = V.nytt = V.omrade = null; const k = $('#kort'); if (k) { k.hidden = true; k.replaceChildren(); } rita(); }
function nyttHal(x, y) { V.placera = false; V.vald = V.omrade = V.franOmrade = null; V.nytt = { x, y, id: 'NY-' + [...crypto.getRandomValues(new Uint8Array(5))].map(b => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b % 32]).join('') }; rita(); ritaKort(); }
async function forminska(fil) {
  let b; try { b = await createImageBitmap(fil, { imageOrientation: 'from-image' }); } catch { b = await new Promise((ok, nej) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nej(new Error('Bilden kunde inte läsas.')); i.src = URL.createObjectURL(fil); }); }
  const w = b.width, k = Math.min(1, 1800 / Math.max(w, b.height)), c = h('canvas', { width: Math.round(w * k), height: Math.round(b.height * k) }); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.();
  const ut = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); if (!ut) throw new Error('Bilden kunde inte läsas.'); return ut.arrayBuffer();
}
const lokala = new Map(); const bildUrl = (id, buf) => { if (!lokala.has(id)) lokala.set(id, URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }))); return lokala.get(id); };
function ritaKort() {
  const k = $('#kort'), ny = V.nytt, x = ny ? { ...ny, nytt: true } : hal.get(V.vald); if (!k || !x) return;
  const P = S.grund.byggnad.plan.find(p => p.namn === (ny ? V.plan : x.plan)); const u = utkast.get(x.id) ?? { status: null, text: '', foton: [], typ: 'Runt', b: '', h: '', i: 'bjälklag', system: 'Vet inte' }; if (ny) u.status = 'Extra';
  const minns = () => { if (ny) return; if (u.status || u.text.trim() || u.foton.length) utkast.set(x.id, u); else utkast.delete(x.id); };
  const st = h('div', { class: 'status', role: 'radiogroup', 'aria-label': 'Status på plats' });
  const ritaSt = () => st.replaceChildren(...Object.entries(STATUS).map(([n, s]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(u.status === n), title: s.text, style: `--s:${s.farg}`, onclick: () => { u.status = u.status === n ? null : n; minns(); ritaSt(); } }, h('i', { 'aria-hidden': 'true' }, s.tecken), n)));
  const fb = h('div', { class: 'foton' }); const ritaFb = () => fb.replaceChildren(...u.foton.map(f => h('figure', {}, h('img', { src: bildUrl(f.id, f.bild), alt: 'Nytt foto' }), h('button', { type: 'button', 'aria-label': 'Ta bort fotot', onclick: () => { u.foton = u.foton.filter(y => y !== f); minns(); ritaFb(); } }, '×'))));
  const fil = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'dold', id: 'fil', onchange: async e => { const ff = [...e.target.files]; e.target.value = ''; for (const f of ff) try { u.foton.push({ id: uuid(), bild: await forminska(f) }); minns(); ritaFb(); } catch (z) { toast(z.message, true); } } });
  const falt = (n, namn, a = {}) => h('label', {}, namn, h('input', { inputMode: 'numeric', value: u[n], oninput: e => { u[n] = e.target.value; }, ...a }));
  const val = (n, namn, vv) => h('label', {}, namn, h('select', { onchange: e => { u[n] = e.target.value; } }, vv.map(t => h('option', { selected: u[n] === t }, t))));
  const sparK = h('button', { class: 'stor', onclick: async () => {
    if (!u.status && !u.text.trim() && !u.foton.length) return toast('Välj status, skriv en kommentar eller lägg till ett foto.', true);
    const tal = (t) => Number(String(t).replace(',', '.') || 0); if (ny && ![u.b, u.h].every(t => tal(t) >= 0 && tal(t) <= 20000)) return toast('Skriv måtten i millimeter, bara siffror.', true);
    sparK.disabled = true; const tid = new Date().toISOString(), id = uuid(), pp = [];
    if (ny) pp.push({ id: uuid(), slag: 'hal', hal: x.id, tid, data: { plan: P.namn, x: x.x, y: x.y, z: P.golv, typ: u.typ, ...(SLAG[u.system] && { system: u.system }), b: tal(u.b), h: u.typ === 'Runt' ? tal(u.b) : tal(u.h), i: u.i } });
    if (u.status || u.text.trim()) pp.push({ id, slag: 'kontroll', hal: x.id, tid, status: u.status, text: u.text.trim() || null, bas: hal.get(x.id)?.bas ?? 0 });
    for (const f of u.foton) pp.push({ id: f.id, slag: 'foto', hal: x.id, tid, ref: pp.some(p => p.id === id) ? id : null, bild: f.bild });
    try { await K.spara(pp); utkast.delete(x.id); toast(S.lage === 'utan-nat' ? 'Sparat på enheten. Skickas när nätet är tillbaka.' : 'Sparat'); if (ny) V.vald = x.id, V.nytt = null; rita(); ritaKort(); }
    catch (z) { console.error(z); sparK.disabled = false; toast('Det gick inte att spara på enheten. Minnet kan vara fullt. Det du har skrivit ligger kvar här.', true); }
  } }, 'Spara');
  ritaSt(); ritaFb();
  k.replaceChildren(h('div', { class: 'huvud' }, h('div', {}, ny ? null : chip(x), h('h2', {}, ny ? 'Nytt hål' : x.id), h('p', { id: 'nulage' })), h('button', { class: 'x', 'aria-label': 'Stäng', onclick: stang }, '×')),
    h('div', { class: 'rull' }, h('div', { id: 'olika' }),
      ny ? h('div', { class: 'falt' }, val('system', 'Slag', ['Vet inte', ...Object.keys(SLAG)]), val('typ', 'Typ', HALTYPER), val('i', 'Sitter i', ['bjälklag', 'vägg']), falt('b', 'Bredd eller Ø, mm'), falt('h', 'Höjd, mm (ej runda)')) : h('p', { class: 'matt' }, matt(x), h('span', {}, [x.typ, x.i && 'i ' + x.i, x.djup && `djup ${x.djup} mm`].filter(Boolean).join(', '))),
      h('dl', {}, [...rumRader(x), ['Läge', `${linje(P.natX, x.x)}  och  ${linje(P.natY, x.y)}`], !ny && ['Höjd', x.zosaker ? 'Inte angiven i underlaget' : `+${nr(x.z)}${x.i === 'vägg' ? ` (${nr(x.z - P.golv)} m över golv)` : ''}`], x.system && ['Slag', x.system], x.ledning && ['Ledning', x.ledning], x.underlag && ['Underlag', x.underlag], x.bedomning && ['Bedömning från foto', x.bedomning], x.notis && ['Notis', x.notis]].filter(Boolean).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
      ny ? null : h('div', { id: 'narbild', class: 'narbild' }),
      !ny && !bred.matches ? h('button', { class: 'lank', onclick: () => { V.vy = 'plan'; $('#kort').hidden = true; rita(); planvy.visa(hal.get(x.id)); } }, 'Visa på planritningen') : null,
      !ny && !bred.matches ? h('button', { class: 'lank', onclick: async () => { $('#kort').hidden = true; V.hela = false; await satVy('tre'); tre?.visa(hal.get(x.id)); } }, 'Visa i 3D') : null,
      h('h3', {}, 'Kontroll på plats'), ny ? h('p', { class: 'dis' }, 'Hålet sparas som Extra, alltså ett hål som inte finns på ritning.') : st,
      h('label', { class: 'kom' }, 'Kommentar', h('textarea', { maxLength: 2000, rows: 3, value: u.text, oninput: e => { u.text = e.target.value; minns(); } })), fb,
      h('div', { class: 'knappar' }, h('label', { class: 'fotok', for: 'fil', tabIndex: 0, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fil.click(); } } }, 'Lägg till foto'), fil, sparK), h('div', { id: 'hist' })));
  k.hidden = false; ritaNarbild(x); ritaHistorik();
}
const rumKnapp = (r) => h('button', { class: 'lank rumk', title: 'Är alla hål tagna i rummet?', onclick: () => oppnaOmrade({ typ: 'rum', plan: r.p ?? hal.get(V.vald)?.plan, namn: r.namn }) }, r.namn);
function rumRader(x) {
  if (V.nytt) { const r = rumVid(S.grund.byggnad.plan.find(p => p.namn === V.plan), x.x, x.y); return r ? [['Rum', rumNamn(r)]] : []; }
  const rr = x.rum ?? []; if (!rr.length) return [['Rum', 'Inget rum i Dalux här']];
  return rr.map(r => [r.l === 'under' ? 'Rum under' : r.l === 'över' ? 'Rum ovanför' : rr.length > 1 ? 'Rum, ena sidan' : 'Rum', rumKnapp(r)]).map((r, i) => (i && r[0] === 'Rum, ena sidan' ? ['Andra sidan', r[1]] : r));
}
function ritaNarbild(x) {
  const m = $('#narbild'); if (!m) return; const P = S.grund.byggnad.plan.find(p => p.namn === x.plan), sidor = (x.rum ?? []).filter(r => r.l === '+' || r.l === '-');
  const sida = V.sida ?? sidor[0]?.l ?? '-', gg = grannar(x, hal.values(), sida); if (!gg.length) return m.replaceChildren();
  const fran = sidor.find(r => r.l === sida)?.namn, vand = () => { V.sida = sida === '+' ? '-' : '+'; ritaNarbild(x); };
  const text = x.i === 'vägg' ? (fran ? `Väggen sedd från ${fran}.` : sidor[0] ? `Väggen sedd från andra sidan, alltså inte från ${sidor[0].namn}.` : 'Väggen sedd från ena sidan.') : `Sett uppifrån. Uppåt i bilden är mot linje ${P.natY.at(-1)[1]}. Från rummet under är bilden spegelvänd.`;
  m.replaceChildren(...[h('h3', {}, gg.length === 1 ? 'Ett hål till inom 1,5 m' : `${gg.length === 12 ? 'De 12 närmaste hålen' : `${gg.length} hål till`} inom 1,5 m`), narbild(x, gg), h('p', { class: 'dis' }, text),
    x.i === 'vägg' ? h('button', { class: 'lank', onclick: vand }, 'Se från andra sidan') : null,
    h('ul', { class: 'grannar' }, gg.map((o, i) => h('li', {}, h('button', { onclick: () => oppna(o.g.id, true) }, h('b', {}, String(i + 1)), h('span', {}, chip(o.g), matt(o.g)), h('small', {}, `${avstand(x, o, P)} (${o.g.id})`)))))].filter(Boolean));
}
/* ---------- är alla hål tagna? ---------- */
const stapel = (s) => h('span', { class: 'stapel', 'aria-hidden': 'true' }, Object.entries(GRUPP).filter(([k]) => s.n[k]).map(([k, [, f]]) => h('i', { style: `flex:${s.n[k]};background:${f}` })));
const sammaOmr = (a, b) => a && b && a.typ === b.typ && a.plan === b.plan && a.namn === b.namn;
function omrHal(o) {
  const alla = [...hal.values()].filter(x => !V.slag || harSlag(x, V.slag)); if (o.typ === 'hus') return alla; if (o.typ === 'plan') return alla.filter(x => x.plan === o.plan);
  const rr = rumMedHal(S.grund.byggnad, alla); if (o.typ === 'sok') return [...new Set(rr.filter(r => sokRum(r, o.namn)).flatMap(r => r.hal))]; return rr.find(r => r.plan === o.plan && r.namn === o.namn)?.hal ?? [];
}
const sokRum = (r, q) => q.toLowerCase().split(/\s+/).every(o => `${r.namn} ${r.plan}`.toLowerCase().includes(o));
const omrNamn = (o) => o.typ === 'hus' ? 'Hela huset' : o.typ === 'plan' ? o.plan : o.typ === 'sok' ? `Alla rum med ”${o.namn}”` : o.namn === 'Utan rum' ? `Utan rum, ${o.plan}` : o.namn;
function ritaRumlista(P, ok) {
  const q = V.sok.trim(), alla = [...hal.values()].filter(ok), rr = rumMedHal(S.grund.byggnad, alla), traff = rr.filter(r => q ? sokRum(r, q) : r.plan === P.namn), med = traff.filter(r => r.hal.length), rad = (o, hh, under, stor) => { const s = summera(hh); return h('li', {}, h('button', { class: 'rumrad' + (stor ? ' storrad' : '') + (sammaOmr(o, V.omrade) ? ' vald' : ''), onclick: () => oppnaOmrade(o) }, h('span', { class: 'r1' }, h('b', {}, omrNamn(o)), h('span', {}, `${s.n.klar} av ${s.tot}`)), stapel(s), under ? h('span', { class: 'r2' }, under) : null)); };
  const topp = q ? (med.length > 1 ? [rad({ typ: 'sok', namn: q }, [...new Set(med.flatMap(r => r.hal))], `${med.length} rum tillsammans`, true)] : []) : [rad({ typ: 'hus' }, alla, null, true), rad({ typ: 'plan', plan: P.namn }, alla.filter(x => x.plan === P.namn), null, true)];
  $('#rader').replaceChildren(...topp, ...med.slice(0, V.max).map(r => rad({ typ: 'rum', plan: r.plan, namn: r.namn }, r.hal, r.utan ? 'I tak, ytterkanter och andra ställen utan rum i Dalux' : q ? r.plan : null)),
    ...(med.length > V.max ? [h('li', {}, h('button', { class: 'fler', onclick: () => { V.max += 300; rita(); } }, `Visa fler (${med.length - V.max})`))] : []), ...(med.length ? [] : [h('li', { class: 'tomt' }, q ? (traff.length ? 'Rummet finns, men har inga hål i underlaget.' : 'Inget rum matchar sökningen.') : 'Inga hål här.')]));
}
function oppnaOmrade(o) { V.omrade = o; V.vald = V.nytt = V.franOmrade = null; V.placera = false; const k = $('#kort'); k.hidden = false; delete k.dataset.o; rita(); k.querySelector('.rull')?.scrollTo(0, 0); }
function ritaOmrade() {
  const o = V.omrade, k = $('#kort'); if (k.hidden) return; const hh = omrHal(o), s = summera(hh), [rubrik, mening] = svar(s), g = S.grund, slag = V.slag ? `Bara ${(SLAG[V.slag]?.kort ?? 'okänt slag').toLowerCase()}` : '';
  const nyckel = JSON.stringify([o, V.slag, s.n, s.sist, g.version]) + s.kvar.map(x => x.id).join(); if (k.dataset.o === nyckel && k.querySelector('.omrade')) return; k.dataset.o = nyckel;
  const sist = s.sist ? `Senast kontrollerat ${klocka(s.sist)}${s.namn.length ? ' av ' + s.namn.join(' och ') : ''}.` : 'Ingen har kontrollerat på plats här än.', forb = `Svaret gäller hålen i underlaget${g.tid ? ' från ' + new Date(g.tid).toLocaleDateString('sv-SE') : ''}. Ett hål som saknas på ritningen syns först när någon hittar det.`;
  const text = [`${omrNamn(o)}${o.typ === 'rum' && o.namn !== 'Utan rum' ? ', ' + o.plan : ''}${slag ? ', ' + slag.toLowerCase() : ''}`, `${rubrik}. ${mening}`.trim(), sist, forb].join('\n');
  const kvar = s.kvar.slice(0, V.kvarMax ?? 40);
  k.replaceChildren(h('div', { class: 'huvud' }, h('div', {}, h('h2', {}, omrNamn(o)), h('p', {}, [o.typ === 'rum' && o.namn !== 'Utan rum' ? o.plan : '', slag].filter(Boolean).join(', ') || 'Är alla hål tagna?')), h('button', { class: 'x', 'aria-label': 'Stäng', onclick: stang }, '×')),
    h('div', { class: 'rull omrade' }, h('p', { class: 'dom' + (s.tot && s.n.klar === s.tot ? ' ja' : s.n.saknas || s.n.fel || s.n.olika ? ' nej' : '') }, rubrik), h('p', {}, mening), s.tot ? stapel(s) : null,
      h('ul', { class: 'forkl' }, Object.entries(GRUPP).filter(([x]) => s.n[x]).map(([x, [n, f]]) => h('li', {}, h('i', { class: 'ruta', style: `background:${f}` }), h('span', {}, n), h('b', {}, String(s.n[x]))))),
      h('p', { class: 'dis' }, sist), h('p', { class: 'dis' }, forb),
      s.tot ? h('button', { class: 'andra', onclick: async (e) => { try { await navigator.clipboard.writeText(text); toast('Svaret är kopierat'); } catch { dialog('Kopiera svaret', h('textarea', { rows: 9, readOnly: true, value: text, 'aria-label': 'Svaret' })).querySelector('textarea').select(); } } }, 'Kopiera svaret') : null,
      s.kvar.length ? [h('h3', {}, `Återstår (${s.kvar.length})`), h('ul', { class: 'grannar' }, kvar.map(x => h('li', {}, h('button', { onclick: () => { const f = V.omrade; oppna(x.id, true); V.franOmrade = f; } }, prick(x), h('span', {}, chip(x), matt(x)), h('small', {}, [x.id, GRUPP[slagAv(x)][0].toLowerCase(), o.typ === 'rum' ? '' : rumText(x)].filter(Boolean).join(', ')))))), s.kvar.length > kvar.length ? h('button', { class: 'lank', onclick: () => { V.kvarMax = (V.kvarMax ?? 40) + 200; delete k.dataset.o; ritaOmrade(); } }, `Visa fler (${s.kvar.length - kvar.length})`) : null] : null));
}
function ritaHistorik() {
  const x = hal.get(V.vald), m = $('#hist'); if (!m) return; const nu = $('#nulage'); if (!x) { nu.textContent = V.plan; return; }
  nu.replaceChildren(prick(x), `${ord(x)} · ${x.plan}`);
  const sista = {}; if (x.konflikt) for (const r of x.hist) if (r.status) sista[r.anvandare] = r;
  $('#olika').replaceChildren(...(x.konflikt ? [h('div', { class: 'olika' }, h('b', {}, 'Två har svarat olika'), Object.values(sista).map(r => h('span', {}, `${r.namn}: ${r.status}, ${klocka(r.tid)}`)), h('span', {}, 'Välj det som stämmer och spara. Då är frågan löst.'))] : []));
  const allt = [...x.hist, ...x.foton.filter(f => !x.hist.some(r => r.id === f.ref))].sort((a, b) => (b.seq ?? 1e15 + b.nr) - (a.seq ?? 1e15 + a.nr));
  const bild = (f) => h('button', { class: 'mini', 'aria-label': 'Visa foto', onclick: () => storBild(f) }, f.lokal ? h('img', { src: bildUrl(f.id, f.bild), alt: `Foto av ${f.namn}` }) : K.visaFoto(h('img', { alt: `Foto av ${f.namn}`, loading: 'lazy' }), f.id));
  const nyckel = JSON.stringify(allt.map(r => [r.id, r.lokal, r.fel, x.foton.map(f => [f.id, !!f.lokal])])) + x.id; if (m.dataset.n === nyckel) return; m.dataset.n = nyckel;
  m.replaceChildren(h('h3', {}, 'Historik'), ...(allt.length ? allt.map(r => h('article', {}, h('p', {}, h('b', {}, r.status || (r.slag === 'foto' ? 'Foto' : 'Kommentar')), ` ${r.namn}, ${klocka(r.tid)}`, r.lokal ? h('em', {}, r.fel ? ' Kunde inte skickas' : ' Väntar på att skickas') : ''), r.text ? h('p', {}, r.text) : null, h('div', { class: 'foton' }, x.foton.filter(f => f.id === r.id || f.ref === r.id).map(bild)))) : [h('p', { class: 'dis' }, 'Ingen har kontrollerat hålet än.')]));
}
const dialog = (titel, ...b) => { const d = h('dialog', { onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } }, h('div', { class: 'huvud' }, h('h2', {}, titel), h('button', { class: 'x', 'aria-label': 'Stäng', onclick: () => d.close() }, '×')), h('div', { class: 'rull' }, ...b)); document.body.append(d); d.showModal(); return d; };
function storBild(f) {
  let saker = false; const d = dialog(`Foto av ${f.namn}`, f.lokal ? h('img', { class: 'storbild', src: bildUrl(f.id, f.bild), alt: '' }) : K.visaFoto(h('img', { class: 'storbild', alt: '' }), f.id), h('p', { class: 'dis' }, klocka(f.tid)),
    (f.anvandare === S.jag.id || S.jag.roll === 'admin') ? h('button', { class: 'lank rod', onclick: async e => { if (!saker) { saker = true; e.target.textContent = 'Tryck igen för att ta bort fotot'; return; } try { if (f.lokal) await K.slang(f); else { await K.api('/api/foto/' + f.id, { metod: 'DELETE' }); await K.synka(); } d.close(); rita(); } catch (z) { toast(z.message, true); } } }, 'Ta bort fotot') : null);
}

/* ---------- menyn ---------- */
function meny() {
  const admin = S.jag.roll === 'admin', v = K.vantar(), f = K.mina().filter(p => p.fel), andras = S.ko.length - K.mina().length;
  const post = (p) => h('li', {}, h('span', {}, `${p.hal}: ${p.slag === 'foto' ? 'foto' : p.slag === 'hal' ? 'nytt hål' : p.status || 'kommentar'}`, h('small', {}, p.fel || klocka(p.tid))), p.fel ? h('span', {}, h('button', { class: 'lank', onclick: async () => { await K.forsokIgen(p); d.close(); } }, 'Försök igen'), h('button', { class: 'lank rod', onclick: async () => { await K.slang(p); d.close(); } }, 'Kasta')) : null);
  const d = dialog(S.jag.namn, h('p', { class: 'dis' }, admin ? 'Ägare' : 'Kontrollant'),
    h('h3', {}, 'Sparat och skickat'), h('p', {}, v.length ? `${antal(v.length, 'ändring väntar', 'ändringar väntar')} på att skickas. Ta inte bort appen innan de är skickade.` : f.length ? '' : S.lage === 'ok' ? 'Allt är skickat.' : 'Inget väntar på att skickas.', S.senast ? h('small', {}, `Senaste kontakt med servern ${klocka(S.senast)}`) : null),
    v.length || f.length ? h('ul', { class: 'ko' }, [...f, ...v].map(post)) : null, andras ? h('p', { class: 'lapp' }, `${antal(andras, 'ändring', 'ändringar')} från en annan användare väntar på den här enheten.`) : null,
    S.lage === 'login' ? h('button', { class: 'stor', onclick: () => { d.close(); ritaLogin(); } }, 'Logga in igen') : h('button', { class: 'andra', onclick: async () => { d.close(); await K.synka(); toast(S.lage === 'ok' ? 'Uppdaterat' : 'Ingen kontakt med servern just nu.', S.lage !== 'ok'); } }, 'Hämta och skicka nu'),
    S.grund.nyheter?.length ? [h('h3', {}, 'Nytt i underlaget'), S.grund.nyheter.slice(0, 5).map(n => h('p', {}, n.text, h('small', {}, klocka(n.tid))))] : null,
    [h('h3', {}, 'Så läser du markeringarna'), h('ul', { class: 'forkl' }, [[{ status: 'OK' }, 'Kontrollerat på plats, sitter rätt'], [{ foto: 'ok' }, 'Ser rätt ut i foto, inte kontrollerat på plats'], [{}, 'Inte kontrollerat'], ...['Saknas', 'Fel läge', 'Fel mått', 'Extra', 'Går ej att se'].map(s => [{ status: s }, `${s}: ${STATUS[s].text.toLowerCase()}`])].map(([x, t]) => h('li', {}, prick(x), t))), h('p', { class: 'dis' }, 'Bokstaven visar slaget: ' + Object.values(SLAG).map(s => `${s.kod} ${s.kort.toLowerCase()}`).join(', ') + '. Rund markering är vägg, fyrkantig är bjälklag.')],
    admin && !FV ? [h('h3', {}, 'För ägaren'), h('div', { class: 'knapprad' }, h('button', { class: 'andra', onclick: () => { d.close(); lasIn(); } }, 'Läs in nytt underlag'), h('button', { class: 'andra', onclick: () => { d.close(); anvandare(); } }, 'Användare'), K.MOLN ? h('button', { class: 'andra', onclick: async () => { try { spara_fil(`halkontroll-kopia-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await K.kopia())); } catch (z) { toast(z.message, true); } } }, 'Hämta säkerhetskopia') : null, h('button', { class: 'andra', onclick: excel }, 'Hämta som Excel-lista (CSV)'))] : null,
    FV ? null : [h('h3', {}, 'Konto'), h('div', { class: 'knapprad' }, h('button', { class: 'andra', onclick: () => { d.close(); bytLosen(); } }, 'Byt lösenord'), h('button', { class: 'andra', onclick: async () => { if (K.mina().length) return toast('Du har ändringar som inte är skickade. Skicka dem innan du loggar ut.', true); try { await K.loggaUt(); d.close(); ritaLogin(); } catch (z) { toast(z.message + ' Det går bara att logga ut med nät.', true); } } }, 'Logga ut')), h('p', { class: 'dis' }, K.MOLN ? null : S.serverVersion ? `Serverns version ${S.serverVersion}` : '')]);
}
/** Ägaren kan lägga in ett nytt underlag och nya byggnadsfiler utan Claude. Alla andra får dem nästa gång appen har nät. */
function lasIn() {
  const logg = h('ul', { class: 'ko' }), f = h('input', { type: 'file', multiple: true, accept: '.json,.halm', onchange: async () => {
    const ff = [...f.files]; f.value = ''; logg.replaceChildren();
    const las = async (namn, gor) => { const s = h('small', {}, 'Läser in…'); logg.append(h('li', {}, h('span', {}, namn, s))); try { s.textContent = 'Inläst: ' + await gor(); } catch (z) { s.textContent = z.message; s.className = 'rod'; } };
    const hal = (kropp) => async () => `${(await K.api('/api/underlag', { metod: 'POST', kropp, typ: 'application/json', tid: 300000 })).antal} hål`, hus = (kropp) => async () => (await K.api('/api/modell', { metod: 'POST', kropp, typ: 'application/octet-stream', tid: 300000 })).plan;
    const jobb = [];
    for (const x of ff) {
      if (x.name.endsWith('.halm')) { jobb.push([1, x.name, hus(x)]); continue; }
      let p = null; try { p = JSON.parse(await x.text()); } catch { /* felet visas när filen läses in */ }
      if (!p?.paket) { jobb.push([0, x.name, hal(x)]); continue; }
      // Paket: hålen och hela byggnaden i en och samma fil, så att bara en fil behöver väljas.
      if (p.underlag) jobb.push([0, 'Hålen', hal(new Blob([JSON.stringify(p.underlag)]))]);
      for (const m of p.byggnad ?? []) jobb.push([1, '3D-byggnaden, ' + m.namn, async () => hus(await new Response(new Blob([Uint8Array.from(atob(m.gz), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).blob())()]);
    }
    for (const [, namn, gor] of jobb.sort((a, b) => a[0] - b[0])) await las(namn, gor);
    await K.synka(); if (!$('#rader')) start(); // första underlaget: bygg upp sidan
  } }); dialog('Läs in nytt underlag', h('p', {}, 'Välj filen med underlaget. Vänta tills alla rader är inlästa. Kontroller, kommentarer och foton rörs aldrig, och en säkerhetskopia tas först.'), h('label', {}, 'Filer', f), logg);
}
function bytLosen() {
  const m = h('p', { class: 'medd', role: 'alert' }), f = h('form', { onsubmit: async e => { e.preventDefault(); try { await K.api('/api/losen', { metod: 'POST', data: { gammalt: f.g.value, nytt: f.n.value } }); d.close(); toast('Lösenordet är bytt. Andra enheter behöver logga in igen.'); } catch (z) { m.textContent = z.message; } } }, h('label', {}, 'Nuvarande lösenord', h('input', { name: 'g', type: 'password', autocomplete: 'current-password', required: true })), h('label', {}, `Nytt lösenord, minst ${MIN_LOSEN} tecken`, h('input', { name: 'n', type: 'password', autocomplete: 'new-password', minLength: MIN_LOSEN, required: true })), m, h('button', { class: 'stor' }, 'Byt lösenord'));
  const d = dialog('Byt lösenord', f);
}
const spara_fil = (namn, t) => { const u = URL.createObjectURL(new Blob([t])), a = h('a', { href: u, download: namn }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
/** Listan görs på enheten, så den fungerar likadant var uppgifterna än ligger. */
function excel() {
  const [ox, oy] = S.grund.byggnad.origo ?? [0, 0], c = (x) => { let s = String(x ?? ''); if (typeof x === 'number') s = s.replace('.', ','); else if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s; };
  const rader = [['Hål', 'Plan', 'Rum', 'Slag', 'Typ', 'Bredd mm', 'Höjd mm', 'X', 'Y', 'Z', 'Status på plats', 'Olika svar', 'Kontrollerat av', 'Tid', 'Kommentar', 'Foton', 'Bedömning från foto'], ...[...hal.values()].sort((a, b) => a.id.localeCompare(b.id, 'sv')).map(x => [x.id, x.plan, rumText(x), x.system, x.typ, x.b, x.h, +(x.x + ox).toFixed(3), +(x.y + oy).toFixed(3), x.z, x.status ?? 'Ej kontrollerat', x.konflikt ? 'ja' : '', x.av, x.tid && klocka(x.tid), x.hist.filter(r => r.text).at(-1)?.text, x.foton.length, x.bedomning])];
  spara_fil('halkontroll.csv', '\ufeff' + rader.map(r => r.map(c).join(';')).join('\r\n'));
}
async function anvandare() {
  const lista = h('ul', { class: 'ko' }), m = h('p', { class: 'medd', role: 'alert' });
  const visaL = (u, l) => { m.replaceChildren(h('span', { class: 'lapp' }, `Lösenord för ${u.namn}: `, h('b', {}, l), '. Det visas bara nu, så skriv ner det.')); };
  const gor = (f) => async () => { try { await f(); await fyll(); } catch (z) { m.textContent = z.message; } };
  const fyll = async () => { const uu = await K.api('/api/anvandare'); lista.replaceChildren(...uu.map(u => h('li', {}, h('span', {}, u.namn, h('small', {}, `${u.login}, ${u.roll === 'admin' ? 'ägare' : 'kontrollant'}${u.aktiv ? '' : K.MOLN ? `, har inte tillgång. Kod ${u.kod}` : ', avstängd'}`)), h('span', {}, K.MOLN ? null : h('button', { class: 'lank', onclick: gor(async () => visaL(u, (await K.api('/api/anvandare/' + u.id, { metod: 'POST', data: { nyttLosen: true } })).losen)) }, 'Nytt lösenord'), h('button', { class: 'lank', onclick: gor(() => K.api('/api/anvandare/' + u.id, { metod: 'POST', data: { aktiv: !u.aktiv } })) }, u.aktiv ? 'Stäng av' : K.MOLN ? 'Släpp in' : 'Slå på'))))); };
  const f = h('form', { onsubmit: e => { e.preventDefault(); gor(async () => { const u = await K.api('/api/anvandare', { metod: 'POST', data: { namn: f.namn.value, login: f.login.value } }); f.reset(); visaL(u, u.losen); })(); } }, h('h3', {}, 'Lägg till person'), h('label', {}, 'Namn', h('input', { name: 'namn', required: true })), h('label', {}, 'Användarnamn', h('input', { name: 'login', autocapitalize: 'none', required: true })), h('button', { class: 'stor' }, 'Lägg till'));
  dialog('Användare', m, lista, K.MOLN ? h('p', { class: 'dis' }, 'Den som ska vara med öppnar appen och trycker på Skapa konto. Sedan syns personen här med en kod. Fråga personen efter koden, och tryck på Släpp in bara om den stämmer.') : f); try { await fyll(); } catch (z) { m.textContent = z.message; }
}

/* ---------- start, synk och nya versioner ---------- */
K.lyssna(() => { if (rot.querySelector('.ram')) rita(); });
bred.addEventListener('change', () => { if (rot.querySelector('.ram')) start(); });
const kolla = () => { if (document.visibilityState === 'visible' && S.jag) K.synka(); };
setInterval(kolla, 10000); addEventListener('online', kolla); addEventListener('offline', () => { S.lage = 'utan-nat'; rita(); }); document.addEventListener('visibilitychange', kolla);
if (!FV && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
  let begard = false; const redo = () => { if (!reg.waiting || !navigator.serviceWorker.controller) return; V.uppdatera = () => { if (utkast.size || V.nytt) return toast('Spara det du håller på med först, så att inget försvinner.', true); begard = true; reg.waiting.postMessage('uppdatera'); }; rita(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (begard) location.reload(); });
  reg.addEventListener('updatefound', () => { const n = reg.installing; n.addEventListener('statechange', () => { if (n.state === 'installed') redo(); }); }); redo();
  const leta = () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); }; document.addEventListener('visibilitychange', leta); setInterval(leta, 600000);
}).catch(e => console.error('Appen kan inte öppnas utan nät:', e));
if (FV) FV.synka = K.synka, FV.stilla = K.stilla;
if (FV) FV.byt = async () => { await K.stilla(); utkast.clear(); lokala.clear(); V.vald = V.nytt = null; document.querySelector('dialog')?.close(); await K.ladda(); await K.synka(); start(); };
await K.ladda(); if (S.jag && !S.grund) await K.synka(); else if (S.jag) K.synka(); start();
