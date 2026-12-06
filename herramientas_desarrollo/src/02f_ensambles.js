/* ===================== ENSAMBLES DE MADERA MACIZA (los del dossier de ensambles) =====================
   Bastidores (mesa, silla): cada faldón, travesaño o listón que llega con su testa a la cara de una pata se une con
   caja y espiga (ciega, pasante, con retalón o doble) o con tarugos.
   Cajones: las esquinas de la caja (delantera y trasera contra los laterales) con cola de milano pasante o con dedos.
   Lo que sobresale de una pieza (espigas, colas) va en p.mec como { t: 'saliente', a, b } y hace la pieza más larga en el
   despiece; lo que se quita (cajas, huecos de las colas) como { t: 'caja', … }. Las medidas salen del grosor y el ancho de
   cada pieza: espiga de un tercio del grosor y del ancho menos los hombros, colas según el alto del cajón. */
const ROL_LARGUERO = ['faldon', 'travesano', 'liston'];
const cajaDePieza = p => ({ mn: min3(p), mx: max3(p) });
const solapanR = (a0, a1, b0, b1, tol = .6) => Math.min(a1, b1) - Math.max(a0, b0) > tol;
// en qué extremo (según su eje largo) toca la pieza «r» la cara de la pieza «q»: { k: eje, s: -1|1 } o null
function testaContra(r, q) {
  const E = ejesPieza(r), k = E.l, A = cajaDePieza(r), B = cajaDePieza(q), o = [0, 1, 2].filter(i => i !== k);
  if (!o.every(i => solapanR(A.mn[i], A.mx[i], B.mn[i], B.mx[i]))) return null;
  if (Math.abs(A.mx[k] - B.mn[k]) < .6) return { k, s: 1 };
  if (Math.abs(A.mn[k] - B.mx[k]) < .6) return { k, s: -1 };
  return null;
}
const parMm = v => Math.max(4, Math.round(v / 2) * 2); // gruesos de escoplo: 6, 8, 10, 12…

// caja y espiga (y sus variantes) entre un larguero y una pata
function espigasLarguero(r, q, t, O) {
  const E = ejesPieza(r), A = cajaDePieza(r), B = cajaDePieza(q), k = t.k, g = E.g, a = E.a;
  const T = A.mx[g] - A.mn[g], W = A.mx[a] - A.mn[a], fondo = B.mx[k] - B.mn[k];
  const te = O.grueso > 0 ? O.grueso : parMm(T / 3), h = Math.min(O.hombro, W / 4);
  const largo = O.tipo === 'pasante' ? fondo : Math.min(O.largo > 0 ? O.largo : Math.round(fondo * 2 / 3), fondo - 3);
  const cara = t.s > 0 ? A.mx[k] : A.mn[k], fin = cara + t.s * largo, gc = (A.mn[g] + A.mx[g]) / 2;
  const caja = (a0, a1, L) => { const lo = [0, 0, 0], hi = [0, 0, 0]; lo[k] = Math.min(cara, cara + t.s * L); hi[k] = Math.max(cara, cara + t.s * L); lo[g] = gc - te / 2; hi[g] = gc + te / 2; lo[a] = a0; hi[a] = a1; return { a: lo, b: hi }; };
  const out = [];
  if (O.tipo === 'doble') { const w = W - 2 * h, hueco = Math.max(10, w / 3), we = (w - hueco) / 2; out.push(caja(A.mn[a] + h, A.mn[a] + h + we, largo), caja(A.mx[a] - h - we, A.mx[a] - h, largo)); }
  else if (O.tipo === 'retalon') { const sup = Math.max(h, W / 4); out.push(caja(A.mn[a] + h, A.mx[a] - sup, largo), caja(A.mx[a] - sup, A.mx[a] - h, Math.min(12, largo / 3))); } // el retalón: espiga corta arriba
  else out.push(caja(A.mn[a] + h, A.mx[a] - h, largo));
  return { cajas: out.map(c => Object.assign(c, { k, s: t.s })), te, largo, fin };
}
// recorta las espigas que se cruzan dentro de la misma pata (la de un larguero llega hasta la cara de la otra)
function recortarEspigas(lista) {
  for (let i = 0; i < lista.length; i++) for (let j = 0; j < lista.length; j++) {
    if (i === j || lista[i].pata !== lista[j].pata) continue;
    const e = lista[i], f = lista[j], k = e.k, o = [0, 1, 2].filter(x => x !== k);
    if (!o.every(x => solapanR(e.a[x], e.b[x], f.a[x], f.b[x], 0)) || !solapanR(e.a[k], e.b[k], f.a[k], f.b[k], 0)) continue;
    if (e.s > 0) e.b[k] = Math.max(e.a[k] + 3, f.a[k] - 1); else e.a[k] = Math.min(e.b[k] - 3, f.b[k] + 1);
  }
}
// colas de milano (o dedos) en una esquina de cajón: «pa» es la tabla de las colas (delantera o trasera, la que llega con su testa), «la» el lateral
function colasEsquina(pa, la, t, O) {
  const A = cajaDePieza(pa), B = cajaDePieza(la), k = t.k, y0 = Math.max(A.mn[1], B.mn[1]), y1 = Math.min(A.mx[1], B.mx[1]), H = y1 - y0;
  let n = O.colas > 0 ? Math.round(O.colas) : clamp(Math.round(H / 45), 1, 6), wp = Math.max(8, Math.round(H * .12));
  while (n > 1 && (H - n * wp) / (n + 1) < wp) n--;
  const wt = (H - n * wp) / (n + 1), zk = [0, 1, 2].find(i => i !== k && i !== 1); // eje del grueso de la tabla de colas
  const sal = [], cajas = [];
  for (let i = 0; i < n; i++) {
    const a0 = y0 + wt * (i + 1) + wp * i, a1 = a0 + wp;
    const lo = [0, 0, 0], hi = [0, 0, 0]; lo[k] = B.mn[k]; hi[k] = B.mx[k]; lo[1] = a0; hi[1] = a1; lo[zk] = A.mn[zk]; hi[zk] = A.mx[zk];
    sal.push({ t: 'saliente', a: lo.slice(), b: hi.slice() });
    const lc = lo.slice(), hc = hi.slice(); lc[k] -= 1; hc[k] += 1; // atraviesa el lateral
    // hacia fuera, hasta el borde del lateral
    if (Math.abs(A.mn[zk] - B.mn[zk]) < .6) lc[zk] -= 1; else hc[zk] += 1;
    cajas.push({ t: 'caja', a: lc, b: hc, r: 0, cola: O.tipo === 'milano' ? O.pendiente : 0 });
  }
  return { sal, cajas, n };
}

// cajón sin frente aparte: las colas, en los laterales, entran en el frente. «Oculta por delante» (a media madera): el frente
// guarda un labio de un tercio de su grueso y las colas no se ven por delante; si no, atraviesan el frente (cola de milano pasante o dedos)
function colasFrente(la, fr, t, O) {
  const A = cajaDePieza(la), B = cajaDePieza(fr), k = t.k, y0 = Math.max(A.mn[1], B.mn[1]), y1 = Math.min(A.mx[1], B.mx[1]), H = y1 - y0, tf = B.mx[k] - B.mn[k];
  const labio = O.tipo === 'oculta' ? Math.max(4, Math.round(tf / 3)) : 0, d = tf - labio, cola = O.tipo === 'dedos' ? 0 : O.pendiente;
  let n = O.colas > 0 ? Math.round(O.colas) : clamp(Math.round(H / 50), 1, 6), wp = Math.max(8, Math.round(H * .1));
  while (n > 1 && (H - (n + 1) * wp) / n < 1.5 * wp) n--;
  const wt = (H - (n + 1) * wp) / n, ex = cola ? d / cola : 0, sal = [], cajas = [], cara = t.s > 0 ? A.mx[k] : A.mn[k], xk = [0, 2].find(i => i !== k);
  for (let i = 0; i < n; i++) {
    const a0 = y0 + wp * (i + 1) + wt * i, a1 = a0 + wt, lo = [0, 0, 0], hi = [0, 0, 0];
    lo[xk] = A.mn[xk]; hi[xk] = A.mx[xk]; lo[1] = a0; hi[1] = a1; lo[k] = Math.min(cara, cara + t.s * d); hi[k] = Math.max(cara, cara + t.s * d);
    sal.push({ t: 'saliente', a: lo.slice(), b: hi.slice(), cola: cola ? { e: 1, k, s: t.s, d: ex } : null }); // la cola se abre hacia la punta
    const lc = lo.slice(), hc = hi.slice(); lc[1] -= ex; hc[1] += ex;
    if (labio) { if (t.s > 0) hc[k] += .5; else lc[k] -= .5; } else { lc[k] = B.mn[k] - 1; hc[k] = B.mx[k] + 1; }
    cajas.push({ t: 'caja', a: lc, b: hc, r: 0 });
  }
  return { sal, cajas, n };
}
comp('ensambles', {
  n: 'Ensambles', cat: 'mueble', ico: '⧉', desc: 'Ensambles de madera maciza. En mesas y sillas, cada faldón o travesaño con su pata: caja y espiga (ciega, pasante, con retalón o doble) o tarugos. En los cajones, las esquinas con cola de milano pasante o con dedos. Las medidas salen del grosor y el ancho de cada pieza (vacío = automático).',
  ent: [{ k: 'mueble', n: 'Mueble', t: 'piezas', multi: true, lista: true }, { k: 'grueso', n: 'Grueso espiga', t: 'num', def: '', ph: '⅓ grosor' }, { k: 'largo', n: 'Largo espiga', t: 'num', def: '', ph: '⅔ pata' },
    { k: 'hombro', n: 'Hombros', t: 'num', def: 10 }, { k: 'colas', n: 'Colas por esquina', t: 'num', def: '', ph: 'auto' }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'bastidor', n: 'Patas', tipo: 'sel', def: 'ciega', ops: [['ciega', 'Caja y espiga'], ['pasante', 'Caja y espiga pasante'], ['retalon', 'Caja y espiga con retalón'], ['doble', 'Caja y espiga doble'], ['tarugos', 'Tarugos Ø10'], ['no', 'Sin ensamble']] },
    { k: 'cajones', n: 'Cajones', tipo: 'sel', def: 'milano', ops: [['milano', 'Cola de milano pasante'], ['oculta', 'Cola de milano oculta por delante'], ['dedos', 'Ensamble de dedos'], ['no', 'Sin ensamble']] },
    { k: 'pend', n: 'Pendiente de las colas', tipo: 'sel', def: '6', ops: [['6', '1:6 (madera blanda)'], ['8', '1:8 (madera dura)']] }],
  calc(I, V, ctx) {
    const num = l => (l && l.length && isFinite(l[0]) ? +l[0] : 0);
    const O = { tipo: V.bastidor, grueso: num(I.grueso), largo: num(I.largo), hombro: Math.max(0, num(I.hombro)), colas: num(I.colas), pendiente: +V.pend };
    const P = I.mueble.map(p => Object.assign({}, p, { mec: (p.mec || []).slice(), taladros: (p.taladros || []).slice() }));
    const nombre = p => p.nombre.replace(/ \d+$/, '');
    let nE = 0, nC = 0;
    // 1. bastidor: larguero contra pata
    if (V.bastidor !== 'no') {
      const patas = P.filter(p => p.rol === 'pata' && p.forma !== 'cil'), espigas = [];
      for (const r of P.filter(p => ROL_LARGUERO.includes(p.rol) && p.forma !== 'cil')) for (const q of patas) {
        const t = testaContra(r, q); if (!t) continue;
        nE++;
        if (V.bastidor === 'tarugos') { // dos tarugos Ø10 × 40: 25 en la pata y 15 en el larguero
          const E = ejesPieza(r), A = cajaDePieza(r), a = E.a, g = E.g, cara = t.s > 0 ? A.mx[t.k] : A.mn[t.k], W = A.mx[a] - A.mn[a];
          for (const f of [.28, .72]) {
            const c = [0, 0, 0]; c[t.k] = cara; c[g] = (A.mn[g] + A.mx[g]) / 2; c[a] = A.mn[a] + W * f;
            const n = [0, 0, 0]; n[t.k] = -t.s; r.taladros.push({ c: c.slice(), n: n.slice(), tipo: 'tarugo', d: 10, prof: 17 });
            const n2 = [0, 0, 0]; n2[t.k] = t.s; q.taladros.push({ c: c.slice(), n: n2, tipo: 'tarugo', d: 10, prof: 25 });
          }
          continue;
        }
        const e = espigasLarguero(r, q, t, O);
        for (const c of e.cajas) espigas.push({ a: c.a, b: c.b, k: c.k, s: c.s, r, pata: q });
      }
      recortarEspigas(espigas);
      for (const e of espigas) {
        e.r.mec.push({ t: 'saliente', a: e.a.slice(), b: e.b.slice() });
        const a = e.a.slice(), b = e.b.slice(); if (e.s > 0) b[e.k] += 2; else a[e.k] -= 2; // la caja, 2 mm más honda que la espiga (para la cola)
        if (V.bastidor === 'pasante') { const B = cajaDePieza(e.pata); a[e.k] = B.mn[e.k] - 1; b[e.k] = B.mx[e.k] + 1; }
        e.pata.mec.push({ t: 'caja', a, b, r: 0 });
      }
    }
    // 2. cajones: delantera y trasera contra los laterales, dentro de la misma caja de cajón
    if (V.cajones !== 'no') {
      const grupos = new Map(); for (const p of P) if ((p.rol === 'cajon' || (p.rol === 'frente' && p.sinDelantera)) && p.abre) { const k = JSON.stringify(Object.assign({}, p.abre, { herr: 0 })); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(p); }
      for (const g of grupos.values()) for (const pa of g) for (const la of g) {
        if (pa === la) continue;
        const t = testaContra(pa, la); if (!t || ejesPieza(la).g !== t.k) continue;
        if (pa.rol !== 'cajon') continue;
        const r = la.rol === 'frente' ? colasFrente(pa, la, t, { tipo: V.cajones, colas: O.colas, pendiente: O.pendiente }) : colasEsquina(pa, la, t, { tipo: V.cajones === 'oculta' ? 'milano' : V.cajones, colas: O.colas, pendiente: O.pendiente });
        pa.mec.push(...r.sal); la.mec.push(...r.cajas); nC++;
      }
    }
    if (!nE && !nC && I.mueble.length) ctx.aviso('No hay ninguna pieza que ensamblar: faldones o travesaños contra patas, o cajones');
    return { piezas: P };
  },
});
// extremos que sobresalen (espigas, colas) a lo largo de la pieza: lo que hay que añadir al largo de corte
function salientesLargo(p) {
  const S = (p.mec || []).filter(m => m.t === 'saliente'); if (!S.length) return { menos: 0, mas: 0 };
  const E = ejesPieza(p), mn = min3(p), mx = max3(p), k = E.l;
  return { menos: Math.max(0, mn[k] - Math.min(...S.map(s => s.a[k]))), mas: Math.max(0, Math.max(...S.map(s => s.b[k])) - mx[k]) };
}
// 3D: las espigas y colas, pegadas a la geometría de la pieza (en coordenadas centradas)
function unirSalientes(g, p) {
  const S = (p.mec || []).filter(m => m.t === 'saliente'); if (!S.length) return g;
  const c = [p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2], partes = [g.index ? g.toNonIndexed() : g];
  for (const s of S) {
    const b = new T.BoxGeometry(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]).toNonIndexed();
    if (s.cola) { // cola de milano: más ancha en la punta
      const P = b.attributes.position, half = (s.b[s.cola.k] - s.a[s.cola.k]) / 2;
      for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)]; if (v[s.cola.k] * s.cola.s > half - 1e-6) { v[s.cola.e] += Math.sign(v[s.cola.e]) * s.cola.d; P.setXYZ(i, ...v); } }
      b.computeVertexNormals();
    }
    b.translate((s.a[0] + s.b[0]) / 2 - c[0], (s.a[1] + s.b[1]) / 2 - c[1], (s.a[2] + s.b[2]) / 2 - c[2]); partes.push(b); }
  const out = new T.BufferGeometry();
  for (const at of ['position', 'normal', 'uv']) {
    const tot = partes.reduce((s, q) => s + q.attributes[at].array.length, 0), arr = new Float32Array(tot); let o = 0;
    for (const q of partes) { arr.set(q.attributes[at].array, o); o += q.attributes[at].array.length; }
    out.setAttribute(at, new T.BufferAttribute(arr, partes[0].attributes[at].itemSize));
  }
  return out;
}
// 3D: cajas (mortajas) y cajeados que no atraviesan, como mancha oscura en la cara por la que entran (sirve en cantos y en piezas inclinadas)
function mallasCajas(p) {
  const out = [], mn = min3(p), mx = max3(p), c = [p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2];
  for (const m of (p.mec || []).filter(m => m.t === 'caja')) {
    const a = m.a.map((v, i) => Math.max(v, mn[i])), b = m.b.map((v, i) => Math.min(v, mx[i]));
    if ([0, 1, 2].some(i => b[i] - a[i] < .3)) continue;
    const E = ejesPieza(p), pasaG = a[E.g] <= mn[E.g] + .01 && b[E.g] >= mx[E.g] - .01;
    if (pasaG && !p.macizo) continue; // los agujeros y muescas de los tableros ya están en la geometría
    for (const k of [0, 1, 2]) for (const s of [-1, 1]) {
      if (!(s < 0 ? a[k] <= mn[k] + .01 : b[k] >= mx[k] - .01)) continue; // solo en las caras que toca
      const o = [0, 1, 2].filter(i => i !== k), dims = [.01, .01, .01]; dims[o[0]] = b[o[0]] - a[o[0]]; dims[o[1]] = b[o[1]] - a[o[1]];
      const ms = new T.Mesh(new T.BoxGeometry(...dims), matTaladro('cajeado'));
      ms.position.set(...[0, 1, 2].map(i => i === k ? (s < 0 ? mn[k] - .3 : mx[k] + .3) - c[k] : (a[i] + b[i]) / 2 - c[i])); out.push(ms);
    }
  }
  return out;
}
