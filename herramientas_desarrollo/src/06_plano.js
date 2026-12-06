/* ===================== PLANO (vistas, cotas, cajetín) Y DESPIECE =====================
   El dibujo se guarda como una lista de entidades en mm reales (escala 1:1, como en un DXF):
   { t:'L', a:[x,y], b:[x,y], capa }   { t:'C', c:[x,y], r, capa }   { t:'T', p:[x,y], s, h (mm de papel), al:'i'|'c'|'d', rot, capa }
   La hoja (A3 apaisado) se dibuja a escala 1:esc: un mm de papel son «esc» mm reales. */
const CAPAS = {
  CONTORNO: { lw: .5, col: '#111111', aci: 7 }, OCULTAS: { lw: .25, col: '#7a7f86', aci: 8, lt: 'OCULTA' }, COTAS: { lw: .18, col: '#1f5fae', aci: 5 },
  TEXTO: { lw: .25, col: '#111111', aci: 7 }, MARCO: { lw: .5, col: '#111111', aci: 7 }, FINO: { lw: .18, col: '#111111', aci: 7 },
  RAYADO: { lw: .13, col: '#333333', aci: 8 }, EJES: { lw: .25, col: '#b03030', aci: 1, lt: 'EJES' }, CORTE: { lw: .5, col: '#b03030', aci: 1 },
  CANTO: { lw: .9, col: '#d07a10', aci: 30 }, TALADRO: { lw: .3, col: '#c01818', aci: 1 },
};
const OPC_PLANO = { ocultas: true, cotas: true, cadenas: true, hoja: 'A3', escala: 'auto', seccion: true, xSeccion: '', perspectiva: true, verHojas: 'conjunto', hojasPiezas: true, normalizadas: false, orient: 'auto' };
const ESCALAS = [1, 2, 2.5, 5, 10, 15, 20, 25, 50, 100];
const HOJAS = { A4: { w: 297, h: 210 }, A3: { w: 420, h: 297 }, A2: { w: 594, h: 420 }, A1: { w: 841, h: 594 } };

// proyección de una pieza en una vista: rectángulo [u0,u1]×[v0,v1] y profundidad (cara cercana dn, lejana df)
function proyectar(p, vista) {
  const x0 = p.x, x1 = p.x + p.w, y0 = p.y, y1 = p.y + p.h, z0 = p.z, z1 = p.z + p.d;
  if (vista === 'alzado') return { u0: x0, u1: x1, v0: y0, v1: y1, dn: z1, df: z0, circ: p.forma === 'cil' && p.eje === 'z' };
  if (vista === 'planta') return { u0: x0, u1: x1, v0: -z1, v1: -z0, dn: y1, df: y0, circ: p.forma === 'cil' && p.eje === 'y' };
  return { u0: z0, u1: z1, v0: y0, v1: y1, dn: -x0, df: -x1, circ: p.forma === 'cil' && p.eje === 'x' }; // perfil izquierdo
}
// aristas visibles y ocultas de una vista (piezas como cajas alineadas con los ejes)
function aristasVista(todas, vista) {
  const piezas = todas.filter(p => !(p.inc && p.inc.length)), inclinadas = todas.filter(p => p.inc && p.inc.length);
  const R = piezas.map(p => proyectar(p, vista)), vis = [], ocu = [], circ = [], E = .01;
  const uv = v => vista === 'alzado' ? [v[0], v[1]] : vista === 'planta' ? [v[0], -v[2]] : [v[2], v[1]];
  const sueltas = [];
  for (const p of inclinadas) { const c = esquinasPieza(p); for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) { const A = uv(c[a]), B = uv(c[b]); if (Math.hypot(A[0] - B[0], A[1] - B[1]) > .05) sueltas.push([A, B]); } }
  const tapan = (A, B) => B !== A && B.df >= A.dn - E;
  const tramos = (A, horiz, k, a, b) => { // segmento en v=k (horiz) o u=k, de a a b
    const iv = [];
    for (const B of R) {
      if (!tapan(A, B)) continue;
      if (horiz) { if (k > B.v0 + E && k < B.v1 - E && B.u1 > a && B.u0 < b) iv.push([Math.max(a, B.u0), Math.min(b, B.u1)]); }
      else if (k > B.u0 + E && k < B.u1 - E && B.v1 > a && B.v0 < b) iv.push([Math.max(a, B.v0), Math.min(b, B.v1)]);
    }
    iv.sort((p, q) => p[0] - q[0]);
    const tap = []; for (const s of iv) { if (tap.length && s[0] <= tap[tap.length - 1][1] + E) tap[tap.length - 1][1] = Math.max(tap[tap.length - 1][1], s[1]); else tap.push([...s]); }
    let c = a; const pt = (t, z) => horiz ? [[t, k], [z, k]] : [[k, t], [k, z]];
    for (const [s0, s1] of tap) { if (s0 > c + E) vis.push(pt(c, s0)); if (s1 - s0 > E) ocu.push(pt(s0, s1)); c = Math.max(c, s1); }
    if (b > c + E) vis.push(pt(c, b));
  };
  for (const A of R) {
    if (A.circ) { const c = [(A.u0 + A.u1) / 2, (A.v0 + A.v1) / 2], r = Math.min(A.u1 - A.u0, A.v1 - A.v0) / 2; const oculto = R.some(B => tapan(A, B) && c[0] > B.u0 && c[0] < B.u1 && c[1] > B.v0 && c[1] < B.v1); circ.push({ c, r, oculto }); continue; }
    tramos(A, true, A.v0, A.u0, A.u1); tramos(A, true, A.v1, A.u0, A.u1); tramos(A, false, A.u0, A.v0, A.v1); tramos(A, false, A.u1, A.v0, A.v1);
  }
  return { vis: fusionarSegmentos(vis).concat(sueltas), ocu: fusionarSegmentos(ocu).filter(s => !vis.some(v => contiene(v, s))), circ };
}
const contiene = (a, b) => { const h = Math.abs(a[0][1] - a[1][1]) < .01; if (h !== (Math.abs(b[0][1] - b[1][1]) < .01)) return false; if (h) { if (Math.abs(a[0][1] - b[0][1]) > .01) return false; const [a0, a1] = [Math.min(a[0][0], a[1][0]), Math.max(a[0][0], a[1][0])]; return Math.min(b[0][0], b[1][0]) >= a0 - .01 && Math.max(b[0][0], b[1][0]) <= a1 + .01; } if (Math.abs(a[0][0] - b[0][0]) > .01) return false; const [a0, a1] = [Math.min(a[0][1], a[1][1]), Math.max(a[0][1], a[1][1])]; return Math.min(b[0][1], b[1][1]) >= a0 - .01 && Math.max(b[0][1], b[1][1]) <= a1 + .01; };
function fusionarSegmentos(segs) { // junta los segmentos alineados que se tocan o se solapan (sin duplicados en el DXF)
  const g = new Map();
  for (const [a, b] of segs) {
    const h = Math.abs(a[1] - b[1]) < .005, k = (h ? 'h' : 'v') + (h ? a[1] : a[0]).toFixed(2), t0 = h ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]), t1 = h ? Math.max(a[0], b[0]) : Math.max(a[1], b[1]);
    if (t1 - t0 < .01) continue;
    if (!g.has(k)) g.set(k, { h, c: h ? a[1] : a[0], iv: [] }); g.get(k).iv.push([t0, t1]);
  }
  const out = [];
  for (const { h, c, iv } of g.values()) {
    iv.sort((p, q) => p[0] - q[0]); const m = [];
    for (const s of iv) { if (m.length && s[0] <= m[m.length - 1][1] + .01) m[m.length - 1][1] = Math.max(m[m.length - 1][1], s[1]); else m.push([...s]); }
    for (const [t0, t1] of m) out.push(h ? [[t0, c], [t1, c]] : [[c, t0], [c, t1]]);
  }
  return out;
}

/* ---------- cotas ---------- */
// cota entre a y b (puntos del dibujo), con la línea de cota desplazada «off» (en mm reales) hacia el lado «dir» ([dx,dy] unitario)
function cota(ents, a, b, dir, off, esc, texto) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .5) return;
  const t = texto ?? fmt(L), ext = 2 * esc, fl = 2.6 * esc, an = .9 * esc;
  const A = [a[0] + dir[0] * off, a[1] + dir[1] * off], B = [b[0] + dir[0] * off, b[1] + dir[1] * off];
  ents.push({ t: 'L', a: [a[0] + dir[0] * esc * 1.2, a[1] + dir[1] * esc * 1.2], b: [A[0] + dir[0] * ext, A[1] + dir[1] * ext], capa: 'COTAS' });
  ents.push({ t: 'L', a: [b[0] + dir[0] * esc * 1.2, b[1] + dir[1] * esc * 1.2], b: [B[0] + dir[0] * ext, B[1] + dir[1] * ext], capa: 'COTAS' });
  ents.push({ t: 'L', a: A, b: B, capa: 'COTAS' });
  const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], nrm = [-u[1], u[0]];
  const chica = L / esc < 7; // cota pequeña: flechas por fuera
  for (const [P, s] of [[A, chica ? -1 : 1], [B, chica ? 1 : -1]]) {
    const base = [P[0] + u[0] * fl * s, P[1] + u[1] * fl * s];
    ents.push({ t: 'L', a: P, b: [base[0] + nrm[0] * an, base[1] + nrm[1] * an], capa: 'COTAS' }, { t: 'L', a: P, b: [base[0] - nrm[0] * an, base[1] - nrm[1] * an], capa: 'COTAS' });
    if (chica) ents.push({ t: 'L', a: P, b: [P[0] + u[0] * fl * 1.6 * s, P[1] + u[1] * fl * 1.6 * s], capa: 'COTAS' });
  }
  const rot = Math.abs(u[0]) > .5 ? 0 : 90, M = [(A[0] + B[0]) / 2 + nrm[0] * 0, (A[1] + B[1]) / 2];
  // el texto, encima de la línea (o a su izquierda si es vertical)
  const desp = 1.2 * esc, tp = rot === 0 ? [M[0], M[1] + desp] : [M[0] - desp, M[1]];
  ents.push({ t: 'T', p: tp, s: t, h: 2.5, al: 'c', rot, capa: 'COTAS' });
}
function cadenaCotas(ents, valores, fijo, horiz, dir, off, esc) { // cotas encadenadas entre posiciones (sobre una recta)
  for (let i = 0; i < valores.length - 1; i++) { const a = valores[i], b = valores[i + 1]; if (b - a < .5) continue; cota(ents, horiz ? [a, fijo] : [fijo, a], horiz ? [b, fijo] : [fijo, b], dir, off, esc); }
}
const unicos = l => [...new Set(l.map(v => Math.round(v * 10) / 10))].sort((a, b) => a - b);

/* ---------- el plano completo ---------- */
// Sección A-A: un plano vertical a lo ancho (x = c), mirando desde la izquierda, como el perfil. Lo cortado va rayado.
function posicionSeccion(piezas, b) {
  if (OPC_PLANO.xSeccion != null && OPC_PLANO.xSeccion !== '') return b.x0 + +OPC_PLANO.xSeccion;
  let c = (b.x0 + b.x1) / 2;
  const vert = piezas.filter(p => ['lateral', 'division'].includes(p.rol) && c > p.x && c < p.x + p.w)[0];
  if (vert) { // si cae dentro de una división, al centro del hueco de su izquierda
    const izq = piezas.filter(p => ['lateral', 'division'].includes(p.rol) && p.x + p.w <= vert.x + .01).sort((a, b) => b.x - a.x)[0];
    c = izq ? (izq.x + izq.w + vert.x) / 2 : (b.x0 + vert.x) / 2;
  }
  return c;
}
function vistaSeccion(piezas, c) {
  const detras = [], cortadas = [];
  for (const p of piezas) {
    if (p.x + p.w <= c + .01) continue; // lo que queda delante del corte (a la izquierda) se quita
    if (p.x < c - .01) { const q = Object.assign({}, p, { x: c, w: p.x + p.w - c }); detras.push(q); cortadas.push(q); } else detras.push(p);
  }
  const r = aristasVista(detras, 'perfil');
  r.rayado = cortadas.filter(p => p.forma !== 'cil').map(p => ({ u0: p.z, u1: p.z + p.d, v0: p.y, v1: p.y + p.h }));
  return r;
}
function rayar(ents, R, paso, o) { // rayado a 45° dentro de un rectángulo
  const w = R.u1 - R.u0, h = R.v1 - R.v0;
  for (let t = paso / 2; t < w + h; t += paso) {
    const a = [R.u0 + Math.max(0, t - h), R.v0 + Math.min(h, t)], z = [R.u0 + Math.min(w, t), R.v0 + Math.max(0, t - w)];
    ents.push({ t: 'L', a: [a[0] + o[0], a[1] + o[1]], b: [z[0] + o[0], z[1] + o[1]], capa: 'RAYADO' });
  }
}
const ESCALAS_NORM = [1, 2, 5, 10, 20, 50, 100], ESCALAS_TODAS = [1, 2, 2.5, 3, 4, 5, 6, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50, 75, 100];
function extension(ents, filtro, esc = 1) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, ext = (x, y) => { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); };
  for (const e of ents) { if (filtro && !filtro(e)) continue; if (e.t === 'L') { ext(...e.a); ext(...e.b); } else if (e.t === 'C') { ext(e.c[0] - e.r, e.c[1] - e.r); ext(e.c[0] + e.r, e.c[1] + e.r); } else if (e.t === 'T') { const hh = e.h * esc, w = e.s.length * hh * .62, vert = Math.abs(e.rot || 0) === 90; if (vert) { ext(e.p[0] - hh * 1.2, e.p[1] - w / 2); ext(e.p[0] + hh, e.p[1] + w / 2); } else { ext(e.p[0] - (e.al === 'c' ? w / 2 : e.al === 'd' ? w : 0), e.p[1] - hh * .3); ext(e.p[0] + (e.al === 'c' ? w / 2 : e.al === 'd' ? 0 : w), e.p[1] + hh * 1.1); } } else ext(...e.p); }
  return b;
}
// las vistas (con cotas y títulos) a una escala, en mm reales, sin colocar en la hoja; cada entidad sabe de qué vista es (e.v)
function dibujoVistas(piezas, b, esc, cache) {
  const W = b.x1 - b.x0, H = b.y1 - b.y0, D = b.z1 - b.z0, conSec = OPC_PLANO.seccion, gap = 30;
  // posición provisional de cada vista (luego se centra todo en la hoja)
  const yAlz = D + gap * esc;
  const V = { alzado: { o: [-b.x0, yAlz - b.y0] }, planta: { o: [-b.x0, b.z1] }, perfil: { o: [W + gap * esc - b.z0, yAlz - b.y0] } };
  if (conSec) V.seccion = { o: [W + D + 2 * gap * esc - b.z0, yAlz - b.y0] };
  const ents = [], xc = conSec ? posicionSeccion(piezas, b) : 0;
  for (const [k, vi] of Object.entries(V)) {
    const n0 = ents.length;
    const r = cache[k] || (cache[k] = k === 'seccion' ? vistaSeccion(piezas, xc) : aristasVista(piezas, k)), T_ = (p) => [p[0] + vi.o[0], p[1] + vi.o[1]];
    r.vis.forEach(s => ents.push({ t: 'L', a: T_(s[0]), b: T_(s[1]), capa: 'CONTORNO' }));
    if (OPC_PLANO.ocultas && k !== 'seccion') r.ocu.forEach(s => ents.push({ t: 'L', a: T_(s[0]), b: T_(s[1]), capa: 'OCULTAS' }));
    r.circ.forEach(c => { if (!c.oculto || (OPC_PLANO.ocultas && k !== 'seccion')) ents.push({ t: 'C', c: T_(c.c), r: c.r, capa: c.oculto ? 'OCULTAS' : 'CONTORNO' }); });
    if (r.rayado) r.rayado.forEach(R => rayar(ents, R, 2.2 * esc, vi.o));
    for (let q = n0; q < ents.length; q++) ents[q].v = k;
  }
  // nombres de las vistas
  const titulo = (txt, x, y) => ents.push({ t: 'T', p: [x, y], s: txt, h: 3.2, al: 'c', rot: 0, capa: 'TEXTO' });
  const A = V.alzado.o, P = V.planta.o, F = V.perfil.o;
  titulo('ALZADO', A[0] + (b.x0 + b.x1) / 2, A[1] + b.y1 + 22 * esc);
  titulo('PLANTA', P[0] + (b.x0 + b.x1) / 2, P[1] - b.z1 - 12 * esc);
  titulo('PERFIL IZQUIERDO', F[0] + (b.z0 + b.z1) / 2, F[1] + b.y1 + 22 * esc);
  if (conSec) {
    const S = V.seccion.o; titulo('SECCIÓN A-A', S[0] + (b.z0 + b.z1) / 2, S[1] + b.y1 + 22 * esc);
    // línea de corte en el alzado y en la planta, con las flechas hacia donde se mira (+X) y las letras
    const xa = A[0] + xc, ext = 3.5 * esc, fl = 5 * esc;
    const linea = (x, y0, y1) => { ents.push({ t: 'L', a: [x, y0], b: [x, y1], capa: 'EJES' }); for (const y of [y0, y1]) { ents.push({ t: 'L', a: [x, y], b: [x + fl, y], capa: 'CORTE' }, { t: 'L', a: [x + fl, y], b: [x + fl - 1.6 * esc, y + .8 * esc], capa: 'CORTE' }, { t: 'L', a: [x + fl, y], b: [x + fl - 1.6 * esc, y - .8 * esc], capa: 'CORTE' }); ents.push({ t: 'T', p: [x + fl + 1.5 * esc, y - 1.2 * esc], s: 'A', h: 3.5, al: 'i', rot: 0, capa: 'TEXTO' }); } };
    linea(xa, A[1] + b.y0 - ext, A[1] + b.y1 + ext);
  }
  // cotas
  if (OPC_PLANO.cotas) {
    const o1 = 8 * esc, o2 = 16 * esc;
    cota(ents, [A[0] + b.x0, A[1] + b.y0], [A[0] + b.x1, A[1] + b.y0], [0, -1], o1, esc);
    cota(ents, [A[0] + b.x0, A[1] + b.y0], [A[0] + b.x0, A[1] + b.y1], [-1, 0], OPC_PLANO.cadenas ? o2 : o1, esc);
    cota(ents, [F[0] + b.z0, F[1] + b.y0], [F[0] + b.z1, F[1] + b.y0], [0, -1], o1, esc);
    cota(ents, [F[0] + b.z1, F[1] + b.y0], [F[0] + b.z1, F[1] + b.y1], [1, 0], o1, esc);
    cota(ents, [P[0] + b.x1, P[1] - b.z1], [P[0] + b.x1, P[1] - b.z0], [1, 0], o1, esc);
    if (OPC_PLANO.cadenas) {
      const cuerpo = piezas.filter(p => !['tirador', 'pata'].includes(p.rol));
      // en el alzado: alturas de las piezas horizontales (cadena a la izquierda) y anchos de las verticales (cadena arriba)
      const hz = cuerpo.filter(p => ['techo', 'suelo', 'balda', 'encimera'].includes(p.rol)), vt = cuerpo.filter(p => ['lateral', 'division'].includes(p.rol));
      const ys = unicos([b.y0, b.y1].concat(...hz.map(p => [p.y, p.y + p.h])));
      if (ys.length > 2 && ys.length < 26) cadenaCotas(ents, ys.map(y => y + A[1]), A[0] + b.x0, false, [-1, 0], o1, esc);
      const xs = unicos([b.x0, b.x1].concat(...vt.map(p => [p.x, p.x + p.w])));
      if (xs.length > 2 && xs.length < 26) cadenaCotas(ents, xs.map(x => x + A[0]), A[1] + b.y1, true, [0, 1], o1, esc);
      if (conSec) { // en la sección: los fondos (cadena abajo) y las alturas de lo cortado (a la derecha)
        const S = V.seccion.o, cort = cuerpo.filter(p => p.x < xc && p.x + p.w > xc);
        const zs = unicos([b.z0, b.z1].concat(...cort.filter(p => ejesPieza(p).g !== 2).map(p => [p.z, p.z + p.d])));
        if (zs.length > 2 && zs.length < 20) cadenaCotas(ents, zs.map(z => z + S[0]), S[1] + b.y0, true, [0, -1], o1, esc);
        const ys2 = unicos([b.y0, b.y1].concat(...cort.filter(p => ejesPieza(p).g === 1).map(p => [p.y, p.y + p.h])));
        if (ys2.length > 2 && ys2.length < 26) cadenaCotas(ents, ys2.map(y => y + S[1]), S[0] + b.z1, false, [1, 0], o1, esc);
      }
    }
  }
  return { ents, V, xc };
}
// dónde poner el dibujo en la hoja sin pisar el cajetín: centrado en toda la hoja, centrado encima del cajetín o arriba a la izquierda
function colocarDibujo(ents, esc, HJ) {
  const caj = { x0: HJ.w - 10 - 180 - 4, y0: 10, x1: HJ.w - 10, y1: 10 + 34 + 4 }, L = 14, R = HJ.w - 14, B = 14, Tt = HJ.h - 14;
  const todo = extension(ents, null, esc), vistas = [...new Set(ents.map(e => e.v))].map(v => extension(ents, e => e.v === v, esc));
  const w = (todo.x1 - todo.x0) / esc, h = (todo.y1 - todo.y0) / esc;
  const opciones = [[(L + R) / 2 - w / 2, (B + Tt) / 2 - h / 2], [(L + R) / 2 - w / 2, (caj.y1 + 2 + Tt) / 2 - h / 2], [L, Tt - h], [L, B]];
  for (const [px, py] of opciones) {
    if (px < L - .01 || px + w > R + .01 || py < B - .01 || py + h > Tt + .01) continue;
    const dx = px - todo.x0 / esc, dy = py - todo.y0 / esc;
    const pisa = vistas.some(v => v.x0 / esc + dx < caj.x1 && v.x1 / esc + dx > caj.x0 && v.y0 / esc + dy < caj.y1 && v.y1 / esc + dy > caj.y0);
    if (!pisa) return { dx: dx * esc, dy: dy * esc };
  }
  return null;
}
function generarPlano(piezas) {
  piezas = piezas || MODELO;
  const b = cajaDe(piezas, true); if (!b) return null; // sin tiradores: medidas del mueble
  const H0 = HOJAS[OPC_PLANO.hoja] || HOJAS.A3, W = b.x1 - b.x0, H = b.y1 - b.y0, D = b.z1 - b.z0, cache = {};
  // escala: la mayor (dibujo más grande) con la que el dibujo real, con sus cotas y títulos, cabe en la hoja sin pisar el cajetín;
  // con la orientación automática se prueba apaisada y vertical, y se queda la que deja el dibujo más grande (los muebles altos, en vertical)
  const lista = OPC_PLANO.escala && OPC_PLANO.escala !== 'auto' ? [+OPC_PLANO.escala] : OPC_PLANO.normalizadas ? ESCALAS_NORM : ESCALAS_TODAS;
  const hojas = OPC_PLANO.orient === 'v' ? [{ w: H0.h, h: H0.w }] : OPC_PLANO.orient === 'h' ? [H0] : [H0, { w: H0.h, h: H0.w }];
  let mejor = null;
  for (const hj of hojas) {
    let r = null;
    for (const e of lista) { const d = dibujoVistas(piezas, b, e, cache), s = colocarDibujo(d.ents, e, hj); r = { esc: e, sitio: s, dib: d, HJ: hj }; if (s) break; }
    if (!mejor || (r.sitio && (!mejor.sitio || r.esc < mejor.esc))) mejor = r;
  }
  let { esc, sitio, dib, HJ } = mejor, noCabe = false;
  if (!sitio) { noCabe = true; const t = extension(dib.ents, null, esc); sitio = { dx: ((HJ.w / 2) * esc) - (t.x0 + t.x1) / 2, dy: ((HJ.h / 2) * esc) - (t.y0 + t.y1) / 2 }; }
  const { ents, V } = dib, A = V.alzado.o, P = V.planta.o, { dx, dy } = sitio;
  for (const e of ents) { delete e.v; if (e.t === 'L') { e.a = [e.a[0] + dx, e.a[1] + dy]; e.b = [e.b[0] + dx, e.b[1] + dy]; } else if (e.t === 'C') e.c = [e.c[0] + dx, e.c[1] + dy]; else e.p = [e.p[0] + dx, e.p[1] + dy]; }
  // perspectiva: en el hueco que queda a la derecha de la planta, encima del cajetín
  if (OPC_PLANO.perspectiva) {
    const img = imagenPerspectiva();
    if (img) {
      const xL = (P[0] + b.x1 + dx) / esc + 22, xR = HJ.w - 14, yB = 10 + 34 + 6, yT = (A[1] + b.y0 + dy) / esc - 18;
      const wDisp = xR - xL, hDisp = yT - yB;
      if (wDisp > 50 && hDisp > 35) {
        const k = Math.min(wDisp / img.w, hDisp / img.h), w = img.w * k, h = img.h * k, px = xL + (wDisp - w) / 2, py = yB + (hDisp - h) / 2;
        ents.push({ t: 'I', p: [px * esc, py * esc], w: w * esc, h: h * esc, src: img.src, wpx: img.wpx, hpx: img.hpx });
      }
    }
  }
  marcoYCajetin(ents, esc, piezas, HJ);
  return { ents, esc, W, H, D, hoja: HJ, noCabe };
}
// imagen en perspectiva del mueble (para el plano): se dibuja aparte, con fondo blanco, en modo sólido
let cachePersp = { firma: '', img: null };
function imagenPerspectiva() {
  if (!contexto3D || !MODELO.length) return null;
  const firma = JSON.stringify(MODELO.map(p => [p.x, p.y, p.z, p.w, p.h, p.d, p.mat])) + modo3D;
  if (cachePersp.firma === firma) return cachePersp.img;
  try {
    const wpx = 900, hpx = 680, cv = document.createElement('canvas'); cv.width = wpx; cv.height = hpx;
    const r2 = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    r2.setPixelRatio(1); r2.setSize(wpx, hpx, false); r2.outputColorSpace = T.SRGBColorSpace; r2.toneMapping = T.ACESFilmicToneMapping;
    const b = cajaModelo(), c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), rr = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2;
    const cam = new T.PerspectiveCamera(30, wpx / hpx, 10, rr * 40), dir = new T.Vector3(-.55, .45, .85).normalize();
    cam.position.copy(c).addScaledVector(dir, rr / Math.sin(T.MathUtils.degToRad(15)) * 1.02); cam.lookAt(c);
    const fondoAnt = escena.background, vis = [rejilla.visible, grupoCotas.visible, sueloSombra.visible];
    escena.background = new T.Color('#ffffff'); rejilla.visible = false; grupoCotas.visible = false; sueloSombra.visible = false;
    const ap = apertura; apertura = 0; aplicarApertura();
    r2.render(escena, cam);
    apertura = ap; aplicarApertura();
    escena.background = fondoAnt; [rejilla.visible, grupoCotas.visible, sueloSombra.visible] = vis;
    const src = cv.toDataURL('image/jpeg', .9); r2.dispose(); r2.forceContextLoss && r2.forceContextLoss();
    cachePersp = { firma, img: { src, w: wpx, h: hpx, wpx, hpx } };
    return cachePersp.img;
  } catch (e) { console.warn(e); return null; }
}
function marcoYCajetin(ents, esc, piezas, HJ) {
  HJ = HJ || HOJAS.A3;
  const R = (x0, y0, x1, y1, capa = 'MARCO') => { const a = [x0 * esc, y0 * esc], b = [x1 * esc, y0 * esc], c = [x1 * esc, y1 * esc], d = [x0 * esc, y1 * esc]; ents.push({ t: 'L', a, b, capa }, { t: 'L', a: b, b: c, capa }, { t: 'L', a: c, b: d, capa }, { t: 'L', a: d, b: a, capa }); };
  const L = (x0, y0, x1, y1, capa = 'FINO') => ents.push({ t: 'L', a: [x0 * esc, y0 * esc], b: [x1 * esc, y1 * esc], capa });
  const Tx = (s, x, y, h, al = 'i') => ents.push({ t: 'T', p: [x * esc, y * esc], s, h, al, rot: 0, capa: 'TEXTO' });
  R(10, 10, HJ.w - 10, HJ.h - 10);
  const cx0 = HJ.w - 10 - 180, cy1 = 10 + 34, X1 = HJ.w - 10;
  R(cx0, 10, X1, cy1);
  L(cx0, 10 + 17, X1, 10 + 17); L(cx0 + 110, 10, cx0 + 110, cy1); L(cx0 + 145, 10, cx0 + 145, 10 + 17);
  Tx('MUEBLE', cx0 + 2, cy1 - 4.5, 2); Tx((G.nombre || 'Mueble').slice(0, 40), cx0 + 3, cy1 - 12.5, 5);
  Tx('ESCALA', cx0 + 112, cy1 - 4.5, 2); Tx('1:' + String(esc).replace('.', ','), cx0 + 113, cy1 - 13, 5);
  Tx('NÚMERO DE PIEZAS', cx0 + 2, 10 + 13, 2); Tx(String(piezas.length) + ' (despiece y piezas en las hojas siguientes)', cx0 + 3, 10 + 5, 3);
  Tx('FECHA', cx0 + 112, 10 + 13, 2); Tx(new Date().toLocaleDateString('es-ES'), cx0 + 113, 10 + 5, 3);
  Tx('UNIDADES', cx0 + 147, 10 + 13, 2); Tx('mm', cx0 + 148, 10 + 5, 3);
  Tx('Nodo-Muebles', cx0 + 147, cy1 - 4.5, 2); Tx('Proyección europea', cx0 + 147, cy1 - 10, 2.2);
  // símbolo de la proyección europea (dos círculos y el tronco de cono)
  const sx = cx0 + 160, sy = cy1 - 14.5;
  L(sx - 9, sy + 2, sx - 1, sy + 1); L(sx - 9, sy - 2, sx - 1, sy - 1); L(sx - 9, sy + 2, sx - 9, sy - 2); L(sx - 1, sy + 1, sx - 1, sy - 1);
  ents.push({ t: 'C', c: [(sx + 6) * esc, sy * esc], r: 2 * esc, capa: 'FINO' }, { t: 'C', c: [(sx + 6) * esc, sy * esc], r: 1 * esc, capa: 'FINO' });
}

/* ---------- hojas de piezas: cada pieza acotada, con sus cantos y taladros (A4 apaisado, cuatro por hoja) ---------- */
function hojasPiezas(piezas) {
  const d = despiece(piezas || MODELO), filas = d.filas.filter(f => !f.cil), hojas = [], HJ = HOJAS.A4;
  const porHoja = 4, celW = (HJ.w - 24) / 2, celH = (HJ.h - 30) / 2;
  for (let i = 0; i < filas.length; i += porHoja) {
    const ents = [], grupo = filas.slice(i, i + porHoja);
    ents.push({ t: 'T', p: [12, HJ.h - 10], s: (G.nombre || 'Mueble') + ' · piezas ' + grupo[0].num + '–' + grupo[grupo.length - 1].num + ' · medidas de corte en mm', h: 3.2, al: 'i', rot: 0, capa: 'TEXTO' });
    grupo.forEach((f, j) => {
      const cx = 12 + (j % 2) * celW, cy = HJ.h - 16 - (Math.floor(j / 2) + 1) * celH; // esquina inferior izquierda de la celda
      dibujarPieza(ents, f, cx, cy, celW, celH);
    });
    // marco fino de las celdas
    ents.push({ t: 'L', a: [12, HJ.h - 16 - celH], b: [HJ.w - 12, HJ.h - 16 - celH], capa: 'FINO' }, { t: 'L', a: [12 + celW, 14], b: [12 + celW, HJ.h - 16], capa: 'FINO' });
    hojas.push({ ents, esc: 1, hoja: HJ });
  }
  return hojas;
}
function dibujarPieza(ents, f, cx, cy, W, H) {
  const p = f.piezas[0], pp = piezaPlana(p), L = pp.largo, A = pp.ancho;
  const Tx = (s, x, y, h, al = 'i', rot = 0, capa = 'TEXTO') => ents.push({ t: 'T', p: [x, y], s, h, al, rot, capa });
  Tx(f.num + '. ' + f.nombre, cx + 3, cy + H - 6, 3.2);
  Tx(`${f.n} ud. · ${f.mat} ${fmt(f.grueso)} mm · final ${fmt(f.largo)} × ${fmt(f.ancho)} · cantos ${txtCantos(f.cantos)}${pp.volteada ? ' · taladros vistos por la otra cara' : ''}${pp.forma ? ' · con forma (ver DXF)' : ''}${p.curva ? ' · curvada: flecha ' + fmt(p.curva) + ' mm (en molde)' : ''}`, cx + 3, cy + H - 11, 2.2);
  // escala de la pieza en la celda (deja sitio a las cotas)
  const zw = W - 34, zh = H - 34, k = Math.min(zw / L, zh / A), ox = cx + 22 + (zw - L * k) / 2, oy = cy + 14 + (zh - A * k) / 2;
  const P = (u, v) => [ox + u * k, oy + v * k];
  const rect = pp.forma ? pp.forma.ext.map(([u, v]) => P(u, v)) : [P(0, 0), P(L, 0), P(L, A), P(0, A)];
  const linea = (Q, capa) => Q.forEach((a, i) => ents.push({ t: 'L', a, b: Q[(i + 1) % Q.length], capa }));
  if (pp.hombros) { // pieza con espigas o colas: el taco en fino, el cuerpo y las espigas en grueso
    linea([P(0, 0), P(L, 0), P(L, A), P(0, A)], 'EJES'); rect.splice(0, 4, P(pp.hombros[0], 0), P(pp.hombros[1], 0), P(pp.hombros[1], A), P(pp.hombros[0], A));
    const vistos = new Set();
    for (const e of pp.ens.filter(e => e.tipo === 'espiga')) {
      linea([P(e.u0, e.v0), P(e.u1, e.v0), P(e.u1, e.v1), P(e.u0, e.v1)], 'CONTORNO');
      const t = 'espiga ' + fmt(redondo(e.g, 1)) + ' × ' + fmt(redondo(e.v1 - e.v0, 1)) + ' × ' + fmt(redondo(e.l, 1)); if (!vistos.has(t) && k * (e.v1 - e.v0) > 3) { vistos.add(t); Tx(t, ...P((e.u0 + e.u1) / 2, e.v1), 1.8, 'c'); }
    }
  }
  for (const e of pp.ens.filter(e => e.tipo === 'caja')) { linea([P(e.u0, e.v0), P(e.u1, e.v0), P(e.u1, e.v1), P(e.u0, e.v1)], 'OCULTAS'); }
  if (pp.ens.some(e => e.tipo === 'caja')) Tx('cajas (mortajas) en línea de trazos', ...P(L / 2, A), 1.8, 'c');
  if (pp.forma) {
    if (pp.forma.ext.length > 4 || pp.forma.huecos.length) linea([P(0, 0), P(L, 0), P(L, A), P(0, A)], 'EJES'); // el rectángulo de corte, fino
    pp.forma.huecos.forEach(h => linea(h.map(([u, v]) => P(u, v)), 'CONTORNO'));
    pp.forma.cajeados.forEach(c => { linea(c.pts.map(([u, v]) => P(u, v)), c.cara === 'A' ? 'CONTORNO' : 'OCULTAS'); const m = c.pts.reduce((s, q) => [s[0] + q[0] / c.pts.length, s[1] + q[1] / c.pts.length], [0, 0]); Tx('rebaje ' + fmt(c.prof), ...P(m[0], m[1]), 1.8, 'c'); });
  }
  linea(rect, 'CONTORNO');
  // cantos chapados: raya gruesa por fuera del lado
  const E = ejesPieza(p), t = .9;
  for (const [kk, s] of pp.cantos.caras) {
    const esL = kk === E.l; // cara perpendicular al largo: lado corto (u = 0 o u = L)
    let a, b; if (esL) { const u = s < 0 ? 0 : L; a = P(u, 0); b = P(u, A); a[0] += s * t; b[0] += s * t; } else { const v = (s < 0) !== pp.volteada ? 0 : A; a = P(0, v); b = P(L, v); const sv = v === 0 ? -1 : 1; a[1] += sv * t; b[1] += sv * t; }
    ents.push({ t: 'L', a, b, capa: 'CANTO' });
  }
  // taladros
  const us = [], vs = [], leyenda = new Map();
  for (const h of pp.taladros) {
    const c = P(h.u, h.v), key = h.cara === 'canto' ? `canto Ø${fmt(h.d)}×${fmt(h.prof)}` : `Ø${fmt(h.d)}×${h.pasante ? 'pasante' : fmt(h.prof)}${h.cara === 'B' ? ' (otra cara)' : ''}`;
    leyenda.set(key, (leyenda.get(key) || 0) + 1);
    if (h.cara === 'canto') { ents.push({ t: 'L', a: c, b: [c[0] + h.du * h.prof * k, c[1] + h.dv * h.prof * k], capa: 'TALADRO' }); if (h.du) vs.push(h.v); else us.push(h.u); }
    else { ents.push({ t: 'C', c, r: Math.max(.35, h.d / 2 * k), capa: h.cara === 'B' ? 'OCULTAS' : 'TALADRO' }); us.push(h.u); vs.push(h.v); }
  }
  // cotas: totales y, si hay taladros, sus posiciones desde la esquina (cadena abajo y a la izquierda)
  // (el dibujo va a escala k: el texto de cada cota es la medida real)
  const cotaP = (a, b, dir, off, real) => cota(ents, a, b, dir, off, 1, fmt(real));
  cotaP(P(0, A), P(L, A), [0, 1], 6, L); cotaP(P(L, 0), P(L, A), [1, 0], 6, A);
  const uu = unicos([0, L].concat(us)), vv = unicos([0, A].concat(vs));
  if (uu.length > 2 && uu.length < 14) for (let i = 0; i < uu.length - 1; i++) if (uu[i + 1] - uu[i] > .5) cotaP(P(uu[i], 0), P(uu[i + 1], 0), [0, -1], 5, uu[i + 1] - uu[i]);
  if (vv.length > 2 && vv.length < 12) for (let i = 0; i < vv.length - 1; i++) if (vv[i + 1] - vv[i] > .5) cotaP(P(0, vv[i]), P(0, vv[i + 1]), [-1, 0], 5, vv[i + 1] - vv[i]);
  if (leyenda.size) Tx('Taladros: ' + [...leyenda.entries()].map(([k, n]) => n + ' × ' + k).join(' · '), cx + 3, cy + 4, 2.1);
}

/* ---------- dibujo en pantalla (SVG) ---------- */
function svgDeEntidades(ents, esc, HJ) {
  HJ = HJ || HOJAS.A3;
  const n = v => (+v).toFixed(2), X = p => n(p[0] / esc), Y = p => n(HJ.h - p[1] / esc);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${HJ.w} ${HJ.h}" width="${HJ.w}mm" height="${HJ.h}mm" font-family="Arial, Helvetica, sans-serif"><rect width="${HJ.w}" height="${HJ.h}" fill="#fff"/>`;
  for (const e of ents) if (e.t === 'I') s += `<image x="${n(e.p[0] / esc)}" y="${n(HJ.h - (e.p[1] + e.h) / esc)}" width="${n(e.w / esc)}" height="${n(e.h / esc)}" href="${e.src}" xlink:href="${e.src}" preserveAspectRatio="none"/>`;
  const porCapa = {};
  for (const e of ents) if (e.t !== 'I') (porCapa[e.capa] = porCapa[e.capa] || []).push(e);
  for (const [capa, l] of Object.entries(porCapa)) {
    const c = CAPAS[capa] || CAPAS.FINO;
    s += `<g stroke="${c.col}" stroke-width="${c.lw}" fill="none"${c.lt === 'OCULTA' ? ' stroke-dasharray="2 1.2"' : c.lt === 'EJES' ? ' stroke-dasharray="6 1.5 1 1.5"' : ''} stroke-linecap="round">`;
    let d = '';
    for (const e of l) { if (e.t === 'L') d += `M${X(e.a)} ${Y(e.a)}L${X(e.b)} ${Y(e.b)}`; else if (e.t === 'C') s += `<circle cx="${X(e.c)}" cy="${Y(e.c)}" r="${n(e.r / esc)}"/>`; }
    if (d) s += `<path d="${d}"/>`;
    s += '</g>';
    for (const e of l) if (e.t === 'T') s += `<text x="${X(e.p)}" y="${Y(e.p)}" font-size="${n(e.h * 1.4)}" fill="${c.col}" text-anchor="${e.al === 'c' ? 'middle' : e.al === 'd' ? 'end' : 'start'}"${e.rot ? ` transform="rotate(${-e.rot} ${X(e.p)} ${Y(e.p)})"` : ''}>${esc_(e.s)}</text>`;
  }
  return s + '</svg>';
}
const esc_ = s => esc(s);
let planoActual = null;
function pintarPlano() {
  const z = $('#hojaPlano');
  if (!MODELO.length) { z.innerHTML = '<p class="vacio">No hay ningún mueble. Conecta las piezas a un nodo «Mueble» (pestaña Salida) o carga un ejemplo.</p>'; planoActual = null; $('#escalaPlano').textContent = ''; return; }
  if (OPC_PLANO.verHojas === 'piezas') {
    const hs = hojasPiezas(MODELO);
    z.innerHTML = hs.map(h => svgDeEntidades(h.ents, 1, h.hoja)).join('') || '<p class="vacio">No hay piezas planas.</p>';
    $('#escalaPlano').textContent = hs.length + ' hoja' + (hs.length === 1 ? '' : 's') + ' de piezas (A4): medidas de corte, cantos (raya naranja) y taladros';
    return;
  }
  planoActual = generarPlano(MODELO);
  z.innerHTML = svgDeEntidades(planoActual.ents, planoActual.esc, planoActual.hoja);
  $('#escalaPlano').innerHTML = esc('Escala 1:' + String(planoActual.esc).replace('.', ',') + ' en ' + OPC_PLANO.hoja + (planoActual.hoja.w < planoActual.hoja.h ? ' vertical' : ' apaisado') + ' · ' + fmt(planoActual.W) + ' × ' + fmt(planoActual.H) + ' × ' + fmt(planoActual.D) + ' mm') + (planoActual.noCabe ? ' <b class="err">· a esta escala no cabe: prueba una hoja mayor o otra escala</b>' : '');
}

/* ---------- despiece ---------- */
// herrajes que lleva una pieza o su apertura (p.herr, abre.herr: compases, guías, clips…); los de la apertura, una vez por apertura
function sumaHerr(M, p, vistos) {
  const L = (p.herr || []).slice();
  if (p.abre && p.abre.herr) { const k = JSON.stringify(p.abre); if (!vistos.has(k)) { vistos.add(k); L.push(...p.abre.herr); } }
  for (const h of L) { const k = h.nombre + '|' + (h.medidas || ''); const e = M.get(k) || { nombre: h.nombre, mat: h.mat || '', medidas: h.medidas || '', n: 0 }; e.n += h.n; M.set(k, e); }
}
function despiece(piezas) {
  piezas = piezas || MODELO;
  const tableros = new Map(), herrajes = new Map(), ml = new Map(), vistos = new Set();
  for (const p of piezas) {
    const m = infoMat(p.mat), M = medidasPieza(p);
    sumaHerr(herrajes, p, vistos);
    if (esHerraje(p)) {
      const k = p.nombre + '|' + p.mat + '|' + M.txt; const h = herrajes.get(k) || { nombre: p.nombre, mat: m.n, medidas: M.txt, n: 0 }; h.n++; herrajes.set(k, h); continue;
    }
    const C = medidasCorte(p), nt = (p.taladros || []).length;
    const pf = perfilPieza(p), k = [p.mat, redondo(M.largo), redondo(M.ancho), redondo(M.grueso), p.forma || 'caja', C.cantos.L, C.cantos.A, nt, pf ? JSON.stringify(pf.ext.map(q => q.map(x => Math.round(x)))) + pf.huecos.length + pf.cajeados.length : '', p.curva || ''].join('|');
    const f = tableros.get(k) || { nombres: new Map(), mat: m.n, matK: p.mat, largo: M.largo, ancho: M.ancho, grueso: M.grueso, canto: p.canto, cil: p.forma === 'cil',
      corteL: C.largo, corteA: C.ancho, cantos: C.cantos, taladros: nt, madera: m.tipo === 'madera', piezas: [], n: 0 };
    f.n++; f.piezas.push(p); f.nombres.set(p.nombre.replace(/ \d+$/, ''), 1); tableros.set(k, f);
    if (C.cantos.t) { const kk = String(C.cantos.t).replace('.', ',') + ' mm (' + m.n + ')'; ml.set(kk, (ml.get(kk) || 0) + ((C.cantos.L * M.largo + C.cantos.A * M.ancho) / 1000)); }
  }
  const filas = [...tableros.values()].sort((a, b) => a.mat.localeCompare(b.mat) || b.grueso - a.grueso || b.largo - a.largo).map((f, i) => ({ ...f, num: i + 1, nombre: [...f.nombres.keys()].join(', ') }));
  const resumen = new Map();
  for (const f of filas) { if (f.cil) continue; const k = f.mat + ' ' + fmt(f.grueso) + ' mm'; resumen.set(k, (resumen.get(k) || 0) + f.n * f.largo * f.ancho / 1e6); }
  return { filas, herrajes: [...herrajes.values()].concat(herrajesDeTaladros(piezas)), resumen: [...resumen.entries()], cantos: [...ml.entries()] };
}
function pintarDespiece() {
  const z = $('#tablaDespiece');
  if (!MODELO.length) { z.innerHTML = '<p class="vacio">No hay piezas.</p>'; return; }
  const d = despiece();
  let h = `<table class="tabla desp"><thead><tr><th>Nº</th><th>Pieza</th><th>Cant.</th><th>Largo</th><th>Ancho</th><th>Grueso</th><th>Material</th><th title="Cantos chapados: L = en los lados largos, A = en los cortos">Cantos</th><th title="Medida de corte: la final menos el canto (de 1 mm o más)">Corte</th><th title="Taladros por pieza">Tal.</th></tr></thead><tbody>`;
  for (const f of d.filas) h += `<tr><td>${f.num}</td><td>${esc(f.nombre)}</td><td class="n">${f.n}</td><td class="n">${f.cil ? 'Ø' + fmt(f.ancho) + ' × ' + fmt(f.largo) : fmt(f.largo)}</td><td class="n">${f.cil ? '' : fmt(f.ancho)}</td><td class="n">${f.cil ? '' : fmt(f.grueso)}</td><td><span class="muestra" style="background:${infoMat(f.matK).hex}"></span>${esc(f.mat)}</td><td>${txtCantos(f.cantos)}</td><td class="n">${f.cil ? '' : fmt(f.corteL) + ' × ' + fmt(f.corteA)}</td><td class="n">${f.taladros || ''}</td></tr>`;
  h += '</tbody></table>';
  if (d.herrajes.length) h += `<h4>Herrajes</h4><table class="tabla desp"><thead><tr><th>Herraje</th><th>Cant.</th><th>Medidas</th><th>Material</th></tr></thead><tbody>${d.herrajes.map(x => `<tr><td>${esc(x.nombre)}</td><td class="n">${x.n}</td><td>${esc(x.medidas)}</td><td>${esc(x.mat)}</td></tr>`).join('')}</tbody></table>`;
  if (d.cantos.length) h += `<h4>Canto</h4><table class="tabla desp"><tbody>${d.cantos.map(([k, m]) => `<tr><td>${esc(k)}</td><td class="n">${String(redondo(m, 1)).replace('.', ',')} m</td></tr>`).join('')}</tbody></table>`;
  h += `<h4>Superficie de tablero</h4><table class="tabla desp"><tbody>${d.resumen.map(([k, m2]) => `<tr><td>${esc(k)}</td><td class="n">${String(redondo(m2, 2)).replace('.', ',')} m²</td></tr>`).join('')}</tbody></table>`;
  h += `<p class="nota">Medidas en mm. Largo, ancho y grueso: la pieza terminada. «Corte»: la medida a la que se corta, descontando el canto de 1 mm o más. Cantos: L = en los lados largos, A = en los cortos. El largo es la medida mayor (en la madera, el sentido de la veta).</p>`;
  z.innerHTML = h;
}
