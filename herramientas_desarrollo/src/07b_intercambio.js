/* ===================== STEP (sólidos para CAD) Y PASO A BOCETO A RENDER 3D Y A MUEBLECAD 2D ===================== */
// STEP AP214: una pieza = un sólido B-rep (caras planas). Las piezas redondas van como prismas de 32 lados.
function poliedroPieza(p) {
  const x0 = p.x, y0 = p.y, z0 = p.z, x1 = p.x + p.w, y1 = p.y + p.h, z1 = p.z + p.d;
  if (p.forma === 'cil') {
    const N = 32, eje = p.eje || 'y', c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], k = { x: 0, y: 1, z: 2 }[eje], o = [0, 1, 2].filter(i => i !== k);
    const tam = [p.w, p.h, p.d], r = Math.min(tam[o[0]], tam[o[1]]) / 2, lo = [x0, y0, z0][k], hi = [x1, y1, z1][k], V = [];
    for (const e of [lo, hi]) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, v = c.slice(); v[k] = e; v[o[0]] += r * Math.cos(a); v[o[1]] += r * Math.sin(a); V.push(v); }
    const F = [[...Array(N).keys()], [...Array(N).keys()].map(i => N + i)];
    for (let i = 0; i < N; i++) F.push([i, (i + 1) % N, N + (i + 1) % N, N + i]);
    return { V: V.map(v => puntoPieza(p, v)), F };
  }
  const pf = perfilPieza(p);
  if (pf) { // prisma del contorno, con sus agujeros (caras con lazos interiores); las caras salen ya orientadas hacia fuera
    const E = ejesPieza(p), mn = min3(p), V = [], F = [], lazos = [pf.ext].concat(pf.huecos), idx = [];
    for (const g of [0, pf.T]) lazos.forEach((Lz, k) => { if (!idx[k]) idx[k] = []; idx[k].push(Lz.map(([u, v]) => { const w = mn.slice(); w[E.l] += u; w[E.a] += v; w[E.g] += g; V.push(w); return V.length - 1; })); });
    const ab = k => idx[k][0], ar = k => idx[k][1], rev = a => a.slice().reverse();
    F.push({ o: ar(0), h: idx.slice(1).map((_, k) => ar(k + 1)) }, { o: rev(ab(0)), h: idx.slice(1).map((_, k) => rev(ab(k + 1))) });
    idx.forEach((_, k) => { const b = ab(k), t = ar(k), n = b.length; for (let i = 0; i < n; i++) F.push({ o: [b[i], b[(i + 1) % n], t[(i + 1) % n], t[i]], h: [] }); });
    const e = i => { const v = [0, 0, 0]; v[i] = 1; return v; }, a = e(E.l), b = e(E.a), c = e(E.g);
    const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    if (det < 0) F.forEach(f => { f.o.reverse(); f.h.forEach(h => h.reverse()); });
    return { V, F, orientado: true };
  }
  return { V: esquinasPieza(p), F: [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]] };
}
function textoSTEP() {
  const L = []; let id = 0;
  const E = s => { L.push(`#${++id}=${s};`); return '#' + id; };
  const r = v => { const s = (Math.abs(v) < 1e-9 ? 0 : v).toFixed(4).replace(/0+$/, ''); return s; };
  const str = s => "'" + String(s).replace(/'/g, "''").replace(/[^\x20-\x7e]/g, c => '\\X2\\' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + '\\X0\\') + "'";
  const pto = v => E(`CARTESIAN_POINT('',(${v.map(r).join(',')}))`), dir = v => E(`DIRECTION('',(${v.map(r).join(',')}))`);
  const nombre = G.nombre || 'Mueble';
  const app = E("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
  E(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`);
  const pc = E(`PRODUCT_CONTEXT('',${app},'mechanical')`), prod = E(`PRODUCT(${str(nombre)},${str(nombre)},'',(${pc}))`);
  const pdf_ = E(`PRODUCT_DEFINITION_FORMATION('','',${prod})`), pdc = E(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`);
  const pd = E(`PRODUCT_DEFINITION('design','',${pdf_},${pdc})`); E(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${prod}))`);
  const pds = E(`PRODUCT_DEFINITION_SHAPE('','',${pd})`);
  const ul = E('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), ua = E('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), us = E('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const unc = E(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-04),${ul},'distance_accuracy_value','confusion accuracy')`);
  const ctx = E(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${unc}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${ul},${ua},${us}))REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'))`);
  const ejes = E(`AXIS2_PLACEMENT_3D('',${pto([0, 0, 0])},${dir([0, 0, 1])},${dir([1, 0, 0])})`);
  const solidos = [], cuenta = {};
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return a.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // las espigas y colas (salientes) van como sólidos aparte, con el nombre de su pieza
  const conSal = p => [p].concat((p.mec || []).filter(m => m.t === 'saliente').map(m => ({ nombre: p.nombre + ' (espiga)', mat: p.mat, rol: p.rol, inc: p.inc, x: m.a[0], y: m.a[1], z: m.a[2], w: m.b[0] - m.a[0], h: m.b[1] - m.a[1], d: m.b[2] - m.a[2] })));
  for (const p of MODELO.flatMap(conSal)) {
    const { V, F, orientado } = poliedroPieza(p), cen = V.reduce((a, v) => a.map((x, i) => x + v[i] / V.length), [0, 0, 0]);
    const vp = V.map(v => E(`VERTEX_POINT('',${pto(v)})`)), aristas = new Map(), caras = [];
    for (let cara of F) {
      let f = cara.o || cara; const huecos = cara.h || [];
      // normal de Newell; si apunta hacia dentro, se da la vuelta a la cara (salvo si ya vienen orientadas)
      let n = [0, 0, 0]; f.forEach((a, i) => { const P = V[a], Q = V[f[(i + 1) % f.length]]; n[0] += (P[1] - Q[1]) * (P[2] + Q[2]); n[1] += (P[2] - Q[2]) * (P[0] + Q[0]); n[2] += (P[0] - Q[0]) * (P[1] + Q[1]); });
      const fc = f.reduce((a, i) => a.map((x, j) => x + V[i][j] / f.length), [0, 0, 0]);
      if (!orientado && n[0] * (fc[0] - cen[0]) + n[1] * (fc[1] - cen[1]) + n[2] * (fc[2] - cen[2]) < 0) { f = f.slice().reverse(); n = n.map(x => -x); }
      n = nrm(n);
      const lazo = f => E(`EDGE_LOOP('',(${f.map((a, i) => {
        const b = f[(i + 1) % f.length], k = a < b ? a + '-' + b : b + '-' + a;
        if (!aristas.has(k)) { const d = sub(V[b], V[a]); aristas.set(k, { a, e: E(`EDGE_CURVE('',${vp[a]},${vp[b]},${E(`LINE('',${pto(V[a])},${E(`VECTOR('',${dir(nrm(d))},${r(len(d))})`)})`)},.T.)`) }); }
        const ar = aristas.get(k); return E(`ORIENTED_EDGE('',*,*,${ar.e},${ar.a === a ? '.T.' : '.F.'})`);
      }).join(',')}))`);
      const ref = nrm(sub(V[f[1]], V[f[0]])), plano = E(`PLANE('',${E(`AXIS2_PLACEMENT_3D('',${pto(V[f[0]])},${dir(n)},${dir(ref)})`)})`);
      const bordes = [E(`FACE_OUTER_BOUND('',${lazo(f)},.T.)`)].concat(huecos.map(h => E(`FACE_BOUND('',${lazo(h)},.T.)`)));
      caras.push(E(`ADVANCED_FACE('',(${bordes.join(',')}),${plano},.T.)`));
    }
    const nm = p.nombre; cuenta[nm] = (cuenta[nm] || 0) + 1;
    solidos.push(E(`MANIFOLD_SOLID_BREP(${str(nm + (cuenta[nm] > 1 ? ' ' + cuenta[nm] : ''))},${E(`CLOSED_SHELL('',(${caras.join(',')}))`)})`));
  }
  const rep = E(`ADVANCED_BREP_SHAPE_REPRESENTATION(${str(nombre)},(${[ejes].concat(solidos).join(',')}),${ctx})`);
  E(`SHAPE_DEFINITION_REPRESENTATION(${pds},${rep})`);
  const fecha = new Date().toISOString().slice(0, 19);
  return ['ISO-10303-21;', 'HEADER;', `FILE_DESCRIPTION(('Nodo-Muebles'),'2;1');`, `FILE_NAME(${str(nombre + '.step')},'${fecha}',(''),(''),'Nodo-Muebles ${VERSION}','Nodo-Muebles','');`,
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));", 'ENDSEC;', 'DATA;', ...L, 'ENDSEC;', 'END-ISO-10303-21;'].join('\n') + '\n';
}

/* ---------- Boceto a Render 3D: el proyecto (piezas en cm, con puertas y cajones que se abren) ---------- */
const A_BOCETO = { lacado_blanco: ['lacado', '#f7f6f2'], lacado_salvia: ['lacado', '#9aa891'], lacado_azul: ['lacado', '#2f3f57'], dm: ['lacado', '#b9986d'], contrachapado: ['cara_contrachapado'], metal_negro: ['negro_mate'] };
function proyectoBoceto() {
  const cm = v => Math.round(v * 100) / 1000, grupos = {}, porAbre = new Map(); let ng = 0, nPu = 0, nCa = 0;
  const piezas = MODELO.map((p, i) => {
    const [mat, color] = A_BOCETO[p.mat] || [p.mat, '#ffffff'], m = infoMat(p.mat);
    let grupo = null;
    if (p.abre) {
      const k = JSON.stringify(p.abre);
      if (!porAbre.has(k)) {
        const g = 'g' + (++ng), a = p.abre;
        let mov = { tipo: 'ninguno', valor: 0 };
        if (a.t === 'c') mov = { tipo: 'cajon', valor: cm(Math.hypot(...a.v)) };
        else if (a.t === 'd') mov = { tipo: 'ninguno', valor: 0 };
        else if (a.a[1]) mov = { tipo: a.ang < 0 ? 'izq' : 'der', valor: Math.round(Math.abs(a.ang) * 180 / Math.PI) };
        else mov = { tipo: a.ang < 0 ? 'arriba' : 'abajo', valor: Math.round(Math.abs(a.ang) * 180 / Math.PI) };
        grupos[g] = { nombre: a.t === 'c' ? 'Cajón ' + (++nCa) : a.t === 'd' ? 'Corredera ' + (++nPu) : 'Puerta ' + (++nPu), mov, plegado: true }; porAbre.set(k, g);
      }
      grupo = porAbre.get(k);
    }
    // inclinada: en Boceto gira sobre su centro (pivote «centro»); el centro va donde queda tras los giros
    let pos = [p.x, p.y, p.z], inc = null;
    if (p.inc && p.inc.length) {
      const c = puntoPieza(p, [p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2]); pos = [c[0] - p.w / 2, c[1] - p.h / 2, c[2] - p.d / 2];
      const g = e => Math.round(p.inc.filter(r => r.eje === e).reduce((a, r) => a + r.ang, 0) * 18000 / Math.PI) / 100;
      inc = { ax: g('x'), az: g('z'), piv: 'centro', horiz: false };
    }
    return { id: 'mn' + i, nombre: p.nombre, forma: p.forma === 'cil' ? 'cilindro' : 'caja', eje: p.forma === 'cil' ? p.eje : 'y', x: cm(pos[0]), y: cm(pos[1]), z: cm(pos[2]), w: cm(p.w), h: cm(p.h), d: cm(p.d), inc,
      material: mat, color: color || '#ffffff', acabado: 'satinado', veta: 'auto', canto: parseFloat(p.canto) || 0, visible: true, grupo,
      nucleo: m.tipo === 'madera' && p.mat !== 'contrachapado' ? 'aglomerado' : p.mat === 'dm' || p.mat.startsWith('lacado') ? 'mdf' : p.mat === 'contrachapado' ? 'contrachapado' : 'auto',
      cantos: 'ajuego', cantoMat: mat, cantoColor: '#222222', plano: null, contorno: null };
  });
  return { app: 'Boceto a Render 3D', version: 2, nombre: G.nombre || 'Mueble', piezas, grupos, bocetos: {}, referencia: null, escena: null, maderasUsuario: {}, camara: null, vista: { abrir: 0, explosion: 0 } };
}

/* ---------- MUEBLECAD 2D: el paquete del plano de taller (vistas en mm y piezas con cantos y taladros) ---------- */
const PAT_MC = m => infoMat(m).tipo === 'cristal' ? 'VIDRIO' : m === 'contrachapado' ? 'CONTRACHAPADO' : m === 'dm' || m.startsWith('lacado') ? 'MDF' : 'AGLOMERADO';
function paqueteMueblecad() {
  const mm = v => Math.round(v * 1000) / 1000, vistas = {};
  for (const [k, nom] of [['alzado', 'Alzado'], ['planta', 'Planta'], ['perfil', 'Perfil izquierdo']]) { const r = aristasVista(MODELO, k); vistas[k] = { nombre: nom, vis: r.vis.map(s => s.map(q => q.map(mm))), ocu: r.ocu.map(s => s.map(q => q.map(mm))) }; }
  const piezas = [], fuera = [];
  for (const p of MODELO) {
    const m = infoMat(p.mat);
    if (p.forma === 'cil' || m.tipo === 'metal' || esHerraje(p)) { fuera.push(p.nombre); continue; }
    const pp = piezaPlana(p, true), M = medidasPieza(p), E = ejesPieza(p), t = pp.cantos.t, lado = (k, s) => pp.cantos.caras.some(([kk, ss]) => kk === k && ss === s) ? t : 0;
    const tal = pp.taladros.map(h => h.cara === 'canto' ? { tipo: 'canto', a: mm(h.u), b: mm(h.v), dir: { x: h.du, y: h.dv }, d: h.d, prof: h.prof, nom: TALADRO[h.tipo] ? TALADRO[h.tipo].n : h.tipo }
      : { a: mm(h.u), b: mm(h.v), d: h.d, prof: h.pasante ? M.grueso : h.prof, cara: h.cara, nom: TALADRO[h.tipo] ? TALADRO[h.tipo].n : h.tipo });
    piezas.push({ id: p.id, nombre: p.nombre.replace(/\s\d+$/, ''), mat: { n: m.n + (m.tipo === 'madera' ? ' · chapa' : ''), pat: PAT_MC(p.mat), veta: m.tipo === 'madera' }, gros: mm(M.grueso), L: mm(M.largo), A: mm(M.ancho), veta: m.tipo === 'madera',
      canto: t, cantosLado: { aMin: lado(E.l, -1), aMax: lado(E.l, 1), bMin: lado(E.a, -1), bMax: lado(E.a, 1) }, conts: null, girar: false, tal, marcaV: null, ens: null, soloHuella: false, notas: [], largoCorte: mm(M.largo) });
  }
  const aperturas = [];
  const porAbre = new Map(); for (const p of MODELO) if (p.abre && p.abre.t === 'g') { const k = JSON.stringify(p.abre); if (!porAbre.has(k)) porAbre.set(k, []); porAbre.get(k).push(p); }
  for (const L of porAbre.values()) { const a = L[0].abre, b = cajaDe(L); aperturas.push({ tipo: a.a[1] ? (a.ang < 0 ? 'izq' : 'der') : (a.ang < 0 ? 'arriba' : 'abajo'), x0: mm(b.x0), y0: mm(b.y0), x1: mm(b.x1), y1: mm(b.y1) }); }
  const compras = despiece().herrajes.map(h => ({ n: h.nombre + (h.medidas ? ' ' + h.medidas : ''), cant: h.n }));
  return { tipo: 'boceto-mueble', v: 3, proyecto: 'mn-' + (G.nombre || 'mueble'), uniones: 'clavijas', app: 'Nodo-Muebles', versionPrograma: VERSION, nombre: G.nombre || 'mueble', vistas, piezas, aperturas, fuera, compras };
}
