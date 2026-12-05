/* ===================== ORDENAR NODOS, PLEGAR Y MÓDULOS ===================== */
// Ordena los nodos en columnas de izquierda a derecha según el flujo de los cables (las notas no se mueven).
function ordenarNodos(callado) {
  const ns = G.nodos.filter(n => n.tipo !== 'nota'); if (!ns.length) return;
  const prof = {}, pred = id => G.cables.filter(c => c.a[0] === id).map(c => c.de[0]);
  const calc = (id, pila = new Set()) => { if (prof[id] != null) return prof[id]; if (pila.has(id)) return 0; pila.add(id); const p = pred(id); prof[id] = p.length ? Math.max(...p.map(q => calc(q, pila) + 1)) : 0; return prof[id]; };
  ns.forEach(n => calc(n.id));
  // los nodos sin entradas (parámetros) se pegan a la columna anterior a su primer uso
  for (const n of ns) { const usos = G.cables.filter(c => c.de[0] === n.id).map(c => prof[c.a[0]]).filter(v => v != null); if (!pred(n.id).length && usos.length) prof[n.id] = Math.max(0, Math.min(...usos) - 1); }
  const cols = []; ns.forEach(n => (cols[prof[n.id]] = cols[prof[n.id]] || []).push(n));
  const tam = id => { const e = mundo().querySelector(`.nodo[data-id="${id}"]`); return e ? { w: e.offsetWidth, h: e.offsetHeight } : { w: 200, h: 120 }; };
  const y0 = Math.min(...ns.map(n => n.y)), x0 = Math.min(...ns.map(n => n.x)), yNueva = {};
  let x = x0;
  cols.forEach(col => {
    if (!col) return;
    // orden en la columna: media de la altura de los nodos de los que vienen sus cables (baricentro)
    col.forEach(n => { const p = pred(n.id).filter(id => yNueva[id] != null); n._b = p.length ? p.reduce((a, id) => a + yNueva[id], 0) / p.length : n.y; });
    col.sort((a, b) => a._b - b._b);
    let y = y0, w = 0;
    for (const n of col) { const t = tam(n.id); n.x = Math.round(x); n.y = Math.round(y); yNueva[n.id] = y + t.h / 2; y += t.h + 26; w = Math.max(w, t.w); delete n._b; }
    x += w + 70;
  });
  construirLienzo(); if (!callado) guardarDeshacer(); setTimeout(encuadrarLienzo, 30);
}
function plegarTodos() {
  const plegar = G.nodos.some(n => !n.plegado);
  G.nodos.forEach(n => n.plegado = plegar);
  construirLienzo(); guardarDeshacer();
  aviso(plegar ? 'Nodos plegados: solo se ven los enchufes (▸ en cada nodo para abrirlo)' : 'Nodos desplegados');
}

/* ---------- módulos (como los «clusters» de Grasshopper) ----------
   mod = { nombre, grafo: {nodos, cables}, ent: [{k, n, t, def, a: [[nodo, entrada]…]} | {k, n, t:'num', def, desl: nodo}], sal: [{k, n, t, de: [nodo, salida]}] } */
function crearModulo() {
  const S = new Set([...seleccion].filter(id => { const n = nodoPorId(id); return n && n.tipo !== 'salida'; }));
  if (S.size < 2) return aviso('Selecciona al menos dos nodos (con un marco o con Mayús + clic) para hacer un módulo');
  const dentro = G.nodos.filter(n => S.has(n.id)), cIn = G.cables.filter(c => S.has(c.de[0]) && S.has(c.a[0]));
  const entran = G.cables.filter(c => !S.has(c.de[0]) && S.has(c.a[0])), salen = G.cables.filter(c => S.has(c.de[0]) && !S.has(c.a[0]));
  const ent = [], sal = [], usado = new Set();
  const clave = base => { let k = base.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'e', i = 1, r = k; while (usado.has(r)) r = k + (++i); usado.add(r); return r; };
  // entradas: los deslizadores de dentro (con su valor) y los cables que llegan de fuera
  for (const n of dentro.filter(n => n.tipo === 'deslizador').sort((a, b) => a.y - b.y)) ent.push({ k: clave(n.nom || 'valor'), n: n.nom || 'Valor', t: 'num', def: String(n.v.valor ?? 0), desl: n.id });
  const grupos = new Map();
  for (const c of entran) { const kk = c.de.join('|'); if (!grupos.has(kk)) grupos.set(kk, { de: c.de, a: [] }); grupos.get(kk).a.push(c.a); }
  for (const g of grupos.values()) {
    const n0 = nodoPorId(g.a[0][0]), e0 = defDe(n0).ent.find(e => e.k === g.a[0][1]), src = nodoPorId(g.de[0]);
    const nom = e0.t === 'num' && src.nom ? src.nom : e0.n;
    g.k = clave(nom); ent.push({ k: g.k, n: nom, t: e0.t, a: g.a, lista: e0.lista, multi: e0.multi, opc: e0.opc, def: e0.def });
  }
  // salidas: lo que sale hacia fuera; si nada sale, el último mueble (o las últimas piezas)
  const gs = new Map();
  for (const c of salen) { const kk = c.de.join('|'); if (!gs.has(kk)) gs.set(kk, { de: c.de, a: [] }); gs.get(kk).a.push(c.a); }
  if (!gs.size) for (const n of dentro) { const d = defDe(n), s = d.sal.find(s => s.t === 'mueble') || d.sal.find(s => s.t === 'piezas'); if (s && !cIn.some(c => c.de[0] === n.id && (d.sal.filter(x => x.t === 'mueble' || x.t === 'piezas').some(x => x.k === c.de[1])))) gs.set(n.id + '|' + s.k, { de: [n.id, s.k], a: [] }); }
  for (const g of gs.values()) { const n = nodoPorId(g.de[0]), s = defDe(n).sal.find(x => x.k === g.de[1]); g.k = clave(s.n); sal.push({ k: g.k, n: s.n, t: s.t, de: g.de }); }
  if (!sal.length) return aviso('El módulo no tendría ninguna salida');
  const mx = Math.min(...dentro.map(n => n.x)), my = Math.min(...dentro.map(n => n.y));
  const mod = { nombre: 'Módulo', grafo: JSON.parse(JSON.stringify({ nodos: dentro.map(n => ({ ...n, x: n.x - mx, y: n.y - my })), cables: cIn })), ent, sal };
  const nm = { id: nuevoId(), tipo: 'modulo', x: mx, y: my, v: { mod } };
  G.nodos = G.nodos.filter(n => !S.has(n.id)).concat(nm);
  G.cables = G.cables.filter(c => !S.has(c.de[0]) && !S.has(c.a[0]));
  for (const g of grupos.values()) G.cables.push({ id: 'c' + (G.sig++), de: g.de, a: [nm.id, g.k] });
  for (const g of gs.values()) for (const a of g.a) G.cables.push({ id: 'c' + (G.sig++), de: [nm.id, g.k], a });
  seleccion.clear(); seleccion.add(nm.id); todoCambiado(); guardarDeshacer();
  renombrarModulo(nm);
}
function renombrarModulo(n) {
  modal('Nombre del módulo', `<div class="form"><label>Nombre <input id="rMod" value="${esc(n.v.mod.nombre)}"></label></div><p class="nota">Entradas: ${n.v.mod.ent.map(e => esc(e.n)).join(', ') || 'ninguna'}. Salidas: ${n.v.mod.sal.map(e => esc(e.n)).join(', ')}.</p>`,
    [{ txt: 'Aceptar', primario: true, fn: () => { n.v.mod = Object.assign({}, n.v.mod, { nombre: $('#rMod').value.trim() || 'Módulo' }); construirLienzo(); guardarDeshacer(); } }], '380px');
  setTimeout(() => $('#rMod') && $('#rMod').select(), 30);
}
function desagruparModulo(id) {
  const m = nodoPorId(id); if (!m || m.tipo !== 'modulo') return;
  const mod = m.v.mod, mapa = {};
  seleccion.clear();
  for (const n of mod.grafo.nodos) { const nid = nuevoId(); mapa[n.id] = nid; G.nodos.push(Object.assign(JSON.parse(JSON.stringify(n)), { id: nid, x: m.x + n.x, y: m.y + n.y })); seleccion.add(nid); }
  for (const c of mod.grafo.cables) G.cables.push({ id: 'c' + (G.sig++), de: [mapa[c.de[0]], c.de[1]], a: [mapa[c.a[0]], c.a[1]] });
  for (const e of mod.ent) {
    const fuera = G.cables.filter(c => c.a[0] === id && c.a[1] === e.k);
    if (e.desl) { const d = nodoPorId(mapa[e.desl]); if (m.v[e.k] !== undefined) d.v.valor = +String(m.v[e.k]).replace(',', '.') || d.v.valor; continue; }
    for (const c of fuera) for (const [nid, k] of e.a) G.cables.push({ id: 'c' + (G.sig++), de: c.de, a: [mapa[nid], k] });
  }
  for (const s of mod.sal) for (const c of G.cables.filter(c => c.de[0] === id && c.de[1] === s.k)) G.cables.push({ id: 'c' + (G.sig++), de: [mapa[s.de[0]], s.de[1]], a: c.a });
  G.nodos = G.nodos.filter(n => n.id !== id); G.cables = G.cables.filter(c => c.de[0] !== id && c.a[0] !== id);
  todoCambiado(); guardarDeshacer();
}
// biblioteca de módulos (en este navegador) y archivos .modulo.json
function bibliotecaModulos() { try { return JSON.parse(localStorage.getItem('mueblesNodos.modulos') || '[]'); } catch (e) { return []; } }
function guardarBiblioteca(l) { try { localStorage.setItem('mueblesNodos.modulos', JSON.stringify(l)); } catch (e) { aviso('No se pudo guardar la biblioteca en el navegador'); } }
function modulosDisponibles() { return MODULOS_INCLUIDOS.concat(bibliotecaModulos()); }
function guardarModuloEnBiblioteca(id) {
  const n = nodoPorId(id), l = bibliotecaModulos(), mod = JSON.parse(JSON.stringify(n.v.mod)), i = l.findIndex(x => x.nombre === mod.nombre);
  if (i >= 0) l[i] = mod; else l.push(mod);
  guardarBiblioteca(l); pestanaCinta = 'modulo'; construirCinta(); aviso('«' + mod.nombre + '» guardado en la pestaña Módulos');
}
function exportarModulo(id) { const n = nodoPorId(id); descargar((n.v.mod.nombre || 'modulo').replace(/[\\/:*?"<>|]+/g, '_') + '.modulo.json', JSON.stringify({ app: 'Muebles por Nodos', tipo: 'modulo', mod: n.v.mod }, null, 1), 'application/json'); }
function importarModulo(txt) {
  const o = JSON.parse(txt); if (o.tipo !== 'modulo' || !o.mod || !o.mod.grafo) throw new Error('No es un módulo de Muebles por Nodos');
  const l = bibliotecaModulos(), i = l.findIndex(x => x.nombre === o.mod.nombre); if (i >= 0) l[i] = o.mod; else l.push(o.mod);
  guardarBiblioteca(l); pestanaCinta = 'modulo'; construirCinta(); aviso('Módulo «' + o.mod.nombre + '» añadido a la biblioteca');
}
function quitarDeBiblioteca(nombre) { guardarBiblioteca(bibliotecaModulos().filter(m => m.nombre !== nombre)); construirCinta(); }
function agregarModulo(mod, x, y) { return agregarNodo('modulo', x, y, { mod: JSON.parse(JSON.stringify(mod)) }); }
