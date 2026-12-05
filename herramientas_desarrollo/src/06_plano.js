/* ===================== PLANO (vistas, cotas, cajetín) Y DESPIECE =====================
   El dibujo se guarda como una lista de entidades en mm reales (escala 1:1, como en un DXF):
   { t:'L', a:[x,y], b:[x,y], capa }   { t:'C', c:[x,y], r, capa }   { t:'T', p:[x,y], s, h (mm de papel), al:'i'|'c'|'d', rot, capa }
   La hoja (A3 apaisado) se dibuja a escala 1:esc: un mm de papel son «esc» mm reales. */
const CAPAS = {
  CONTORNO: { lw: .5, col: '#111111', aci: 7 }, OCULTAS: { lw: .25, col: '#7a7f86', aci: 8, lt: 'OCULTA' }, COTAS: { lw: .18, col: '#1f5fae', aci: 5 },
  TEXTO: { lw: .25, col: '#111111', aci: 7 }, MARCO: { lw: .5, col: '#111111', aci: 7 }, FINO: { lw: .18, col: '#111111', aci: 7 },
};
const OPC_PLANO = { ocultas: true, cotas: true, cadenas: true };
const ESCALAS = [1, 2, 2.5, 5, 10, 15, 20, 25, 50, 100];
const HOJA = { w: 420, h: 297 };

// proyección de una pieza en una vista: rectángulo [u0,u1]×[v0,v1] y profundidad (cara cercana dn, lejana df)
function proyectar(p, vista) {
  const x0 = p.x, x1 = p.x + p.w, y0 = p.y, y1 = p.y + p.h, z0 = p.z, z1 = p.z + p.d;
  if (vista === 'alzado') return { u0: x0, u1: x1, v0: y0, v1: y1, dn: z1, df: z0, circ: p.forma === 'cil' && p.eje === 'z' };
  if (vista === 'planta') return { u0: x0, u1: x1, v0: -z1, v1: -z0, dn: y1, df: y0, circ: p.forma === 'cil' && p.eje === 'y' };
  return { u0: z0, u1: z1, v0: y0, v1: y1, dn: -x0, df: -x1, circ: p.forma === 'cil' && p.eje === 'x' }; // perfil izquierdo
}
// aristas visibles y ocultas de una vista (piezas como cajas alineadas con los ejes)
function aristasVista(piezas, vista) {
  const R = piezas.map(p => proyectar(p, vista)), vis = [], ocu = [], circ = [], E = .01;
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
  return { vis: fusionarSegmentos(vis), ocu: fusionarSegmentos(ocu).filter(s => !vis.some(v => contiene(v, s))), circ };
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
function generarPlano(piezas) {
  piezas = piezas || MODELO;
  const b = cajaDe(piezas, true); if (!b) return null; // sin tiradores: medidas del mueble
  const W = b.x1 - b.x0, H = b.y1 - b.y0, D = b.z1 - b.z0;
  const gap = 30; // separación entre vistas, en mm de papel (deja sitio a las cotas)
  // escala: la mayor que deja las tres vistas (con sus cotas y títulos, ≈ 75 mm de papel) encima del cajetín, o en toda la hoja
  const cabe = (e, alto) => (W + D) / e + gap + 70 <= HOJA.w - 28 && (H + D) / e + gap + 62 <= alto;
  const esc = ESCALAS.find(e => cabe(e, HOJA.h - 20 - 38)) || ESCALAS.find(e => cabe(e, HOJA.h - 24)) || ESCALAS[ESCALAS.length - 1];
  // posición provisional de cada vista (luego se centra todo en la hoja)
  const yAlz = D + gap * esc;
  const V = { alzado: { o: [-b.x0, yAlz - b.y0] }, planta: { o: [-b.x0, b.z1] }, perfil: { o: [W + gap * esc - b.z0, yAlz - b.y0] } };
  const ents = [];
  for (const [k, vi] of Object.entries(V)) {
    const r = aristasVista(piezas, k), T_ = (p) => [p[0] + vi.o[0], p[1] + vi.o[1]];
    r.vis.forEach(s => ents.push({ t: 'L', a: T_(s[0]), b: T_(s[1]), capa: 'CONTORNO' }));
    if (OPC_PLANO.ocultas) r.ocu.forEach(s => ents.push({ t: 'L', a: T_(s[0]), b: T_(s[1]), capa: 'OCULTAS' }));
    r.circ.forEach(c => { if (!c.oculto || OPC_PLANO.ocultas) ents.push({ t: 'C', c: T_(c.c), r: c.r, capa: c.oculto ? 'OCULTAS' : 'CONTORNO' }); });
  }
  // nombres de las vistas
  const titulo = (txt, x, y) => ents.push({ t: 'T', p: [x, y], s: txt, h: 3.2, al: 'c', rot: 0, capa: 'TEXTO' });
  const A = V.alzado.o, P = V.planta.o, F = V.perfil.o;
  titulo('ALZADO', A[0] + (b.x0 + b.x1) / 2, A[1] + b.y1 + 22 * esc);
  titulo('PLANTA', P[0] + (b.x0 + b.x1) / 2, P[1] - b.z1 - 12 * esc);
  titulo('PERFIL IZQUIERDO', F[0] + (b.z0 + b.z1) / 2, F[1] + b.y1 + 22 * esc);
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
    }
  }
  // centrar el dibujo en la hoja: encima del cajetín si cabe; si no, en toda la hoja
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const ext = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const e of ents) { if (e.t === 'L') { ext(...e.a); ext(...e.b); } else if (e.t === 'C') { ext(e.c[0] - e.r, e.c[1] - e.r); ext(e.c[0] + e.r, e.c[1] + e.r); } else ext(...e.p); }
  const zx0 = 14 * esc, zx1 = (HOJA.w - 14) * esc, arriba = (HOJA.h - 14) * esc, sobreCaj = (10 + 34 + 6) * esc;
  const zy0 = (y1 - y0) <= arriba - sobreCaj ? sobreCaj : 14 * esc;
  const dx = (zx0 + zx1) / 2 - (x0 + x1) / 2, dy = (zy0 + arriba) / 2 - (y0 + y1) / 2;
  for (const e of ents) { if (e.t === 'L') { e.a = [e.a[0] + dx, e.a[1] + dy]; e.b = [e.b[0] + dx, e.b[1] + dy]; } else if (e.t === 'C') e.c = [e.c[0] + dx, e.c[1] + dy]; else e.p = [e.p[0] + dx, e.p[1] + dy]; }
  marcoYCajetin(ents, esc, piezas);
  return { ents, esc, W, H, D };
}
function marcoYCajetin(ents, esc, piezas) {
  const R = (x0, y0, x1, y1, capa = 'MARCO') => { const a = [x0 * esc, y0 * esc], b = [x1 * esc, y0 * esc], c = [x1 * esc, y1 * esc], d = [x0 * esc, y1 * esc]; ents.push({ t: 'L', a, b, capa }, { t: 'L', a: b, b: c, capa }, { t: 'L', a: c, b: d, capa }, { t: 'L', a: d, b: a, capa }); };
  const L = (x0, y0, x1, y1, capa = 'FINO') => ents.push({ t: 'L', a: [x0 * esc, y0 * esc], b: [x1 * esc, y1 * esc], capa });
  const Tx = (s, x, y, h, al = 'i') => ents.push({ t: 'T', p: [x * esc, y * esc], s, h, al, rot: 0, capa: 'TEXTO' });
  R(10, 10, HOJA.w - 10, HOJA.h - 10);
  const cx0 = HOJA.w - 10 - 180, cy1 = 10 + 34, X1 = HOJA.w - 10;
  R(cx0, 10, X1, cy1);
  L(cx0, 10 + 17, X1, 10 + 17); L(cx0 + 110, 10, cx0 + 110, cy1); L(cx0 + 145, 10, cx0 + 145, 10 + 17);
  Tx('MUEBLE', cx0 + 2, cy1 - 4.5, 2); Tx((G.nombre || 'Mueble').slice(0, 40), cx0 + 3, cy1 - 12.5, 5);
  Tx('ESCALA', cx0 + 112, cy1 - 4.5, 2); Tx('1:' + String(esc).replace('.', ','), cx0 + 113, cy1 - 13, 5);
  Tx('NÚMERO DE PIEZAS', cx0 + 2, 10 + 13, 2); Tx(String(piezas.length) + ' (despiece en la hoja 2 del PDF)', cx0 + 3, 10 + 5, 3);
  Tx('FECHA', cx0 + 112, 10 + 13, 2); Tx(new Date().toLocaleDateString('es-ES'), cx0 + 113, 10 + 5, 3);
  Tx('UNIDADES', cx0 + 147, 10 + 13, 2); Tx('mm', cx0 + 148, 10 + 5, 3);
  Tx('Muebles por Nodos', cx0 + 147, cy1 - 4.5, 2); Tx('Proyección europea', cx0 + 147, cy1 - 10, 2.2);
  // símbolo de la proyección europea (dos círculos y el tronco de cono)
  const sx = cx0 + 160, sy = cy1 - 14.5;
  L(sx - 9, sy + 2, sx - 1, sy + 1); L(sx - 9, sy - 2, sx - 1, sy - 1); L(sx - 9, sy + 2, sx - 9, sy - 2); L(sx - 1, sy + 1, sx - 1, sy - 1);
  ents.push({ t: 'C', c: [(sx + 6) * esc, sy * esc], r: 2 * esc, capa: 'FINO' }, { t: 'C', c: [(sx + 6) * esc, sy * esc], r: 1 * esc, capa: 'FINO' });
}

/* ---------- dibujo en pantalla (SVG) ---------- */
function svgDeEntidades(ents, esc, opciones = {}) {
  const n = v => (+v).toFixed(2), X = p => n(p[0] / esc), Y = p => n(HOJA.h - p[1] / esc);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${HOJA.w} ${HOJA.h}" width="${HOJA.w}mm" height="${HOJA.h}mm" font-family="Arial, Helvetica, sans-serif"><rect width="${HOJA.w}" height="${HOJA.h}" fill="#fff"/>`;
  const porCapa = {};
  for (const e of ents) (porCapa[e.capa] = porCapa[e.capa] || []).push(e);
  for (const [capa, l] of Object.entries(porCapa)) {
    const c = CAPAS[capa] || CAPAS.FINO;
    s += `<g stroke="${c.col}" stroke-width="${c.lw}" fill="none"${c.lt ? ' stroke-dasharray="2 1.2"' : ''} stroke-linecap="round">`;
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
  planoActual = generarPlano(MODELO);
  z.innerHTML = svgDeEntidades(planoActual.ents, planoActual.esc);
  $('#escalaPlano').textContent = 'Escala 1:' + String(planoActual.esc).replace('.', ',') + ' en A3 · ' + fmt(planoActual.W) + ' × ' + fmt(planoActual.H) + ' × ' + fmt(planoActual.D) + ' mm';
}

/* ---------- despiece ---------- */
function despiece(piezas) {
  piezas = piezas || MODELO;
  const tableros = new Map(), herrajes = new Map(), ml = new Map();
  for (const p of piezas) {
    const m = infoMat(p.mat), M = medidasPieza(p);
    if (p.rol === 'tirador' || (p.rol === 'pata' && m.tipo === 'metal')) {
      const k = p.nombre + '|' + p.mat + '|' + M.txt; const h = herrajes.get(k) || { nombre: p.nombre, mat: m.n, medidas: M.txt, n: 0 }; h.n++; herrajes.set(k, h); continue;
    }
    const C = medidasCorte(p), nt = (p.taladros || []).length;
    const k = [p.mat, redondo(M.largo), redondo(M.ancho), redondo(M.grueso), p.forma || 'caja', C.cantos.L, C.cantos.A, nt].join('|');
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
