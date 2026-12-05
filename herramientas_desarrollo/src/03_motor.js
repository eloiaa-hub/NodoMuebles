/* ===================== MOTOR: calcula el grafo de nodos ===================== */
// RES[id] = { out: {salida: [datos]}, ent: {entrada: [datos]}, est: 'ok' | 'aviso' | 'error' | 'vacio', msg: [] }
let RES = {}, MODELO = [], MODELO_ORIGEN = '';
// compatibilidad de tipos: un «mueble» (piezas + huecos) sirve donde se piden huecos o piezas
const compatible = (ts, te) => ts === te || ts === 'cualq' || te === 'cualq' || (ts === 'mueble' && (te === 'hueco' || te === 'piezas'));
const tipoDato = x => typeof x === 'number' ? 'num' : x && x._t === 'pieza' ? 'piezas' : x && x._t ? x._t : 'cualq';
// la definición de un nodo: la del componente, o la del módulo que lleva dentro
const cacheDefMod = new WeakMap();
function defDe(n) {
  if (!n) return null;
  if (n.tipo !== 'modulo') return COMP[n.tipo];
  const m = n.v && n.v.mod; if (!m) return null;
  if (!cacheDefMod.has(m)) cacheDefMod.set(m, {
    tipo: 'modulo', n: m.nombre || 'Módulo', cat: 'modulo', ico: '⬢', desc: 'Módulo: ' + (m.grafo.nodos.length) + ' nodos agrupados. Clic derecho → «Desagrupar» para verlos y cambiarlos.',
    ent: m.ent.map(e => ({ k: e.k, n: e.n, t: e.t, def: e.def, lista: e.lista, multi: e.multi, opc: e.opc })), sal: m.sal.map(s => ({ k: s.k, n: s.n, t: s.t })), aj: [],
    calc: (I, V, ctx) => calcModulo(m, I, ctx),
  });
  return cacheDefMod.get(m);
}

function ordenTopologico(g) {
  const orden = [], estado = {}, enCiclo = new Set(), porId = new Map(g.nodos.map(n => [n.id, n]));
  const visitar = n => {
    if (estado[n.id] === 2) return; if (estado[n.id] === 1) { enCiclo.add(n.id); return; }
    estado[n.id] = 1;
    for (const c of g.cables) if (c.a[0] === n.id) { const m = porId.get(c.de[0]); if (m) visitar(m); }
    estado[n.id] = 2; orden.push(n);
  };
  g.nodos.forEach(visitar);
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

// iny (para los módulos): { ent: {'nodo|entrada': [datos]}, desl: {nodo: [datos]} }
function evaluarNodo(n, g, RES_, iny) {
  const def = defDe(n), R = { out: {}, ent: {}, est: 'ok', msg: [] };
  RES_[n.id] = R;
  if (!def) { R.est = 'error'; R.msg.push('Componente desconocido: ' + n.tipo); return; }
  const I = { _previas: [] }, previas = new Set();
  for (const e of def.ent) {
    const cs = g.cables.filter(c => c.a[0] === n.id && c.a[1] === e.k), inyectado = iny && iny.ent[n.id + '|' + e.k];
    let vals;
    if (cs.length || inyectado) {
      vals = inyectado ? inyectado.slice() : [];
      for (const c of cs) { const r = RES_[c.de[0]]; if (r && r.out[c.de[1]]) vals = vals.concat(r.out[c.de[1]]); }
      // un mueble que entra donde se piden huecos o piezas: se usan sus huecos (y sus piezas pasan de largo) o sus piezas
      if (e.t === 'hueco' || e.t === 'piezas') vals = vals.flatMap(x => {
        if (!x || x._t !== 'mueble') return [x];
        if (e.t === 'hueco') { x.piezas.forEach(p => { if (!previas.has(p)) { previas.add(p); I._previas.push(p); } }); return x.huecos; }
        return x.piezas;
      });
      if (e.t !== 'cualq') {
        const bien = vals.filter(x => tipoDato(x) === e.t);
        if (bien.length < vals.length) R.msg.push(`«${e.n}» esperaba ${TIPOS[e.t].toLowerCase()} y le llega otra cosa`);
        vals = bien;
      }
    } else vals = valorEnLinea(n, e);
    I[e.k] = vals; R.ent[e.k] = vals;
    if (!vals.length && !e.opc && (cs.length || inyectado || e.t === 'hueco' || e.t === 'piezas' || e.t === 'cualq')) R.falta = (R.falta || []).concat(e.n);
  }
  if (R.falta && def.ent.length) {
    // un mueble sin huecos libres sigue pasando sus piezas
    R.est = 'vacio'; R.msg.push('Falta: ' + R.falta.join(', '));
    def.sal.forEach(s => R.out[s.k] = s.t === 'mueble' && I._previas.length ? [{ _t: 'mueble', piezas: I._previas, huecos: [] }] : []);
    return;
  }
  const ctx = { id: n.id, aviso: m => { if (!R.msg.includes(m)) R.msg.push(m); }, error: m => { throw new ErrorNodo(m); } };
  try {
    const V = valoresAjustes(n, def);
    if (n.tipo === 'deslizador' && iny && iny.desl[n.id]) V.valor = iny.desl[n.id][0];
    let o = def.calc(I, V, ctx) || {};
    if (n.tipo === 'deslizador' && iny && iny.desl[n.id]) o = { v: iny.desl[n.id].slice() };
    // a cada pieza, su identificador y el camino de nodos por el que ha pasado (las que solo pasan de largo no cambian de camino)
    const marcar = l => { let k = 0; return l.map(p => p && p._t === 'pieza' ? Object.assign({}, p, { id: n.id + '.' + (k++), ruta: previas.has(p) ? p.ruta : (p.ruta || []).concat(n.id) }) : p); };
    for (const s of def.sal) {
      let l = o[s.k] || [];
      if (s.t === 'piezas' || s.t === 'cualq') l = marcar(l);
      if (s.t === 'mueble') l = l.map(m => Object.assign({}, m, { piezas: marcar(m.piezas) }));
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
function evaluarGrafo(g, iny) {
  const R_ = {}, { orden, enCiclo } = ordenTopologico(g);
  for (const n of orden) {
    if (enCiclo.has(n.id)) { R_[n.id] = { out: {}, ent: {}, est: 'error', msg: ['El nodo está en un bucle'] }; continue; }
    evaluarNodo(n, g, R_, iny);
  }
  return R_;
}
let profundidadModulo = 0;
function calcModulo(m, I, ctx) {
  if (profundidadModulo > 8) ctx.error('Demasiados módulos unos dentro de otros');
  const iny = { ent: {}, desl: {} };
  for (const e of m.ent) {
    const v = I[e.k] || [];
    if (e.desl) { if (v.length) iny.desl[e.desl] = v; }
    else for (const [id, k] of e.a) iny.ent[id + '|' + k] = v;
  }
  profundidadModulo++;
  let R_; try { R_ = evaluarGrafo(m.grafo, iny); } finally { profundidadModulo--; }
  const malos = Object.entries(R_).filter(([, r]) => r.est === 'error').map(([id, r]) => { const n = m.grafo.nodos.find(x => x.id === id); return ((n && (n.nom || (defDe(n) || {}).n)) || id) + ': ' + r.msg[0]; });
  if (malos.length) ctx.aviso('Dentro del módulo: ' + malos.join(' · '));
  const o = {};
  for (const s of m.sal) {
    let l = (R_[s.de[0]] && R_[s.de[0]].out[s.de[1]]) || [];
    // si el módulo recibe un mueble por una entrada de hueco, sus piezas siguen adelante
    if (s.t === 'mueble' && I._previas.length) l = l.map(x => ({ ...x, piezas: I._previas.filter(p => !x.piezas.includes(p)).concat(x.piezas) }));
    o[s.k] = l;
  }
  return o;
}

function recalcular() {
  RES = evaluarGrafo(G);
  // el mueble: lo que llega a los nodos «Mueble»; si no hay, las piezas que no van a ningún sitio
  const salidas = G.nodos.filter(n => n.tipo === 'salida');
  if (salidas.length) { MODELO = [].concat(...salidas.map(n => (RES[n.id] && RES[n.id].ent.piezas) || [])); MODELO_ORIGEN = 'salida'; }
  else {
    MODELO = [];
    for (const n of G.nodos) {
      const def = defDe(n); if (!def) continue;
      const sal = def.sal.filter(s => s.t === 'piezas' || s.t === 'mueble'), libres = sal.filter(s => !G.cables.some(c => c.de[0] === n.id && c.de[1] === s.k));
      if (!sal.length || libres.length < sal.length) continue; // si alguna de sus salidas de piezas ya va a otro nodo, el nodo no es el final
      const s = libres.find(s => s.t === 'mueble') || libres[0], l = (RES[n.id] && RES[n.id].out[s.k]) || [];
      MODELO = MODELO.concat(s.t === 'mueble' ? l.flatMap(x => x.piezas) : l);
    }
    MODELO_ORIGEN = 'sueltas';
  }
}
// ¿pertenece la pieza a lo que ha calculado el nodo? (ha pasado por él)
const piezaDeNodo = (p, id) => p.ruta && p.ruta.includes(id);
// el nodo del lienzo que ha creado la pieza (si se creó dentro de un módulo, el módulo)
const nodoDePieza = p => p.ruta && (p.ruta.find(id => nodoPorId(id)) || null);
