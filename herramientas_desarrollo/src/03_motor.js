/* ===================== MOTOR: calcula el grafo de nodos ===================== */
// RES[id] = { out: {salida: [datos]}, ent: {entrada: [datos]}, est: 'ok' | 'aviso' | 'error' | 'vacio', msg: [] }
let RES = {}, MODELO = [], MODELO_ORIGEN = '';
const compatible = (ts, te) => ts === te || ts === 'cualq' || te === 'cualq';
const tipoDato = x => typeof x === 'number' ? 'num' : x && x._t === 'pieza' ? 'piezas' : x && x._t ? x._t : 'cualq';

function ordenTopologico() {
  const orden = [], estado = {}, enCiclo = new Set();
  const visitar = n => {
    if (estado[n.id] === 2) return; if (estado[n.id] === 1) { enCiclo.add(n.id); return; }
    estado[n.id] = 1;
    for (const c of G.cables) if (c.a[0] === n.id) { const m = nodoPorId(c.de[0]); if (m) visitar(m); }
    estado[n.id] = 2; orden.push(n);
  };
  G.nodos.forEach(visitar);
  return { orden, enCiclo };
}
// ¿crearía un ciclo un cable de «de» a «a»? (si «de» ya depende de «a»)
function creaCiclo(deId, aId) {
  if (deId === aId) return true;
  const pila = [deId], vistos = new Set();
  while (pila.length) { const id = pila.pop(); if (id === aId) return true; if (vistos.has(id)) continue; vistos.add(id); for (const c of G.cables) if (c.a[0] === id) pila.push(c.de[0]); }
  return false;
}
function valorEnLinea(n, e) { // el valor escrito en el propio nodo (entrada sin cable)
  const v = n.v && n.v[e.k] !== undefined ? n.v[e.k] : e.def;
  if (e.t === 'num') { if (e.lista) return listaNumeros(v); const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? [x] : []; }
  if (e.t === 'tablero') return e.opc ? [] : [TABLERO_DEF()];
  return [];
}
function valoresAjustes(n, def) { const V = {}; for (const a of def.aj) V[a.k] = n.v && n.v[a.k] !== undefined ? n.v[a.k] : a.def; return V; }

function evaluarNodo(n) {
  const def = COMP[n.tipo], R = { out: {}, ent: {}, est: 'ok', msg: [] };
  RES[n.id] = R;
  if (!def) { R.est = 'error'; R.msg.push('Componente desconocido: ' + n.tipo); return; }
  const I = {};
  for (const e of def.ent) {
    const cs = G.cables.filter(c => c.a[0] === n.id && c.a[1] === e.k);
    let vals;
    if (cs.length) {
      vals = [];
      for (const c of cs) { const r = RES[c.de[0]]; if (r && r.out[c.de[1]]) vals = vals.concat(r.out[c.de[1]]); }
      if (e.t !== 'cualq') {
        const bien = vals.filter(x => tipoDato(x) === e.t);
        if (bien.length < vals.length) R.msg.push(`«${e.n}» esperaba ${TIPOS[e.t].toLowerCase()} y le llega otra cosa`);
        vals = bien;
      }
    } else vals = valorEnLinea(n, e);
    I[e.k] = vals; R.ent[e.k] = vals;
    if (!vals.length && !e.opc && (cs.length || e.t === 'hueco' || e.t === 'piezas' || e.t === 'cualq')) R.falta = (R.falta || []).concat(e.n);
  }
  if (R.falta && def.ent.length) {
    R.est = 'vacio'; R.msg.push('Falta: ' + R.falta.join(', '));
    def.sal.forEach(s => R.out[s.k] = []); return;
  }
  const ctx = { id: n.id, aviso: m => { if (!R.msg.includes(m)) R.msg.push(m); }, error: m => { throw new ErrorNodo(m); } };
  try {
    const o = def.calc(I, valoresAjustes(n, def), ctx) || {};
    for (const s of def.sal) {
      let l = o[s.k] || [];
      if (s.t === 'piezas' || s.t === 'cualq') { let k = 0; l = l.map(p => p && p._t === 'pieza' ? Object.assign({}, p, { id: n.id + '.' + (k++), ruta: (p.ruta || []).concat(n.id) }) : p); }
      R.out[s.k] = l;
    }
    if (R.msg.length) R.est = 'aviso';
  } catch (err) {
    R.est = 'error'; R.msg.push(err instanceof ErrorNodo ? err.message : 'Error: ' + err.message);
    if (!(err instanceof ErrorNodo)) console.error(err);
    def.sal.forEach(s => R.out[s.k] = []);
  }
}
class ErrorNodo extends Error { }

function recalcular() {
  RES = {};
  const { orden, enCiclo } = ordenTopologico();
  for (const n of orden) {
    if (enCiclo.has(n.id)) { RES[n.id] = { out: {}, ent: {}, est: 'error', msg: ['El nodo está en un bucle'] }; continue; }
    evaluarNodo(n);
  }
  // el mueble: lo que llega a los nodos «Mueble»; si no hay, las piezas que no van a ningún sitio
  const salidas = G.nodos.filter(n => n.tipo === 'salida');
  if (salidas.length) { MODELO = [].concat(...salidas.map(n => (RES[n.id] && RES[n.id].ent.piezas) || [])); MODELO_ORIGEN = 'salida'; }
  else {
    MODELO = [];
    for (const n of G.nodos) { const def = COMP[n.tipo]; if (!def) continue;
      for (const s of def.sal) if (s.t === 'piezas' && !G.cables.some(c => c.de[0] === n.id && c.de[1] === s.k)) MODELO = MODELO.concat((RES[n.id] && RES[n.id].out[s.k]) || []); }
    MODELO_ORIGEN = 'sueltas';
  }
}
// ¿pertenece la pieza a lo que ha calculado el nodo? (ha pasado por él)
const piezaDeNodo = (p, id) => p.ruta && p.ruta.includes(id);
