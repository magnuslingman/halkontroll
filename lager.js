// Enhetens eget minne (IndexedDB). Tre lådor: kv, logg (hämtat från servern) och ko (väntar på att skickas).
let db = null; export let bestandigt = true;
const FV = globalThis.__HALAPP?.prov && globalThis.__HALAPP, eget = { kv: new Map(), logg: new Map(), ko: new Map() };
const minne = { get kv() { return (FV ? FV.minne() : eget).kv; }, get logg() { return (FV ? FV.minne() : eget).logg; }, get ko() { return (FV ? FV.minne() : eget).ko; } };
export async function oppnaLager() {
  if (FV) return;
  try {
    db = await new Promise((ok, nej) => {
      const r = indexedDB.open('halapp', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('logg', { keyPath: 'id' }); r.result.createObjectStore('ko', { keyPath: 'nr', autoIncrement: true }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => nej(r.error); r.onblocked = () => nej(new Error('blockerad'));
    });
    db.onversionchange = () => db.close();
    navigator.storage?.persist?.().catch(() => {});
  } catch { db = null; bestandigt = false; }
}
const kor = (lada, lage, f) => new Promise((ok, nej) => { const t = db.transaction(lada, lage); let u; const r = f(t.objectStore(lada)); if (r) r.onsuccess = () => { u = r.result; }; t.oncomplete = () => ok(u); t.onerror = t.onabort = () => nej(t.error || new Error('Kunde inte spara på enheten')); });
export const hamta = (k) => db ? kor('kv', 'readonly', s => s.get(k)) : Promise.resolve(minne.kv.get(k));
export const satt = (k, v) => db ? kor('kv', 'readwrite', s => s.put(v, k)) : Promise.resolve(void minne.kv.set(k, v));
export const allaRader = () => db ? kor('logg', 'readonly', s => s.getAll()) : Promise.resolve([...minne.logg.values()]);
export const sparaRader = (rr) => db ? kor('logg', 'readwrite', s => { for (const r of rr) s.put(r); }) : Promise.resolve(void rr.forEach(r => minne.logg.set(r.id, r)));
export const koAlla = () => db ? kor('ko', 'readonly', s => s.getAll()) : Promise.resolve([...minne.ko.values()]);
let nr = 0;
/** Allt eller inget: en kontroll och dess foton sparas i samma steg. */
export const koLagg = async (pp) => { if (db) await kor('ko', 'readwrite', s => { for (const p of pp) s.add(p); }); else for (const p of pp) { p.nr = ++nr; minne.ko.set(p.nr, p); } };
export const koAndra = (p) => db ? kor('ko', 'readwrite', s => s.put(p)) : Promise.resolve(void minne.ko.set(p.nr, p));
export const koBort = (n) => db ? kor('ko', 'readwrite', s => { s.delete(n); }) : Promise.resolve(void minne.ko.delete(n));
export const tomHamtat = async () => { if (db) { await kor('logg', 'readwrite', s => { s.clear(); }); await kor('kv', 'readwrite', s => { s.clear(); }); } else { minne.kv.clear(); minne.logg.clear(); } };
