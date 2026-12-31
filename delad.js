// Regler som både servern och appen använder.
export const STATUS = {
  'OK': { farg: '#1f9d55', tecken: '✓', text: 'Hålet finns och sitter rätt' },
  'Fel läge': { farg: '#e8251a', tecken: '↔', text: 'Hålet finns men sitter fel' },
  'Fel mått': { farg: '#c2185b', tecken: '⌀', text: 'Hålet har fel storlek' },
  'Saknas': { farg: '#d97700', tecken: '!', text: 'Hålet är inte gjort' },
  'Extra': { farg: '#8a3ffc', tecken: '+', text: 'Hålet finns inte på ritning' },
  'Går ej att se': { farg: '#4f6f8c', tecken: '?', text: 'Skymt eller går inte att nå' },
};
export const EJ = { farg: '#7b858e', tecken: '', text: 'Inte kontrollerat på plats' };
// Slag: vilken installation hålet är till för. Koden står i markeringen på planritningen.
export const SLAG = {
  'El': { kod: 'E', kort: 'El' },
  'Sprinkler': { kod: 'S', kort: 'Sprinkler' },
  'Ventilation': { kod: 'V', kort: 'Ventilation' },
  'Avlopp': { kod: 'A', kort: 'Avlopp' },
  'Värme, kyla, vatten': { kod: 'VK', kort: 'Värme/vatten' },
  'Badvatten': { kod: 'B', kort: 'Badvatten' },
};
const delar = (s) => (s ? s.split(' + ') : []);
export const slagKod = (s) => delar(s).map(d => SLAG[d]?.kod ?? '?').join('/') || '?';
export const slagKort = (s) => delar(s).map(d => SLAG[d]?.kort ?? d).join(' + ') || 'Okänt slag';
export const harSlag = (h, s) => (s === '?' ? !h.system : delar(h.system).includes(s));

const iRing = (r, x, y) => { let i = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][1] > y !== r[b][1] > y && x < (r[b][0] - r[a][0]) * (y - r[a][1]) / (r[b][1] - r[a][1]) + r[a][0]) i = !i; return i; };
/** Rummet som punkten ligger i, eller null. `yta` är rummets ytterkant följd av eventuella hål i ytan. */
export const rumVid = (plan, x, y) => plan?.rum?.find(r => r.yta && iRing(r.yta[0], x, y) && !r.yta.slice(1).some(h => iRing(h, x, y))) ?? null;
export const rumNamn = (r) => [r.nr, r.namn].filter(Boolean).join(' ');
// Två gröna: ljus ring betyder att hålet ser rätt ut i foto, helt grön att någon har kontrollerat på plats.
export const FOTO_OK = { farg: '#1f9d55', tecken: '', text: 'Ser rätt ut i foto, inte kontrollerat på plats' };
export const lage = (h) => (h.konflikt ? { farg: '#d11d13', tecken: '‼' } : h.status ? STATUS[h.status] : h.foto === 'ok' ? FOTO_OK : EJ);
export const HALTYPER = ['Runt', 'Rektangulärt', 'Schakt', 'Urtag'];
export const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const NYTT_RE = /^NY-[0-9A-Z]{5}$/;
export const MAX_FOTO = 6 * 1024 * 1024;
export const MIN_LOSEN = 10;

const tal = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Kontrollerar en post från en enhet. Returnerar feltext eller null. */
export function felIPost(p) {
  if (!p || typeof p !== 'object') return 'Posten saknar innehåll';
  if (typeof p.id !== 'string' || !ID_RE.test(p.id)) return 'Ogiltigt post-id';
  if (typeof p.hal !== 'string' || !p.hal || p.hal.length > 60) return 'Ogiltigt hål';
  if (typeof p.tid !== 'string' || Number.isNaN(Date.parse(p.tid))) return 'Ogiltig tid';
  if (p.slag === 'kontroll') {
    if (p.status != null && !Object.hasOwn(STATUS, p.status)) return 'Okänd status';
    if (p.text != null && (typeof p.text !== 'string' || p.text.length > 2000)) return 'Kommentaren är för lång (högst 2000 tecken)';
    if (!Number.isInteger(p.bas) || p.bas < 0) return 'Ogiltig basversion';
    return null;
  }
  if (p.slag === 'hal') {
    const d = p.data;
    if (!NYTT_RE.test(p.hal)) return 'Ogiltigt namn på nytt hål';
    if (!d || typeof d.plan !== 'string' || !tal(d.x, -1e5, 1e6) || !tal(d.y, -1e5, 1e6) || !tal(d.z, -1e3, 1e4)) return 'Läget saknas';
    if (!HALTYPER.includes(d.typ)) return 'Okänd håltyp';
    if (d.system != null && !Object.hasOwn(SLAG, d.system)) return 'Okänt slag';
    if (!tal(d.b, 0, 20000) || !tal(d.h, 0, 20000)) return 'Orimligt mått';
    return null;
  }
  return 'Okänd sorts post';
}

/**
 * Motstridig kontroll: någon annan har hunnit spara en annan status på hålet
 * sedan den här enheten senast såg det. Då behålls båda och hålet flaggas.
 * `senaste` är hålets senaste rad med status.
 */
export function arMotstridig(post, anvandare, senaste) {
  if (post.status == null || !senaste || post.bas >= senaste.seq) return 0;
  if (senaste.status === post.status || senaste.anvandare === anvandare) return senaste.konflikt ? 1 : 0;
  return 1;
}
