// 3D-vyn: översikt eller gå runt i ögonhöjd, ett plan i taget eller hela huset. Laddas först när någon öppnar den.
import * as T from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { lage, slagKod } from './delad.js';
const OGA = 1.65, NARA = 60;
/** Läser en byggnadsfil från bygg_modell.py. */
function las(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n;
  return { ...h, delar: h.delar.map(d => ({ ...d, v: new Int16Array(buf, o + d.v[0], d.v[1] * 3), f: new Uint16Array(buf, o + d.f[0], d.f[1]) })), golv: h.golv && { ...h.golv, z: new Int16Array(buf, o + h.golv.z, h.golv.nx * h.golv.ny), lo: new Int16Array(buf, o + h.golv.lo, h.golv.nx * h.golv.ny) } };
}
export function skapa3d(yta, { valj }) {
  const cv = document.createElement('canvas'); cv.className = 'tre'; cv.tabIndex = 0; cv.setAttribute('aria-label', '3D-vy över hålen'); yta.append(cv);
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true }); R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.localClippingEnabled = true;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .08, 900), ctl = new OrbitControls(cam, cv); ctl.enableDamping = true; ctl.maxPolarAngle = 1.5;
  S.add(new T.HemisphereLight(0xffffff, 0x7d8790, 2.2)); const sol = new T.DirectionalLight(0xffffff, 1.7); sol.position.set(20, 40, 25); S.add(sol);
  const hus = new T.Group(), hh = new T.Group(), mk = new T.Group(), rn = new T.Group(); S.add(hus, hh, mk, rn);
  let P = null, hela = false, lista = [], vald = null, ga = false, yaw = 0, pitch = 0, igang = false, golv = null, fot = 0, hamtad = null, rit = '', geo = ''; const tang = new Set(), snitt = new T.Plane(new T.Vector3(0, -1, 0), 1e3);
  const mV = new T.MeshLambertMaterial({ color: 0xbfc6cc, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false }), mG = new T.MeshLambertMaterial({ color: 0x9da6ad });
  const bilder = new Map();
  const marke = (kod, l, ej) => { // samma bild återanvänds för alla hål med samma slag och status
    const n = kod + l.farg + ej; if (!bilder.has(n)) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), gron = ej && l.farg === '#1f9d55'; x.beginPath(); x.arc(48, 48, 40, 0, 7); x.fillStyle = gron ? '#d9f2e3' : ej ? '#fff' : l.farg; x.fill(); x.lineWidth = gron ? 11 : 8; x.strokeStyle = gron ? l.farg : ej ? '#16191c' : '#fff'; x.stroke(); x.fillStyle = ej ? '#16191c' : '#fff'; x.font = `700 ${kod.length > 2 ? 30 : kod.length > 1 ? 40 : 52}px "Inter Tight",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(kod, 48, 51); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; bilder.set(n, new T.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true })); }
    return bilder.get(n);
  };
  const rund = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.beginPath(); x.arc(32, 32, 25, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 8; x.strokeStyle = '#16191c'; x.stroke(); return new T.CanvasTexture(c); })();
  const prickar = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ size: 11, sizeAttenuation: false, vertexColors: true, map: rund, alphaTest: .4, depthTest: false, transparent: true })); prickar.renderOrder = 5; prickar.frustumCulled = false; S.add(prickar);
  const skylt = (rader) => { const c = document.createElement('canvas'), x = c.getContext('2d'), f = '600 44px "Inter Tight",sans-serif'; x.font = f; c.width = Math.ceil(Math.max(...rader.map(r => x.measureText(r).width)) + 24); c.height = rader.length * 52 + 12; x.font = f; x.fillStyle = '#16191ccc'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textAlign = 'center'; rader.forEach((r, i) => x.fillText(r, c.width / 2, 48 + i * 52)); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const o = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); o.scale.set(c.width / 100, c.height / 100, 1); return o; };
  const storlek = () => { const k = 24 / (yta.clientHeight || 800) * 1.155; for (const o of mk.children) o.scale.setScalar(k * (o.userData.id === vald ? 1.4 : 1)); };
  const rumhojd = () => { rn.visible = !hela; for (const o of rn.children) { o.position.y = o.userData.golv + (ga ? 2.4 : .5); o.material.depthTest = ga; o.scale.copy(o.userData.skala).multiplyScalar(ga ? .7 : 1.8 * Math.max(1, P.bredd / 75)); } };
  const tom = (g) => { for (const o of [...g.children]) { if (!o.isSprite) o.geometry?.dispose(); if (o.userData.eget) { o.material.map?.dispose(); o.material.dispose(); } g.remove(o); } };
  const pos = (x, y, z) => new T.Vector3(x - P.bredd / 2, z - P.golv, P.djup / 2 - y);
  const oversikt = () => {
    const pp = lista.length ? lista.map(h => h.p) : [new T.Vector3()], b = new T.Box3().setFromPoints(pp); if (P.vaggar.length) b.set(new T.Vector3(-P.bredd / 2, 0, -P.djup / 2), new T.Vector3(P.bredd / 2, 0, P.djup / 2));
    const m = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), k = Math.max(1, 1.5 / cam.aspect), L = Math.max(s.x, s.z * 1.4, 15); m.y = hela ? m.y : 0; ctl.target.copy(m); cam.position.set(m.x + L * .12 * k, m.y + L * .55 * k, m.z + L * .72 * k); cam.lookAt(m);
  };
  const mal = () => { const m = matchMedia('(prefers-color-scheme: dark)').matches; S.background = new T.Color(m ? 0x16191c : 0xd5dbe0); };
  const matt = () => { const w = yta.clientWidth, h = yta.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); storlek(); };
  const ro = new ResizeObserver(matt); ro.observe(yta); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', mal); mal();
  /** Golvets höjd där man står: följer trappor och olika golvnivåer, men kliver aldrig upp mer än 0,7 m. */
  const mark = (x, z, nu) => {
    if (!golv) return 0; const i = Math.floor((x - golv.ax) / golv.c), j = Math.floor((golv.ay - z) / golv.c); let b = null;
    const prova = (a, c) => { if (a < 0 || c < 0 || a >= golv.nx || c >= golv.ny) return; for (const r of [golv.z, golv.lo]) { const v = r[c * golv.nx + a]; if (v === -32768) continue; const y = v / 100 + golv.az; if (y <= nu + .7 && (b == null || y > b)) b = y; } };
    prova(i, j); if (b == null) for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) prova(i + a, j + c); return b ?? nu;
  };
  const stall = (x, z, nu = 0) => { fot = mark(x, z, nu); cam.position.set(x, fot + OGA, z); };
  let dra = null; const stralen = new T.Raycaster();
  cv.addEventListener('pointerdown', e => { dra = { x: e.clientX, y: e.clientY, r: 0 }; cv.focus(); if (ga) cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!dra) return; const dx = e.clientX - dra.x, dy = e.clientY - dra.y; dra.x = e.clientX; dra.y = e.clientY; dra.r += Math.abs(dx) + Math.abs(dy); if (ga) { yaw -= dx * .004; pitch = Math.max(-1.4, Math.min(1.4, pitch - dy * .004)); } });
  cv.addEventListener('pointercancel', () => { dra = null; });
  cv.addEventListener('pointerup', e => {
    const k = dra && dra.r < 8; dra = null; if (!k) return; const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const tr = []; for (const h of lista) { if (ga && !synliga.has(h.id)) continue; const p = h.p.clone().project(cam); if (p.z > 1) continue; const d = Math.hypot((p.x + 1) / 2 * r.width - mx, (1 - p.y) / 2 * r.height - my); if (d < 26) tr.push([d, h.id]); }
    tr.sort((a, b) => a[0] - b[0]); if (tr.length) return valj(tr.filter(([d]) => d < Math.max(16, tr[0][0] + 8)).slice(0, 30).map(([, id]) => id));
    stralen.setFromCamera(new T.Vector2(mx / r.width * 2 - 1, 1 - my / r.height * 2), cam); const b = stralen.intersectObjects(hh.children)[0]?.object; if (b) valj([b.userData.id]);
  });
  cv.addEventListener('keydown', e => { tang.add(e.code); if (ga && e.code.startsWith('Arrow')) e.preventDefault(); }); cv.addEventListener('keyup', e => tang.delete(e.code)); cv.addEventListener('blur', () => tang.clear());
  /* Hål nära kameran ritas i rätt form och med bokstav. Resten är prickar, så att vyn går lätt även i telefonen. */
  let synliga = new Set(), sistNara = 0;
  function nara(tvinga) {
    const nu = performance.now(); if (!tvinga && nu - sistNara < 350) return; sistNara = nu;
    const mitt = ga ? cam.position : ctl.target, avst = lista.map(h => [h.p.distanceToSquared(mitt), h]).sort((a, b) => a[0] - b[0]);
    [...rn.children].map(o => [o.position.distanceToSquared(mitt), o]).sort((a, b) => a[0] - b[0]).forEach(([, o], i) => { o.visible = i < 24; }); // fler skyltar täcker varandra
    const v = avst.filter(([d, h], i) => h.id === vald || (lista.length <= 90 || i < NARA) && (!ga || d < 400)).map(([, h]) => h), ny = v.map(h => h.id).sort().join() + vald + rit; if (ny === geo) return; geo = ny; synliga = new Set(v.map(h => h.id));
    tom(hh); mk.clear(); prickar.visible = !ga;
    for (const h of v) {
      const l = lage(h), f = l.farg, w = Math.max(.06, (h.b || 150) / 1000), k = Math.max(.06, (h.h || h.b || 150) / 1000), ar = h.typ === 'Runt', L = Math.max(.3, (h.djup || 0) / 1000 + .06);
      const g = ar ? new T.CylinderGeometry(w / 2, w / 2, L, 20) : h.i === 'vägg' ? new T.BoxGeometry(w, k, L) : new T.BoxGeometry(w, L, k);
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: f, emissive: f, emissiveIntensity: h.id === vald ? .9 : .3 })); m.userData = { id: h.id, eget: true }; m.position.copy(h.p); if (h.i !== 'vägg') m.position.y -= L / 2 - .03; m.renderOrder = 2;
      if (h.i === 'vägg') { if (ar) m.rotation.x = Math.PI / 2; if (h.langs === 'y') { m.rotation.order = 'YXZ'; m.rotation.y = Math.PI / 2; } } hh.add(m);
      const o = new T.Sprite(marke(slagKod(h.system), l, !h.status && !h.konflikt)); o.position.copy(h.p); o.renderOrder = h.id === vald ? 7 : 6; o.userData.id = h.id; mk.add(o);
    }
    storlek();
  }
  const kl = new T.Clock();
  const steg = () => {
    if (!igang) return; requestAnimationFrame(steg); const dt = Math.min(kl.getDelta(), .1);
    if (ga) {
      const f = (tang.has('KeyW') || tang.has('ArrowUp') ? 1 : 0) - (tang.has('KeyS') || tang.has('ArrowDown') ? 1 : 0), s = (tang.has('KeyD') || tang.has('ArrowRight') ? 1 : 0) - (tang.has('KeyA') || tang.has('ArrowLeft') ? 1 : 0), v = 3 * dt;
      cam.position.x += (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v; cam.position.z += (-Math.cos(yaw) * f - Math.sin(yaw) * s) * v;
      cam.position.x = Math.max(-P.bredd / 2 + .4, Math.min(P.bredd / 2 - .4, cam.position.x)); cam.position.z = Math.max(-P.djup / 2 + .4, Math.min(P.djup / 2 - .4, cam.position.z));
      if (f || s) fot = mark(cam.position.x, cam.position.z, fot); cam.position.y += (fot + OGA - cam.position.y) * Math.min(1, dt * 8); cam.rotation.set(pitch, yaw, 0, 'YXZ');
    } else ctl.update();
    nara(); R.render(S, cam);
  };
  /** Enkla väggar när ingen byggnadsfil finns. */
  const enkelt = (planer) => {
    for (const p of planer) {
      const g = new T.Mesh(new T.BoxGeometry(p.bredd, .25, p.djup), hela && p !== planer[0] ? mV : mG); g.position.y = p.golv - P.golv - .13; hus.add(g);
      for (const [a, b, c, d, t] of p.vaggar) { const l = Math.hypot(c - a, d - b), m = new T.Mesh(new T.BoxGeometry(l, p.hojd, t), mV); m.position.copy(pos((a + c) / 2, (b + d) / 2, p.golv + p.hojd / 2)); m.rotation.y = Math.atan2(d - b, c - a); m.renderOrder = 1; hus.add(m); }
    }
  };
  const byggnad = (m, origo) => {
    const nolla = pos(m.origo[0] - origo[0], m.origo[1] - origo[1], m.origo[2]); snitt.constant = m.tak ? m.tak - P.golv : 1e3;
    for (const d of m.delar) {
      const a = new Float32Array(d.v.length); for (let i = 0; i < a.length; i += 3) { a[i] = d.v[i] / 100; a[i + 1] = d.v[i + 2] / 100; a[i + 2] = -d.v[i + 1] / 100; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setIndex(new T.BufferAttribute(d.f, 1)); const glas = d.namn === 'Glas';
      const o = new T.Mesh(g, new T.MeshLambertMaterial({ color: d.farg, side: T.DoubleSide, flatShading: true, clippingPlanes: m.tak ? [snitt] : [], transparent: glas, opacity: glas ? .35 : 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); o.position.copy(nolla); o.userData.eget = true; hus.add(o);
    }
    golv = m.golv && { ...m.golv, ax: m.golv.x0 - origo[0] - P.bredd / 2, ay: P.djup / 2 - (m.golv.y0 - origo[1]), az: m.origo[2] - P.golv };
  };
  return {
    /** `hamta` ger byggnadsfilen {id, data} eller null. `klar` får texten som ska visas medan den laddas. */
    satt(planer, plan, allt, valt, { modellId, hamta, origo = [0, 0], klar }) {
      const hel = !plan, bas = plan ?? planer[0], nytt = P !== bas || hela !== hel; vald = valt;
      if (nytt) { P = bas; hela = hel; rit = geo = ''; }
      const r = allt.map(h => h.id + lage(h).farg + (h.status ?? '') + (h.konflikt ? 1 : 0) + h.x + h.y + h.z).join();
      if (r !== rit) { rit = r; lista = allt.map(h => ({ ...h, p: pos(h.x, h.y, h.z) })); const f = new T.Color(); prickar.geometry.dispose(); prickar.geometry = new T.BufferGeometry(); prickar.geometry.setAttribute('position', new T.Float32BufferAttribute(lista.flatMap(h => h.p.toArray()), 3)); prickar.geometry.setAttribute('color', new T.Float32BufferAttribute(lista.flatMap(h => { f.set(h.status || h.konflikt ? lage(h).farg : h.foto === 'ok' ? '#a5e0bd' : '#ffffff'); return [f.r, f.g, f.b]; }), 3)); }
      const onskad = (hel ? 'hela' : bas.namn) + '|' + (modellId ?? '');
      if (nytt || hamtad !== onskad) {
        hamtad = onskad; tom(hus); golv = null; snitt.constant = 1e3; tom(rn);
        const rum = () => { tom(rn); if (hela) return; for (const r of P.rum) { const o = skylt([r.nr, r.namn].filter(Boolean)), p = pos(r.x, r.y, P.golv); o.userData = { eget: true, skala: o.scale.clone(), golv: mark(p.x, p.z, 0) }; o.position.copy(p); o.renderOrder = 4; rn.add(o); } rumhojd(); };
        if (modellId) { klar('Hämtar byggnaden…'); hamta().then(m => { if (hamtad !== onskad) return; byggnad(las(m.data), origo); rum(); if (ga) stall(cam.position.x, cam.position.z); klar(''); }).catch(e => { console.warn(e); if (hamtad !== onskad) return; hamtad = null; enkelt(hela ? planer : [P]); rum(); klar('Byggnaden är inte hämtad till den här enheten än. Öppna 3D en gång med nät.'); }); }
        else { enkelt(hela ? planer : [P]); rum(); klar(''); }
        matt(); if (nytt) { if (hela) ga = false, ctl.enabled = true; ga ? stall(0, 0) : oversikt(); }
      }
      nara(true);
    },
    visa(h) {
      const p = pos(h.x, h.y, h.z); if (!ga) { ctl.target.copy(p); cam.position.copy(p).add(new T.Vector3(3, 7, 7)); return nara(true); }
      const s = h.rum?.[0]?.l === '+' ? 1 : -1, dx = h.i !== 'vägg' ? 1.2 : h.langs === 'y' ? s * 2.4 : .3, dz = h.i !== 'vägg' ? 1.6 : h.langs === 'y' ? .3 : -s * 2.4; // ställ dig i rummet framför hålet
      stall(p.x + dx, p.z + dz, Math.max(0, Math.min(p.y, 0))); const d = p.clone().sub(cam.position); yaw = Math.atan2(-d.x, -d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); nara(true);
    },
    ga(p) { ga = p; ctl.enabled = !p; tang.clear(); rumhojd(); if (p) { const m = ctl.target; stall(Math.max(-P.bredd / 2 + 1, Math.min(P.bredd / 2 - 1, m.x)), Math.max(-P.djup / 2 + 1, Math.min(P.djup / 2 - 1, m.z))); yaw = -Math.PI / 2; pitch = 0; } else oversikt(); nara(true); },
    tang: (k, ner) => ner ? tang.add(k) : tang.delete(k),
    kor(p) { if (p && !igang) { igang = true; matt(); kl.getDelta(); steg(); } if (!p) igang = false; },
  };
}
