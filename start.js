// Finns en molnadress i sidan används Supabase, annars den egna servern på samma adress.
const m = document.querySelector('meta[name=halapp-moln]');
if (m) { const { skapaMoln } = await import('./moln.js'); globalThis.__HALAPP = skapaMoln(m.content.replace(/\/$/, ''), m.dataset.nyckel); }
await import('./app.js');
