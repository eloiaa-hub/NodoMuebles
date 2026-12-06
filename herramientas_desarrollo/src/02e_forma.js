/* ===================== PIEZAS CON FORMA: esquinas redondeadas, recortes, contornos de DXF y frentes curvos =====================
   p.mec: lista de mecanizados en coordenadas del mundo (se mueven y giran con la pieza, como los taladros):
     { t: 'radio', c: [x,y,z], r }               esquina redondeada (c: la esquina)
     { t: 'circ', c, d }                         agujero pasante redondo (pasacables)
     { t: 'caja', a: [x0,y0,z0], b: [x1,y1,z1], r }  volumen que se quita: si atraviesa la pieza es un agujero o, si toca un borde,
                                                  una muesca (uñero); si no la atraviesa, un cajeado (rebaje) de esa profundidad
     { t: 'contorno', pts: [[x,y,z]…] }          contorno exterior (de un DXF)
   perfilPieza(p) lo pasa al plano de la pieza: u a lo largo, v a lo ancho (los ejes de piezaPlana), desde la esquina. */
const sumaV = (a, b) => a.map((x, i) => x + b[i]);
function moverMec(mec, d) {
  return mec.map(m => { const q = Object.assign({}, m); if (m.c) q.c = sumaV(m.c, d); if (m.a) { q.a = sumaV(m.a, d); q.b = sumaV(m.b, d); } if (m.pts) q.pts = m.pts.map(v => sumaV(v, d)); return q; });
}
function girarMec(mec, g) {
  return mec.map(m => {
    const q = Object.assign({}, m); if (m.c) q.c = g(m.c); if (m.pts) q.pts = m.pts.map(g);
    if (m.a) { const A = g(m.a), B = g(m.b); q.a = A.map((v, i) => Math.min(v, B[i])); q.b = A.map((v, i) => Math.max(v, B[i])); }
    return q;
  });
}
const areaPoligono = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
// redondea el vértice P (entre a y b) con radio r: puntos del arco
function filete(a, P, b, r) {
  if (!(r > .3)) return [P];
  const n = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const d1 = n([a[0] - P[0], a[1] - P[1]]), d2 = n([b[0] - P[0], b[1] - P[1]]), ang = Math.acos(clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1));
  if (ang < 1e-3 || ang > Math.PI - 1e-3) return [P];
  const t = Math.min(r / Math.tan(ang / 2), Math.hypot(a[0] - P[0], a[1] - P[1]) * .999, Math.hypot(b[0] - P[0], b[1] - P[1]) * .999), rr = t * Math.tan(ang / 2);
  const bis = n([d1[0] + d2[0], d1[1] + d2[1]]), dc = rr / Math.sin(ang / 2), C = [P[0] + bis[0] * dc, P[1] + bis[1] * dc];
  const p1 = [P[0] + d1[0] * t, P[1] + d1[1] * t], p2 = [P[0] + d2[0] * t, P[1] + d2[1] * t];
  let a1 = Math.atan2(p1[1] - C[1], p1[0] - C[0]), a2 = Math.atan2(p2[1] - C[1], p2[0] - C[0]), da = a2 - a1;
  while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const N = clamp(Math.ceil(rr * Math.abs(da) / 3), 3, 24), out = [];
  for (let i = 0; i <= N; i++) { const t2 = a1 + da * i / N; out.push([C[0] + rr * Math.cos(t2), C[1] + rr * Math.sin(t2)]); }
  return out;
}
// polígono con radio en algunos vértices: [[u, v, r]…] → puntos
function redondearPoligono(V) {
  const out = [];
  V.forEach((P, i) => out.push(...filete(V[(i + V.length - 1) % V.length], P, V[(i + 1) % V.length], P[2] || 0)));
  return out.map(p => [p[0], p[1]]);
}
const rectRedondo = (u0, v0, u1, v1, r) => redondearPoligono([[u0, v0, r], [u1, v0, r], [u1, v1, r], [u0, v1, r]]);
// contorno de la pieza: rectángulo L × A con esquinas redondeadas y muescas en los bordes (en sentido antihorario)
function contornoRedondeado(L, A, radios, muescas) {
  const V = [], en = b => muescas.filter(m => m.borde === b);
  V.push([0, 0, radios[0]]);
  const dx = (m, prof) => m.cola ? Math.min(prof / m.cola, (m.borde % 2 ? m.v1 - m.v0 : m.u1 - m.u0) / 3) : 0; // cola de milano: la muesca, más estrecha en el borde
  for (const m of en(0).sort((a, b) => a.u0 - b.u0)) { const d = dx(m, m.v1); V.push([m.u0 + d, 0, 0], [m.u0, m.v1, m.r], [m.u1, m.v1, m.r], [m.u1 - d, 0, 0]); }
  V.push([L, 0, radios[1]]);
  for (const m of en(1).sort((a, b) => a.v0 - b.v0)) { const d = dx(m, L - m.u0); V.push([L, m.v0 + d, 0], [m.u0, m.v0, m.r], [m.u0, m.v1, m.r], [L, m.v1 - d, 0]); }
  V.push([L, A, radios[2]]);
  for (const m of en(2).sort((a, b) => b.u1 - a.u1)) { const d = dx(m, A - m.v0); V.push([m.u1 - d, A, 0], [m.u1, m.v0, m.r], [m.u0, m.v0, m.r], [m.u0 + d, A, 0]); }
  V.push([0, A, radios[3]]);
  for (const m of en(3).sort((a, b) => b.v1 - a.v1)) { const d = dx(m, m.u1); V.push([0, m.v1 - d, 0], [m.u1, m.v1, m.r], [m.u1, m.v0, m.r], [0, m.v0 + d, 0]); }
  return redondearPoligono(V);
}
function perfilPieza(p) {
  if (!p.mec || p.forma === 'cil' || (p.inc && p.inc.length)) return null;
  const utiles = p.mec.filter(m => m.t !== 'saliente' && !(p.macizo && m.t === 'caja')); // las cajas de las patas macizas no cambian el contorno
  if (!utiles.length) return null;
  const E = ejesPieza(p), mn = min3(p), T3 = tam3(p), L = T3[E.l], A = T3[E.a], T = T3[E.g], loc = c => [c[E.l] - mn[E.l], c[E.a] - mn[E.a]];
  const radios = [0, 0, 0, 0], huecos = [], cajeados = [], muescas = [];
  let contorno = null;
  for (const m of utiles) {
    if (m.t === 'radio') { const [u, v] = loc(m.c), k = u < L / 2 ? (v < A / 2 ? 0 : 3) : (v < A / 2 ? 1 : 2); radios[k] = clamp(m.r, 0, Math.min(L, A) / 2 - .5); }
    else if (m.t === 'circ') { const [u, v] = loc(m.c), r = m.d / 2, n = 32; if (u - r > 0 && u + r < L && v - r > 0 && v + r < A) huecos.push([...Array(n)].map((_, i) => [u + r * Math.cos(-i / n * 2 * Math.PI), v + r * Math.sin(-i / n * 2 * Math.PI)])); }
    else if (m.t === 'caja') {
      const u0 = clamp(m.a[E.l] - mn[E.l], 0, L), u1 = clamp(m.b[E.l] - mn[E.l], 0, L), v0 = clamp(m.a[E.a] - mn[E.a], 0, A), v1 = clamp(m.b[E.a] - mn[E.a], 0, A);
      const g0 = Math.max(m.a[E.g], mn[E.g]), g1 = Math.min(m.b[E.g], mn[E.g] + T);
      if (u1 - u0 < .5 || v1 - v0 < .5 || g1 - g0 < .1) continue;
      const pasa = g1 - g0 >= T - .01, borde = v0 < .01 ? 0 : u1 > L - .01 ? 1 : v1 > A - .01 ? 2 : u0 < .01 ? 3 : -1;
      const r = clamp(m.r || 0, 0, Math.min(u1 - u0, v1 - v0) / 2 - .01);
      if (!pasa && g0 > mn[E.g] + .01 && g1 < mn[E.g] + T - .01) continue; // caja en un canto: no se ve en el contorno
      if (pasa && borde >= 0) muescas.push({ u0, u1, v0, v1, r, borde, cola: m.cola || 0 });
      else if (pasa) huecos.push(rectRedondo(u0, v0, u1, v1, r).reverse());
      else cajeados.push({ pts: rectRedondo(u0, v0, u1, v1, r), prof: redondo(g1 - g0, 1), cara: g1 >= mn[E.g] + T - .01 ? 'A' : 'B', u0, v0, u1, v1, abierto: borde >= 0 });
    } else if (m.t === 'contorno' && m.pts.length > 2) contorno = m.pts.map(loc);
    else if (m.t === 'hueco' && m.pts.length > 2) { const h = m.pts.map(loc); huecos.push(areaPoligono(h) > 0 ? h.reverse() : h); } // agujero de forma libre (contornos de Boceto)
  }
  let ext = contorno || contornoRedondeado(L, A, radios, muescas);
  if (areaPoligono(ext) < 0) ext = ext.slice().reverse();
  return { L, A, T, ext, huecos, cajeados };
}
// en la pieza plana (medida de corte, quizá volteada): todo desplazado y, si se voltea, con v al revés
function perfilPlano(f, du0, dv0, ancho, volteada) {
  const m = ([u, v]) => [u - du0, volteada ? ancho - (v - dv0) : v - dv0], orden = P => volteada ? P.map(m).reverse() : P.map(m);
  return { ext: orden(f.ext), huecos: f.huecos.map(orden), cajeados: f.cajeados.map(c => ({ prof: c.prof, cara: volteada ? (c.cara === 'A' ? 'B' : 'A') : c.cara, pts: orden(c.pts) })) };
}
// 3D: el contorno extruido al grueso, en los ejes de la pieza
function ejesBase(p) {
  const E = ejesPieza(p), e = i => { const v = [0, 0, 0]; v[i] = 1; return new T.Vector3(...v); };
  const m = new T.Matrix4().makeBasis(e(E.l), e(E.a), e(E.g));
  if (m.determinant() < 0) m.makeBasis(e(E.l), e(E.a), e(E.g).negate());
  return m;
}
function geometriaPerfil(p, f) {
  const V2 = ([u, v]) => new T.Vector2(u - f.L / 2, v - f.A / 2), sh = new T.Shape(f.ext.map(V2));
  for (const h of f.huecos) sh.holes.push(new T.Path(h.map(V2)));
  const g = new T.ExtrudeGeometry(sh, { depth: f.T, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -f.T / 2); g.applyMatrix4(ejesBase(p)); g.clearGroups();
  return sinDegenerados(g);
}
// quita los triángulos sin superficie (salen al triangular contornos con agujeros y pintarían aristas falsas)
function sinDegenerados(g) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, quedan = [];
  const v = i => [P.getX(i), P.getY(i), P.getZ(i)];
  for (let t = 0; t < P.count / 3; t++) {
    const a = v(3 * t), b = v(3 * t + 1), c = v(3 * t + 2), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-3) quedan.push(t);
  }
  if (quedan.length * 3 === P.count) return g;
  const out = new T.BufferGeometry();
  for (const [nom, A] of [['position', P], ['normal', N], ['uv', U]]) {
    if (!A) continue; const k = A.itemSize, arr = new Float32Array(quedan.length * 3 * k);
    quedan.forEach((t, j) => arr.set(A.array.subarray(t * 3 * k, (t + 1) * 3 * k), j * 3 * k));
    out.setAttribute(nom, new T.BufferAttribute(arr, k));
  }
  return out;
}
// aristas para dibujar: en las piezas con contorno, los contornos de las dos caras y las aristas de las esquinas
// (EdgesGeometry pintaría las líneas de la triangulación de los agujeros); las espigas y colas, sus 12 aristas
function aristasPieza(p, g) {
  const f = perfilPieza(p); if (!f) return new T.EdgesGeometry(g, 25);
  const m = ejesBase(p), pts = [], V = (u, v, z) => new T.Vector3(u - f.L / 2, v - f.A / 2, z).applyMatrix4(m);
  for (const L of [f.ext].concat(f.huecos)) {
    const n = L.length;
    for (let i = 0; i < n; i++) {
      const a = L[i], b = L[(i + 1) % n], c = L[(i + n - 1) % n];
      for (const z of [-f.T / 2, f.T / 2]) pts.push(V(a[0], a[1], z), V(b[0], b[1], z));
      const d1 = [a[0] - c[0], a[1] - c[1]], d2 = [b[0] - a[0], b[1] - a[1]], ang = Math.abs(Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]));
      if (ang > 25 * Math.PI / 180) pts.push(V(a[0], a[1], -f.T / 2), V(a[0], a[1], f.T / 2));
    }
  }
  const c = [p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2];
  for (const s of (p.mec || []).filter(m => m.t === 'saliente')) {
    const e = new T.EdgesGeometry(new T.BoxGeometry(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2])), P = e.attributes.position;
    for (let i = 0; i < P.count; i++) pts.push(new T.Vector3(P.getX(i) + (s.a[0] + s.b[0]) / 2 - c[0], P.getY(i) + (s.a[1] + s.b[1]) / 2 - c[1], P.getZ(i) + (s.a[2] + s.b[2]) / 2 - c[2]));
  }
  return new T.BufferGeometry().setFromPoints(pts);
}
// cajeados: una mancha oscura en la cara (como los taladros), hija de la malla de la pieza
function mallasCajeados(p, f) {
  const out = [], m = ejesBase(p), E = ejesPieza(p), signo = m.elements[8 + E.g] > 0 ? 1 : -1; // hacia dónde va la z local en el eje del grueso
  for (const c of f.cajeados) {
    const sh = new T.Shape(c.pts.map(([u, v]) => new T.Vector2(u - f.L / 2, v - f.A / 2))), g = new T.ShapeGeometry(sh);
    const zl = (c.cara === 'A' ? 1 : -1) * signo * (f.T / 2 + .3);
    g.translate(0, 0, zl); g.applyMatrix4(m);
    const ms = new T.Mesh(g, matTaladro('cajeado')); ms.userData.cajeado = c; out.push(ms);
  }
  return out;
}
// frente curvo: la caja doblada en arco a lo ancho (flecha hacia delante)
function geometriaCurva(p) {
  const n = 32, g = new T.BoxGeometry(p.w, p.h, p.d, n, 1, 1), pos = g.attributes.position, f = p.curva;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) / (p.w / 2); pos.setZ(i, pos.getZ(i) + f * (1 - x * x)); }
  g.computeVertexNormals(); return g;
}

/* ---------- leer un contorno de un DXF (polilíneas, líneas y arcos; los círculos de dentro son agujeros) ---------- */
function leerContornoDXF(txt) {
  const L = txt.split(/\r?\n/).map(s => s.trim()), pares = [];
  for (let i = 0; i + 1 < L.length; i += 2) pares.push([+L[i], L[i + 1]]);
  const ents = []; let e = null, enEnt = false;
  for (const [c, v] of pares) {
    if (c === 2 && v === 'ENTITIES') enEnt = true;
    if (!enEnt) continue;
    if (c === 0) { if (e) ents.push(e); e = { tipo: v, v: [], d: {} }; if (v === 'ENDSEC') { enEnt = false; e = null; } continue; }
    if (!e) continue;
    if (c === 10) e.v.push({ x: +v, y: 0, b: 0 }); else if (c === 20 && e.v.length) e.v[e.v.length - 1].y = +v; else if (c === 42 && e.v.length) e.v[e.v.length - 1].b = +v;
    else if (c === 70) e.d.f = +v; else e.d[c] = +v;
    if (c === 11) e.d.x2 = +v; if (c === 21) e.d.y2 = +v;
  }
  if (e) ents.push(e);
  // POLYLINE: los vértices vienen en entidades VERTEX hasta SEQEND
  const polis = [], segs = [], circ = [];
  for (let i = 0; i < ents.length; i++) {
    const x = ents[i];
    if (x.tipo === 'POLYLINE') { const vs = []; let f = x.d.f || 0; for (i++; i < ents.length && ents[i].tipo !== 'SEQEND'; i++) if (ents[i].tipo === 'VERTEX') vs.push(ents[i].v[0] || null); polis.push({ vs: vs.filter(Boolean), cerrada: f & 1 }); }
    else if (x.tipo === 'LWPOLYLINE') polis.push({ vs: x.v, cerrada: (x.d.f || 0) & 1 });
    else if (x.tipo === 'LINE') segs.push([[x.v[0].x, x.v[0].y], [x.d.x2, x.d.y2]]);
    else if (x.tipo === 'ARC') { const c = x.v[0], r = x.d[40], a0 = x.d[50] * Math.PI / 180; let a1 = x.d[51] * Math.PI / 180; if (a1 <= a0) a1 += 2 * Math.PI; const N = clamp(Math.ceil((a1 - a0) * r / 3), 4, 64), P = []; for (let k = 0; k <= N; k++) { const a = a0 + (a1 - a0) * k / N; P.push([c.x + r * Math.cos(a), c.y + r * Math.sin(a)]); } for (let k = 0; k < N; k++) segs.push([P[k], P[k + 1]]); }
    else if (x.tipo === 'CIRCLE') circ.push({ x: x.v[0].x, y: x.v[0].y, r: x.d[40] });
  }
  // polilíneas con curvatura (bulge) → puntos
  const conBulge = (vs, cerrada) => { const out = []; const n = vs.length; for (let k = 0; k < n; k++) { const a = vs[k], b = vs[(k + 1) % n]; out.push([a.x, a.y]); if ((k < n - 1 || cerrada) && a.b) { const th = 4 * Math.atan(a.b), ch = Math.hypot(b.x - a.x, b.y - a.y), r = ch / (2 * Math.sin(th / 2)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, h = r * Math.cos(th / 2), nx = -(b.y - a.y) / ch, ny = (b.x - a.x) / ch, cx = mx + nx * h, cy = my + ny * h, a0 = Math.atan2(a.y - cy, a.x - cx), N = clamp(Math.ceil(Math.abs(th) * Math.abs(r) / 3), 3, 64); for (let j = 1; j < N; j++) { const t = a0 + th * j / N; out.push([cx + Math.abs(r) * Math.cos(t), cy + Math.abs(r) * Math.sin(t)]); } } } return out; };
  const cerradas = polis.filter(p => p.cerrada && p.vs.length > 2).map(p => conBulge(p.vs, true));
  // líneas y arcos sueltos: se encadenan por sus extremos
  if (segs.length) {
    const cerca = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05, quedan = segs.slice();
    while (quedan.length) {
      const cad = quedan.shift().slice();
      for (let k = 0; k < quedan.length; k++) {
        const s = quedan[k], fin = cad[cad.length - 1];
        if (cerca(s[0], fin)) { cad.push(s[1]); quedan.splice(k, 1); k = -1; } else if (cerca(s[1], fin)) { cad.push(s[0]); quedan.splice(k, 1); k = -1; }
        if (cad.length > 2 && cerca(cad[0], cad[cad.length - 1])) break;
      }
      if (cad.length > 3 && cerca(cad[0], cad[cad.length - 1])) cerradas.push(cad.slice(0, -1));
    }
  }
  if (!cerradas.length) throw new Error('El DXF no tiene ningún contorno cerrado (polilínea cerrada o líneas y arcos que se cierran)');
  const caja = P => { const xs = P.map(p => p[0]), ys = P.map(p => p[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; };
  const ext = cerradas.sort((a, b) => Math.abs(areaPoligono(b)) - Math.abs(areaPoligono(a)))[0], b = caja(ext), W = b.x1 - b.x0, H = b.y1 - b.y0;
  if (W < 1e-6 || H < 1e-6) throw new Error('El contorno no tiene superficie');
  const nz = ([x, y]) => [redondo((x - b.x0) / W, 5), redondo((y - b.y0) / H, 5)];
  const dentro = c => c.x - c.r > b.x0 && c.x + c.r < b.x1 && c.y - c.r > b.y0 && c.y + c.r < b.y1;
  return { pts: ext.map(nz), circ: circ.filter(dentro).map(c => ({ x: redondo((c.x - b.x0) / W, 5), y: redondo((c.y - b.y0) / H, 5), d: redondo(2 * c.r, 2) })), ancho: redondo(W, 1), alto: redondo(H, 1) };
}

/* ---------- nodos ---------- */
// qué piezas toca un nodo de forma: las que contienen el texto en el nombre (vacío: todas las de tablero)
const piezaConForma = p => p.forma !== 'cil' && !(p.inc && p.inc.length) && !esHerraje(p) && p.rol !== 'pata';
const filtraNombre = (p, f) => !String(f || '').trim() || String(f).split(',').map(s => s.trim().toLowerCase()).filter(Boolean).some(s => p.nombre.toLowerCase().includes(s));
const AXIS = { izquierda: [0, -1], derecha: [0, 1], abajo: [1, -1], arriba: [1, 1], atras: [2, -1], delante: [2, 1] };
const OPC_BORDE = [['atras', 'Atrás'], ['delante', 'Delante'], ['arriba', 'Arriba'], ['abajo', 'Abajo'], ['izquierda', 'Izquierda'], ['derecha', 'Derecha']];
const conMec = (p, m) => Object.assign({}, p, { mec: (p.mec || []).concat(m) });

comp('redondear', {
  n: 'Esquinas redondeadas', cat: 'transf', ico: '◜', desc: 'Redondea las esquinas de las piezas (a la vista, en el DXF, en el G-code y en el STEP). «Piezas»: solo las que llevan ese texto en el nombre (varias, con comas); vacío = todas las de tablero.',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }, { k: 'r', n: 'Radio', t: 'num', def: 50 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'nombre', n: 'Piezas', tipo: 'txt', def: '' }, { k: 'esq', n: 'Esquinas', tipo: 'sel', def: 'todas', ops: [['todas', 'Todas'], ['delante', 'Las de delante'], ['atras', 'Las de atrás'], ['arriba', 'Las de arriba'], ['abajo', 'Las de abajo'], ['izquierda', 'Las de la izquierda'], ['derecha', 'Las de la derecha']] }],
  calc(I, V, ctx) {
    const r = Math.max(0, I.r[0]); let n = 0;
    const piezas = I.piezas.map(p => {
      if (!piezaConForma(p) || !filtraNombre(p, V.nombre) || !r) return p;
      const E = ejesPieza(p), mn = min3(p), mx = max3(p), M = [];
      for (const [su, sv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const c = mn.slice(); c[E.l] = su ? mx[E.l] : mn[E.l]; c[E.a] = sv ? mx[E.a] : mn[E.a];
        if (V.esq !== 'todas') { const [k, s] = AXIS[V.esq]; if (k === E.g || c[k] !== (s > 0 ? mx[k] : mn[k])) continue; }
        M.push({ t: 'radio', c, r });
      }
      if (M.length) n++;
      return M.length ? conMec(p, M) : p;
    });
    if (!n && I.piezas.length) ctx.aviso('Ninguna pieza tiene esas esquinas' + (V.nombre ? ' (o ninguna se llama «' + V.nombre + '»)' : ''));
    return { piezas };
  },
});

comp('recorte', {
  n: 'Recorte', cat: 'transf', ico: '◌', desc: 'Pasacables (agujero redondo), uñero (muesca en el borde para tirar con el dedo) o rebaje (cajeado rectangular, pasante si la profundidad es 0). Se mide desde el borde elegido y se centra a lo largo, más el desplazamiento.',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }, { k: 'w', n: 'Ancho o Ø', t: 'num', def: 60 }, { k: 'h', n: 'Alto (hacia dentro)', t: 'num', def: 25 },
    { k: 'dist', n: 'Desde el borde', t: 'num', def: 50 }, { k: 'off', n: 'Desplazamiento', t: 'num', def: 0 }, { k: 'prof', n: 'Profundidad', t: 'num', def: 0 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'tipo', n: 'Recorte', tipo: 'sel', def: 'pasacables', ops: [['pasacables', 'Pasacables (agujero redondo)'], ['unero', 'Uñero (muesca en el borde)'], ['rebaje', 'Rebaje o ventana rectangular']] },
    { k: 'nombre', n: 'Piezas', tipo: 'txt', def: '' }, { k: 'borde', n: 'Borde', tipo: 'sel', def: 'atras', ops: OPC_BORDE },
    { k: 'cara', n: 'Cara del rebaje', tipo: 'sel', def: 'max', ops: [['max', 'Delante, arriba o derecha'], ['min', 'Detrás, abajo o izquierda']] }],
  calc(I, V, ctx) {
    let n = 0, malBorde = 0;
    const piezas = I.piezas.map(p => {
      if (!piezaConForma(p) || !filtraNombre(p, V.nombre)) return p;
      return cadaUno([I.w, I.h, I.dist, I.off, I.prof], (w, h, dist, off, prof) => [w, h, dist, off, prof]).reduce((q, [w, h, dist, off, prof]) => {
        const E = ejesPieza(q), mn = min3(q), mx = max3(q), [k, s] = AXIS[V.borde];
        if (k === E.g) { malBorde++; return q; }
        const k2 = k === E.l ? E.a : E.l, borde = s > 0 ? mx[k] : mn[k], medio = (mn[k2] + mx[k2]) / 2 + off, dentro = x => borde - s * x;
        const a = mn.slice(), b = mx.slice(); n++;
        if (V.tipo === 'pasacables') { const c = mn.slice(); c[k] = dentro(dist); c[k2] = medio; c[E.g] = (mn[E.g] + mx[E.g]) / 2; return conMec(q, [{ t: 'circ', c, d: w }]); }
        a[k2] = medio - w / 2; b[k2] = medio + w / 2;
        const d0 = V.tipo === 'unero' ? -1 : dist, d1 = V.tipo === 'unero' ? h : dist + h;
        a[k] = Math.min(dentro(d0), dentro(d1)); b[k] = Math.max(dentro(d0), dentro(d1));
        if (V.tipo === 'rebaje' && prof > 0) { if (V.cara === 'max') a[E.g] = mx[E.g] - prof; else b[E.g] = mn[E.g] + prof; }
        else { a[E.g] -= 1; b[E.g] += 1; }
        return conMec(q, [{ t: 'caja', a, b, r: V.tipo === 'unero' ? Math.min(h, w / 2) * .6 : Math.min(8, w / 2, h / 2) }]);
      }, p);
    });
    if (malBorde) ctx.aviso('El borde elegido no está en el plano de ' + malBorde + ' pieza(s): elige otro (por ejemplo, en una puerta: arriba o abajo)');
    if (!n && I.piezas.length && !malBorde) ctx.aviso('No se ha recortado ninguna pieza' + (V.nombre ? ' (¿se llama «' + V.nombre + '»?)' : ''));
    return { piezas };
  },
});

comp('contorno', {
  n: 'Contorno DXF', cat: 'transf', ico: '⬠', desc: 'Da a las piezas la forma de un contorno dibujado en CAD (polilínea cerrada, o líneas y arcos que se cierran; los círculos de dentro son agujeros). El dibujo se estira al largo y al ancho de cada pieza: dibújalo de frente, como se ve la pieza.',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'dxf', n: 'Dibujo', tipo: 'dxf', def: '' }, { k: 'nombre', n: 'Piezas', tipo: 'txt', def: '' },
    { k: 'giro', n: 'Colocación', tipo: 'sel', def: '0', ops: [['0', 'Tal cual'], ['h', 'Volteado (espejo)'], ['v', 'Boca abajo'], ['90', 'Girado 90°']] }],
  calc(I, V, ctx) {
    if (!V.dxf) { ctx.aviso('Carga un DXF con el botón «📂 DXF»'); return { piezas: I.piezas }; }
    let D; try { D = JSON.parse(V.dxf); } catch (e) { ctx.error('El dibujo guardado está dañado: vuelve a cargar el DXF'); return { piezas: I.piezas }; }
    let n = 0;
    const piezas = I.piezas.map(p => {
      if (!piezaConForma(p) || !filtraNombre(p, V.nombre)) return p;
      // ejes del dibujo: x del DXF → el eje horizontal de la pieza vista de frente (x, o z si es un costado); y → el otro
      const E = ejesPieza(p), mn = min3(p), mx = max3(p), ejes = [E.l, E.a].sort((a, b) => a - b), kx = ejes[0] === 1 ? ejes[1] : ejes[0], ky = ejes.find(k => k !== kx);
      const pos = (x, y) => { if (V.giro === 'h') x = 1 - x; else if (V.giro === 'v') y = 1 - y; else if (V.giro === '90') [x, y] = [y, 1 - x]; const c = mn.slice(); c[kx] = mn[kx] + x * (mx[kx] - mn[kx]); c[ky] = mn[ky] + y * (mx[ky] - mn[ky]); return c; };
      const M = [{ t: 'contorno', pts: D.pts.map(([x, y]) => pos(x, y)) }];
      for (const c of D.circ || []) { const cc = pos(c.x, c.y); cc[E.g] = (mn[E.g] + mx[E.g]) / 2; M.push({ t: 'circ', c: cc, d: c.d }); }
      n++; return conMec(p, M);
    });
    if (!n && I.piezas.length) ctx.aviso('No hay ninguna pieza que se llame «' + V.nombre + '»');
    return { piezas };
  },
});
