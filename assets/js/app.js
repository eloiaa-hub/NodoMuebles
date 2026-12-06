/* Nodo-Muebles · generado con herramientas_desarrollo/construir.sh a partir de herramientas_desarrollo/src (no editar a mano) */
'use strict';

/* ===== 01_base.js ===== */
/* ===================== BASE: utilidades, materiales, estado, deshacer ===================== */
const T = window.THREE;
const VERSION = '0.17';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const redondo = (v, d = 1) => { const k = Math.pow(10, d); return Math.round(v * k) / k; };
const fmt = v => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(redondo(v, 1)).replace('.', ','));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Materiales: «color» (melaminas, lacados), «madera» (texturas escaneadas), «metal», «cristal»
// hex: color en la vista sólida; pbr: madera escaneada (assets/texturas/pbr/<pbr>.js, se carga al pedirla)
const MATERIALES = {
  melamina_blanca: { n: 'Melamina blanca', tipo: 'color', hex: '#f0efea', rough: .55 },
  melamina_gris: { n: 'Melamina gris', tipo: 'color', hex: '#a6a8ab', rough: .55 },
  melamina_antracita: { n: 'Melamina antracita', tipo: 'color', hex: '#3c3f43', rough: .55 },
  lacado_blanco: { n: 'Lacado blanco', tipo: 'color', hex: '#f7f6f2', rough: .28 },
  lacado_salvia: { n: 'Lacado verde salvia', tipo: 'color', hex: '#9aa891', rough: .32 },
  lacado_azul: { n: 'Lacado azul noche', tipo: 'color', hex: '#2f3f57', rough: .32 },
  dm: { n: 'DM crudo', tipo: 'color', hex: '#b9986d', rough: .85 },
  roble: { n: 'Roble', tipo: 'madera', hex: '#b88b5b', pbr: 'roble' },
  nogal: { n: 'Nogal', tipo: 'madera', hex: '#6e4c34', pbr: 'nogal' },
  haya: { n: 'Haya', tipo: 'madera', hex: '#d3a679', pbr: 'haya' },
  fresno: { n: 'Fresno', tipo: 'madera', hex: '#d8be97', pbr: 'fresno' },
  arce: { n: 'Arce', tipo: 'madera', hex: '#e2cdab', pbr: 'arce' },
  pino: { n: 'Pino', tipo: 'madera', hex: '#dab57f', pbr: 'pino' },
  cerezo: { n: 'Cerezo', tipo: 'madera', hex: '#a8623f', pbr: 'cerezo' },
  teca: { n: 'Teca', tipo: 'madera', hex: '#9b6b3f', pbr: 'teca' },
  wengue: { n: 'Wengué', tipo: 'madera', hex: '#4b3527', pbr: 'wengue' },
  contrachapado: { n: 'Contrachapado', tipo: 'madera', hex: '#d7b98d', pbr: 'cara_contrachapado' },
  metal_negro: { n: 'Metal negro', tipo: 'metal', hex: '#2a2c2f', rough: .45, metal: .55 },
  aluminio: { n: 'Aluminio', tipo: 'metal', hex: '#c3c6ca', rough: .32, metal: 1 },
  laton: { n: 'Latón', tipo: 'metal', hex: '#c8a25a', rough: .28, metal: 1 },
  plastico_negro: { n: 'Plástico negro', tipo: 'metal', hex: '#1e1f21', rough: .6, metal: 0 },
  cristal: { n: 'Cristal', tipo: 'cristal', hex: '#dcebe7' },
};
const MAT_TABLERO = Object.keys(MATERIALES).filter(k => !['metal', 'cristal'].includes(MATERIALES[k].tipo)).concat(['cristal']);
const MAT_HERRAJE = ['metal_negro', 'aluminio', 'laton'];
const infoMat = k => MATERIALES[k] || MATERIALES.melamina_blanca;
const TABLERO_DEF = () => ({ _t: 'tablero', mat: 'melamina_blanca', grosor: 19, canto: '1' });

/* ---------- estado del programa ---------- */
// G: el «documento» (lo que se guarda): nodos y cables
// nodo: { id, tipo, x, y, v: {valores de entradas y ajustes}, nom (nombre propio, opcional) }
// cable: { id, de: [nodoId, salida], a: [nodoId, entrada] }
let G = grafoVacio();
function grafoVacio() { return { app: 'Nodo-Muebles', version: 1, nombre: 'Mueble nuevo', nodos: [], cables: [], sig: 1, vista: { x: 40, y: 30, z: 1 } }; }
const nodoPorId = id => G.nodos.find(n => n.id === id);
function nuevoId() { return 'n' + (G.sig++); }

/* ---------- deshacer / rehacer ---------- */
const PILA = { atras: [], adelante: [], ultimo: null };
function instantanea() { return JSON.stringify({ nodos: G.nodos, cables: G.cables, sig: G.sig, nombre: G.nombre }); }
function guardarDeshacer() { // llamar DESPUÉS de cada cambio terminado
  const s = instantanea();
  if (s === PILA.ultimo) return;
  if (PILA.ultimo !== null) { PILA.atras.push(PILA.ultimo); if (PILA.atras.length > 120) PILA.atras.shift(); }
  PILA.ultimo = s; PILA.adelante = [];
  guardarLocalPronto(); pintarBotonesDeshacer();
}
function reiniciarDeshacer() { PILA.atras = []; PILA.adelante = []; PILA.ultimo = instantanea(); pintarBotonesDeshacer(); }
function aplicarInstantanea(s) { const o = JSON.parse(s); Object.assign(G, o); PILA.ultimo = s; seleccion.clear(); cableSel = null; todoCambiado(); guardarLocalPronto(); pintarBotonesDeshacer(); }
function deshacer() { if (!PILA.atras.length) return; PILA.adelante.push(PILA.ultimo); aplicarInstantanea(PILA.atras.pop()); }
function rehacer() { if (!PILA.adelante.length) return; PILA.atras.push(PILA.ultimo); aplicarInstantanea(PILA.adelante.pop()); }
function pintarBotonesDeshacer() { const a = $('#bDeshacer'), b = $('#bRehacer'); if (a) a.disabled = !PILA.atras.length; if (b) b.disabled = !PILA.adelante.length; }

/* ---------- guardado automático en el navegador ---------- */
let tGuardar = 0;
function guardarLocalPronto() { clearTimeout(tGuardar); tGuardar = setTimeout(guardarLocal, 600); }
function guardarLocal() { try { localStorage.setItem('mueblesNodos.auto', JSON.stringify(G)); } catch (e) { } }
function cargarLocal() { try { const s = localStorage.getItem('mueblesNodos.auto'); if (s) return JSON.parse(s); } catch (e) { } return null; }

/* ---------- avisos, ventanas y descargas ---------- */
let tAviso = 0;
function aviso(txt, ms = 3200) { const a = $('#aviso'); a.textContent = txt; a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), ms); }
function descargar(nombre, datos, tipo = 'application/octet-stream') {
  const blob = datos instanceof Blob ? datos : new Blob([datos], { type: tipo });
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const nombreArchivo = () => (G.nombre || 'mueble').trim().replace(/[\\/:*?"<>|]+/g, '_') || 'mueble';
// modal(título, html, botones [{txt, primario, fn, mantener}], ancho)
function modal(titulo, html, botones = [{ txt: 'Cerrar' }], ancho) {
  cerrarModal();
  const f = document.createElement('div'); f.className = 'fondoModal'; f.id = 'modal';
  f.innerHTML = `<div class="modal" style="${ancho ? 'width:' + ancho : ''}"><h2>${esc(titulo)}</h2><div class="cuerpoModal">${html}</div><div class="botonesModal"></div></div>`;
  const zb = f.querySelector('.botonesModal');
  botones.forEach(b => { const e = document.createElement('button'); e.textContent = b.txt; if (b.primario) e.className = 'primario'; e.onclick = () => { const r = b.fn && b.fn(); if (!b.mantener && r !== false) cerrarModal(); }; zb.appendChild(e); });
  f.addEventListener('pointerdown', e => { if (e.target === f) cerrarModal(); });
  f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const b = f.querySelector('.botonesModal .primario'); if (b) { e.preventDefault(); b.click(); } } });
  document.body.appendChild(f); return f;
}
function cerrarModal() { const m = $('#modal'); if (m) m.remove(); }

/* ===== 02_componentes.js ===== */
/* ===================== COMPONENTES (los «nodos») =====================
   Medidas en mm. Ejes: X = ancho (de izquierda a derecha), Y = alto, Z = fondo (Z = 0 detrás, el frente hacia +Z).
   Cada componente: n (nombre), cat (pestaña), ico, desc, ent (entradas), sal (salidas), aj (ajustes), calc(I, V, ctx).
   Entradas: { k, n, t: num|tablero|hueco|piezas|cualq, def, lista (recibe la lista entera), multi (admite varios cables), opc }
   Cada cable lleva una LISTA de datos (como en Grasshopper); con varias listas, se empareja elemento a elemento y la
   más corta repite su último elemento («lista más larga»). */
const COMP = {};
const CATEGORIAS = [['param', 'Parámetros'], ['mueble', 'Mueble'], ['transf', 'Transformar'], ['lista', 'Listas'], ['salida', 'Salida'], ['modulo', 'Módulos']];
const TIPOS = { num: 'Número', tablero: 'Tablero', hueco: 'Hueco', piezas: 'Piezas', mueble: 'Mueble', cualq: 'Cualquiera' };
function comp(tipo, def) { def.tipo = tipo; def.ent = def.ent || []; def.sal = def.sal || []; def.aj = def.aj || []; COMP[tipo] = def; }

/* ---------- ayudas de geometría ---------- */
function pieza(nombre, rol, x, y, z, w, h, d, mat, extra) { return Object.assign({ _t: 'pieza', nombre, rol, x, y, z, w, h, d, mat }, extra || {}); }
// herrajes: lo que se compra hecho (tiradores, barras de colgar, perfiles, patas de metal o plástico); no se corta del tablero
const ROL_HERRAJE = ['tirador', 'perfil', 'barra'];
const esHerraje = p => ROL_HERRAJE.includes(p.rol) || (p.rol === 'pata' && infoMat(p.mat).tipo === 'metal');
function hueco(x, y, z, w, h, d, cubre) { return { _t: 'hueco', x, y, z, w, h, d, cubre: Object.assign({ i: 0, d: 0, a: 0, b: 0 }, cubre || {}) }; }
function cadaUno(listas, fn) { // empareja por «lista más larga»; si falta una lista, no hay resultado
  if (listas.some(l => !l || !l.length)) return [];
  const n = Math.max(...listas.map(l => l.length)), r = [];
  for (let i = 0; i < n; i++) r.push(fn(...listas.map(l => l[Math.min(i, l.length - 1)]), i));
  return r;
}
function repartir(total, n, pesos) {
  const p = []; for (let i = 0; i < n; i++) { const v = pesos && pesos.length ? +pesos[Math.min(i, pesos.length - 1)] : 1; p.push(isFinite(v) && v > 0 ? v : 0); }
  const s = p.reduce((a, b) => a + b, 0);
  return p.map(v => s > 0 ? total * v / s : total / n);
}
/* piezas inclinadas: p.inc = [{ eje: 'x'|'z', ang (rad), piv: [x, y, z] }, …] (giros que se aplican en orden a la caja x, y, z, w, h, d) */
function girarPunto(v, r) {
  const c = Math.cos(r.ang), s = Math.sin(r.ang), d = [v[0] - r.piv[0], v[1] - r.piv[1], v[2] - r.piv[2]];
  const q = r.eje === 'x' ? [d[0], d[1] * c - d[2] * s, d[1] * s + d[2] * c] : [d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2]];
  return [q[0] + r.piv[0], q[1] + r.piv[1], q[2] + r.piv[2]];
}
const puntoPieza = (p, v) => (p.inc || []).reduce(girarPunto, v);
function esquinasPieza(p) { const r = []; for (let i = 0; i < 8; i++) r.push(puntoPieza(p, [i & 1 ? p.x + p.w : p.x, i & 2 ? p.y + p.h : p.y, i & 4 ? p.z + p.d : p.z])); return r; }
function cajaDe(piezas, sinHerrajes) {
  const b = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
  for (const p of piezas) {
    if (sinHerrajes && p.rol === 'tirador') continue;
    if (p.inc && p.inc.length) { for (const v of esquinasPieza(p)) { b.x0 = Math.min(b.x0, v[0]); b.y0 = Math.min(b.y0, v[1]); b.z0 = Math.min(b.z0, v[2]); b.x1 = Math.max(b.x1, v[0]); b.y1 = Math.max(b.y1, v[1]); b.z1 = Math.max(b.z1, v[2]); } continue; }
    b.x0 = Math.min(b.x0, p.x); b.y0 = Math.min(b.y0, p.y); b.z0 = Math.min(b.z0, p.z);
    b.x1 = Math.max(b.x1, p.x + p.w); b.y1 = Math.max(b.y1, p.y + p.h); b.z1 = Math.max(b.z1, p.z + p.d);
  }
  return isFinite(b.x0) ? b : null;
}
// copia de una pieza movida (dx, dy, dz)
function moverPieza(p, dx, dy, dz) {
  const q = Object.assign({}, p, { x: p.x + dx, y: p.y + dy, z: p.z + dz });
  if (p.abre && p.abre.p) q.abre = Object.assign({}, p.abre, { p: [p.abre.p[0] + dx, p.abre.p[1] + dy, p.abre.p[2] + dz] });
  else if (p.abre && p.abre.g) q.abre = Object.assign({}, p.abre, { g: p.abre.g + '@' + Math.round(dx) + ',' + Math.round(dy) + ',' + Math.round(dz) });
  if (p.taladros) q.taladros = p.taladros.map(t => Object.assign({}, t, { c: [t.c[0] + dx, t.c[1] + dy, t.c[2] + dz] }));
  if (p.inc) q.inc = p.inc.map(r => Object.assign({}, r, { piv: [r.piv[0] + dx, r.piv[1] + dy, r.piv[2] + dz] }));
  if (p.mec) q.mec = moverMec(p.mec, [dx, dy, dz]);
  return q;
}
// giro de 90° alrededor del eje vertical: (x, y, z) → (z, y, −x)
function girarPieza90(p) {
  const q = Object.assign({}, p, { x: p.z, z: -(p.x + p.w), w: p.d, d: p.w });
  if (p.eje === 'x') q.eje = 'z'; else if (p.eje === 'z') q.eje = 'x';
  if (p.abre) {
    const a = Object.assign({}, p.abre), g = v => [v[2], v[1], -v[0]];
    if (a.p) a.p = g(a.p); if (a.a) a.a = g(a.a); if (a.v) a.v = g(a.v); if (a.g) a.g += 'r';
    q.abre = a;
  }
  if (p.taladros) q.taladros = p.taladros.map(t => Object.assign({}, t, { c: [t.c[2], t.c[1], -t.c[0]], n: [t.n[2], t.n[1], -t.n[0]] }));
  if (p.inc) q.inc = p.inc.map(r => ({ eje: r.eje === 'x' ? 'z' : 'x', ang: r.eje === 'x' ? -r.ang : r.ang, piv: [r.piv[2], r.piv[1], -r.piv[0]] }));
  if (p.mec) q.mec = girarMec(p.mec, v => [v[2], v[1], -v[0]]);
  return q;
}
function tirador(tipo, mat, cx, cy, zf, vertical, largo, abre) { // tirador centrado en (cx, cy) sobre la cara z = zf
  if (tipo === 'ninguno') return [];
  if (tipo === 'pomo') return [pieza('Pomo', 'tirador', cx - 15, cy - 15, zf, 30, 30, 26, mat, { forma: 'cil', eje: 'z', abre })];
  const L = Math.max(60, largo), s = 12, sal = 30, r = [];
  if (vertical) {
    r.push(pieza('Tirador', 'tirador', cx - s / 2, cy - L / 2, zf + sal - s, s, L, s, mat, { abre }));
    for (const y of [cy - L / 2 + 8, cy + L / 2 - 18]) r.push(pieza('Pie de tirador', 'tirador', cx - 5, y, zf, 10, 10, sal - s, mat, { abre }));
  } else {
    r.push(pieza('Tirador', 'tirador', cx - L / 2, cy - s / 2, zf + sal - s, L, s, s, mat, { abre }));
    for (const x of [cx - L / 2 + 8, cx + L / 2 - 18]) r.push(pieza('Pie de tirador', 'tirador', x, cy - 5, zf, 10, 10, sal - s, mat, { abre }));
  }
  return r;
}
const OPC_TIRADOR = [['barra', 'Barra'], ['pomo', 'Pomo'], ['ninguno', 'Sin tirador (gola o pulsador)']];
const OPC_MAT_HERRAJE = MAT_HERRAJE.map(k => [k, MATERIALES[k].n]);

/* =============== PARÁMETROS =============== */
comp('deslizador', {
  n: 'Deslizador', cat: 'param', ico: '⟷', desc: 'Un número que se cambia arrastrando. Doble clic en el valor para cambiar el mínimo, el máximo y el paso.',
  sal: [{ k: 'v', n: 'Valor', t: 'num' }],
  aj: [{ k: 'valor', def: 800, oculto: true }, { k: 'min', def: 0, oculto: true }, { k: 'max', def: 2400, oculto: true }, { k: 'paso', def: 1, oculto: true }],
  calc: (I, V) => ({ v: [+V.valor] }),
});
comp('numeros', {
  n: 'Números', cat: 'param', ico: '#', desc: 'Uno o varios números separados por comas, con el punto para los decimales («300, 450, 612.5»); o con punto y coma, y entonces la coma es decimal («300; 612,5»).',
  sal: [{ k: 'v', n: 'Números', t: 'num' }],
  aj: [{ k: 'texto', n: 'Valores', tipo: 'txt', def: '400' }],
  calc: (I, V, ctx) => { const l = listaNumeros(V.texto); if (!l.length) ctx.aviso('No hay ningún número'); return { v: l }; },
});
// «1, 1, 2» o «1 1 2» (decimales con punto); con punto y coma, la coma es decimal: «12,5; 30»
function listaNumeros(s) {
  s = String(s ?? '').trim(); if (typeof s === 'number') return [s];
  const partes = s.includes(';') ? s.split(';').map(x => x.replace(',', '.')) : s.split(/[,\s]+/);
  return partes.map(x => parseFloat(x)).filter(v => isFinite(v));
}
comp('serie', {
  n: 'Serie', cat: 'param', ico: '⋯', desc: 'Lista de números: inicio, inicio + paso, inicio + 2·paso… Sirve para repartir copias o posiciones.',
  ent: [{ k: 'inicio', n: 'Inicio', t: 'num', def: 0 }, { k: 'paso', n: 'Paso', t: 'num', def: 600 }, { k: 'n', n: 'Cantidad', t: 'num', def: 3 }],
  sal: [{ k: 'v', n: 'Serie', t: 'num' }],
  calc: (I, V, ctx) => { const n = clamp(Math.round(I.n[0] ?? 0), 0, 500), r = []; for (let i = 0; i < n; i++) r.push(I.inicio[0] + I.paso[0] * i); return { v: r }; },
});
comp('operacion', {
  n: 'Operación', cat: 'param', ico: '±', desc: 'Suma, resta, multiplica o divide dos números (o dos listas, elemento a elemento).',
  ent: [{ k: 'a', n: 'A', t: 'num', def: 0 }, { k: 'b', n: 'B', t: 'num', def: 0 }],
  sal: [{ k: 'r', n: 'Resultado', t: 'num' }],
  aj: [{ k: 'op', n: 'Operación', tipo: 'sel', def: '+', ops: [['+', 'A + B'], ['-', 'A − B'], ['*', 'A × B'], ['/', 'A ÷ B'], ['min', 'Mínimo'], ['max', 'Máximo'], ['red', 'Redondear A al múltiplo de B']] }],
  calc: (I, V, ctx) => ({
    r: cadaUno([I.a, I.b], (a, b) => {
      switch (V.op) {
        case '+': return a + b; case '-': return a - b; case '*': return a * b;
        case '/': if (b === 0) { ctx.aviso('División por cero'); return 0; } return a / b;
        case 'min': return Math.min(a, b); case 'max': return Math.max(a, b);
        case 'red': return b ? Math.round(a / b) * b : a;
      }
      return a;
    })
  }),
});
const FUNC_EXPR = ['min', 'max', 'round', 'floor', 'ceil', 'abs', 'sqrt', 'sin', 'cos', 'tan', 'PI'], FUNC_PROPIAS = ['si'];
function compilarExpresion(s) {
  const txt = String(s || '').replace(/;/g, ',').replace(/(\d),(\d)/g, '$1.$2').replace(/×/g, '*').replace(/÷/g, '/').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠/g, '!=');
  const pal = txt.match(/[A-Za-z_]+/g) || [];
  for (const p of pal) if (!['x', 'y', 'z'].includes(p) && !FUNC_EXPR.includes(p) && !FUNC_PROPIAS.includes(p)) throw new Error('No conozco «' + p + '» (usa x, y, z, números, + − * / ( ), comparaciones < > <= >= = !=, «c ? a : b», si(c; a; b) y ' + FUNC_EXPR.join(', ') + ')');
  if (/[^0-9A-Za-z_+\-*/().,\s^%<>=!?:&|]/.test(txt)) throw new Error('Hay un signo que no se puede usar');
  // comparaciones: «=» suelto es «igual»; ≤ ≥ ≠ también valen; los resultados lógicos se convierten en 1 o 0
  const js = txt.replace(/\^/g, '**').replace(/([^<>=!])=(?!=)/g, '$1==').replace(/[A-Za-z_]+/g, p => FUNC_EXPR.includes(p) ? 'Math.' + p : p);
  const f = new Function('x', 'y', 'z', 'si', '"use strict"; return (' + (js.trim() || '0') + ');'), si = (c, a, b) => c ? a : b;
  return (x, y, z) => { const r = f(x, y, z, si); return typeof r === 'boolean' ? +r : r; };
}
comp('comparar', {
  n: 'Comparar', cat: 'param', ico: '≷', desc: 'Compara A con B y da 1 si se cumple y 0 si no (o una lista de unos y ceros). Para elegir con «Si», o para «Cuántas» de Puertas.',
  ent: [{ k: 'a', n: 'A', t: 'num', def: 0 }, { k: 'b', n: 'B', t: 'num', def: 0 }],
  sal: [{ k: 'r', n: 'Resultado (1/0)', t: 'num' }],
  aj: [{ k: 'op', n: 'Se cumple si', tipo: 'sel', def: '>', ops: [['>', 'A > B'], ['>=', 'A ≥ B'], ['<', 'A < B'], ['<=', 'A ≤ B'], ['=', 'A = B'], ['!=', 'A ≠ B'], ['entre', 'A entre 0 y B']] }],
  calc: (I, V) => ({ r: cadaUno([I.a, I.b], (a, b) => +({ '>': a > b + 1e-9, '>=': a >= b - 1e-9, '<': a < b - 1e-9, '<=': a <= b + 1e-9, '=': Math.abs(a - b) < 1e-6, '!=': Math.abs(a - b) >= 1e-6, entre: a >= 0 && a <= b }[V.op])) }),
});
comp('si', {
  n: 'Si', cat: 'param', ico: '⑂', desc: 'Si la condición vale distinto de 0 (por ejemplo, 1 de «Comparar»), da lo que llega a «Sí»; si vale 0, lo de «No». Sirve para números, tableros, piezas o muebles enteros. Con una lista de condiciones, elige elemento a elemento.',
  ent: [{ k: 'c', n: 'Condición', t: 'num', def: 1, lista: true }, { k: 'si', n: 'Sí', t: 'cualq', lista: true, multi: true, opc: true }, { k: 'no', n: 'No', t: 'cualq', lista: true, multi: true, opc: true }],
  sal: [{ k: 'r', n: 'Resultado', t: 'cualq' }],
  calc(I, V, ctx) {
    const c = I.c, si = I.si || [], no = I.no || [];
    if (!c.length) return { r: [] };
    if (c.length === 1) return { r: c[0] ? si : no };
    // varias condiciones: elemento a elemento (la lista más larga manda)
    return { r: cadaUno([c, si.length ? si : [null], no.length ? no : [null]], (k, a, b) => k ? a : b).filter(x => x != null) };
  },
});
comp('expresion', {
  n: 'Expresión', cat: 'param', ico: 'ƒ', desc: 'Calcula una fórmula con x, y, z. Por ejemplo «(x − 2*19) / 3». Admite min, max, round, floor, ceil, abs, sqrt; comparaciones (x > 600 da 1 o 0), «x > 600 ? 2 : 1» y si(x > 600; 2; 1).',
  ent: [{ k: 'x', n: 'x', t: 'num', def: 0 }, { k: 'y', n: 'y', t: 'num', def: 0 }, { k: 'z', n: 'z', t: 'num', def: 0 }],
  sal: [{ k: 'r', n: 'Resultado', t: 'num' }],
  aj: [{ k: 'expr', n: 'Fórmula', tipo: 'txt', def: 'x / 2' }],
  calc: (I, V, ctx) => {
    let f; try { f = compilarExpresion(V.expr); } catch (e) { ctx.error(e.message); }
    return { r: cadaUno([I.x, I.y, I.z], (x, y, z) => { const r = f(x, y, z); if (!isFinite(r)) { ctx.aviso('El resultado no es un número'); return 0; } return r; }) };
  },
});
comp('tablero', {
  n: 'Tablero', cat: 'param', ico: '▭', desc: 'Material y grosor del tablero, y el canto que lleva: en los cantos vistos (el de delante; en puertas y frentes, los cuatro) o en los cuatro. El despiece da la medida de corte descontando el canto.',
  ent: [{ k: 'grosor', n: 'Grosor', t: 'num', def: 19 }],
  sal: [{ k: 't', n: 'Tablero', t: 'tablero' }],
  aj: [{ k: 'mat', n: 'Material', tipo: 'sel', def: 'melamina_blanca', ops: () => MAT_TABLERO.map(k => [k, MATERIALES[k].n]) },
    { k: 'canto', n: 'Canto', tipo: 'sel', def: '1', ops: [['0', 'Sin canto'], ['0.4', '0,4 mm'], ['1', '1 mm'], ['2', '2 mm']] },
    { k: 'donde', n: 'Cantos en', tipo: 'sel', def: 'vistos', ops: [['vistos', 'Los cantos vistos'], ['todos', 'Los cuatro cantos']] }],
  calc: (I, V, ctx) => ({
    t: I.grosor.map(g => { if (!(g > 0)) ctx.error('El grosor tiene que ser mayor que 0'); if (g > 80) ctx.aviso('Grosor muy grande para un tablero'); return { _t: 'tablero', mat: V.mat, grosor: g, canto: V.canto, todos: V.donde === 'todos' }; })
  }),
});

/* =============== MUEBLE =============== */
// Trabaja en los huecos elegidos («En huecos»: números de orden, vacío = todos) y deja los demás como estaban.
// fn(hueco, ...) → { piezas, huecos }. Salidas: mueble (piezas que llegan + nuevas, y la lista de huecos actualizada), piezas nuevas y huecos nuevos.
function enHuecos(I, ctx, extras, fn) {
  const H = I.hueco, N = H.length;
  let sel = (I.en || []).map(i => Math.round(i)).map(i => i < 0 ? i + N : i);
  const malos = sel.filter(i => i < 0 || i >= N); if (malos.length) ctx.aviso('No hay hueco ' + malos.join(', ') + ' (hay ' + N + ', del 0 al ' + (N - 1) + ')');
  sel = sel.length ? [...new Set(sel.filter(i => i >= 0 && i < N))] : H.map((_, i) => i);
  const res = cadaUno([sel.map(i => H[i])].concat(extras), fn), piezas = res.flatMap(r => r.piezas), nuevos = res.flatMap(r => r.huecos), todos = [];
  H.forEach((h, i) => { const j = sel.indexOf(i); if (j < 0) todos.push(h); else if (res[j]) todos.push(...res[j].huecos); });
  for (let j = sel.length; j < res.length; j++) todos.push(...res[j].huecos);
  return { piezas, huecos: nuevos, mueble: [{ _t: 'mueble', piezas: (I._previas || []).concat(piezas), huecos: todos }] };
}
comp('caja', {
  n: 'Caja', cat: 'mueble', ico: '▣', desc: 'El cuerpo del mueble: dos laterales, techo, suelo y trasera. Da el mueble (sus piezas y el hueco interior): conéctalo a Baldas, Divisiones, Puertas o Cajones, que lo van completando en cadena.',
  ent: [{ k: 'ancho', n: 'Ancho', t: 'num', def: 800 }, { k: 'alto', n: 'Alto', t: 'num', def: 720 }, { k: 'fondo', n: 'Fondo', t: 'num', def: 400 },
    { k: 'tablero', n: 'Tablero', t: 'tablero' }, { k: 'trasera', n: 'Tablero trasera', t: 'tablero', opc: true }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }, { k: 'hueco', n: 'Hueco', t: 'hueco' }],
  aj: [{ k: 'montaje', n: 'Montaje', tipo: 'sel', def: 'laterales', ops: [['laterales', 'Laterales enteros'], ['tapas', 'Techo y suelo enteros']] },
    { k: 'tras', n: 'Trasera', tipo: 'sel', def: 'clavada', ops: [['clavada', 'Clavada detrás'], ['ranura', 'En ranura'], ['ninguna', 'Sin trasera']] }],
  calc(I, V, ctx) {
    const piezas = [], huecos = [], muebles = [];
    cadaUno([I.ancho, I.alto, I.fondo, I.tablero], (W, H, D, tb) => {
      const n0 = piezas.length, t = tb.grosor, tt = I.trasera[0] || { mat: tb.mat, grosor: 4, canto: '0' }, g = tt.grosor;
      if (W <= 2 * t || H <= 2 * t) ctx.error('El ancho y el alto tienen que ser mayores que dos grosores de tablero (' + fmt(2 * t) + ' mm)');
      const zb = V.tras === 'clavada' ? g : 0, zi = V.tras === 'clavada' ? g : V.tras === 'ranura' ? 10 + g : 0;
      if (D <= zi + 20) ctx.error('El fondo es demasiado pequeño');
      const ext = { canto: tb.canto, cantoTodos: tb.todos };
      if (V.montaje === 'tapas') {
        piezas.push(pieza('Techo', 'techo', 0, H - t, zb, W, t, D - zb, tb.mat, ext), pieza('Suelo', 'suelo', 0, 0, zb, W, t, D - zb, tb.mat, ext));
        piezas.push(pieza('Lateral izquierdo', 'lateral', 0, t, zb, t, H - 2 * t, D - zb, tb.mat, ext), pieza('Lateral derecho', 'lateral', W - t, t, zb, t, H - 2 * t, D - zb, tb.mat, ext));
      } else {
        piezas.push(pieza('Lateral izquierdo', 'lateral', 0, 0, zb, t, H, D - zb, tb.mat, ext), pieza('Lateral derecho', 'lateral', W - t, 0, zb, t, H, D - zb, tb.mat, ext));
        piezas.push(pieza('Techo', 'techo', t, H - t, zb, W - 2 * t, t, D - zb, tb.mat, ext), pieza('Suelo', 'suelo', t, 0, zb, W - 2 * t, t, D - zb, tb.mat, ext));
      }
      if (V.tras === 'clavada') piezas.push(pieza('Trasera', 'trasera', 0, 0, 0, W, H, g, tt.mat, { canto: '0' }));
      if (V.tras === 'ranura') piezas.push(pieza('Trasera', 'trasera', t - 8, t - 8, 10, W - 2 * t + 16, H - 2 * t + 16, g, tt.mat, { canto: '0', ranura: 8 })); // entra 8 mm en la ranura de los costados
      const h = hueco(t, t, zi, W - 2 * t, H - 2 * t, D - zi, { i: t, d: t, a: t, b: t });
      huecos.push(h); muebles.push({ _t: 'mueble', piezas: piezas.slice(n0), huecos: [h] });
    });
    return { piezas, hueco: huecos, mueble: muebles };
  },
});
comp('baldas', {
  n: 'Baldas', cat: 'mueble', ico: '☰', desc: 'Reparte baldas horizontales en el hueco. «Reparto» son proporciones de abajo arriba (1;1;2 = el de arriba el doble). Da los huecos que quedan, de abajo arriba.',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'n', n: 'Cantidad', t: 'num', def: 2 }, { k: 'tablero', n: 'Tablero', t: 'tablero' },
    { k: 'reparto', n: 'Reparto', t: 'num', lista: true, def: '1' }, { k: 'retr', n: 'Retranqueo', t: 'num', def: 0 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }, { k: 'huecos', n: 'Huecos', t: 'hueco' }],
  aj: [{ k: 'tipo', n: 'Balda', tipo: 'sel', def: 'fija', ops: [['fija', 'Fija'], ['movil', 'Móvil (holgura 1 mm)']] }],
  calc(I, V, ctx) {
    return enHuecos(I, ctx, [I.n, I.tablero, I.retr], (h, n, tb, retr) => {
      const piezas = [], huecos = [];
      n = Math.max(0, Math.round(n)); const t = tb.grosor, g = V.tipo === 'movil' ? 1 : 0;
      if (!n) return { piezas, huecos: [h] };
      const libre = h.h - n * t;
      if (libre <= 0) ctx.error('No caben ' + n + ' baldas de ' + fmt(t) + ' mm en un hueco de ' + fmt(h.h) + ' mm de alto');
      if (retr >= h.d) ctx.error('El retranqueo es mayor que el fondo del hueco');
      const tr = repartir(libre, n + 1, I.reparto); let y = h.y;
      for (let k = 0; k <= n; k++) {
        huecos.push(hueco(h.x, y, h.z, h.w, tr[k], h.d, { i: h.cubre.i, d: h.cubre.d, b: k === 0 ? h.cubre.b : t / 2, a: k === n ? h.cubre.a : t / 2 }));
        y += tr[k];
        if (k < n) { piezas.push(pieza(V.tipo === 'movil' ? 'Balda móvil' : 'Balda', 'balda', h.x + g, y, h.z, h.w - 2 * g, t, h.d - retr, tb.mat, { canto: tb.canto, cantoTodos: tb.todos, movil: V.tipo === 'movil' })); y += t; }
      }
      return { piezas, huecos };
    });
  },
});
comp('divisiones', {
  n: 'Divisiones', cat: 'mueble', ico: '┃', desc: 'Reparte separadores verticales en el hueco. «Reparto» son proporciones de izquierda a derecha. Da los huecos que quedan, de izquierda a derecha.',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'n', n: 'Cantidad', t: 'num', def: 1 }, { k: 'tablero', n: 'Tablero', t: 'tablero' },
    { k: 'reparto', n: 'Reparto', t: 'num', lista: true, def: '1' }, { k: 'retr', n: 'Retranqueo', t: 'num', def: 0 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }, { k: 'huecos', n: 'Huecos', t: 'hueco' }],
  calc(I, V, ctx) {
    return enHuecos(I, ctx, [I.n, I.tablero, I.retr], (h, n, tb, retr) => {
      const piezas = [], huecos = [];
      n = Math.max(0, Math.round(n)); const t = tb.grosor;
      if (!n) return { piezas, huecos: [h] };
      const libre = h.w - n * t;
      if (libre <= 0) ctx.error('No caben ' + n + ' divisiones de ' + fmt(t) + ' mm en un hueco de ' + fmt(h.w) + ' mm de ancho');
      const tr = repartir(libre, n + 1, I.reparto); let x = h.x;
      for (let k = 0; k <= n; k++) {
        huecos.push(hueco(x, h.y, h.z, tr[k], h.h, h.d, { a: h.cubre.a, b: h.cubre.b, i: k === 0 ? h.cubre.i : t / 2, d: k === n ? h.cubre.d : t / 2 }));
        x += tr[k];
        if (k < n) { piezas.push(pieza('División', 'division', x, h.y, h.z, t, h.h, h.d - retr, tb.mat, { canto: tb.canto, cantoTodos: tb.todos })); x += t; }
      }
      return { piezas, huecos };
    });
  },
});
// marco de un frente (puerta o cajón) sobre un hueco: exterior (tapa los cantos) o interior (enrasado)
const SUPLEMENTO = 25, RETRO_DENTRO = 25; // cajones interiores: listón a cada lado (para librar las bisagras) y frente metido 25 mm
function marcoFrente(h, montaje, g, t) {
  if (montaje === 'dentro') return { x0: h.x + SUPLEMENTO + g / 2, x1: h.x + h.w - SUPLEMENTO - g / 2, y0: h.y + Math.max(g / 2, 20), y1: h.y + h.h - g / 2, z0: h.z + h.d - RETRO_DENTRO - t };
  if (montaje === 'interior') return { x0: h.x + g / 2, x1: h.x + h.w - g / 2, y0: h.y + g / 2, y1: h.y + h.h - g / 2, z0: h.z + h.d - t };
  return { x0: h.x - h.cubre.i + g / 2, x1: h.x + h.w + h.cubre.d - g / 2, y0: h.y - h.cubre.b + g / 2, y1: h.y + h.h + h.cubre.a - g / 2, z0: h.z + h.d };
}
const ABRE = 100 * Math.PI / 180;
comp('puertas', {
  n: 'Puertas', cat: 'mueble', ico: '◫', desc: 'Una o dos puertas sobre el hueco, o una abatible. «Exterior»: tapan los cantos del mueble; «Interior»: quedan dentro, enrasadas. Holgura: separación entre puertas (y la mitad en los bordes).',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'tablero', n: 'Tablero', t: 'tablero' }, { k: 'hol', n: 'Holgura', t: 'num', def: 3 }, { k: 'cuantas', n: 'Cuántas (0, 1, 2)', t: 'num', lista: true, def: '', ph: 'ajuste' }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'num', n: 'Puertas', tipo: 'sel', def: '2', ops: [['2', 'Dos puertas'], ['1i', 'Una, bisagras a la izquierda'], ['1d', 'Una, bisagras a la derecha'], ['arriba', 'Abatible hacia arriba'], ['abajo', 'Abatible hacia abajo']] },
    { k: 'montaje', n: 'Montaje', tipo: 'sel', def: 'exterior', ops: [['exterior', 'Exterior (cubre cantos)'], ['interior', 'Interior (enrasada)']] },
    { k: 'hoja', n: 'Hoja', tipo: 'sel', def: 'tablero', ops: [['tablero', 'Tablero'], ['vitrina', 'Vitrina: marco con cristal'], ['cristal', 'Cristal templado (sin marco)']] },
    { k: 'tir', n: 'Tirador', tipo: 'sel', def: 'barra', ops: OPC_TIRADOR }, { k: 'tirMat', n: 'Material tirador', tipo: 'sel', def: 'metal_negro', ops: OPC_MAT_HERRAJE }],
  calc(I, V, ctx) {
    const cu = (I.cuantas || []).filter(v => isFinite(v)).map(v => ({ c: v })); // (envuelto: cadaUno pasa más argumentos)
    return enHuecos(I, ctx, [I.tablero, I.hol].concat(cu.length ? [cu] : []), (h, tb, g, cc) => {
      const piezas = [];
      // «Cuántas» (si llega un número) manda sobre el ajuste: 0 = ninguna, 1 = una (con las bisagras del ajuste), 2 = dos
      let num = V.num;
      if (cc && typeof cc === 'object') { const c = Math.round(cc.c); if (c <= 0) return { piezas, huecos: [h] }; num = c >= 2 ? '2' : ['1d', 'arriba', 'abajo'].includes(V.num) ? V.num : '1i'; }
      const t = tb.grosor, m = marcoFrente(h, V.montaje, g, t), zf = m.z0 + t, zpiv = V.montaje === 'interior' ? zf : m.z0;
      if (m.x1 - m.x0 < 60 || m.y1 - m.y0 < 60) ctx.error('El hueco es demasiado pequeño para una puerta');
      const hojas = [];
      if (num === '2') { const xm = (m.x0 + m.x1) / 2; hojas.push({ x0: m.x0, x1: xm - g / 2, bis: 'i' }, { x0: xm + g / 2, x1: m.x1, bis: 'd' }); }
      else if (num === '1d') hojas.push({ x0: m.x0, x1: m.x1, bis: 'd' });
      else if (num === 'arriba' || num === 'abajo') hojas.push({ x0: m.x0, x1: m.x1, bis: num });
      else hojas.push({ x0: m.x0, x1: m.x1, bis: 'i' });
      const H_ = m.y1 - m.y0;
      for (const o of hojas) {
        let abre, nom = 'Puerta';
        if (o.bis === 'i') { abre = { t: 'g', p: [o.x0, 0, zpiv], a: [0, 1, 0], ang: -ABRE }; if (hojas.length > 1) nom = 'Puerta izquierda'; }
        else if (o.bis === 'd') { abre = { t: 'g', p: [o.x1, 0, zpiv], a: [0, 1, 0], ang: ABRE }; if (hojas.length > 1) nom = 'Puerta derecha'; }
        else if (o.bis === 'arriba') { abre = { t: 'g', p: [0, m.y1, zpiv], a: [1, 0, 0], ang: -ABRE }; nom = 'Puerta abatible'; }
        else { abre = { t: 'g', p: [0, m.y0, zpiv], a: [1, 0, 0], ang: Math.PI / 2 }; nom = 'Puerta abatible'; }
        if (o.bis === 'arriba' || o.bis === 'abajo') abre.herr = [{ nombre: 'Compás de abatible', n: 2, medidas: o.bis === 'arriba' ? 'con freno' : 'con retención' }];
        piezas.push(...hojaPuerta(V.hoja, nom, o.x0, m.y0, m.z0, o.x1 - o.x0, H_, t, tb, abre));
        const W_ = o.x1 - o.x0, mt = V.hoja === 'vitrina' ? marcoVitrina(W_, H_) / 2 : 40;
        if (o.bis === 'i' || o.bis === 'd') piezas.push(...tirador(V.tir, V.tirMat, o.bis === 'i' ? o.x1 - mt : o.x0 + mt, m.y0 + H_ / 2, zf, true, Math.min(160, H_ - 80), abre));
        else piezas.push(...tirador(V.tir, V.tirMat, (o.x0 + o.x1) / 2, o.bis === 'arriba' ? m.y0 + mt : m.y1 - mt, zf, false, Math.min(160, W_ - 80), abre));
      }
      return { piezas, huecos: [h] }; // detrás de las puertas el hueco sigue libre (para baldas)
    });
  },
});
comp('cajones', {
  n: 'Cajones', cat: 'mueble', ico: '☷', desc: 'Cajones apilados en el hueco: frente, dos laterales, delantera, trasera y fondo, sobre guías laterales. «Reparto»: proporciones de los frentes, de abajo arriba. Con «Sin frente aparte», el frente hace de delantera (para ensamblarlo con cola de milano oculta).',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'n', n: 'Cantidad', t: 'num', def: 3 }, { k: 'frente', n: 'Tablero frente', t: 'tablero' },
    { k: 'caja', n: 'Tablero cajón', t: 'tablero', opc: true }, { k: 'reparto', n: 'Reparto', t: 'num', lista: true, def: '1' }, { k: 'hol', n: 'Holgura', t: 'num', def: 3 }, { k: 'curva', n: 'Frente curvo (flecha)', t: 'num', def: 0, opc: true }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'montaje', n: 'Montaje', tipo: 'sel', def: 'exterior', ops: [['exterior', 'Exterior (cubre cantos)'], ['interior', 'Interior (enrasado)'], ['dentro', 'Dentro, detrás de puertas']] },
    { k: 'frenteAp', n: 'Frente', tipo: 'sel', def: 'aparte', ops: [['aparte', 'Aparte, sobre la delantera'], ['sin', 'Sin frente aparte (es la delantera)']] },
    { k: 'guia', n: 'Guías', tipo: 'sel', def: '12.5', ops: [['12.5', 'Laterales (12,5 mm por lado)'], ['5', 'Ocultas (5 mm por lado)']] },
    { k: 'tir', n: 'Tirador', tipo: 'sel', def: 'barra', ops: OPC_TIRADOR }, { k: 'tirMat', n: 'Material tirador', tipo: 'sel', def: 'metal_negro', ops: OPC_MAT_HERRAJE }],
  calc(I, V, ctx) {
    return enHuecos(I, ctx, [I.n, I.frente, I.hol], (h, n, tf, g) => {
      const piezas = [];
      n = Math.max(1, Math.round(n));
      const tcj = I.caja[0] || { mat: tf.mat, grosor: 16, canto: tf.canto, cantoTodos: tf.todos }, tc = tcj.grosor, fg = 8, gl = +V.guia, t = tf.grosor;
      const dentro = V.montaje === 'dentro', sup = dentro ? SUPLEMENTO : 0;
      const m = marcoFrente(h, V.montaje, g, t), zf = m.z0 + t, zcaja = V.montaje === 'exterior' ? h.z + h.d : m.z0;
      const alturas = repartir(m.y1 - m.y0 - (n - 1) * g, n, I.reparto);
      let L = zcaja - h.z - 10; if (L >= 250) L = Math.floor(L / 50) * 50;
      if (L < 120) ctx.error('El hueco tiene poco fondo para un cajón (' + fmt(h.d) + ' mm)');
      const bx0 = h.x + sup + gl, bx1 = h.x + h.w - sup - gl;
      if (dentro) for (const x of [h.x, h.x + h.w - sup]) piezas.push(pieza('Suplemento de guía', 'suplemento', x, h.y, zcaja - L, sup, h.h, L, tcj.mat, { canto: '0' }));
      if (bx1 - bx0 < 2 * tc + 40) ctx.error('El hueco es demasiado estrecho para el cajón');
      let y = m.y0;
      for (let k = 0; k < n; k++) {
        const fy0 = y, fy1 = y + alturas[k]; y = fy1 + g;
        const abre = { t: 'c', v: [0, 0, Math.round(L * .8)], g: 'c' + Math.round(h.x) + '_' + Math.round(fy0) }; if (dentro) abre.dentro = true; // g: para saber qué piezas son del mismo cajón
        const sy0 = Math.max(h.y, fy0), sy1 = Math.min(h.y + h.h, fy1), by = sy0 + 12;
        let hc = clamp(sy1 - sy0 - 40, 40, 250); if (by + fg + hc > sy1 - 6) hc = sy1 - 6 - by - fg;
        if (hc < 30) ctx.error('Un cajón queda demasiado bajo: aumenta el hueco o reduce la cantidad');
        const nm = n > 1 ? ' ' + (k + 1) : '', z0 = zcaja - L;
        const cv = clamp(+(I.curva && I.curva[0]) || 0, 0, (m.x1 - m.x0) / 4);
        piezas.push(pieza('Frente de cajón' + nm, 'frente', m.x0, fy0, m.z0, m.x1 - m.x0, fy1 - fy0, t, tf.mat, Object.assign({ canto: tf.canto, cantoTodos: tf.todos, abre }, cv ? { curva: cv } : {}, V.frenteAp === 'sin' ? { sinDelantera: true } : {})));
        piezas.push(pieza('Fondo de cajón' + nm, 'fondocajon', bx0, by, z0, bx1 - bx0, fg, L, tcj.mat, { canto: '0', abre }));
        piezas.push(pieza('Lateral de cajón' + nm, 'cajon', bx0, by + fg, z0, tc, hc, L, tcj.mat, { canto: tcj.canto, cantoTodos: tcj.todos, abre }));
        piezas.push(pieza('Lateral de cajón' + nm, 'cajon', bx1 - tc, by + fg, z0, tc, hc, L, tcj.mat, { canto: tcj.canto, cantoTodos: tcj.todos, abre }));
        if (V.frenteAp !== 'sin') piezas.push(pieza('Delantera de cajón' + nm, 'cajon', bx0 + tc, by + fg, zcaja - tc, bx1 - bx0 - 2 * tc, hc, tc, tcj.mat, { canto: tcj.canto, cantoTodos: tcj.todos, abre }));
        piezas.push(pieza('Trasera de cajón' + nm, 'cajon', bx0 + tc, by + fg, z0, bx1 - bx0 - 2 * tc, hc, tc, tcj.mat, { canto: tcj.canto, cantoTodos: tcj.todos, abre }));
        if (!dentro) piezas.push(...tirador(V.tir, V.tirMat, (m.x0 + m.x1) / 2, (fy0 + fy1) / 2, zf + cv, false, Math.min(160, m.x1 - m.x0 - 80), abre));
        abre.herr = [{ nombre: V.guia === '5' ? 'Guía oculta de cajón (par)' : 'Guía lateral de cajón (par)', n: 1, medidas: L + ' mm' }];
      }
      return { piezas, huecos: [] }; // el hueco queda ocupado por los cajones
    });
  },
});
comp('base', {
  n: 'Base', cat: 'mueble', ico: '⊥', desc: 'Pone el mueble sobre un zócalo o sobre patas: lo sube la altura indicada y añade las piezas de la base. Conéctale el mueble entero: la salida «Mueble» del último nodo de la cadena (o todas las piezas).',
  ent: [{ k: 'mueble', n: 'Mueble', t: 'piezas', multi: true, lista: true }, { k: 'tablero', n: 'Tablero zócalo', t: 'tablero' },
    { k: 'alto', n: 'Alto', t: 'num', def: 100 }, { k: 'retr', n: 'Retranqueo', t: 'num', def: 40 }, { k: 'grueso', n: 'Grueso pata', t: 'num', def: 40 }, { k: 'abre', n: 'Patas abiertas (°)', t: 'num', def: 0 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'tipo', n: 'Base', tipo: 'sel', def: 'zocalo', ops: [['zocalo', 'Zócalo'], ['patas', 'Patas cuadradas'], ['redondas', 'Patas redondas'], ['metal', 'Patas de metal finas'], ['regulables', 'Pies regulables y zócalo (cocina)']] },
    { k: 'matPata', n: 'Material patas', tipo: 'sel', def: 'tablero', ops: () => [['tablero', 'El del tablero']].concat(OPC_MAT_HERRAJE, MAT_TABLERO.filter(k => MATERIALES[k].tipo === 'madera').map(k => [k, MATERIALES[k].n])) }],
  calc(I, V, ctx) {
    const P = I.mueble, b = cajaDe(P, true), tb = I.tablero[0], A = I.alto[0], r = I.retr[0], s = I.grueso[0];
    if (!b) return { piezas: [] };
    if (!(A > 0)) return { piezas: P };
    const out = P.map(p => moverPieza(p, 0, A, 0)), t = tb.grosor;
    if (V.tipo === 'zocalo') {
      const zf = b.z1 - r;
      if (zf - b.z0 < 3 * t) ctx.error('El retranqueo es demasiado grande');
      out.push(pieza('Zócalo frontal', 'zocalo', b.x0, 0, zf - t, b.x1 - b.x0, A, t, tb.mat, { canto: tb.canto, cantoTodos: tb.todos }));
      out.push(pieza('Zócalo trasero', 'zocalo', b.x0, 0, b.z0, b.x1 - b.x0, A, t, tb.mat, { canto: '0' }));
      out.push(pieza('Zócalo lateral', 'zocalo', b.x0, 0, b.z0 + t, t, A, zf - b.z0 - 2 * t, tb.mat, { canto: '0' }));
      out.push(pieza('Zócalo lateral', 'zocalo', b.x1 - t, 0, b.z0 + t, t, A, zf - b.z0 - 2 * t, tb.mat, { canto: '0' }));
    } else if (V.tipo === 'regulables') {
      // pies de plástico regulables (Ø 40) y un zócalo delante, con clips, retranqueado
      const zf = b.z1 - r, d = 40, xs = [b.x0 + 30, b.x1 - 30 - d];
      for (let k = 1, nm = Math.floor((b.x1 - b.x0) / 650); k < nm; k++) xs.splice(k, 0, b.x0 + k * (b.x1 - b.x0) / nm - d / 2);
      if (zf - t - 30 - d < b.z0 + 40) ctx.error('El retranqueo es demasiado grande');
      for (const x of xs) for (const z of [b.z0 + 40, zf - t - 30 - d]) out.push(pieza('Pie regulable', 'pata', x, 0, z, d, A, d, 'plastico_negro', { forma: 'cil', eje: 'y' }));
      out.push(pieza('Zócalo frontal', 'zocalo', b.x0, 0, zf - t, b.x1 - b.x0, A, t, tb.mat, { canto: tb.canto, cantoTodos: tb.todos, herr: [{ nombre: 'Clip de zócalo', n: xs.length, medidas: '' }] }));
    } else {
      const g = V.tipo === 'metal' ? Math.min(s, 22) : s, mat = V.matPata === 'tablero' ? tb.mat : V.matPata;
      const xs = [b.x0 + r, b.x1 - r - g]; if (b.x1 - b.x0 > 1400) xs.splice(1, 0, (b.x0 + b.x1) / 2 - g / 2);
      if (xs[1] <= xs[0]) ctx.error('El retranqueo es demasiado grande para el ancho del mueble');
      const ab = clamp(I.abre[0] || 0, 0, 15) * Math.PI / 180, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      for (const x of xs) for (const z of [b.z0 + r, b.z1 - r - g])
        out.push(abrirPata(pieza('Pata', 'pata', x, 0, z, g, A, g, V.tipo === 'metal' && V.matPata === 'tablero' ? 'metal_negro' : mat, V.tipo === 'patas' ? {} : { forma: 'cil', eje: 'y' }), ab, cx, cz));
    }
    return { piezas: out };
  },
});
comp('encimera', {
  n: 'Encimera', cat: 'mueble', ico: '▔', desc: 'Pone un tablero encima del mueble, con vuelo delante, a los lados y detrás.',
  ent: [{ k: 'mueble', n: 'Mueble', t: 'piezas', multi: true, lista: true }, { k: 'tablero', n: 'Tablero', t: 'tablero' },
    { k: 'vf', n: 'Vuelo delante', t: 'num', def: 20 }, { k: 'vl', n: 'Vuelo lados', t: 'num', def: 0 }, { k: 'vt', n: 'Vuelo detrás', t: 'num', def: 0 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  calc(I) {
    const P = I.mueble, b = cajaDe(P, true), tb = I.tablero[0];
    if (!b) return { piezas: [] };
    const vf = I.vf[0], vl = I.vl[0], vt = I.vt[0];
    return { piezas: P.concat([pieza('Encimera', 'encimera', b.x0 - vl, b.y1, b.z0 - vt, b.x1 - b.x0 + 2 * vl, tb.grosor, b.z1 - b.z0 + vf + vt, tb.mat, { canto: tb.canto, cantoTodos: tb.todos })]) };
  },
});

/* =============== TRANSFORMAR =============== */
comp('mover', {
  n: 'Mover', cat: 'transf', ico: '✥', desc: 'Desplaza las piezas. Con una lista de valores (por ejemplo una Serie en X) hace una copia en cada posición.',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }, { k: 'x', n: 'X', t: 'num', def: 0 }, { k: 'y', n: 'Y', t: 'num', def: 0 }, { k: 'z', n: 'Z', t: 'num', def: 0 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  calc: I => ({ piezas: cadaUno([I.x, I.y, I.z], (x, y, z) => I.piezas.map(p => moverPieza(p, x, y, z))).flat() }),
});
comp('repetir', {
  n: 'Repetir', cat: 'transf', ico: '⧉', desc: 'Copia las piezas en fila: cantidad de copias y distancia entre ellas (de inicio a inicio). Si la distancia es 0, se ponen juntas.',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }, { k: 'n', n: 'Copias', t: 'num', def: 3 }, { k: 'dist', n: 'Distancia', t: 'num', def: 0 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'dir', n: 'Dirección', tipo: 'sel', def: 'x', ops: [['x', 'A lo ancho (X)'], ['y', 'Hacia arriba (Y)'], ['z', 'Hacia delante (Z)']] }],
  calc(I, V) {
    const b = cajaDe(I.piezas); if (!b) return { piezas: [] };
    const n = clamp(Math.round(I.n[0]), 1, 100), tam = { x: b.x1 - b.x0, y: b.y1 - b.y0, z: b.z1 - b.z0 }[V.dir], d = I.dist[0] || tam, out = [];
    for (let k = 0; k < n; k++) for (const p of I.piezas) out.push(moverPieza(p, V.dir === 'x' ? k * d : 0, V.dir === 'y' ? k * d : 0, V.dir === 'z' ? k * d : 0));
    return { piezas: out };
  },
});
comp('girar', {
  n: 'Girar', cat: 'transf', ico: '⟳', desc: 'Gira las piezas en planta (alrededor del eje vertical), 90°, 180° o 270°, sin moverlas de su sitio (la esquina de atrás a la izquierda queda donde estaba).',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'ang', n: 'Giro', tipo: 'sel', def: '90', ops: [['90', '90°'], ['180', '180°'], ['270', '270°']] }],
  calc(I, V) {
    const b = cajaDe(I.piezas); if (!b) return { piezas: [] };
    let P = I.piezas; for (let k = 0; k < +V.ang / 90; k++) P = P.map(girarPieza90);
    const b2 = cajaDe(P); return { piezas: P.map(p => moverPieza(p, b.x0 - b2.x0, 0, b.z0 - b2.z0)) };
  },
});
comp('unir', {
  n: 'Unir', cat: 'transf', ico: '⊕', desc: 'Junta varias listas de piezas en una sola (para pasarlas a la Base, a la Encimera o a la Salida).',
  ent: ['A', 'B', 'C', 'D'].map(k => ({ k: k.toLowerCase(), n: k, t: 'piezas', multi: true, lista: true, opc: true })),
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  calc: I => ({ piezas: [].concat(I.a, I.b, I.c, I.d) }),
});

/* =============== LISTAS =============== */
comp('elemento', {
  n: 'Elemento', cat: 'lista', ico: '[i]', desc: 'Saca un elemento de una lista por su número de orden (el primero es el 0; −1 es el último). Por ejemplo, uno de los huecos que dejan las baldas.',
  ent: [{ k: 'lista', n: 'Lista', t: 'cualq', lista: true, multi: true }, { k: 'i', n: 'Índice', t: 'num', def: 0 }],
  sal: [{ k: 'e', n: 'Elemento', t: 'cualq' }],
  calc(I, V, ctx) {
    const L = I.lista; if (!L.length) return { e: [] };
    return { e: I.i.map(i => { i = Math.round(i); if (i < 0) i += L.length; if (i < 0 || i >= L.length) { ctx.aviso('El índice ' + i + ' no existe (la lista tiene ' + L.length + ')'); return null; } return L[i]; }).filter(x => x != null) };
  },
});
comp('longitud', {
  n: 'Longitud', cat: 'lista', ico: '#[]', desc: 'Cuántos elementos tiene una lista.',
  ent: [{ k: 'lista', n: 'Lista', t: 'cualq', lista: true, multi: true }],
  sal: [{ k: 'n', n: 'Cantidad', t: 'num' }],
  calc: I => ({ n: [I.lista.length] }),
});
comp('medidas', {
  n: 'Medidas', cat: 'lista', ico: '⤡', desc: 'Medidas totales de un grupo de piezas: ancho, alto y fondo (la caja que las envuelve).',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }],
  sal: [{ k: 'ancho', n: 'Ancho', t: 'num' }, { k: 'alto', n: 'Alto', t: 'num' }, { k: 'fondo', n: 'Fondo', t: 'num' }],
  calc(I) { const b = cajaDe(I.piezas); if (!b) return { ancho: [], alto: [], fondo: [] }; return { ancho: [b.x1 - b.x0], alto: [b.y1 - b.y0], fondo: [b.z1 - b.z0] }; },
});
comp('panel', {
  n: 'Panel', cat: 'lista', ico: '▤', desc: 'Muestra lo que le llega por el cable: números, huecos, tableros o piezas.',
  ent: [{ k: 'datos', n: 'Datos', t: 'cualq', lista: true, multi: true }],
  calc: () => ({}),
});

/* =============== SALIDA =============== */
comp('salida', {
  n: 'Mueble', cat: 'salida', ico: '◆', desc: 'El mueble terminado: lo que se ve en 3D, en el plano y en el despiece, y lo que se exporta. Si no hay ninguno, se muestran las piezas que no van a ningún sitio.',
  ent: [{ k: 'piezas', n: 'Piezas', t: 'piezas', multi: true, lista: true }],
  calc: () => ({}),
});
comp('nota', {
  n: 'Nota', cat: 'salida', ico: '✎', desc: 'Un comentario en el lienzo, para explicar el diseño.',
  aj: [{ k: 'texto', tipo: 'area', def: 'Escribe aquí una nota' }],
  calc: () => ({}),
});

/* ---------- resumen de un dato (para el panel y las etiquetas) ---------- */
function resumenDato(x) {
  if (x == null) return '—';
  if (typeof x === 'number') return fmt(x);
  if (x._t === 'tablero') return infoMat(x.mat).n + ' · ' + fmt(x.grosor) + ' mm';
  if (x._t === 'mueble') return 'Mueble: ' + x.piezas.length + ' piezas, ' + x.huecos.length + ' hueco' + (x.huecos.length === 1 ? '' : 's') + ' libre' + (x.huecos.length === 1 ? '' : 's');
  if (x._t === 'hueco') return 'Hueco ' + fmt(x.w) + ' × ' + fmt(x.h) + ' × ' + fmt(x.d);
  if (x._t === 'pieza') return x.nombre + ' ' + medidasPieza(x).txt;
  return String(x);
}
// largo × ancho × grueso de una pieza (el grueso es la medida menor; las piezas verticales llevan el largo en vertical)
function medidasPieza(p) {
  if (p.forma === 'cil') { const L = p.eje === 'x' ? p.w : p.eje === 'y' ? p.h : p.d, D = p.eje === 'x' ? p.h : p.w; return { largo: L, ancho: D, grueso: D, txt: 'Ø' + fmt(D) + ' × ' + fmt(L) }; }
  const v = [p.w, p.h, p.d].sort((a, b) => b - a), sl = p.mec ? salientesLargo(p) : null; if (sl) v[0] += sl.menos + sl.mas; // con las espigas o colas
  return { largo: v[0], ancho: v[1], grueso: v[2], txt: fmt(v[0]) + ' × ' + fmt(v[1]) + ' × ' + fmt(v[2]) };
}

/* ===== 02b_fabricacion.js ===== */
/* ===================== FABRICACIÓN: cantos, medidas de corte, uniones y taladros ===================== */
const EJES = ['x', 'y', 'z'];
const tam3 = p => [p.w, p.h, p.d], min3 = p => [p.x, p.y, p.z], max3 = p => [p.x + p.w, p.y + p.h, p.z + p.d];
// ejes de la pieza: grueso (el menor), largo (el mayor) y ancho
function ejesPieza(p) {
  const t = tam3(p), orden = [0, 1, 2].sort((a, b) => t[a] - t[b]);
  return { g: orden[0], a: orden[1], l: orden[2] };
}
// cantos chapados: lista de caras de canto (eje y lado) y cuántos van en los lados largos (L) y en los cortos (A)
function cantosPieza(p) {
  const t = parseFloat(p.canto) || 0, r = { t, caras: [], L: 0, A: 0 };
  if (!t || p.forma === 'cil' || ['tirador', 'pata', 'trasera', 'zocalo', 'fondocajon', 'perfil', 'barra', 'cristal', 'suplemento'].includes(p.rol)) return r;
  const E = ejesPieza(p), en = [E.l, E.a];
  let caras = [];
  if (p.cantoTodos || p.rol === 'puerta' || p.rol === 'frente') caras = en.flatMap(k => [[k, -1], [k, 1]]);
  else if (p.rol === 'encimera') caras = [[2, 1], [0, -1], [0, 1]];
  else if (p.rol === 'cajon') caras = [[1, 1]];
  else caras = [[2, 1]];
  caras = caras.filter(([k]) => en.includes(k));
  r.caras = caras;
  for (const [k] of caras) { if (k === E.l) r.A++; else r.L++; } // la cara perpendicular al largo es un canto corto
  return r;
}
// medidas de corte: el canto se descuenta (si es de 1 mm o más) de la medida que lo lleva en sus extremos
function medidasCorte(p) {
  const M = medidasPieza(p), c = cantosPieza(p), d = c.t >= 1 ? c.t : 0;
  return { largo: M.largo - c.A * d, ancho: M.ancho - c.L * d, grueso: M.grueso, cantos: c };
}
const txtCantos = c => c.t ? (c.L || c.A ? `L${c.L} A${c.A} · ${String(c.t).replace('.', ',')}` : '—') : '—';

/* ---------- uniones: busca las piezas que se tocan canto con cara y les pone taladros ---------- */
const TALADRO = {
  espiga: { n: 'Espiga Ø8 × 35', d: 8 }, minifix: { n: 'Minifix Ø15', d: 15 }, perno: { n: 'Perno de minifix', d: 5 }, pasoperno: { n: 'Paso del perno Ø8', d: 8 }, tornillo: { n: 'Tornillo Ø4', d: 4 }, piloto: { n: 'Taladro guía Ø3', d: 3 },
  cazoleta: { n: 'Cazoleta de bisagra Ø35', d: 35 }, placa: { n: 'Placa de bisagra', d: 5 }, soporte: { n: 'Soporte de balda Ø5', d: 5 }, tarugo: { n: 'Tarugo Ø10 × 40', d: 10 },
};
const unibles = p => p.forma !== 'cil' && !p.movil && !(p.inc && p.inc.length) && !['tirador', 'pata', 'trasera', 'puerta', 'frente', 'fondocajon', 'marco', 'cristal', 'corredera', 'perfil', 'barra', 'suplemento'].includes(p.rol);
// dos piezas ya unidas con un ensamble: una saliente de una cae dentro de la otra
const ensambladas = (A, B) => [[A, B], [B, A]].some(([p, q]) => (p.mec || []).some(m => m.t === 'saliente' && [0, 1, 2].every(i => Math.min(m.b[i], max3(q)[i]) - Math.max(m.a[i], min3(q)[i]) > .1)));
function uniones(piezas, V, sep, borde, ctx) {
  const P = piezas.map(p => Object.assign({}, p, { taladros: (p.taladros || []).slice() })), E = 0.05;
  const bb = cajaDe(P), centro = bb ? [(bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2, (bb.z0 + bb.z1) / 2] : [0, 0, 0];
  const pon = (p, c, n, tipo, d, prof, extra) => p.taladros.push(Object.assign({ c, n, tipo, d, prof }, extra || {}));
  let nUniones = 0;
  for (const A of P) {
    if (!unibles(A)) continue;
    const eA = ejesPieza(A), a0 = min3(A), a1 = max3(A);
    for (const B of P) {
      if (A === B || !unibles(B)) continue;
      const eB = ejesPieza(B), b0 = min3(B), b1 = max3(B);
      if (ensambladas(A, B)) continue; // ya van con espiga o colas (nodo Ensambles)
      for (let k = 0; k < 3; k++) {
        if (eB.g !== k || eA.g === k) continue; // el canto de A apoya en la cara de B
        let lado = 0;
        if (Math.abs(a1[k] - b0[k]) < E) lado = 1; else if (Math.abs(a0[k] - b1[k]) < E) lado = -1; else continue;
        const otros = [0, 1, 2].filter(i => i !== k), ov = otros.map(i => [Math.max(a0[i], b0[i]), Math.min(a1[i], b1[i])]);
        if (ov.some(([u, v]) => v - u < 2)) continue;
        const iG = otros.indexOf(eA.g); if (iG < 0) continue;
        const iL = 1 - iG, ejeL = otros[iL], [l0, l1] = ov[iL], L = l1 - l0, cG = (ov[iG][0] + ov[iG][1]) / 2;
        if (L < 30) continue;
        const pos = L < 2 * borde + 20 ? [(l0 + l1) / 2] : (() => { const n = Math.max(2, Math.ceil((L - 2 * borde) / sep) + 1), r = []; for (let m = 0; m < n; m++) r.push(l0 + borde + m * (L - 2 * borde) / (n - 1)); return r; })();
        nUniones++;
        const cPlano = lado > 0 ? a1[k] : a0[k], gB = tam3(B)[k], gA = tam3(A)[eA.g];
        pos.forEach((t, m) => {
          const punto = [0, 0, 0]; punto[k] = cPlano; punto[otros[iG]] = cG; punto[ejeL] = t;
          const nA = [0, 0, 0]; nA[k] = -lado; const nB = [0, 0, 0]; nB[k] = lado; // hacia dentro de cada pieza
          const tipo = V.union === 'minifix' && (m === 0 || m === pos.length - 1) ? 'minifix' : V.union === 'tornillos' ? 'tornillo' : 'espiga';
          if (tipo === 'espiga') { pon(B, punto, nB, 'espiga', 8, Math.min(12, gB - 5)); pon(A, punto, nA, 'espiga', 8, 25); }
          else if (tipo === 'tornillo') { pon(B, punto.map((v, i) => i === k ? (lado > 0 ? b1[k] : b0[k]) : v), nB.map(v => -v), 'tornillo', 4, gB, { pasante: true }); pon(A, punto, nA, 'piloto', 3, 30); }
          else {
            // minifix: cazoleta Ø15 en la cara interior de A a 34 mm del canto, taladro Ø8 por el canto y perno Ø5 en B
            const cara = centro[eA.g] > (a0[eA.g] + a1[eA.g]) / 2 ? 1 : -1, pc = punto.slice(); pc[eA.g] = cara > 0 ? a1[eA.g] : a0[eA.g]; pc[k] = cPlano - lado * 34;
            const nc = [0, 0, 0]; nc[eA.g] = -cara;
            pon(A, pc, nc, 'minifix', 15, Math.min(13, gA - 4)); pon(A, punto, nA, 'pasoperno', 8, 34); pon(B, punto, nB, 'perno', 5, Math.min(11, gB - 5));
          }
        });
      }
    }
  }
  // bisagras: cazoletas en las puertas y placas en el costado
  let nBis = 0;
  if (V.bisagras === 'si') for (const D of P.filter(p => p.rol === 'puerta' && p.abre && p.abre.t === 'g')) {
    const ax = p => p.abre.a[1] ? 1 : 0, eje = ax(D); // 1: vertical (bisagras a un lado), 0: abatible (arriba o abajo)
    const largo = eje === 1 ? D.h : D.w, ini = eje === 1 ? D.y : D.x, n = largo > 1600 ? 4 : largo > 1100 ? 3 : 2, pos = [];
    for (let m = 0; m < n; m++) pos.push(ini + 100 + m * (largo - 200) / (n - 1));
    const lado = eje === 1 ? (Math.abs(D.abre.p[0] - D.x) < 1 ? -1 : 1) : (Math.abs(D.abre.p[1] - D.y) < 1 ? -1 : 1); // lado de las bisagras
    const ejeT = eje === 1 ? 0 : 1, borde = lado < 0 ? min3(D)[ejeT] : max3(D)[ejeT];
    for (const t of pos) {
      const c = [0, 0, D.z]; c[ejeT] = borde - lado * 22.5; c[eje] = t;
      pon(D, c, [0, 0, 1], 'cazoleta', 35, 12.5); nBis++;
      if (eje !== 1) continue;
      // placa en el costado: la pieza vertical junto a la bisagra, a 37 mm del frente, dos tornillos Ø5 a 32 mm
      const B = P.find(b => ['lateral', 'division'].includes(b.rol) && ejesPieza(b).g === 0 && t > b.y && t < b.y + b.h && Math.abs(b.z + b.d - D.z) < 25 && (lado < 0 ? Math.abs(b.x - D.x) < 30 || (D.x >= b.x - 2 && D.x <= b.x + b.w + 2) : Math.abs(b.x + b.w - (D.x + D.w)) < 30 || (D.x + D.w >= b.x - 2 && D.x + D.w <= b.x + b.w + 2)));
      if (!B) continue;
      const xc = lado < 0 ? B.x + B.w : B.x, nB = [lado < 0 ? -1 : 1, 0, 0];
      for (const dy of [-16, 16]) pon(B, [xc, t + dy, B.z + B.d - 37], nB, 'placa', 5, 12);
    }
  }
  // baldas móviles: cuatro soportes Ø5 en los costados
  let nSop = 0;
  if (V.sop === 'si') for (const S of P.filter(p => p.movil)) {
    for (const lado of [-1, 1]) {
      const x = lado < 0 ? S.x - 1 : S.x + S.w + 1, B = P.find(b => ejesPieza(b).g === 0 && b.rol !== 'puerta' && (lado < 0 ? Math.abs(b.x + b.w - x) < 3 : Math.abs(b.x - x) < 3) && S.y > b.y && S.y < b.y + b.h && S.z >= b.z - 1 && S.z + S.d <= b.z + b.d + 1);
      if (!B) continue;
      for (const z of [S.z + 37, S.z + S.d - 37]) { pon(B, [lado < 0 ? B.x + B.w : B.x, S.y - 8, z], [lado < 0 ? -1 : 1, 0, 0], 'soporte', 5, 10); nSop++; }
    }
  }
  if (!nUniones && !nBis && !nSop) ctx.aviso('No hay piezas que se toquen canto con cara');
  return P;
}
comp('uniones', {
  n: 'Uniones', cat: 'mueble', ico: '⦿', desc: 'Busca las piezas que se tocan (el canto de una contra la cara de otra) y les pone taladros: espigas, minifix o tornillos. También cazoletas de bisagra en las puertas y soportes para las baldas móviles. Ponlo al final, antes del nodo Mueble.',
  ent: [{ k: 'mueble', n: 'Mueble', t: 'piezas', multi: true, lista: true }, { k: 'sep', n: 'Separación máx.', t: 'num', def: 250 }, { k: 'borde', n: 'Distancia al borde', t: 'num', def: 50 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'union', n: 'Unión', tipo: 'sel', def: 'espigas', ops: [['espigas', 'Espigas Ø8'], ['minifix', 'Minifix en los extremos y espigas'], ['tornillos', 'Tornillos Ø4 pasantes']] },
    { k: 'bisagras', n: 'Bisagras', tipo: 'sel', def: 'si', ops: [['si', 'Cazoletas Ø35 y placas'], ['no', 'No']] },
    { k: 'sop', n: 'Baldas móviles', tipo: 'sel', def: 'si', ops: [['si', 'Taladros de soporte Ø5'], ['no', 'No']] }],
  calc(I, V, ctx) {
    const sep = Math.max(60, I.sep[0]), borde = Math.max(15, I.borde[0]);
    return { piezas: uniones(I.mueble, V, sep, borde, ctx) };
  },
});
// herrajes que salen de los taladros (para el despiece)
function herrajesDeTaladros(piezas) {
  const c = {};
  for (const p of piezas) for (const t of p.taladros || []) c[t.tipo] = (c[t.tipo] || 0) + 1;
  const r = [];
  if (c.espiga) r.push({ nombre: 'Espiga Ø8 × 35', n: Math.round(c.espiga / 2), medidas: 'Ø8 × 35', mat: 'Haya' });
  if (c.minifix) r.push({ nombre: 'Minifix (excéntrica + perno)', n: c.minifix, medidas: 'Ø15', mat: 'Zamak' });
  if (c.tornillo) r.push({ nombre: 'Tornillo de tablero', n: c.tornillo, medidas: '4 × 40', mat: 'Acero' });
  if (c.cazoleta) r.push({ nombre: 'Bisagra de cazoleta', n: c.cazoleta, medidas: 'Ø35', mat: 'Acero' });
  if (c.tarugo) r.push({ nombre: 'Tarugo Ø10 × 40', n: Math.round(c.tarugo / 2), medidas: 'Ø10 × 40', mat: 'Haya' });
  if (c.soporte) r.push({ nombre: 'Soporte de balda', n: c.soporte, medidas: 'Ø5', mat: 'Acero' });
  return r;
}
// La pieza plana para cortar: rectángulo de corte (largo × ancho) y los taladros en sus coordenadas (u a lo largo, v a lo ancho; origen en la esquina).
// Taladros: cara 'A' (entran por la cara de arriba del grueso), 'B' (por la de abajo) o 'canto' (con la dirección hacia dentro du, dv).
function piezaPlana(p, final) { // final: medidas terminadas (sin descontar el canto)
  const E = ejesPieza(p), C = final ? Object.assign(medidasPieza(p), { cantos: cantosPieza(p) }) : medidasCorte(p), mn = min3(p), t = !final && C.cantos.t >= 1 ? C.cantos.t : 0;
  const tiene = (k, s) => C.cantos.caras.some(([kk, ss]) => kk === k && ss === s);
  const du0 = (tiene(E.l, -1) ? t : 0) - salientesLargo(p).menos, dv0 = tiene(E.a, -1) ? t : 0;
  const tal = (p.taladros || []).map(h => {
    const u = h.c[E.l] - mn[E.l] - du0, v = h.c[E.a] - mn[E.a] - dv0;
    if (h.n[E.g]) return { u, v, d: h.d, prof: h.prof, tipo: h.tipo, pasante: h.pasante, cara: h.n[E.g] < 0 ? 'A' : 'B' };
    return { u, v, d: h.d, prof: h.prof, tipo: h.tipo, cara: 'canto', du: h.n[E.l] || 0, dv: h.n[E.a] || 0 };
  });
  // la cara con más taladros, arriba (es la que se mecaniza): si hace falta, se da la vuelta a la pieza (gira sobre su largo)
  const nA = tal.filter(h => h.cara === 'A').length, nB = tal.filter(h => h.cara === 'B').length, volteada = nB > nA;
  if (volteada) tal.forEach(h => { h.v = C.ancho - h.v; if (h.cara === 'A') h.cara = 'B'; else if (h.cara === 'B') h.cara = 'A'; else h.dv = -h.dv; });
  const pf = perfilPieza(p), forma = pf ? perfilPlano(pf, du0, dv0, C.ancho, volteada) : null;
  // ensambles: espigas y colas (lo que sobresale) y cajas de las piezas macizas, en u, v
  const ens = (p.mec || []).filter(m => m.t === 'saliente' || (m.t === 'caja' && p.macizo)).map(m => {
    const u0 = m.a[E.l] - mn[E.l] - du0, u1 = m.b[E.l] - mn[E.l] - du0; let v0 = m.a[E.a] - mn[E.a] - dv0, v1 = m.b[E.a] - mn[E.a] - dv0;
    if (volteada) [v0, v1] = [C.ancho - v1, C.ancho - v0];
    return { tipo: m.t === 'saliente' ? 'espiga' : 'caja', u0: clamp(u0, 0, C.largo), u1: clamp(u1, 0, C.largo), v0: clamp(v0, 0, C.ancho), v1: clamp(v1, 0, C.ancho), g: m.b[E.g] - m.a[E.g], l: m.b[E.l] - m.a[E.l] };
  });
  const sl = salientesLargo(p);
  return { largo: C.largo, ancho: C.ancho, grueso: C.grueso, taladros: tal, cantos: C.cantos, volteada, forma, ens, hombros: sl.menos || sl.mas ? [sl.menos, C.largo - sl.mas] : null };
}
const nCapa = v => String(redondo(v, 1)); // con punto decimal: los nombres de capa no admiten comas en algunos CAM
const capaTaladro = h => h.cara === 'canto' ? `CANTO_D${nCapa(h.d)}_P${nCapa(h.prof)}` : h.pasante ? `TALADRO_D${nCapa(h.d)}_PASANTE` : `TALADRO_D${nCapa(h.d)}_P${nCapa(h.prof)}${h.cara === 'B' ? '_CARA_B' : ''}`;

/* ===== 02c_bastidor.js ===== */
/* ===================== MUEBLES DE BASTIDOR: MESA Y SILLA (patas, faldones, travesaños) ===================== */
const GRADO = Math.PI / 180;
// patas abiertas hacia fuera: cada pata gira sobre el centro de su cara de arriba, en X y en Z, alejándose del centro
function abrirPata(p, ang, cx, cz) {
  if (!ang) return p;
  const sx = Math.sign(p.x + p.w / 2 - cx) || 1, sz = Math.sign(p.z + p.d / 2 - cz) || 1, top = [p.x + p.w / 2, p.y + p.h, p.z + p.d / 2];
  const h = p.h, alto = h / (Math.cos(ang) * Math.cos(ang)); // más larga, para que siga llegando al suelo
  const q = Object.assign({}, p, { y: p.y + h - alto, h: alto });
  q.inc = [{ eje: 'z', ang: sx * ang, piv: top }, { eje: 'x', ang: -sz * ang, piv: top }];
  const baja = Math.min(...esquinasPieza(q).map(v => v[1])) - p.y; // la arista de abajo no debe pasar del suelo
  if (baja < 0) { q.y -= baja; q.h += baja; }
  return q;
}
comp('mesa', {
  n: 'Mesa', cat: 'mueble', ico: '⊓', desc: 'Mesa de bastidor: tapa, cuatro patas de madera maciza y cuatro faldones (cintura) entre las patas. Las patas se pueden abrir hacia fuera.',
  ent: [{ k: 'largo', n: 'Largo', t: 'num', def: 1600 }, { k: 'ancho', n: 'Ancho', t: 'num', def: 900 }, { k: 'alto', n: 'Alto', t: 'num', def: 750 },
    { k: 'tapa', n: 'Tablero tapa', t: 'tablero' }, { k: 'madera', n: 'Madera patas', t: 'tablero', opc: true },
    { k: 'pata', n: 'Sección pata', t: 'num', def: 60 }, { k: 'faldon', n: 'Alto faldón', t: 'num', def: 90 }, { k: 'vuelo', n: 'Vuelo tapa', t: 'num', def: 50 }, { k: 'abre', n: 'Patas abiertas (°)', t: 'num', def: 0 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  calc(I, V, ctx) {
    const P = [];
    cadaUno([I.largo, I.ancho, I.alto, I.tapa, I.pata, I.faldon, I.vuelo, I.abre], (L, A, H, tb, s, hf, v, ab) => {
      const mz = I.madera[0] || { mat: tb.mat, grosor: 22, canto: '0' }, gf = mz.grosor, t = tb.grosor, hp = H - t;
      if (L - 2 * v < 2 * s + 100 || A - 2 * v < 2 * s + 100) ctx.error('La mesa es muy pequeña para esas patas y ese vuelo');
      if (hf > hp - 150) ctx.error('El faldón es demasiado alto para la altura de la mesa');
      if (ab < 0 || ab > 15) ctx.aviso('Las patas abiertas, entre 0 y 15°');
      const x0 = v, x1 = L - v, z0 = v, z1 = A - v, cx = L / 2, cz = A / 2, r = 10; // los faldones, 10 mm metidos respecto a la cara de la pata
      P.push(pieza('Tapa', 'encimera', 0, hp, 0, L, t, A, tb.mat, { canto: tb.canto, cantoTodos: true }));
      for (const [x, z] of [[x0, z0], [x1 - s, z0], [x0, z1 - s], [x1 - s, z1 - s]]) P.push(abrirPata(pieza('Pata', 'pata', x, 0, z, s, hp, s, mz.mat, { macizo: true }), clamp(ab, 0, 15) * GRADO, cx, cz));
      const yf = hp - hf;
      P.push(pieza('Faldón largo', 'faldon', x0 + s, yf, z0 + r, L - 2 * v - 2 * s, hf, gf, mz.mat, { canto: '0' }), pieza('Faldón largo', 'faldon', x0 + s, yf, z1 - r - gf, L - 2 * v - 2 * s, hf, gf, mz.mat, { canto: '0' }));
      P.push(pieza('Faldón corto', 'faldon', x0 + r, yf, z0 + s, gf, hf, A - 2 * v - 2 * s, mz.mat, { canto: '0' }), pieza('Faldón corto', 'faldon', x1 - r - gf, yf, z0 + s, gf, hf, A - 2 * v - 2 * s, mz.mat, { canto: '0' }));
    });
    return { piezas: P, mueble: [{ _t: 'mueble', piezas: (I._previas || []).concat(P), huecos: [] }] };
  },
});
comp('silla', {
  n: 'Silla', cat: 'mueble', ico: '⑁', desc: 'Silla de bastidor: patas delanteras, patas traseras que suben hasta el respaldo (inclinadas hacia atrás), faldones, asiento, dos travesaños laterales y dos listones de respaldo.',
  ent: [{ k: 'ancho', n: 'Ancho', t: 'num', def: 440 }, { k: 'fondo', n: 'Fondo', t: 'num', def: 430 }, { k: 'asiento', n: 'Alto asiento', t: 'num', def: 450 }, { k: 'alto', n: 'Alto total', t: 'num', def: 860 },
    { k: 'tab', n: 'Tablero asiento', t: 'tablero' }, { k: 'madera', n: 'Madera', t: 'tablero', opc: true }, { k: 'pata', n: 'Sección pata', t: 'num', def: 36 }, { k: 'inc', n: 'Respaldo (°)', t: 'num', def: 8 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  calc(I, V, ctx) {
    const P = [];
    cadaUno([I.ancho, I.fondo, I.asiento, I.alto, I.tab, I.pata, I.inc], (W, D, HA, H, tb, s, inc) => {
      const mz = I.madera[0] || { mat: tb.mat, grosor: 20, canto: '0' }, g = mz.grosor, t = tb.grosor, ys = HA - t, hf = 70, r = 6;
      if (H < HA + 150) ctx.error('El alto total tiene que ser bastante mayor que el del asiento');
      if (W < 2 * s + 120 || D < 2 * s + 120) ctx.error('La silla es muy pequeña para esas patas');
      const ang = clamp(inc, 0, 20) * GRADO, piv = [0, 0, s / 2]; // el respaldo gira hacia atrás sobre la línea de apoyo de las patas traseras
      const atras = (p) => Object.assign(p, { inc: ang ? [{ eje: 'x', ang: -ang, piv }] : undefined });
      // patas
      P.push(pieza('Pata delantera', 'pata', 0, 0, D - s, s, ys, s, mz.mat, { macizo: true }), pieza('Pata delantera', 'pata', W - s, 0, D - s, s, ys, s, mz.mat, { macizo: true }));
      const ht = H / Math.cos(ang); // la trasera es más larga porque va inclinada
      P.push(atras(pieza('Pata trasera', 'pata', 0, 0, 0, s, ht, s, mz.mat, { macizo: true })), atras(pieza('Pata trasera', 'pata', W - s, 0, 0, s, ht, s, mz.mat, { macizo: true })));
      // faldones bajo el asiento (el trasero va con las patas traseras) y travesaños laterales
      P.push(pieza('Faldón delantero', 'faldon', s, ys - hf, D - s + r, W - 2 * s, hf, g, mz.mat, { canto: '0' }), atras(pieza('Faldón trasero', 'faldon', s, ys - hf, r, W - 2 * s, hf, g, mz.mat, { canto: '0' })));
      P.push(pieza('Faldón lateral', 'faldon', r, ys - hf, s, g, hf, D - 2 * s, mz.mat, { canto: '0' }), pieza('Faldón lateral', 'faldon', W - r - g, ys - hf, s, g, hf, D - 2 * s, mz.mat, { canto: '0' }));
      P.push(pieza('Travesaño', 'faldon', (s - g) / 2, 140, s, g, 40, D - 2 * s, mz.mat, { canto: '0' }), pieza('Travesaño', 'faldon', W - (s + g) / 2, 140, s, g, 40, D - 2 * s, mz.mat, { canto: '0' }));
      // asiento y respaldo
      P.push(pieza('Asiento', 'encimera', 0, ys, s / 2, W, t, D - s / 2, tb.mat, { canto: tb.canto, cantoTodos: true }));
      const yr = HA + (H - HA) * .45;
      for (const [y, h] of [[H - 90, 80], [yr, 60]]) P.push(atras(pieza('Listón de respaldo', 'faldon', s, y, r, W - 2 * s, h, g, mz.mat, { canto: '0' })));
    });
    return { piezas: P, mueble: [{ _t: 'mueble', piezas: (I._previas || []).concat(P), huecos: [] }] };
  },
});

/* ===== 02d_armario.js ===== */
/* ===================== ARMARIOS Y COCINA: vitrinas, barra de colgar, puertas correderas ===================== */
// ancho del marco de una vitrina (montantes y travesaños)
const marcoVitrina = (w, h) => Math.round(Math.min(60, w / 4, h / 4));
// las piezas de una hoja de puerta: tablero, vitrina (marco de cuatro piezas con cristal de 4 mm) o cristal templado de 6 mm
function hojaPuerta(tipo, nom, x, y, z, w, h, t, tb, abre) {
  const can = { canto: tb.canto, cantoTodos: tb.todos, abre };
  if (tipo === 'cristal') return [pieza(nom + ' de cristal', 'puerta', x, y, z + t - 6, w, h, 6, 'cristal', { canto: '0', abre })];
  if (tipo !== 'vitrina') return [pieza(nom, 'puerta', x, y, z, w, h, t, tb.mat, can)];
  // el lado de las bisagras es la pieza que hace de «puerta» (lleva las cazoletas); las otras tres son «marco»
  const m = marcoVitrina(w, h), lado = !abre.a ? '' : abre.a[1] ? (Math.abs(abre.p[0] - x) < 1 ? 'i' : 'd') : (Math.abs(abre.p[1] - y) < 1 ? 'b' : 'a');
  const P = [
    pieza('Montante de ' + nom.toLowerCase(), lado === 'i' ? 'puerta' : 'marco', x, y, z, m, h, t, tb.mat, can),
    pieza('Montante de ' + nom.toLowerCase(), lado === 'd' ? 'puerta' : 'marco', x + w - m, y, z, m, h, t, tb.mat, can),
    pieza('Travesaño de ' + nom.toLowerCase(), lado === 'b' ? 'puerta' : 'marco', x + m, y, z, w - 2 * m, m, t, tb.mat, can),
    pieza('Travesaño de ' + nom.toLowerCase(), lado === 'a' ? 'puerta' : 'marco', x + m, y + h - m, z, w - 2 * m, m, t, tb.mat, can),
    pieza('Cristal de ' + nom.toLowerCase(), 'cristal', x + m, y + m, z + (t - 4) / 2, w - 2 * m, h - 2 * m, 4, 'cristal', { canto: '0', abre }),
  ];
  return P;
}

comp('barra', {
  n: 'Barra de colgar', cat: 'mueble', ico: '⊸', desc: 'Barra para perchas a lo ancho del hueco, a la distancia del techo indicada, con sus dos soportes. El hueco queda ocupado (la ropa).',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'dist', n: 'Bajo el techo', t: 'num', def: 60 }, { k: 'diam', n: 'Diámetro', t: 'num', def: 25 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'mat', n: 'Material', tipo: 'sel', def: 'aluminio', ops: OPC_MAT_HERRAJE }],
  calc(I, V, ctx) {
    return enHuecos(I, ctx, [I.dist, I.diam], (h, dd, D) => {
      D = clamp(D, 12, 40);
      if (h.d < 500) ctx.aviso('Para colgar perchas hacen falta unos 550 mm de fondo (este hueco tiene ' + fmt(h.d) + ')');
      if (h.h < dd + D + 800) ctx.aviso('El hueco es bajo para colgar ropa (' + fmt(h.h) + ' mm)');
      const y = h.y + h.h - dd - D, zc = h.z + h.d / 2;
      return { piezas: [pieza('Barra de colgar', 'barra', h.x, y, zc - D / 2, h.w, D, D, V.mat, { forma: 'cil', eje: 'x', herr: [{ nombre: 'Soporte de barra', n: 2, medidas: 'Ø' + fmt(D) }] })], huecos: [] };
    });
  },
});

comp('correderas', {
  n: 'Puertas correderas', cat: 'mueble', ico: '⇄', desc: 'Puertas que se deslizan en dos carriles, dentro del hueco: perfil arriba y abajo, hojas que se solapan. El hueco de detrás (menos fondo) queda libre para divisiones, baldas, barras o cajones.',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'tablero', n: 'Tablero', t: 'tablero' },
    { k: 'n', n: 'Hojas', t: 'num', def: 2 }, { k: 'solape', n: 'Solape', t: 'num', def: 40 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }, { k: 'huecos', n: 'Hueco detrás', t: 'hueco' }],
  aj: [{ k: 'hoja', n: 'Hoja', tipo: 'sel', def: 'tablero', ops: [['tablero', 'Tablero'], ['vitrina', 'Vitrina: marco con cristal'], ['cristal', 'Cristal templado (sin marco)']] },
    { k: 'mat', n: 'Perfiles', tipo: 'sel', def: 'aluminio', ops: OPC_MAT_HERRAJE }],
  calc(I, V, ctx) {
    return enHuecos(I, ctx, [I.tablero, I.n, I.solape], (h, tb, n, sol) => {
      const t = tb.grosor, PF = 2 * t + 30, hs = 45, hi = 12, zf = h.z + h.d, piezas = [];
      n = clamp(Math.round(n), 2, 6); sol = clamp(sol, 0, 200);
      if (h.d < PF + 150) ctx.error('El hueco tiene poco fondo para puertas correderas');
      const wh = (h.w + (n - 1) * sol) / n, y0 = h.y + hi + 2, y1 = h.y + h.h - hs - 2;
      if (wh < 250) ctx.error('Las hojas quedan muy estrechas: pon menos hojas');
      piezas.push(pieza('Perfil superior de corredera', 'perfil', h.x, h.y + h.h - hs, zf - PF, h.w, hs, PF, V.mat));
      piezas.push(pieza('Perfil inferior de corredera', 'perfil', h.x, h.y, zf - PF, h.w, hi, PF, V.mat));
      for (let k = 0; k < n; k++) {
        const x = h.x + k * (wh - sol), atras = k % 2 === 0, z = atras ? zf - 10 - 2 * t - 8 : zf - 10 - t;
        // las de atrás se deslizan hacia el centro, por detrás de las de delante
        const dir = x + wh / 2 < h.x + h.w / 2 ? 1 : -1, v = atras ? [dir * (wh - sol), 0, 0] : [0, 0, 0];
        const abre = { t: 'd', v, g: 'r' + Math.round(x) + '_' + Math.round(y0), herr: [{ nombre: 'Juego de ruedas de corredera', n: 1, medidas: 'por hoja' }] };
        const nom = 'Corredera ' + (k + 1);
        piezas.push(...hojaPuerta(V.hoja, nom, x, y0, z, wh, y1 - y0, t, tb, abre).map(p => p.rol === 'puerta' || p.rol === 'marco' ? Object.assign(p, { rol: 'corredera' }) : p));
      }
      return { piezas, huecos: [hueco(h.x, h.y, h.z, h.w, h.h, h.d - PF, h.cubre)] }; // detrás: todo el alto (las divisiones van de suelo a techo), menos fondo
    });
  },
});

/* ===== 02e_forma.js ===== */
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

/* ===== 02f_ensambles.js ===== */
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

/* ===== 03_motor.js ===== */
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

/* ===== 04_lienzo.js ===== */
/* ===================== LIENZO DE NODOS (estilo Grasshopper) ===================== */
const seleccion = new Set();
let cableSel = null, portapapeles = null;
const lienzo = () => $('#lienzo'), mundo = () => $('#mundo');

function aplicarVistaLienzo() {
  const v = G.vista, m = mundo();
  m.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
  const L = lienzo(), p = 22 * v.z;
  L.style.backgroundSize = `${p}px ${p}px, ${p * 5}px ${p * 5}px, ${p * 5}px ${p * 5}px`;
  L.style.backgroundPosition = `${v.x}px ${v.y}px`;
  $('#zoomL').textContent = Math.round(v.z * 100) + ' %';
}
function aMundo(cx, cy) { const r = lienzo().getBoundingClientRect(), v = G.vista; return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }; }

/* ---------- construir los nodos ---------- */
function construirLienzo() {
  const m = mundo();
  m.querySelectorAll('.nodo').forEach(e => e.remove());
  for (const n of G.nodos) m.appendChild(elementoNodo(n));
  actualizarNodos();
  aplicarVistaLienzo();
  requestAnimationFrame(pintarCables);
}
function opcionesDe(a) { return typeof a.ops === 'function' ? a.ops() : a.ops; }
function elementoNodo(n) {
  const def = defDe(n) || { n: n.tipo, ico: '?', cat: 'param', ent: [], sal: [], aj: [] };
  n.v = n.v || {};
  const e = document.createElement('div');
  e.className = 'nodo c-' + def.cat + ' tipo-' + n.tipo; e.dataset.id = n.id;
  e.style.left = n.x + 'px'; e.style.top = n.y + 'px';
  const plegable = def.aj.some(a => !a.oculto) || def.ent.some(p => p.t === 'num');
  let h = `<div class="cab" title="${esc(def.desc || '')}"><span class="ico">${esc(def.ico)}</span><span class="tit">${esc(n.nom || def.n)}</span>${plegable ? `<button class="plegar" title="Plegar o desplegar los ajustes del nodo">${n.plegado ? '▸' : '▾'}</button>` : ''}</div>`;
  if (n.tipo === 'deslizador') {
    const V = valoresAjustes(n, def);
    h += `<div class="desl"><input type="range" min="${V.min}" max="${V.max}" step="${V.paso}" value="${V.valor}"><span class="valD" title="Doble clic: valor, mínimo, máximo y paso">${fmt(+V.valor)}</span>
      <i class="enchufe t-num" data-lado="s" data-k="v" title=""></i></div>`;
  } else if (n.tipo === 'nota') {
    h += `<textarea class="txtNota" spellcheck="false">${esc(n.v.texto ?? 'Escribe aquí una nota')}</textarea>`;
  } else {
    h += '<div class="cuerpo"><div class="ents">';
    for (const p of def.ent) {
      h += `<div class="ent${['num', 'tablero'].includes(p.t) ? '' : ' esencial'}" data-k="${p.k}"><i class="enchufe t-${p.t}" data-lado="e" data-k="${p.k}"></i><span class="etq">${esc(p.n)}</span>`;
      if (p.t === 'num') h += `<input class="enl" data-k="${p.k}" type="text" spellcheck="false" value="${esc(n.v[p.k] ?? p.def)}"${p.ph ? ` placeholder="${esc(p.ph)}"` : ''}>`;
      h += `<span class="valC"></span></div>`;
    }
    h += '</div><div class="sals">';
    for (const s of def.sal) h += `<div class="sal" data-k="${s.k}"><span class="cnt"></span><span class="etq">${esc(s.n)}</span><i class="enchufe t-${s.t}" data-lado="s" data-k="${s.k}"></i></div>`;
    h += '</div></div>';
    const ajs = def.aj.filter(a => !a.oculto);
    if (ajs.length) {
      h += '<div class="ajs">';
      for (const a of ajs) {
        const v = n.v[a.k] ?? a.def;
        if (a.tipo === 'sel') h += `<label><span>${esc(a.n)}</span><select data-aj="${a.k}">${opcionesDe(a).map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
        else if (a.tipo === 'boceto') { let inf = 'sin proyecto'; try { if (v) { const D = JSON.parse(v); inf = (D.archivo || D.nombre || 'Boceto') + ' · ' + D.piezas.length + ' piezas'; } } catch (e) { } h += `<label><span>${esc(a.n)}</span><button data-bct="${a.k}" title="Abrir un proyecto de Boceto a Render 3D (.json)">📂 Proyecto</button></label><div class="suave infoDxf">${esc(inf)}</div>`; }
        else if (a.tipo === 'dxf') { let inf = 'sin dibujo'; try { if (v) { const D = JSON.parse(v); inf = (D.archivo || 'DXF') + ' · ' + fmt(D.ancho) + '×' + fmt(D.alto) + (D.circ && D.circ.length ? ' · ' + D.circ.length + ' agujeros' : ''); } } catch (e) { } h += `<label><span>${esc(a.n)}</span><button data-dxf="${a.k}" title="Abrir un DXF con el contorno">📂 DXF</button></label><div class="suave infoDxf">${esc(inf)}</div>`; }
        else if (a.tipo === 'txt') h += `<label><span>${esc(a.n)}</span><input data-aj="${a.k}" type="text" spellcheck="false" value="${esc(v)}"></label>`;
      }
      h += '</div>';
    }
    if (n.tipo === 'panel') h += '<pre class="panelTxt"></pre>';
  }
  h += '<div class="msg"></div>';
  e.innerHTML = h;
  if (seleccion.has(n.id)) e.classList.add('sel');
  if (n.plegado) e.classList.add('plegado');
  if (n.tipo === 'modulo') e.classList.add('c-modulo');
  const bp = e.querySelector('.plegar'); if (bp) bp.addEventListener('click', ev => { ev.stopPropagation(); n.plegado = !n.plegado; e.classList.toggle('plegado', !!n.plegado); bp.textContent = n.plegado ? '▸' : '▾'; requestAnimationFrame(pintarCables); guardarDeshacer(); });
  // controles del nodo
  e.querySelectorAll('input.enl').forEach(inp => {
    inp.addEventListener('input', () => { n.v[inp.dataset.k] = inp.value; cambioValores(); });
    inp.addEventListener('change', () => guardarDeshacer());
    inp.addEventListener('keydown', ev => { if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { const x = parseFloat(inp.value.replace(',', '.')); if (isFinite(x) && !defDe(n).ent.find(p => p.k === inp.dataset.k).lista) { ev.preventDefault(); const d = (ev.shiftKey ? 10 : 1) * (ev.key === 'ArrowUp' ? 1 : -1); inp.value = fmt(x + d).replace(',', '.'); n.v[inp.dataset.k] = inp.value; cambioValores(); guardarDeshacer(); } } });
  });
  e.querySelectorAll('[data-bct]').forEach(bt => bt.addEventListener('click', ev => {
    ev.stopPropagation(); const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.json,application/json';
    fi.onchange = async () => { const f = fi.files[0]; if (!f) return; try { const o = JSON.parse(await f.text()); if (!Array.isArray(o.piezas)) throw new Error('no es un proyecto de Boceto a Render 3D'); n.v[bt.dataset.bct] = JSON.stringify(proyectoMinimo(o, f.name)); guardarDeshacer(); todoCambiado(); aviso(o.piezas.length + ' piezas de «' + (o.nombre || f.name) + '»'); } catch (er) { aviso('No se ha podido leer: ' + er.message, 5000); } };
    fi.click();
  }));
  e.querySelectorAll('[data-dxf]').forEach(bt => bt.addEventListener('click', ev => {
    ev.stopPropagation(); const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.dxf';
    fi.onchange = async () => { const f = fi.files[0]; if (!f) return; try { const D = leerContornoDXF(await f.text()); D.archivo = f.name; n.v[bt.dataset.dxf] = JSON.stringify(D); guardarDeshacer(); todoCambiado(); aviso('Contorno de ' + D.pts.length + ' puntos (' + fmt(D.ancho) + ' × ' + fmt(D.alto) + ')'); } catch (er) { aviso('No se ha podido leer el DXF: ' + er.message, 5000); } };
    fi.click();
  }));
  e.querySelectorAll('[data-aj]').forEach(c => {
    c.addEventListener(c.tagName === 'SELECT' ? 'change' : 'input', () => { n.v[c.dataset.aj] = c.value; cambioValores(); if (c.tagName === 'SELECT') guardarDeshacer(); });
    if (c.tagName !== 'SELECT') c.addEventListener('change', () => guardarDeshacer());
  });
  const rg = e.querySelector('.desl input');
  if (rg) {
    rg.addEventListener('input', () => { n.v.valor = +rg.value; e.querySelector('.valD').textContent = fmt(+rg.value); cambioValores(); });
    rg.addEventListener('change', () => guardarDeshacer());
    e.querySelector('.valD').addEventListener('dblclick', () => editarDeslizador(n));
  }
  const ta = e.querySelector('.txtNota');
  if (ta) { ta.addEventListener('input', () => { n.v.texto = ta.value; }); ta.addEventListener('change', () => guardarDeshacer()); }
  e.querySelector('.tit').addEventListener('dblclick', ev => { ev.stopPropagation(); renombrarNodo(n); });
  return e;
}
function editarDeslizador(n) {
  const V = valoresAjustes(n, COMP.deslizador);
  modal('Deslizador «' + (n.nom || 'Deslizador') + '»', `<div class="form">
    <label>Nombre <input id="dNom" value="${esc(n.nom || '')}" placeholder="Deslizador"></label>
    <label>Valor <input id="dVal" type="number" value="${V.valor}"></label>
    <label>Mínimo <input id="dMin" type="number" value="${V.min}"></label>
    <label>Máximo <input id="dMax" type="number" value="${V.max}"></label>
    <label>Paso <input id="dPaso" type="number" value="${V.paso}" min="0.001"></label></div>`,
  [{ txt: 'Cancelar' }, { txt: 'Aceptar', primario: true, fn: () => {
    const mn = +$('#dMin').value, mx = +$('#dMax').value, ps = +$('#dPaso').value || 1;
    if (!(mx > mn)) { aviso('El máximo tiene que ser mayor que el mínimo'); return false; }
    n.nom = $('#dNom').value.trim() || undefined;
    Object.assign(n.v, { min: mn, max: mx, paso: ps, valor: clamp(+$('#dVal').value, mn, mx) });
    construirLienzo(); cambioValores(); guardarDeshacer();
  } }], '340px');
  setTimeout(() => $('#dVal').select(), 30);
}
function renombrarNodo(n) {
  if (n.tipo === 'modulo') return renombrarModulo(n);
  const def = defDe(n);
  modal('Nombre del nodo', `<div class="form"><label>Nombre <input id="rNom" value="${esc(n.nom || '')}" placeholder="${esc(def.n)}"></label><p class="nota">Vacío: se queda con el nombre del componente («${esc(def.n)}»).</p></div>`,
    [{ txt: 'Cancelar' }, { txt: 'Aceptar', primario: true, fn: () => { n.nom = $('#rNom').value.trim() || undefined; construirLienzo(); guardarDeshacer(); } }], '340px');
  setTimeout(() => $('#rNom').select(), 30);
}

/* ---------- estado de los nodos tras calcular ---------- */
function actualizarNodos() {
  for (const n of G.nodos) {
    const e = mundo().querySelector(`.nodo[data-id="${n.id}"]`); if (!e) continue;
    const def = defDe(n), R = RES[n.id] || { out: {}, ent: {}, est: 'ok', msg: [] };
    e.classList.remove('est-ok', 'est-aviso', 'est-error', 'est-vacio'); e.classList.add('est-' + R.est);
    e.querySelector('.msg').textContent = R.msg.join(' · ');
    if (!def) continue;
    for (const p of def.ent) {
      const fila = e.querySelector(`.ent[data-k="${p.k}"]`); if (!fila) continue;
      const con = G.cables.some(c => c.a[0] === n.id && c.a[1] === p.k), inp = fila.querySelector('.enl'), vc = fila.querySelector('.valC');
      fila.classList.toggle('conectada', con);
      if (inp) inp.classList.toggle('oculto', con);
      let t = '';
      if (con) { const l = R.ent[p.k] || []; t = l.length === 1 ? resumenCorto(l[0]) : l.length ? l.length + ' elem.' : 'sin datos'; }
      else if (p.t === 'tablero') t = p.opc ? (n.tipo === 'caja' ? 'el mismo, 4 mm' : n.tipo === 'cajones' ? 'el del frente, 16 mm' : '') : 'Melamina blanca 19';
      vc.textContent = t; vc.classList.toggle('suave', !con);
    }
    for (const s of def.sal) { const c = e.querySelector(`.sal[data-k="${s.k}"] .cnt`); if (c) { const l = R.out[s.k] || []; c.textContent = l.length ? l.length : ''; } }
    if (n.tipo === 'panel') {
      const l = (R.ent.datos || []);
      e.querySelector('.panelTxt').textContent = l.length ? l.slice(0, 80).map((x, i) => i + '  ' + resumenDato(x)).join('\n') + (l.length > 80 ? `\n… y ${l.length - 80} más` : '') : '(vacío)';
    }
    if (n.tipo === 'deslizador') { const V = valoresAjustes(n, def), r = e.querySelector('.desl input'); if (r && document.activeElement !== r) { r.min = V.min; r.max = V.max; r.step = V.paso; r.value = V.valor; } e.querySelector('.valD').textContent = fmt(+V.valor); }
  }
}
const resumenCorto = x => typeof x === 'number' ? fmt(x) : x && x._t === 'tablero' ? infoMat(x.mat).n + ' ' + fmt(x.grosor) : x && x._t === 'hueco' ? fmt(x.w) + '×' + fmt(x.h) + '×' + fmt(x.d) : x && x._t === 'pieza' ? x.nombre : '…';

/* ---------- cables ---------- */
function posEnchufe(id, lado, k) {
  const e = mundo().querySelector(`.nodo[data-id="${id}"] .enchufe[data-lado="${lado}"][data-k="${k}"]`); if (!e) return null;
  const r = e.getBoundingClientRect(), m = lienzo().getBoundingClientRect(), v = G.vista;
  return { x: (r.left + r.width / 2 - m.left - v.x) / v.z, y: (r.top + r.height / 2 - m.top - v.y) / v.z };
}
const curva = (a, b) => { const d = Math.max(40, Math.abs(b.x - a.x) * .5); return `M${a.x},${a.y} C${a.x + d},${a.y} ${b.x - d},${b.y} ${b.x},${b.y}`; };
function pintarCables() {
  const svg = $('#cables'); let h = '';
  for (const c of G.cables) {
    const a = posEnchufe(c.de[0], 's', c.de[1]), b = posEnchufe(c.a[0], 'e', c.a[1]); if (!a || !b) continue;
    const def = defDe(nodoPorId(c.de[0])), s = def && def.sal.find(x => x.k === c.de[1]), R = RES[c.de[0]], l = (R && R.out[c.de[1]]) || [];
    let t = s ? s.t : 'cualq'; if (t === 'cualq' && l.length) t = tipoDato(l[0]);
    const d = curva(a, b), cl = `cable t-${t}${l.length > 1 ? ' lista' : ''}${!l.length ? ' vacio' : ''}${cableSel === c.id ? ' sel' : ''}`;
    h += `<g class="${cl}" data-c="${c.id}"><path class="toque" d="${d}"/><path class="linea" d="${d}"/>${l.length > 1 ? `<path class="interior" d="${d}"/>` : ''}</g>`;
  }
  svg.innerHTML = h + '<path id="cableTemp" class="cable temp" d=""/>';
}

/* ---------- añadir, conectar, borrar ---------- */
function agregarNodo(tipo, x, y, v, nom) {
  const n = { id: nuevoId(), tipo, x: Math.round(x), y: Math.round(y), v: Object.assign({}, v || {}) };
  if (nom) n.nom = nom;
  G.nodos.push(n); seleccion.clear(); seleccion.add(n.id);
  todoCambiado(); guardarDeshacer(); return n;
}
function centroVisible() { const r = lienzo().getBoundingClientRect(); const p = aMundo(r.left + r.width * .42, r.top + r.height * .35); return p; }
let desfaseNuevo = 0;
function agregarEnCentro(tipo) { const p = centroVisible(); desfaseNuevo = (desfaseNuevo + 24) % 120; return agregarNodo(tipo, p.x + desfaseNuevo, p.y + desfaseNuevo); }
function conectar(deId, deK, aId, aK, anadir) {
  const nd = nodoPorId(deId), na = nodoPorId(aId); if (!nd || !na) return false;
  const s = defDe(nd).sal.find(x => x.k === deK), e = defDe(na).ent.find(x => x.k === aK);
  if (!s || !e) return false;
  if (!compatible(s.t, e.t)) { aviso(`No se puede: la salida da ${TIPOS[s.t].toLowerCase()} y la entrada pide ${TIPOS[e.t].toLowerCase()}`); return false; }
  if (creaCiclo(deId, aId)) { aviso('No se puede: el cable haría un bucle'); return false; }
  if (G.cables.some(c => c.de[0] === deId && c.de[1] === deK && c.a[0] === aId && c.a[1] === aK)) return false;
  if (!e.multi && !anadir) G.cables = G.cables.filter(c => !(c.a[0] === aId && c.a[1] === aK));
  G.cables.push({ id: 'c' + (G.sig++), de: [deId, deK], a: [aId, aK] });
  return true;
}
function borrarSeleccion() {
  if (cableSel) { G.cables = G.cables.filter(c => c.id !== cableSel); cableSel = null; todoCambiado(); guardarDeshacer(); return; }
  if (!seleccion.size) return;
  G.nodos = G.nodos.filter(n => !seleccion.has(n.id));
  G.cables = G.cables.filter(c => !seleccion.has(c.de[0]) && !seleccion.has(c.a[0]));
  seleccion.clear(); todoCambiado(); guardarDeshacer();
}
function copiar() {
  if (!seleccion.size) return;
  const ns = G.nodos.filter(n => seleccion.has(n.id));
  portapapeles = JSON.stringify({ nodos: ns, cables: G.cables.filter(c => seleccion.has(c.de[0]) && seleccion.has(c.a[0])) });
}
function pegar(dx = 30, dy = 30) {
  if (!portapapeles) return;
  const o = JSON.parse(portapapeles), mapa = {};
  seleccion.clear();
  for (const n of o.nodos) { const id = nuevoId(); mapa[n.id] = id; G.nodos.push(Object.assign({}, n, { id, x: n.x + dx, y: n.y + dy })); seleccion.add(id); }
  for (const c of o.cables) G.cables.push({ id: 'c' + (G.sig++), de: [mapa[c.de[0]], c.de[1]], a: [mapa[c.a[0]], c.a[1]] });
  todoCambiado(); guardarDeshacer();
}
function marcarSeleccion() {
  mundo().querySelectorAll('.nodo').forEach(e => e.classList.toggle('sel', seleccion.has(e.dataset.id)));
  pintarCables(); resaltar3D();
}
function encuadrarLienzo() {
  const ns = [...mundo().querySelectorAll('.nodo')]; if (!ns.length) { G.vista = { x: 40, y: 30, z: 1 }; aplicarVistaLienzo(); pintarCables(); return; }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of ns) { const n = nodoPorId(e.dataset.id); x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + e.offsetWidth); y1 = Math.max(y1, n.y + e.offsetHeight); }
  // todo a la vista; si así la letra queda demasiado pequeña, no se aleja más y se empieza por la izquierda (los parámetros)
  const r = lienzo().getBoundingClientRect(), zf = Math.min((r.width - 60) / (x1 - x0), (r.height - 90) / (y1 - y0)), z = clamp(zf, .5, 1.1);
  G.vista = { z, x: (r.width - (x1 - x0) * z) / 2 - x0 * z, y: (r.height - (y1 - y0) * z) / 2 - y0 * z };
  if ((x1 - x0) * z > r.width - 40) G.vista.x = 24 - x0 * z;
  if ((y1 - y0) * z > r.height - 70) G.vista.y = 50 - y0 * z;
  aplicarVistaLienzo(); pintarCables();
}
function irANodo(id) {
  const n = nodoPorId(id), e = mundo().querySelector(`.nodo[data-id="${id}"]`); if (!n || !e) return;
  const r = lienzo().getBoundingClientRect(), v = G.vista, sx = v.x + n.x * v.z, sy = v.y + n.y * v.z;
  if (sx < 0 || sy < 0 || sx + e.offsetWidth * v.z > r.width || sy + e.offsetHeight * v.z > r.height) {
    v.x = r.width / 2 - (n.x + e.offsetWidth / 2) * v.z; v.y = r.height / 2 - (n.y + e.offsetHeight / 2) * v.z; aplicarVistaLienzo(); pintarCables();
  }
  e.classList.add('destello'); setTimeout(() => e.classList.remove('destello'), 900);
}

/* ---------- ratón en el lienzo ---------- */
let arrastre = null, espacio = false;
function iniciarLienzo() {
  const L = lienzo();
  L.addEventListener('pointerdown', ev => {
    const enc = ev.target.closest('.enchufe'), nodoE = ev.target.closest('.nodo'), cab = ev.target.closest('g.cable');
    cerrarMenus();
    if (ev.target.closest('.herrLienzo,.leyenda')) return; // los botones del lienzo
    if (ev.button === 1 || ev.button === 2 || (ev.button === 0 && espacio)) { if (ev.button === 2 && nodoE) return; arrastre = { tipo: 'pan', x: ev.clientX, y: ev.clientY, vx: G.vista.x, vy: G.vista.y, movido: false }; L.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    if (ev.button !== 0) return;
    if (enc) {
      ev.preventDefault();
      const id = enc.closest('.nodo').dataset.id, k = enc.dataset.k, lado = enc.dataset.lado;
      if (lado === 's') arrastre = { tipo: 'cable', desde: 's', id, k };
      else {
        const cs = G.cables.filter(c => c.a[0] === id && c.a[1] === k);
        if (cs.length && !ev.shiftKey) { const c = cs[cs.length - 1]; G.cables = G.cables.filter(x => x !== c); arrastre = { tipo: 'cable', desde: 's', id: c.de[0], k: c.de[1], soltado: true }; cambioValores(); }
        else arrastre = { tipo: 'cable', desde: 'e', id, k };
      }
      marcarAptos(arrastre); L.setPointerCapture(ev.pointerId); moverCableTemp(ev); return;
    }
    if (cab && !nodoE) { cableSel = cab.dataset.c; seleccion.clear(); marcarSeleccion(); return; }
    if (nodoE) {
      if (ev.target.closest('input,select,textarea,button')) return;
      const id = nodoE.dataset.id;
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { seleccion.has(id) ? seleccion.delete(id) : seleccion.add(id); }
      else if (!seleccion.has(id)) { seleccion.clear(); seleccion.add(id); }
      cableSel = null; marcarSeleccion();
      mundo().appendChild(nodoE); // delante de los demás
      const ini = {}; for (const s of seleccion) { const n = nodoPorId(s); if (n) ini[s] = { x: n.x, y: n.y }; }
      arrastre = { tipo: 'nodos', x: ev.clientX, y: ev.clientY, ini, movido: false, dup: ev.altKey };
      L.setPointerCapture(ev.pointerId); ev.preventDefault(); return;
    }
    // vacío: marco de selección
    if (!ev.shiftKey) { seleccion.clear(); cableSel = null; marcarSeleccion(); }
    const p = aMundo(ev.clientX, ev.clientY);
    arrastre = { tipo: 'marco', x0: ev.clientX, y0: ev.clientY, p0: p, previa: new Set(seleccion) };
    L.setPointerCapture(ev.pointerId);
  });
  L.addEventListener('pointermove', ev => {
    if (!arrastre) { pistaEnchufe(ev); return; }
    const a = arrastre;
    if (a.tipo === 'pan') { a.movido = a.movido || Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 3; G.vista.x = a.vx + ev.clientX - a.x; G.vista.y = a.vy + ev.clientY - a.y; aplicarVistaLienzo(); }
    else if (a.tipo === 'nodos') {
      const dx = (ev.clientX - a.x) / G.vista.z, dy = (ev.clientY - a.y) / G.vista.z;
      if (!a.movido && Math.hypot(dx, dy) < 3) return;
      a.movido = true;
      for (const id in a.ini) { const n = nodoPorId(id); n.x = Math.round(a.ini[id].x + dx); n.y = Math.round(a.ini[id].y + dy); const e = mundo().querySelector(`.nodo[data-id="${id}"]`); if (e) { e.style.left = n.x + 'px'; e.style.top = n.y + 'px'; } }
      pintarCables();
    } else if (a.tipo === 'cable') moverCableTemp(ev);
    else if (a.tipo === 'marco') {
      const m = $('#marcoSel'), r = lienzo().getBoundingClientRect();
      const x = Math.min(a.x0, ev.clientX) - r.left, y = Math.min(a.y0, ev.clientY) - r.top, w = Math.abs(ev.clientX - a.x0), h = Math.abs(ev.clientY - a.y0);
      Object.assign(m.style, { display: 'block', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      const p1 = aMundo(ev.clientX, ev.clientY), x0 = Math.min(a.p0.x, p1.x), x1 = Math.max(a.p0.x, p1.x), y0 = Math.min(a.p0.y, p1.y), y1 = Math.max(a.p0.y, p1.y);
      seleccion.clear(); a.previa.forEach(s => seleccion.add(s));
      mundo().querySelectorAll('.nodo').forEach(e => { const n = nodoPorId(e.dataset.id); if (n.x < x1 && n.x + e.offsetWidth > x0 && n.y < y1 && n.y + e.offsetHeight > y0) seleccion.add(n.id); });
      mundo().querySelectorAll('.nodo').forEach(e => e.classList.toggle('sel', seleccion.has(e.dataset.id)));
    }
  });
  const fin = ev => {
    const a = arrastre; arrastre = null; if (!a) return;
    if (a.tipo === 'pan' && !a.movido && ev.button === 2) { menuLienzo(ev); }
    if (a.tipo === 'nodos') { if (a.movido) { guardarDeshacer(); } }
    if (a.tipo === 'marco') { $('#marcoSel').style.display = 'none'; marcarSeleccion(); }
    if (a.tipo === 'cable') {
      $('#cableTemp') && $('#cableTemp').setAttribute('d', '');
      const dest = destinoCable(ev, a);
      mundo().querySelectorAll('.apto').forEach(e => e.classList.remove('apto'));
      let hecho = false;
      if (dest) hecho = a.desde === 's' ? conectar(a.id, a.k, dest.id, dest.k, ev.shiftKey) : conectar(dest.id, dest.k, a.id, a.k, ev.shiftKey);
      else if (!a.soltado && a.desde === 's' && !ev.target.closest('.nodo')) { abrirBuscador(ev.clientX, ev.clientY, a); return; }
      if (hecho || a.soltado) { todoCambiado(); guardarDeshacer(); } else pintarCables();
    }
  };
  L.addEventListener('pointerup', fin);
  L.addEventListener('pointercancel', () => { arrastre = null; $('#marcoSel').style.display = 'none'; pintarCables(); });
  L.addEventListener('contextmenu', ev => { ev.preventDefault(); const nodoE = ev.target.closest('.nodo'); if (nodoE) menuNodo(ev, nodoE.dataset.id); });
  L.addEventListener('wheel', ev => {
    if (ev.target.closest('.panelTxt,.txtNota') && !ev.ctrlKey) return;
    ev.preventDefault();
    const r = L.getBoundingClientRect(), v = G.vista, z2 = clamp(v.z * Math.pow(1.0015, -ev.deltaY), .2, 2.5), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    v.x = mx - (mx - v.x) * z2 / v.z; v.y = my - (my - v.y) * z2 / v.z; v.z = z2; aplicarVistaLienzo();
  }, { passive: false });
  L.addEventListener('dblclick', ev => { if (ev.target.closest('.nodo') || ev.target.closest('g.cable')) return; abrirBuscador(ev.clientX, ev.clientY); });
  new ResizeObserver(() => pintarCables()).observe(L);
}
function marcarAptos(a) {
  const nO = nodoPorId(a.id), def = defDe(nO), t = a.desde === 's' ? def.sal.find(x => x.k === a.k).t : def.ent.find(x => x.k === a.k).t;
  a.t = t;
  mundo().querySelectorAll(`.enchufe[data-lado="${a.desde === 's' ? 'e' : 's'}"]`).forEach(e => {
    const id = e.closest('.nodo').dataset.id; if (id === a.id) return;
    const d2 = defDe(nodoPorId(id)), t2 = a.desde === 's' ? d2.ent.find(x => x.k === e.dataset.k).t : d2.sal.find(x => x.k === e.dataset.k).t;
    if (compatible(t, t2) && !(a.desde === 's' ? creaCiclo(a.id, id) : creaCiclo(id, a.id))) e.classList.add('apto');
  });
}
function destinoCable(ev, a) {
  const el = document.elementFromPoint(ev.clientX, ev.clientY); if (!el) return null;
  const lado = a.desde === 's' ? 'e' : 's';
  let enc = el.closest('.enchufe'); if (enc && enc.dataset.lado !== lado) enc = null;
  if (!enc) { const fila = el.closest(lado === 'e' ? '.ent' : '.sal'); if (fila) enc = fila.querySelector('.enchufe'); }
  if (!enc) { // soltado encima de un nodo: la primera entrada (o salida) compatible
    const nE = el.closest('.nodo'); if (nE) enc = nE.querySelector(`.enchufe.apto[data-lado="${lado}"]`);
  }
  if (!enc || !enc.classList.contains('apto')) return null;
  return { id: enc.closest('.nodo').dataset.id, k: enc.dataset.k };
}
function moverCableTemp(ev) {
  const a = arrastre, p = aMundo(ev.clientX, ev.clientY), q = posEnchufe(a.id, a.desde, a.k); if (!q) return;
  const t = $('#cableTemp'); if (!t) return;
  t.setAttribute('d', a.desde === 's' ? curva(q, p) : curva(p, q)); t.setAttribute('class', 'cable temp t-' + (a.t || 'cualq'));
}
// etiqueta con los datos al pasar por un enchufe (como en Grasshopper)
function pistaEnchufe(ev) {
  const enc = ev.target.closest && ev.target.closest('.enchufe'), pista = $('#pista');
  if (!enc) { pista.style.display = 'none'; return; }
  const id = enc.closest('.nodo').dataset.id, n = nodoPorId(id), def = defDe(n), R = RES[id] || { out: {}, ent: {} };
  const p = enc.dataset.lado === 's' ? def.sal.find(x => x.k === enc.dataset.k) : def.ent.find(x => x.k === enc.dataset.k);
  const l = (enc.dataset.lado === 's' ? R.out : R.ent)[enc.dataset.k] || [];
  let h = `<b>${esc(p.n)}</b> · ${TIPOS[p.t]}${p.lista ? ' (lista entera)' : ''}<br><span class="suave">${l.length} elemento${l.length === 1 ? '' : 's'}</span>`;
  if (l.length) h += '<br>' + l.slice(0, 8).map((x, i) => `${i}: ${esc(resumenDato(x))}`).join('<br>') + (l.length > 8 ? '<br>…' : '');
  pista.innerHTML = h; pista.style.display = 'block';
  pista.style.left = Math.min(ev.clientX + 14, innerWidth - 330) + 'px'; pista.style.top = (ev.clientY + 14) + 'px';
}

/* ---------- menús contextuales ---------- */
function cerrarMenus() { $$('.menuCtx').forEach(m => m.remove()); }
function menuCtx(x, y, items) {
  cerrarMenus();
  const m = document.createElement('div'); m.className = 'menuCtx';
  items.forEach(it => { if (it === '-') { m.appendChild(document.createElement('hr')); return; } const b = document.createElement('button'); b.textContent = it[0]; b.onclick = () => { cerrarMenus(); it[1](); }; m.appendChild(b); });
  document.body.appendChild(m);
  m.style.left = Math.min(x, innerWidth - m.offsetWidth - 6) + 'px'; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 6) + 'px';
}
function menuNodo(ev, id) {
  if (!seleccion.has(id)) { seleccion.clear(); seleccion.add(id); marcarSeleccion(); }
  const n = nodoPorId(id), def = defDe(n);
  menuCtx(ev.clientX, ev.clientY, [
    ['✎ Cambiar el nombre…', () => renombrarNodo(n)],
    ['⧉ Duplicar (Ctrl+D)', () => { copiar(); pegar(); }],
    ['✂ Desconectar todo', () => { G.cables = G.cables.filter(c => c.de[0] !== id && c.a[0] !== id); todoCambiado(); guardarDeshacer(); }],
    ['🗑 Borrar (Supr)', borrarSeleccion], '-',
    ...(seleccion.size > 1 ? [['⬢ Agrupar en un módulo', crearModulo]] : []),
    ...(n.tipo === 'modulo' ? [['⬢ Desagrupar (ver los nodos de dentro)', () => desagruparModulo(id)], ['💾 Guardar en la biblioteca (pestaña Módulos)', () => guardarModuloEnBiblioteca(id)], ['⇩ Exportar el módulo (.modulo.json)', () => exportarModulo(id)], '-'] : []),
    ['? Qué hace «' + def.n + '»', () => modal(def.ico + ' ' + def.n, ayudaComponente(def), [{ txt: 'Cerrar' }], '520px')],
  ]);
}
function menuLienzo(ev) {
  const p = aMundo(ev.clientX, ev.clientY);
  menuCtx(ev.clientX, ev.clientY, [
    ['＋ Añadir componente… (doble clic)', () => abrirBuscador(ev.clientX, ev.clientY)],
    ['📋 Pegar (Ctrl+V)', () => { if (!portapapeles) return aviso('No hay nada copiado'); const o = JSON.parse(portapapeles); const x0 = Math.min(...o.nodos.map(n => n.x)), y0 = Math.min(...o.nodos.map(n => n.y)); pegar(p.x - x0, p.y - y0); }],
    ['⤢ Encuadrar todo (F)', encuadrarLienzo],
    ['⇶ Ordenar los nodos', ordenarNodos],
    ['▸ Plegar o desplegar todos', plegarTodos],
  ]);
}
function ayudaComponente(def) {
  const fila = (p, lado) => `<tr><td>${lado}</td><td><span class="chip t-${p.t}">${esc(TIPOS[p.t])}</span></td><td><b>${esc(p.n)}</b>${p.lista ? ' · recibe la lista entera' : ''}${p.multi ? ' · admite varios cables' : ''}${p.opc ? ' · opcional' : ''}</td></tr>`;
  return `<p>${esc(def.desc)}</p><table class="tabla">${def.ent.map(p => fila(p, 'Entrada')).join('')}${def.sal.map(p => fila(p, 'Salida')).join('')}</table>`;
}

/* ---------- buscador de componentes (doble clic en el lienzo) ---------- */
function abrirBuscador(cx, cy, cableDesde) {
  cerrarBuscador();
  const p = aMundo(cx, cy), b = document.createElement('div'); b.id = 'buscador';
  b.innerHTML = `<input type="text" placeholder="Busca un componente o escribe un número…" spellcheck="false"><div class="res"></div>`;
  document.body.appendChild(b);
  b.style.left = Math.min(cx, innerWidth - 330) + 'px'; b.style.top = Math.min(cy, innerHeight - 320) + 'px';
  const inp = b.querySelector('input'), res = b.querySelector('.res'); let lista = [], act = 0;
  const tipoCable = cableDesde ? (cableDesde.t || defDe(nodoPorId(cableDesde.id)).sal.find(x => x.k === cableDesde.k).t) : null;
  const pintar = () => {
    const q = inp.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), num = parseFloat(inp.value.replace(',', '.'));
    lista = [];
    if (isFinite(num) && /^-?[\d.,]+$/.test(inp.value.trim())) lista.push({ tipo: 'deslizador', txt: '⟷ Deslizador con valor ' + fmt(num), v: { valor: num, min: Math.min(0, num), max: Math.max(num * 2, 10), paso: Math.abs(num) >= 50 ? 1 : .1 } });
    for (const d of Object.values(COMP)) {
      if (tipoCable && !d.ent.some(e => compatible(tipoCable, e.t))) continue;
      const txt = (d.n + ' ' + d.desc + ' ' + d.tipo).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      if (!q || txt.includes(q)) lista.push({ tipo: d.tipo, txt: d.ico + ' ' + d.n, desc: d.desc, nombre: d.n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') });
    }
    for (const m of modulosDisponibles()) {
      if (tipoCable && !m.ent.some(e => compatible(tipoCable, e.t))) continue;
      const nm = m.nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (!q || nm.includes(q) || 'modulo'.includes(q)) lista.push({ tipo: 'modulo', mod: m, txt: '⬢ ' + m.nombre, desc: 'Módulo · ' + m.ent.map(e => e.n).join(', '), nombre: nm });
    }
    if (q) lista.sort((a, b) => (b.nombre && b.nombre.startsWith(q)) - (a.nombre && a.nombre.startsWith(q)));
    act = 0;
    res.innerHTML = lista.slice(0, 12).map((it, i) => `<div class="it${i === act ? ' act' : ''}" data-i="${i}"><b>${esc(it.txt)}</b>${it.desc ? `<small>${esc(it.desc)}</small>` : ''}</div>`).join('') || '<div class="nada">Nada con ese nombre</div>';
  };
  const elegir = i => {
    const it = lista[i]; if (!it) return; cerrarBuscador();
    const n = it.mod ? agregarModulo(it.mod, p.x, p.y - 20) : agregarNodo(it.tipo, p.x, p.y - 20, it.v);
    if (cableDesde) { const e = (it.mod ? defDe(n) : COMP[it.tipo]).ent.find(e => compatible(tipoCable, e.t)); if (e && conectar(cableDesde.id, cableDesde.k, n.id, e.k)) { todoCambiado(); guardarDeshacer(); } }
  };
  inp.addEventListener('input', pintar);
  inp.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') cerrarBuscador();
    else if (ev.key === 'Enter') elegir(act);
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); act = clamp(act + (ev.key === 'ArrowDown' ? 1 : -1), 0, Math.min(lista.length, 12) - 1); res.querySelectorAll('.it').forEach((e, i) => e.classList.toggle('act', i === act)); }
  });
  res.addEventListener('pointerdown', ev => { const it = ev.target.closest('.it'); if (it) { ev.preventDefault(); elegir(+it.dataset.i); } });
  pintar(); inp.focus(); setTimeout(() => inp.focus(), 0);
  setTimeout(() => document.addEventListener('pointerdown', fueraBuscador), 0);
}
function fueraBuscador(ev) { if (!ev.target.closest('#buscador')) cerrarBuscador(); }
function cerrarBuscador() { const b = $('#buscador'); if (b) b.remove(); document.removeEventListener('pointerdown', fueraBuscador); }

/* ---------- cinta de componentes (arriba, como las pestañas de Grasshopper) ---------- */
let pestanaCinta = 'mueble';
function construirCinta() {
  const c = $('#cinta'), esMod = pestanaCinta === 'modulo';
  const items = esMod ? modulosDisponibles().map((m, i) => ({ clave: 'm' + i, ico: '⬢', n: m.nombre, desc: 'Módulo con ' + m.grafo.nodos.length + ' nodos · entradas: ' + m.ent.map(e => e.n).join(', '), cat: 'modulo', mod: m, propio: i >= MODULOS_INCLUIDOS.length }))
    : Object.values(COMP).filter(d => d.cat === pestanaCinta).map(d => ({ clave: d.tipo, ico: d.ico, n: d.n, desc: d.desc, cat: d.cat }));
  c.innerHTML = `<div class="pestanasCinta">${CATEGORIAS.map(([k, t]) => `<button data-cat="${k}" class="${k === pestanaCinta ? 'activo' : ''}">${t}</button>`).join('')}</div>
    <div class="compsCinta">${items.map(d => `<button class="comp c-${d.cat}" data-clave="${esc(d.clave)}" title="${esc(d.n + ': ' + d.desc)}${d.propio ? ' · clic derecho: quitar de la biblioteca' : ''}"><span class="ico">${esc(d.ico)}</span><span>${esc(d.n)}</span></button>`).join('')}
    ${esMod ? `<button id="bImpMod" title="Añadir un módulo guardado en un archivo .modulo.json">📂 Importar…</button><input type="file" id="fImpMod" accept=".json" hidden>
      <span class="pistaCinta">Para hacer un módulo: selecciona varios nodos → clic derecho → «Agrupar en un módulo»</span>` : '<span class="pistaCinta">Clic o arrastra al lienzo · doble clic en el lienzo para buscar</span>'}</div>`;
  c.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { pestanaCinta = b.dataset.cat; construirCinta(); });
  if (esMod) {
    $('#bImpMod').onclick = () => $('#fImpMod').click();
    $('#fImpMod').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { importarModulo(r.result); } catch (err) { aviso(err.message); } }; r.readAsText(f); };
  }
  c.querySelectorAll('.comp').forEach(b => {
    const it = items.find(x => x.clave === b.dataset.clave);
    const poner = (x, y) => it.mod ? agregarModulo(it.mod, x, y) : agregarNodo(it.clave, x, y);
    if (it.propio) b.addEventListener('contextmenu', ev => { ev.preventDefault(); menuCtx(ev.clientX, ev.clientY, [['🗑 Quitar «' + it.n + '» de la biblioteca', () => quitarDeBiblioteca(it.n)]]); });
    b.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      const x0 = ev.clientX, y0 = ev.clientY; let fantasma = null;
      const mv = e => {
        if (!fantasma && Math.hypot(e.clientX - x0, e.clientY - y0) > 6) { fantasma = document.createElement('div'); fantasma.className = 'fantasmaComp'; fantasma.textContent = it.ico + ' ' + it.n; document.body.appendChild(fantasma); }
        if (fantasma) { fantasma.style.left = e.clientX + 8 + 'px'; fantasma.style.top = e.clientY + 8 + 'px'; }
      };
      const up = e => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        if (fantasma) { fantasma.remove(); const r = lienzo().getBoundingClientRect(); if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { const p = aMundo(e.clientX, e.clientY); poner(p.x - 20, p.y - 14); } }
        else { const p = centroVisible(); desfaseNuevo = (desfaseNuevo + 24) % 120; poner(p.x + desfaseNuevo, p.y + desfaseNuevo); }
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
  });
}

/* ===== 04b_ordenar_modulos.js ===== */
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
function exportarModulo(id) { const n = nodoPorId(id); descargar((n.v.mod.nombre || 'modulo').replace(/[\\/:*?"<>|]+/g, '_') + '.modulo.json', JSON.stringify({ app: 'Nodo-Muebles', tipo: 'modulo', mod: n.v.mod }, null, 1), 'application/json'); }
function importarModulo(txt) {
  const o = JSON.parse(txt); if (o.tipo !== 'modulo' || !o.mod || !o.mod.grafo) throw new Error('No es un módulo de Nodo-Muebles');
  const l = bibliotecaModulos(), i = l.findIndex(x => x.nombre === o.mod.nombre); if (i >= 0) l[i] = o.mod; else l.push(o.mod);
  guardarBiblioteca(l); pestanaCinta = 'modulo'; construirCinta(); aviso('Módulo «' + o.mod.nombre + '» añadido a la biblioteca');
}
function quitarDeBiblioteca(nombre) { guardarBiblioteca(bibliotecaModulos().filter(m => m.nombre !== nombre)); construirCinta(); }
function agregarModulo(mod, x, y) { return agregarNodo('modulo', x, y, { mod: JSON.parse(JSON.stringify(mod)) }); }

/* ===== 05_tres.js ===== */
/* ===================== VISTA 3D ===================== */
let renderer, escena, camara, controles, pmrem, envSala, luzSol, luzCielo, sueloSombra, rejilla, grupoModelo, grupoCotas;
let modo3D = 'solido', apertura = 0, verCotas3D = true, verTaladros = true, contexto3D = true;
const cacheGeoTal = new Map(), cacheMatTal = new Map();
const geoTaladro = d => { if (!cacheGeoTal.has(d)) cacheGeoTal.set(d, new T.CircleGeometry(d / 2, 24)); return cacheGeoTal.get(d); };
const COLOR_TALADRO = { espiga: '#2a2a2a', minifix: '#5b3a1a', perno: '#2a2a2a', pasoperno: '#2a2a2a', tornillo: '#1b3c6e', piloto: '#1b3c6e', cazoleta: '#444', placa: '#1b3c6e', soporte: '#6b2a6b' };
const matTaladro = t => { if (!cacheMatTal.has(t)) cacheMatTal.set(t, new T.MeshBasicMaterial({ color: COLOR_TALADRO[t] || '#222', side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); return cacheMatTal.get(t); };
const objPieza = new Map(); // id de pieza → { cont (para abrir), malla, aristas, p }

function iniciar3D() {
  const cv = $('#c3d');
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); }
  catch (e) { contexto3D = false; $('#p3d').insertAdjacentHTML('beforeend', '<div class="sin3d">Este navegador no puede mostrar la vista 3D (WebGL). El lienzo, el plano y las exportaciones funcionan igual.</div>'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  escena = new T.Scene();
  camara = new T.PerspectiveCamera(35, 1, 10, 200000); camara.position.set(1800, 1400, 2600);
  controles = new T.OrbitControls(camara, cv); controles.target.set(400, 400, 200); controles.addEventListener('change', render3D);
  controles.screenSpacePanning = true;
  pmrem = new T.PMREMGenerator(renderer); envSala = pmrem.fromScene(new T.RoomEnvironment(), .04).texture;
  escena.add(new T.HemisphereLight(0xffffff, 0xb8b0a2, .9));
  luzSol = new T.DirectionalLight(0xfff6ea, 2.1); luzSol.castShadow = true; luzSol.shadow.mapSize.set(2048, 2048); luzSol.shadow.bias = -.0004; luzSol.shadow.normalBias = 1.5; luzSol.shadow.radius = 3;
  escena.add(luzSol, luzSol.target);
  sueloSombra = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: .18 })); sueloSombra.rotation.x = -Math.PI / 2; sueloSombra.receiveShadow = true; escena.add(sueloSombra);
  grupoModelo = new T.Group(); grupoCotas = new T.Group(); escena.add(grupoModelo, grupoCotas);
  new ResizeObserver(redimensionar3D).observe($('#p3d'));
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); });
  // selección: clic en una pieza → su nodo
  let abajo = null;
  cv.addEventListener('pointerdown', e => { abajo = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', e => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 4 || e.button !== 0) return;
    const p = piezaBajo(e);
    if (p) { const id = nodoDePieza(p); seleccion.clear(); if (id) seleccion.add(id); cableSel = null; marcarSeleccion(); if (id) irANodo(id); infoPieza(p); }
    else { seleccion.clear(); resaltePiezas.clear(); marcarSeleccion(); $('#info3d').textContent = ''; }
  });
  cv.addEventListener('pointermove', e => { if (e.buttons) return; const p = piezaBajo(e); cv.style.cursor = p ? 'pointer' : ''; $('#pista3d').style.display = p ? 'block' : 'none'; if (p) { const pi = $('#pista3d'); pi.textContent = p.nombre + ' · ' + medidasPieza(p).txt + ' · ' + infoMat(p.mat).n; const r = cv.getBoundingClientRect(); pi.style.left = (e.clientX - r.left + 14) + 'px'; pi.style.top = (e.clientY - r.top + 14) + 'px'; } });
  cv.addEventListener('pointerleave', () => { $('#pista3d').style.display = 'none'; });
  aplicarTema3D(); redimensionar3D();
}
function infoPieza(p) { $('#info3d').textContent = `${p.nombre} · ${medidasPieza(p).txt} mm · ${infoMat(p.mat).n} · nodo «${(nodoPorId(nodoDePieza(p)) || {}).nom || (defDe(nodoPorId(nodoDePieza(p))) || {}).n || ''}»`; }
const ray = new (window.THREE ? THREE.Raycaster : Object)();
function piezaBajo(e) {
  if (!contexto3D) return null;
  const r = $('#c3d').getBoundingClientRect(), m = new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(m, camara);
  const mallas = []; objPieza.forEach(o => mallas.push(o.malla));
  const h = ray.intersectObjects(mallas, false)[0];
  return h ? h.object.userData.p : null;
}
function redimensionar3D() {
  if (!contexto3D) return;
  const c = $('#p3d'), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); render3D();
}
function aplicarTema3D() {
  if (!contexto3D) return;
  const css = getComputedStyle(document.documentElement);
  escena.background = new T.Color(css.getPropertyValue('--vista').trim() || '#f6f6f4');
  if (rejilla) { escena.remove(rejilla); rejilla.geometry.dispose(); }
  const oscuro = document.documentElement.dataset.theme === 'dark';
  rejilla = new T.GridHelper(8000, 80, oscuro ? 0x4a5663 : 0xc9ccd1, oscuro ? 0x2c343d : 0xe3e5e8); rejilla.position.y = -.5; escena.add(rejilla);
  construir3D();
}
let pedido3D = false;
function render3D() {
  if (!contexto3D || pedido3D) return; pedido3D = true;
  requestAnimationFrame(() => { pedido3D = false; renderer.render(escena, camara); colocarEtiquetasCotas(); });
}

/* ---------- materiales ---------- */
const cacheMat = new Map(), cacheTex = new Map(), pbrPedidas = new Set();
function cargarScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); }); }
async function cargarPBR(clave) {
  window.TEXTURAS_PBR = window.TEXTURAS_PBR || {};
  if (!TEXTURAS_PBR[clave]) await cargarScript('assets/texturas/pbr/' + clave + '.js');
  const b = TEXTURAS_PBR[clave];
  if (b && b.base && !TEXTURAS_PBR[b.base]) await cargarScript('assets/texturas/pbr/' + b.base + '.js');
  return b;
}
function texturaDe(src, clave, datos) {
  if (cacheTex.has(clave)) return cacheTex.get(clave);
  const t = new T.TextureLoader().load(src, () => { render3D(); });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = datos ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8;
  cacheTex.set(clave, t); return t;
}
function materialPara(mk, modoM, resaltado) {
  const clave = mk + '|' + modoM + '|' + (resaltado ? 1 : 0);
  if (cacheMat.has(clave)) return cacheMat.get(clave);
  const m = infoMat(mk); let mat;
  const col = mk === '__rojo' ? '#d23a2a' : resaltado ? '#3fae5a' : m.hex;
  if (modoM === 'realista' && !resaltado) {
    if (m.tipo === 'madera') {
      const b = window.TEXTURAS_PBR && TEXTURAS_PBR[m.pbr];
      if (b) {
        const base = b.base ? TEXTURAS_PBR[b.base] : b;
        mat = new T.MeshPhysicalMaterial({ map: texturaDe(b.color, m.pbr + ':c'), normalMap: base && base.normal ? texturaDe(base.normal, (b.base || m.pbr) + ':n', true) : null,
          roughnessMap: base && base.rough ? texturaDe(base.rough, (b.base || m.pbr) + ':r', true) : null, roughness: .9, clearcoat: .25, clearcoatRoughness: .35, specularIntensity: .5 });
        mat.userData.cm = b.cm || 100;
      } else {
        if (!pbrPedidas.has(m.pbr)) { pbrPedidas.add(m.pbr); cargarPBR(m.pbr).then(() => { cacheMat.forEach((v, k) => { if (k.startsWith(mk + '|realista')) { v.dispose(); cacheMat.delete(k); } }); construir3D(); }).catch(e => aviso(e.message)); }
        return new T.MeshStandardMaterial({ color: m.hex, roughness: .7 }); // provisional, sin guardar en la caché
      }
    } else if (m.tipo === 'metal') mat = new T.MeshPhysicalMaterial({ color: m.hex, metalness: m.metal, roughness: m.rough });
    else if (m.tipo === 'cristal') mat = new T.MeshPhysicalMaterial({ color: m.hex, metalness: 0, roughness: .04, transmission: .92, thickness: 6, ior: 1.5, transparent: true });
    else mat = new T.MeshPhysicalMaterial({ color: m.hex, roughness: m.rough, clearcoat: m.rough < .35 ? .6 : 0, clearcoatRoughness: .15, specularIntensity: .5 });
  } else {
    const transp = modoM === 'transp' || m.tipo === 'cristal';
    mat = new T.MeshStandardMaterial({ color: col, roughness: m.tipo === 'metal' ? .4 : .78, metalness: m.tipo === 'metal' ? .5 : 0,
      transparent: transp, opacity: modoM === 'transp' ? (resaltado ? .7 : .22) : m.tipo === 'cristal' ? .35 : 1, depthWrite: !transp,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, visible: modoM !== 'aristas' || resaltado });
    if (resaltado) mat.emissive = new T.Color(mk === '__rojo' ? '#5a1010' : '#1d5a2a');
  }
  cacheMat.set(clave, mat); return mat;
}
// en el modo realista se cargan las maderas escaneadas que usa el mueble
function pedirTexturasModelo() { for (const p of MODELO) { const m = infoMat(p.mat); if (m.tipo === 'madera' && !pbrPedidas.has(m.pbr)) materialPara(p.mat, 'realista', false); } }

/* ---------- geometría de una pieza ---------- */
function hashTxt(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
function matrizInc(p) { // giros de una pieza inclinada, como matriz
  const M = new T.Matrix4();
  for (const r of p.inc || []) { const t = new T.Matrix4().makeTranslation(...r.piv), ti = new T.Matrix4().makeTranslation(-r.piv[0], -r.piv[1], -r.piv[2]), R = r.eje === 'x' ? new T.Matrix4().makeRotationX(r.ang) : new T.Matrix4().makeRotationZ(r.ang); M.premultiply(ti).premultiply(R).premultiply(t); }
  return M;
}
function geometriaPieza(p) {
  if (p.forma === 'cil') {
    const L = p.eje === 'x' ? p.w : p.eje === 'z' ? p.d : p.h, D = p.eje === 'x' ? Math.min(p.h, p.d) : p.eje === 'z' ? Math.min(p.w, p.h) : Math.min(p.w, p.d);
    const g = new T.CylinderGeometry(D / 2, D / 2, L, 36);
    if (p.eje === 'x') g.rotateZ(Math.PI / 2); else if (p.eje === 'z') g.rotateX(Math.PI / 2);
    return g;
  }
  const pf = perfilPieza(p), g = pf ? geometriaPerfil(p, pf) : p.curva ? geometriaCurva(p) : new T.BoxGeometry(p.w, p.h, p.d);
  const g2 = unirSalientes(g, p);
  uvMadera(g2, p);
  return g2;
}
function uvMadera(g, p) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  // coordenadas de textura en mm (1 unidad = 1 m de madera), con la veta a lo largo de la medida mayor; desplazamiento al azar por pieza
  const dims = [p.w, p.h, p.d], veta = dims.indexOf(Math.max(...dims)), du = hashTxt(p.id || p.nombre) * 3, dv = hashTxt((p.id || '') + 'v') * 3;
  for (let i = 0; i < pos.count; i++) {
    const c = [pos.getX(i) + p.w / 2, pos.getY(i) + p.h / 2, pos.getZ(i) + p.d / 2], n = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const ejeN = n.indexOf(Math.max(...n)), enPlano = [0, 1, 2].filter(k => k !== ejeN);
    const ejeU = enPlano.includes(veta) ? veta : enPlano[0], ejeV = enPlano.find(k => k !== ejeU);
    uv.setXY(i, c[ejeU] / 1000 + du, c[ejeV] / 1000 + dv);
  }
  return g;
}
function escalaUV(g, cm) { if (cm && cm !== 100) { const uv = g.attributes.uv, k = 100 / cm; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); } }

/* ---------- construir el modelo ---------- */
function construir3D() {
  if (!contexto3D) return;
  for (const o of objPieza.values()) { o.malla.geometry.dispose(); if (o.aristas) o.aristas.geometry.dispose(); }
  grupoModelo.clear(); objPieza.clear();
  if (modo3D === 'realista') pedirTexturasModelo();
  const oscuro = document.documentElement.dataset.theme === 'dark';
  for (const p of MODELO) {
    const g = geometriaPieza(p), mat = materialPara(p.mat, modo3D, false);
    if (mat.userData.cm) escalaUV(g, mat.userData.cm);
    const malla = new T.Mesh(g, mat); malla.castShadow = modo3D !== 'transp' && modo3D !== 'aristas'; malla.receiveShadow = modo3D === 'realista' || modo3D === 'solido';
    malla.userData.p = p;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2, cz = p.z + p.d / 2, cont = new T.Group();
    if (p.abre && p.abre.t === 'g') { cont.position.fromArray(p.abre.p); malla.position.set(cx - p.abre.p[0], cy - p.abre.p[1], cz - p.abre.p[2]); }
    else malla.position.set(cx, cy, cz);
    if (p.inc && p.inc.length) { malla.matrixAutoUpdate = false; malla.matrix.copy(matrizInc(p)).multiply(new T.Matrix4().makeTranslation(cx, cy, cz)); }
    cont.add(malla);
    mallasCajas(p).forEach(m => malla.add(m));
    if (verTaladros && p.taladros && p.taladros.length) { // taladros: discos oscuros sobre la cara
      const base = p.abre && p.abre.t === 'g' ? p.abre.p : [0, 0, 0];
      for (const h of p.taladros) {
        const disco = new T.Mesh(geoTaladro(h.d), matTaladro(h.tipo));
        disco.position.set(h.c[0] - h.n[0] * .4 - base[0], h.c[1] - h.n[1] * .4 - base[1], h.c[2] - h.n[2] * .4 - base[2]);
        disco.lookAt(disco.position.clone().sub(new T.Vector3(...h.n))); disco.userData.taladro = h; cont.add(disco);
      }
    }
    let aristas = null;
    if (modo3D !== 'realista') {
      aristas = new T.LineSegments(aristasPieza(p, g), new T.LineBasicMaterial({ color: oscuro ? 0xaab4bf : 0x30343a, transparent: modo3D === 'transp', opacity: modo3D === 'transp' ? .55 : 1 }));
      aristas.position.copy(malla.position); if (p.inc && p.inc.length) { aristas.matrixAutoUpdate = false; aristas.matrix.copy(malla.matrix); } cont.add(aristas);
    }
    grupoModelo.add(cont); objPieza.set(p.id, { cont, malla, aristas, p });
  }
  ponerPersona(); aplicarApertura(); resaltar3D(); ajustarEscena(); cotas3D(); render3D();
}
function aplicarApertura() {
  for (const o of objPieza.values()) {
    const a = o.p.abre; if (!a) continue;
    if (a.t === 'g') o.cont.quaternion.setFromAxisAngle(new T.Vector3().fromArray(a.a), a.ang * apertura);
    else if (a.t === 'c' || a.t === 'd') o.cont.position.set(a.v[0] * apertura, a.v[1] * apertura, a.v[2] * apertura);
  }
  render3D();
}
function resaltar3D() {
  if (!contexto3D) return;
  const oscuro = document.documentElement.dataset.theme === 'dark';
  for (const o of objPieza.values()) {
    const rojo = resaltePiezas.has(o.p.id);
    if (rojo) { const m = materialPara('__rojo', modo3D === 'realista' ? 'solido' : modo3D, true); o.malla.material = m; if (o.aristas) o.aristas.material.color.set(0xb02020); continue; }
    const res = [...seleccion].some(id => piezaDeNodo(o.p, id));
    if (modo3D !== 'realista' || res) { const m = materialPara(o.p.mat, res ? (modo3D === 'realista' ? 'solido' : modo3D) : modo3D, res); if (o.malla.material !== m) o.malla.material = m; }
    else { const m = materialPara(o.p.mat, 'realista', false); if (o.malla.material !== m) o.malla.material = m; }
    if (o.aristas) o.aristas.material.color.set(res ? 0x1f8a3c : oscuro ? 0xaab4bf : 0x30343a);
  }
  render3D();
}
function cajaModelo() { return cajaDe(MODELO, true) || { x0: 0, y0: 0, z0: 0, x1: 800, y1: 800, z1: 400 }; }
function ajustarEscena() {
  const b = cajaModelo(), c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), r = Math.max(400, Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2);
  luzSol.position.set(c.x - r * 1.6, c.y + r * 3.2, c.z + r * 2.4); luzSol.target.position.copy(c);
  const s = luzSol.shadow.camera; s.left = s.bottom = -r * 1.6; s.right = s.top = r * 1.6; s.near = r * .5; s.far = r * 8; s.updateProjectionMatrix();
  sueloSombra.scale.set(r * 12, r * 12, 1); sueloSombra.position.set(c.x, Math.min(0, b.y0) - .3, c.z);
  rejilla.position.set(Math.round(c.x / 100) * 100, Math.min(0, b.y0) - .6, Math.round(c.z / 100) * 100);
  const real = modo3D === 'realista';
  escena.environment = real ? envSala : null; escena.environmentIntensity = .75;
  luzSol.intensity = real ? 2.2 : 2.0; sueloSombra.material.opacity = real ? .3 : .16;
  rejilla.visible = !real;
}
function encuadrar3D(dir) {
  const b = Object.assign({}, cajaModelo());
  if (grupoPersona) { const k = new T.Box3().setFromObject(grupoPersona); b.x0 = Math.min(b.x0, k.min.x); b.x1 = Math.max(b.x1, k.max.x); b.y1 = Math.max(b.y1, k.max.y); b.z0 = Math.min(b.z0, k.min.z); b.z1 = Math.max(b.z1, k.max.z); }
  const c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), r = Math.max(300, Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2);
  const d = dir || camara.position.clone().sub(controles.target).normalize();
  const dist = r / Math.sin(T.MathUtils.degToRad(camara.fov / 2)) * 1.05 / Math.min(1, camara.aspect * .9);
  controles.target.copy(c); camara.position.copy(c).addScaledVector(d, dist); camara.near = dist / 100; camara.far = dist * 50; camara.updateProjectionMatrix(); controles.update(); render3D();
}
const VISTAS = { frente: [0, 0, 1], lado: [-1, 0, 0], arriba: [0, 1, .0001], iso: [-.55, .45, .85] };
function vista3D(k) { encuadrar3D(new T.Vector3(...VISTAS[k]).normalize()); }
function cambiarModo3D(m) {
  modo3D = m; $$('#modos3d button').forEach(b => b.classList.toggle('activo', b.dataset.m === m));
  cacheMat.forEach(v => v.dispose()); cacheMat.clear(); construir3D();
}

/* ---------- cotas generales en 3D ---------- */
function cotas3D() {
  grupoCotas.clear(); $('#etiquetas3d').innerHTML = '';
  if (!verCotas3D || !MODELO.length) return;
  const b = cajaModelo(), r = Math.max(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0), o = r * .06, oscuro = document.documentElement.dataset.theme === 'dark';
  const mat = new T.LineBasicMaterial({ color: oscuro ? 0x7fb2f0 : 0x1f6fd1, depthTest: false }), seg = [];
  const linea = (a, z, e1, e2) => { seg.push(...a, ...z); for (const [p, e] of [[a, e1], [z, e2]]) seg.push(...p, p[0] + e[0], p[1] + e[1], p[2] + e[2]); };
  const ancho = [[b.x0, b.y0, b.z1 + o], [b.x1, b.y0, b.z1 + o]], alto = [[b.x0 - o, b.y0, b.z1], [b.x0 - o, b.y1, b.z1]], fondo = [[b.x1 + o, b.y0, b.z0], [b.x1 + o, b.y0, b.z1]];
  linea(ancho[0], ancho[1], [0, 0, -o], [0, 0, -o]); linea(alto[0], alto[1], [o, 0, 0], [o, 0, 0]); linea(fondo[0], fondo[1], [-o, 0, 0], [-o, 0, 0]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(seg, 3));
  const l = new T.LineSegments(g, mat); l.renderOrder = 10; grupoCotas.add(l);
  const et = (pts, v) => { const d = document.createElement('div'); d.className = 'etq3d'; d.textContent = fmt(v); d.dataset.p = JSON.stringify(pts.reduce((a, p) => a.map((x, i) => x + p[i] / 2), [0, 0, 0])); $('#etiquetas3d').appendChild(d); };
  et(ancho, b.x1 - b.x0); et(alto, b.y1 - b.y0); et(fondo, b.z1 - b.z0);
}
function colocarEtiquetasCotas() {
  const c = $('#p3d'), w = c.clientWidth, h = c.clientHeight, v = new T.Vector3();
  $$('#etiquetas3d .etq3d').forEach(d => { v.fromArray(JSON.parse(d.dataset.p)).project(camara); d.style.display = v.z < 1 ? 'block' : 'none'; d.style.left = ((v.x + 1) / 2 * w) + 'px'; d.style.top = ((1 - v.y) / 2 * h) + 'px'; });
}

/* ---------- render fotorrealista (trazado de rayos, three-gpu-pathtracer) ---------- */
function tangentesSeguras(g) {
  if (!g.index || !g.attributes.uv || !g.attributes.normal) return;
  try { g.computeTangents(); } catch (e) { g.setAttribute('tangent', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); }
  const t = g.attributes.tangent, n = g.attributes.normal, v = new T.Vector3(), nn = new T.Vector3();
  for (let i = 0; i < t.count; i++) {
    v.set(t.getX(i), t.getY(i), t.getZ(i)); nn.set(n.getX(i), n.getY(i), n.getZ(i));
    if (!isFinite(v.x + v.y + v.z) || v.lengthSq() < 1e-10) { v.set(1, 0, 0); if (Math.abs(nn.x) > .9) v.set(0, 1, 0); v.sub(nn.clone().multiplyScalar(v.dot(nn))).normalize(); t.setXYZW(i, v.x, v.y, v.z, 1); }
    else if (!isFinite(t.getW(i)) || t.getW(i) === 0) t.setW(i, 1);
  }
}
function cicloramaGeom(c, r, dirAtras) { // fondo de estudio sin fin: el suelo sube en curva detrás del mueble
  const lat = new T.Vector3(-dirAtras.z, 0, dirAtras.x), F = r * 14, s0 = r * 1.15, R = r * 2.2, H = r * 9, A = r * 24, perfil = [[-F, 0], [s0, 0]];
  for (let i = 1; i <= 16; i++) { const t = i / 16 * Math.PI / 2; perfil.push([s0 + R * Math.sin(t), R - R * Math.cos(t)]); }
  perfil.push([s0 + R, H]);
  const nx = 8, pos = [], idx = [], uv = [];
  perfil.forEach(([sp, y], j) => { for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * A; pos.push(c.x + lat.x * x + dirAtras.x * sp, y, c.z + lat.z * x + dirAtras.z * sp); uv.push(i / nx, j / (perfil.length - 1)); } });
  for (let j = 0; j < perfil.length - 1; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function entornoCubo(r2) { const rt = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType }), cc = new T.CubeCamera(.1, 100, rt); cc.update(r2, new T.RoomEnvironment()); return rt; }
function dialogoFoto() {
  if (!contexto3D) return aviso('Sin WebGL no se puede hacer el render');
  if (!MODELO.length) return aviso('No hay ningún mueble que fotografiar');
  modal('Render fotorrealista', `<div class="form">
    <label>Tamaño <select id="fTam"><option value="1280x800">1280 × 800</option><option value="1600x1000" selected>1600 × 1000</option><option value="1920x1200">1920 × 1200</option><option value="1200x1200">1200 × 1200 (cuadrada)</option></select></label>
    <label>Calidad <select id="fCal"><option value="120">Borrador (120 muestras)</option><option value="400" selected>Buena (400)</option><option value="1000">Muy buena (1000)</option></select></label>
    <label>Fondo <input type="color" id="fFondo" value="#e9e6e1"></label>
    <label>Puertas y cajones <select id="fAbre"><option value="vista">Como en la vista</option><option value="0">Cerrados</option></select></label></div>
    <p class="nota">Usa el encuadre de la vista 3D y los materiales del modo «Realista» (madera escaneada). Calcula la luz rebotando por la escena: tarda más, pero da sombras suaves y reflejos reales.</p>`,
  [{ txt: 'Cancelar' }, { txt: '📷 Hacer render', primario: true, mantener: true, fn: () => { const [w, h] = $('#fTam').value.split('x').map(Number); renderFoto(w, h, +$('#fCal').value, $('#fFondo').value, $('#fAbre').value); } }], '460px');
}
async function renderFoto(W, H, N, fondo, abre) {
  let cancelar = false, terminar = false;
  modal('Render fotorrealista…', `<canvas id="cvFoto" class="render"></canvas><div class="progreso"><div id="barraP"></div></div><p class="nota" id="txtProg">Preparando la escena…</p>`,
    [{ txt: 'Cancelar', fn: () => { cancelar = true; } }, { txt: 'Terminar ya', primario: true, mantener: true, fn: () => { terminar = true; } }], 'min(980px,96vw)');
  const cv = $('#cvFoto'), t0 = performance.now(), modoAnt = modo3D, apAnt = apertura;
  const r2 = new T.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
  let pt = null, cubo = null; const esc2 = new T.Scene(), extras = [];
  try {
    r2.setPixelRatio(1); r2.setSize(W, H, false); r2.toneMapping = T.ACESFilmicToneMapping; r2.toneMappingExposure = 1; r2.outputColorSpace = T.SRGBColorSpace;
    // materiales realistas (y espera a las maderas escaneadas)
    await Promise.all([...new Set(MODELO.map(p => infoMat(p.mat)).filter(m => m.tipo === 'madera').map(m => m.pbr))].map(k => cargarPBR(k).catch(() => null)));
    if (abre === '0') apertura = 0;
    const porMat = new Map();
    for (const p of MODELO) {
      const mat = materialPara(p.mat, 'realista', false), g = geometriaPieza(p); if (mat.userData.cm) escalaUV(g, mat.userData.cm);
      const cont = new T.Group(), m = new T.Mesh(g, mat), cx = p.x + p.w / 2, cy = p.y + p.h / 2, cz = p.z + p.d / 2;
      if (p.abre && p.abre.t === 'g') { cont.position.fromArray(p.abre.p); m.position.set(cx - p.abre.p[0], cy - p.abre.p[1], cz - p.abre.p[2]); cont.quaternion.setFromAxisAngle(new T.Vector3().fromArray(p.abre.a), p.abre.ang * apertura); }
      else { m.position.set(cx, cy, cz); if (p.abre && (p.abre.t === 'c' || p.abre.t === 'd')) cont.position.set(...p.abre.v.map(x => x * apertura)); }
      if (p.inc && p.inc.length) { m.matrixAutoUpdate = false; m.matrix.copy(matrizInc(p)).multiply(new T.Matrix4().makeTranslation(cx, cy, cz)); }
      cont.add(m); cont.updateMatrixWorld(true);
      const gn = g.index ? g.toNonIndexed() : g.clone(); gn.applyMatrix4(m.matrixWorld); g.dispose();
      if (!porMat.has(mat)) porMat.set(mat, []); porMat.get(mat).push(gn);
    }
    for (const [mat, gs] of porMat) { // una malla por material
      const geo = new T.BufferGeometry();
      for (const [k, tam] of [['position', 3], ['normal', 3], ['uv', 2]]) { const tot = gs.reduce((a, g) => a + g.attributes[k].array.length, 0), arr = new Float32Array(tot); let off = 0; for (const g of gs) { arr.set(g.attributes[k].array, off); off += g.attributes[k].array.length; } geo.setAttribute(k, new T.BufferAttribute(arr, tam)); }
      const nv = geo.attributes.position.count, ind = new Uint32Array(nv); for (let i = 0; i < nv; i++) ind[i] = i; geo.setIndex(new T.BufferAttribute(ind, 1));
      tangentesSeguras(geo); gs.forEach(g => g.dispose());
      const m = new T.Mesh(geo, mat); esc2.add(m); extras.push(m);
    }
    const b = cajaModelo(), c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), r = Math.max(300, Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2);
    const cam = new T.PhysicalCamera(); cam.copy(camara); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.fStop = Infinity; cam.updateMatrixWorld();
    const dirAtras = controles.target.clone().sub(camara.position).setY(0); if (dirAtras.lengthSq() < 1e-6) dirAtras.set(0, 0, -1); dirAtras.normalize();
    const ciclo = new T.Mesh(cicloramaGeom(new T.Vector3(c.x, Math.min(0, b.y0), c.z), r, dirAtras), new T.MeshStandardMaterial({ color: new T.Color(fondo), roughness: .9 }));
    ciclo.position.y = Math.min(0, b.y0); tangentesSeguras(ciclo.geometry); esc2.add(ciclo); extras.push(ciclo);
    const dist = r * 4, lado = 2 * dist * Math.tan(.15), dirL = new T.Vector3(-.5, .75, .55).normalize();
    const area = new T.RectAreaLight(0xfff4e8, 2.4 * dist * dist / (lado * lado), lado, lado); area.position.copy(c).addScaledVector(dirL, dist); area.lookAt(c); esc2.add(area);
    cubo = entornoCubo(r2); esc2.environment = cubo.texture; esc2.environmentIntensity = .45; esc2.background = new T.Color(fondo);
    pt = new T.WebGLPathTracer(r2);
    pt.renderToCanvas = false; pt.rasterizeScene = false; pt.renderDelay = 0; pt.minSamples = 0; pt.fadeDuration = 0; pt.bounces = 5; pt.transmissiveBounces = 6;
    pt.tiles.set(Math.min(8, Math.max(2, Math.ceil(Math.sqrt(W * H / 150000)))), Math.min(8, Math.max(2, Math.ceil(Math.sqrt(W * H / 150000)))));
    $('#txtProg').textContent = 'Compilando el trazador en la tarjeta gráfica (la primera vez puede tardar)…';
    await new Promise(res => setTimeout(res, 40));
    pt.setScene(esc2, cam);
    const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), mq = new T.MeshBasicMaterial({ map: pt.target.texture, toneMapped: true, depthTest: false, depthWrite: false }), escQ = new T.Scene();
    escQ.add(new T.Mesh(new T.PlaneGeometry(2, 2), mq));
    const pintar = () => { r2.setRenderTarget(null); r2.render(escQ, ortho); };
    let ultimo = 0;
    while (pt.samples < N && !cancelar && !terminar && $('#cvFoto')) {
      pt.renderSample();
      const ahora = performance.now();
      if (ahora - ultimo > 250) {
        ultimo = ahora; mq.map = pt.target.texture; pintar();
        const pct = Math.min(1, pt.samples / N), t = (ahora - t0) / 1000;
        $('#barraP').style.width = (pct * 100) + '%';
        $('#txtProg').textContent = `Muestras ${Math.floor(pt.samples)} de ${N}` + (pct > .02 ? ` · quedan ~${Math.max(0, Math.round(t / pct - t))} s` : '');
        await new Promise(res => setTimeout(res, 0));
      }
    }
    if (cancelar || !$('#cvFoto') || pt.samples < 1) { cerrarModal(); aviso('Render cancelado'); return; }
    mq.map = pt.target.texture; pintar();
    const blob = await new Promise(res => cv.toBlob(res, 'image/png')), url = URL.createObjectURL(blob), seg = ((performance.now() - t0) / 1000).toFixed(0);
    modal(`Render · ${W} × ${H} px · ${Math.floor(pt.samples)} muestras · ${seg} s`, `<img class="render" src="${url}" alt="Render">`,
      [{ txt: 'Cerrar' }, { txt: '💾 Guardar PNG', primario: true, mantener: true, fn: () => descargar(nombreArchivo() + `_${W}x${H}.png`, blob) }], 'min(1100px,96vw)');
  } catch (err) {
    console.error(err); cerrarModal(); aviso('Error en el render fotorrealista: ' + err.message, 8000);
  } finally {
    apertura = apAnt; modo3D = modoAnt;
    for (const o of extras) { o.geometry.dispose(); if (o === extras[extras.length - 1] && o.material) o.material.dispose(); }
    if (pt) pt.dispose(); if (cubo) cubo.dispose();
    r2.dispose(); r2.forceContextLoss && r2.forceContextLoss();
    render3D();
  }
}

/* ===== 06_plano.js ===== */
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

/* ===== 06b_corte.js ===== */
/* ===================== OPTIMIZACIÓN DE CORTE Y G-CODE =====================
   Las piezas planas (a medida de corte) se colocan en tableros con el algoritmo «MaxRects» (mejor ajuste por el lado corto).
   Cada material y grosor va en sus propios tableros. La madera no se gira (respeta la veta) salvo que se diga. */
const OPC_CORTE = { tam: '2440x1220', L: 2440, A: 1220, corte: 4, margen: 10, veta: true, precio: {}, gc: { fresa: 6, pasada: 7, avance: 4000, bajada: 1000, rpm: 18000, zseg: 15, sobre: .5, orden: 'pequenas' } };
const TAMANOS_TABLERO = [['2440x1220', '2440 × 1220'], ['2750x1830', '2750 × 1830 (melamina)'], ['2800x2070', '2800 × 2070'], ['2500x1250', '2500 × 1250'], ['3050x1220', '3050 × 1220'], ['otro', 'Otro…']];
class MaxRects {
  constructor(W, H) { this.W = W; this.H = H; this.libres = [{ x: 0, y: 0, w: W, h: H }]; this.usados = []; }
  buscar(w, h, girar) {
    let mejor = null;
    const prueba = (w_, h_, rot) => { for (const f of this.libres) if (w_ <= f.w + 1e-6 && h_ <= f.h + 1e-6) { const s1 = Math.min(f.w - w_, f.h - h_), s2 = Math.max(f.w - w_, f.h - h_); if (!mejor || s1 < mejor.s1 || (s1 === mejor.s1 && s2 < mejor.s2)) mejor = { x: f.x, y: f.y, w: w_, h: h_, rot, s1, s2 }; } };
    prueba(w, h, false); if (girar && w !== h) prueba(h, w, true);
    return mejor;
  }
  colocar(n) {
    const nuevos = [];
    this.libres = this.libres.filter(f => {
      if (n.x >= f.x + f.w || n.x + n.w <= f.x || n.y >= f.y + f.h || n.y + n.h <= f.y) return true;
      if (n.x > f.x) nuevos.push({ x: f.x, y: f.y, w: n.x - f.x, h: f.h });
      if (n.x + n.w < f.x + f.w) nuevos.push({ x: n.x + n.w, y: f.y, w: f.x + f.w - n.x - n.w, h: f.h });
      if (n.y > f.y) nuevos.push({ x: f.x, y: f.y, w: f.w, h: n.y - f.y });
      if (n.y + n.h < f.y + f.h) nuevos.push({ x: f.x, y: n.y + n.h, w: f.w, h: f.y + f.h - n.y - n.h });
      return false;
    });
    this.libres.push(...nuevos.filter(r => r.w > .5 && r.h > .5));
    this.libres = this.libres.filter((a, i) => !this.libres.some((b, j) => j !== i && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h && (j < i || a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h)));
    this.usados.push(n);
  }
}
function optimizarCorte(piezas) {
  const O = OPC_CORTE, d = despiece(piezas), grupos = new Map();
  for (const f of d.filas) {
    if (f.cil || infoMat(f.matK).tipo === 'cristal') continue;
    const k = f.matK + '|' + f.grueso;
    if (!grupos.has(k)) grupos.set(k, { k, matK: f.matK, mat: f.mat, grueso: f.grueso, madera: f.madera, piezas: [] });
    for (const p of f.piezas) { const pp = piezaPlana(p); grupos.get(k).piezas.push({ p, pp, num: f.num, w: pp.largo, h: pp.ancho }); }
  }
  const res = [];
  const Wu = O.L - 2 * O.margen + O.corte, Hu = O.A - 2 * O.margen + O.corte;
  for (const g of grupos.values()) {
    const girar = !(O.veta && g.madera), hojas = [], fuera = [];
    g.piezas.sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
    for (const it of g.piezas) {
      const w = it.w + O.corte, h = it.h + O.corte;
      let sitio = null, hoja = null;
      for (const H of hojas) { const s = H.mr.buscar(w, h, girar); if (s && (!sitio || s.s1 < sitio.s1)) { sitio = s; hoja = H; } }
      if (!sitio) { const H = { mr: new MaxRects(Wu, Hu), piezas: [] }; const s = H.mr.buscar(w, h, girar); if (!s) { fuera.push(it); continue; } hojas.push(H); sitio = s; hoja = H; }
      hoja.mr.colocar(sitio);
      hoja.piezas.push(Object.assign({}, it, { x: O.margen + sitio.x, y: O.margen + sitio.y, rot: sitio.rot, cw: sitio.rot ? it.h : it.w, ch: sitio.rot ? it.w : it.h }));
    }
    const area = g.piezas.reduce((a, it) => a + it.w * it.h, 0);
    res.push({ ...g, hojas: hojas.map(H => ({ piezas: H.piezas, uso: H.piezas.reduce((a, q) => a + q.w * q.h, 0) / (O.L * O.A) })), fuera, uso: hojas.length ? area / (hojas.length * O.L * O.A) : 0, girar });
  }
  return res;
}
// coordenadas de un taladro de la pieza en el tablero (la pieza puede ir girada 90°)
function taladroEnTablero(q, h) { return q.rot ? [q.x + (q.cw - h.v), q.y + h.u] : [q.x + h.u, q.y + h.v]; }

/* ---------- pantalla ---------- */
function svgTablero(gr, H, ancho) {
  const O = OPC_CORTE, k = ancho / O.L, n = v => (v * k).toFixed(1), alto = O.A * k;
  let s = `<svg viewBox="0 0 ${ancho} ${alto.toFixed(1)}" class="tableroSVG"><rect width="${ancho}" height="${alto.toFixed(1)}" fill="${infoMat(gr.matK).hex}" fill-opacity=".18" stroke="#888"/>`;
  for (const q of H.piezas) {
    const y = O.A - q.y - q.ch; // el origen del tablero, abajo a la izquierda
    s += `<g><rect x="${n(q.x)}" y="${n(y)}" width="${n(q.cw)}" height="${n(q.ch)}" fill="${infoMat(gr.matK).hex}" fill-opacity=".75" stroke="#222" stroke-width=".8"/>`;
    for (const h of q.pp.taladros) if (h.cara !== 'canto') { const [tx, ty] = taladroEnTablero(q, h); s += `<circle cx="${n(tx)}" cy="${n(O.A - ty)}" r="${Math.max(.8, h.d / 2 * k).toFixed(1)}" fill="${h.cara === 'B' ? 'none' : '#333'}" stroke="#333" stroke-width=".5"/>`; }
    const fs = Math.min(12, q.cw * k / 4, q.ch * k / 2.2);
    if (fs > 4) s += `<text x="${n(q.x + q.cw / 2)}" y="${n(y + q.ch / 2)}" font-size="${fs.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" fill="#111">${q.num}</text>`;
    s += `<title>${esc(q.num + '. ' + q.p.nombre + ' · ' + fmt(q.w) + ' × ' + fmt(q.h) + (q.rot ? ' (girada)' : ''))}</title></g>`;
  }
  return s + '</svg>';
}
let corteActual = null;
function pintarCorte() {
  const z = $('#zonaCorte'), O = OPC_CORTE;
  if (!MODELO.length) { z.innerHTML = '<p class="vacio">No hay piezas.</p>'; return; }
  corteActual = optimizarCorte(MODELO);
  let h = '', tot = 0, totT = 0;
  for (const gr of corteActual) {
    const pr = +O.precio[gr.k] || 0; tot += pr * gr.hojas.length; totT += gr.hojas.length;
    h += `<div class="grupoCorte"><h4><span class="muestra" style="background:${infoMat(gr.matK).hex}"></span>${esc(gr.mat)} · ${fmt(gr.grueso)} mm — ${gr.hojas.length} tablero${gr.hojas.length === 1 ? '' : 's'} · aprovechamiento ${Math.round(gr.uso * 100)} %${gr.girar ? '' : ' · sin girar (veta)'}
      <label class="precio">€/tablero <input type="number" min="0" step="1" data-precio="${esc(gr.k)}" value="${pr || ''}" placeholder="0"></label></h4>`;
    if (gr.fuera.length) h += `<p class="err">No caben en el tablero: ${gr.fuera.map(it => it.num + '. ' + esc(it.p.nombre) + ' (' + fmt(it.w) + ' × ' + fmt(it.h) + ')').join(', ')}</p>`;
    gr.hojas.forEach((H, i) => { h += `<div class="hojaCorte"><div class="tit">Tablero ${i + 1} de ${gr.hojas.length} · ${H.piezas.length} piezas · ${Math.round(H.uso * 100)} %</div>${svgTablero(gr, H, 520)}</div>`; });
    h += '</div>';
  }
  h += `<p class="nota"><b>${totT} tableros</b>${tot ? ` · ${fmt(tot)} € en tablero` : ''}. Tablero de ${O.L} × ${O.A} mm, ${O.margen} mm de margen y ${O.corte} mm de corte de sierra. Los números son los del despiece; las piezas van a medida de corte. Los círculos negros son taladros en la cara de arriba; los blancos, en la de abajo (hay que dar la vuelta a la pieza).</p>`;
  z.innerHTML = h;
  z.querySelectorAll('[data-precio]').forEach(i => i.onchange = () => { O.precio[i.dataset.precio] = +i.value || 0; G.corte = Object.assign({}, OPC_CORTE); guardarLocalPronto(); pintarCorte(); });
}
function iniciarCorte() {
  const O = OPC_CORTE;
  $('#cTam').innerHTML = TAMANOS_TABLERO.map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
  const leer = () => {
    const t = $('#cTam').value; $('#cTamOtro').classList.toggle('oculto', t !== 'otro');
    if (t !== 'otro') { [O.L, O.A] = t.split('x').map(Number); $('#cL').value = O.L; $('#cA').value = O.A; } else { O.L = Math.max(300, +$('#cL').value || 2440); O.A = Math.max(300, +$('#cA').value || 1220); }
    O.tam = t; O.corte = Math.max(0, +$('#cKerf').value || 0); O.margen = Math.max(0, +$('#cMargen').value || 0); O.veta = $('#cVeta').checked;
    G.corte = JSON.parse(JSON.stringify(O)); guardarLocalPronto(); pintarCorte();
  };
  ['#cTam', '#cL', '#cA', '#cKerf', '#cMargen', '#cVeta'].forEach(s => $(s).addEventListener('change', leer));
  $('#bCortePDF').onclick = exportarCortePDF; $('#bCorteDXF').onclick = exportarCorteDXF; $('#bGcode').onclick = dialogoGcode;
}
function pintarOpcionesCorte() { // al abrir un diseño, sus opciones de corte
  if (G.corte) Object.assign(OPC_CORTE, JSON.parse(JSON.stringify(G.corte)));
  const O = OPC_CORTE; $('#cTam').value = O.tam; $('#cL').value = O.L; $('#cA').value = O.A; $('#cKerf').value = O.corte; $('#cMargen').value = O.margen; $('#cVeta').checked = O.veta; $('#cTamOtro').classList.toggle('oculto', O.tam !== 'otro');
}

/* ---------- PDF y DXF de los tableros ---------- */
function exportarCortePDF() {
  const R = optimizarCorte(MODELO), O = OPC_CORTE, mm = 72 / 25.4, n = v => (+v).toFixed(3), pags = [];
  for (const gr of R) gr.hojas.forEach((H, i) => {
    const W = 297, Hh = 210, k = Math.min((W - 24) / O.L, (Hh - 40) / O.A), ox = 12, oy = 14;
    let C = '0 G 0 g\n';
    C += pdfTexto(`${G.nombre || 'Mueble'} · ${gr.mat} ${fmt(gr.grueso)} mm · tablero ${i + 1} de ${gr.hojas.length} (${O.L} × ${O.A}) · ${H.piezas.length} piezas · ${Math.round(H.uso * 100)} %`, 12 * mm, (Hh - 12) * mm, 3.6, 'i', 0, true);
    const R_ = (x, y, w, h, lw, rgb) => { C += `${rgb ? rgb + ' rg ' : ''}${n(lw * mm)} w ${n((ox + x * k) * mm)} ${n((oy + y * k) * mm)} ${n(w * k * mm)} ${n(h * k * mm)} re ${rgb ? 'B' : 'S'}\n0 g\n`; };
    R_(0, 0, O.L, O.A, .4);
    for (const q of H.piezas) {
      R_(q.x, q.y, q.cw, q.ch, .25, '0.93 0.93 0.93');
      for (const h of q.pp.taladros) if (h.cara !== 'canto') { const [tx, ty] = taladroEnTablero(q, h), r = Math.max(.25, h.d / 2 * k); C += `${n((ox + tx * k + r) * mm)} ${n((oy + ty * k) * mm)} m ${n((ox + tx * k - r) * mm)} ${n((oy + ty * k) * mm)} l ${n((ox + tx * k) * mm)} ${n((oy + ty * k - r) * mm)} m ${n((ox + tx * k) * mm)} ${n((oy + ty * k + r) * mm)} l S\n`; }
      const fs = Math.min(3, q.cw * k / 8, q.ch * k / 3);
      if (fs > 1.2) {
        C += pdfTexto(q.num + '. ' + q.p.nombre, (ox + (q.x + q.cw / 2) * k) * mm, (oy + (q.y + q.ch / 2) * k + fs * .3) * mm, fs, 'c');
        C += pdfTexto(fmt(q.w) + ' × ' + fmt(q.h), (ox + (q.x + q.cw / 2) * k) * mm, (oy + (q.y + q.ch / 2) * k - fs * 1.1) * mm, fs * .85, 'c');
      }
    }
    C += pdfTexto('Origen abajo a la izquierda. Medidas de corte en mm; corte de sierra ' + O.corte + ' mm, margen ' + O.margen + ' mm. Las cruces son taladros.', 12 * mm, 7 * mm, 2.4, 'i');
    pags.push({ w: W, h: Hh, C });
  });
  if (!pags.length) return aviso('No hay piezas que cortar');
  descargar(nombreArchivo() + '_hojas_de_corte.pdf', pdfDocumento(pags), 'application/pdf');
}
function exportarCorteDXF() {
  const R = optimizarCorte(MODELO), O = OPC_CORTE, ents = [], capas = { TABLERO: { lw: .3, col: '#888', aci: 8 }, ROTULOS: { lw: .18, col: '#555', aci: 8 } }; let oy = 0;
  for (const gr of R) gr.hojas.forEach((H, i) => {
    const capa = ('CORTE_' + gr.matK + '_' + fmt(gr.grueso)).toUpperCase().replace(/[^A-Z0-9_]/g, '_'); capas[capa] = capas[capa] || { lw: .3, col: '#000', aci: 7 };
    ents.push({ t: 'P', pts: [[0, oy], [O.L, oy], [O.L, oy + O.A], [0, oy + O.A]], capa: 'TABLERO' }, { t: 'T', p: [0, oy + O.A + 20], s: `${gr.mat} ${fmt(gr.grueso)} mm · tablero ${i + 1}/${gr.hojas.length}`, hReal: 25, al: 'i', capa: 'ROTULOS' });
    for (const q of H.piezas) {
      ents.push({ t: 'P', pts: [[q.x, oy + q.y], [q.x + q.cw, oy + q.y], [q.x + q.cw, oy + q.y + q.ch], [q.x, oy + q.y + q.ch]], capa });
      for (const h of q.pp.taladros) if (h.cara !== 'canto') { const [tx, ty] = taladroEnTablero(q, h), cp = capaTaladro(h); capas[cp] = capas[cp] || { lw: .25, col: '#c00', aci: h.cara === 'B' ? 6 : 1 }; ents.push({ t: 'C', c: [tx, oy + ty], r: h.d / 2, capa: cp }); }
      ents.push({ t: 'T', p: [q.x + q.cw / 2, oy + q.y + q.ch / 2], s: q.num + '. ' + q.p.nombre, hReal: clamp(Math.min(q.cw, q.ch) / 7, 5, 24), al: 'c', capa: 'ROTULOS' });
    }
    oy += O.A + 150;
  });
  if (!ents.length) return aviso('No hay piezas que cortar');
  descargar(nombreArchivo() + '_tableros.dxf', textoDXF(ents, capas, true), 'application/dxf');
  aviso('Tableros con las piezas colocadas (1:1, mm): para el CAM de la CNC');
}

/* ---------- G-code ISO para la CNC (un programa por tablero) ---------- */
function dialogoGcode() {
  const g = OPC_CORTE.gc;
  modal('G-code para la CNC', `<div class="form">
    <label>Fresa de contorno (Ø mm) <input type="number" id="gFresa" value="${g.fresa}" min="1" step="0.5"></label>
    <label>Profundidad por pasada <input type="number" id="gPasada" value="${g.pasada}" min="0.5" step="0.5"></label>
    <label>Sobrecorte (mm bajo la pieza) <input type="number" id="gSobre" value="${g.sobre}" min="0" step="0.1"></label>
    <label>Avance (mm/min) <input type="number" id="gAvance" value="${g.avance}" min="10" step="100"></label>
    <label>Avance de bajada <input type="number" id="gBajada" value="${g.bajada}" min="10" step="50"></label>
    <label>Revoluciones (rpm) <input type="number" id="gRpm" value="${g.rpm}" min="100" step="500"></label>
    <label>Z de seguridad <input type="number" id="gZseg" value="${g.zseg}" min="1" step="1"></label></div>
    <p class="nota">Un programa por tablero (ISO, G90, mm). Origen: esquina de abajo a la izquierda del tablero, Z0 en la cara de arriba. Primero taladra (G81, una broca por diámetro, T2, T3…) y después corta el contorno de cada pieza con la fresa T1 por fuera (trayectoria ya compensada, sin G41/G42), de las piezas pequeñas a las grandes. Los taladros de canto y los de la cara de abajo no se hacen: salen como comentario. Revisa el programa en el simulador antes de cortar.</p>`,
  [{ txt: 'Cancelar' }, { txt: '⇩ Descargar (.zip)', primario: true, fn: () => {
    Object.assign(g, { fresa: +$('#gFresa').value || 6, pasada: +$('#gPasada').value || 6, sobre: Math.max(0, +$('#gSobre').value), avance: +$('#gAvance').value || 3000, bajada: +$('#gBajada').value || 800, rpm: +$('#gRpm').value || 18000, zseg: +$('#gZseg').value || 15 });
    G.corte = JSON.parse(JSON.stringify(OPC_CORTE)); guardarLocalPronto();
    const arch = programasGcode(); if (!arch.length) { aviso('No hay piezas que cortar'); return false; }
    descargar(nombreArchivo() + '_gcode.zip', zip(arch)); aviso(arch.length + ' programa' + (arch.length > 1 ? 's' : '') + ' de G-code');
  } }], '520px');
}
// desplaza un polígono d hacia la derecha de su recorrido (por fuera si va en sentido antihorario)
function desplazarPoligono(P, d) {
  const n = P.length, N = P.map((a, i) => { const b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  return P.map((a, i) => { const n1 = N[(i + n - 1) % n], n2 = N[i], m = [n1[0] + n2[0], n1[1] + n2[1]], lm = Math.hypot(m[0], m[1]); if (lm < 1e-6) return [a[0] + n2[0] * d, a[1] + n2[1] * d]; const u = [m[0] / lm, m[1] / lm], k = Math.min(d / Math.max(.3, u[0] * n2[0] + u[1] * n2[1]), 3 * d); return [a[0] + u[0] * k, a[1] + u[1] * k]; });
}
function programasGcode() {
  const R = optimizarCorte(MODELO), O = OPC_CORTE, g = O.gc, f = v => (Math.round(v * 1000) / 1000).toFixed(3).replace(/\.?0+$/, '') || '0', arch = [];
  const sinAcentos = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[()]/g, '').toUpperCase();
  let num = 1;
  for (const gr of R) gr.hojas.forEach((H, i) => {
    const L = [], c = s => L.push('(' + sinAcentos(s) + ')'), r = g.fresa / 2, zFin = -(gr.grueso + g.sobre);
    L.push('%', `O${String(num).padStart(4, '0')}`);
    c(`${G.nombre || 'Mueble'} - ${gr.mat} ${fmt(gr.grueso)} mm - tablero ${i + 1} de ${gr.hojas.length} (${O.L} x ${O.A})`);
    c('Origen: esquina inferior izquierda del tablero, Z0 cara superior'); c('Generado con Nodo-Muebles');
    L.push('G90 G21 G17 G40 G49 G80');
    // taladros por diámetro (solo los de la cara de arriba)
    const porD = new Map(), avisos = [];
    for (const q of H.piezas) for (const h of q.pp.taladros) {
      if (h.cara === 'A' || h.pasante) { const [x, y] = taladroEnTablero(q, h); if (!porD.has(h.d)) porD.set(h.d, []); porD.get(h.d).push({ x, y, prof: h.pasante ? gr.grueso + g.sobre : h.prof }); }
      else avisos.push(`pieza ${q.num} ${q.p.nombre}: taladro D${fmt(h.d)} ${h.cara === 'B' ? 'en la cara de abajo' : 'en el canto'}`);
    }
    let t = 2;
    for (const [d, hs] of [...porD.entries()].sort((a, b) => a[0] - b[0])) {
      L.push('');
      c(`Taladros D${fmt(d)} (${hs.length})`); L.push(`T${t} M6`, `S${Math.round(Math.min(g.rpm, d > 12 ? 4000 : g.rpm))} M3`, `G0 Z${f(g.zseg)}`);
      hs.sort((a, b) => a.y - b.y || a.x - b.x);
      let prof = null;
      for (const h of hs) { if (h.prof !== prof) { L.push(`G0 X${f(h.x)} Y${f(h.y)}`, `G81 X${f(h.x)} Y${f(h.y)} Z${f(-h.prof)} R2 F${f(g.bajada)}`); prof = h.prof; } else L.push(`X${f(h.x)} Y${f(h.y)}`); }
      L.push('G80', `G0 Z${f(g.zseg)}`); t++;
    }
    // contornos, por fuera de cada pieza
    L.push(''); c(`Contornos con fresa D${fmt(g.fresa)}, pasadas de ${fmt(g.pasada)} mm hasta Z${f(zFin)}`);
    L.push('T1 M6', `S${Math.round(g.rpm)} M3`, `G0 Z${f(g.zseg)}`);
    const orden = H.piezas.slice().sort((a, b) => g.orden === 'pequenas' ? a.cw * a.ch - b.cw * b.ch : 0);
    const pasadas = (zf, fn) => { for (let z = -Math.min(g.pasada, -zf); ; z = Math.max(zf, z - g.pasada)) { fn(z); if (z <= zf + 1e-9) break; } };
    const recorrido = P => { L.push(`G0 X${f(P[0][0])} Y${f(P[0][1])}`, 'G0 Z2'); return z => { L.push(`G1 Z${f(z)} F${f(g.bajada)}`); P.slice(1).concat([P[0]]).forEach((p, i) => L.push(`${i ? '' : 'G1 '}X${f(p[0])} Y${f(p[1])}${i ? '' : ' F' + f(g.avance)}`)); }; };
    for (const q of orden) {
      const x0 = q.x - r, y0 = q.y - r, x1 = q.x + q.cw + r, y1 = q.y + q.ch + r;
      c(`Pieza ${q.num}: ${q.p.nombre} ${fmt(q.w)} x ${fmt(q.h)}`);
      const fo = q.pp.forma;
      if (fo) { // pieza con forma: primero los cajeados y agujeros de dentro, luego el contorno (desplazados el radio de la fresa)
        const tab = P => P.map(([u, v]) => taladroEnTablero(q, { u, v }));
        for (const cj of fo.cajeados) {
          if (cj.cara !== 'A') { avisos.push(`pieza ${q.num} ${q.p.nombre}: rebaje en la cara de abajo`); continue; }
          const Q = tab(cj.pts), xs = Q.map(p => p[0]), ys = Q.map(p => p[1]), a0 = Math.min(...xs) + r, a1 = Math.max(...xs) - r, b0 = Math.min(...ys) + r, b1 = Math.max(...ys) - r;
          if (a1 < a0 || b1 < b0) { avisos.push(`pieza ${q.num}: rebaje más estrecho que la fresa`); continue; }
          c(`Rebaje de ${fmt(cj.prof)} mm`); L.push(`G0 X${f(a0)} Y${f(b0)}`, 'G0 Z2');
          pasadas(-cj.prof, z => { L.push(`G1 Z${f(z)} F${f(g.bajada)}`); let ida = true; for (let y = b0; ; y = Math.min(b1, y + r * 1.4)) { L.push(`G1 X${f(ida ? a0 : a1)} Y${f(y)} F${f(g.avance)}`, `X${f(ida ? a1 : a0)}`); ida = !ida; if (y >= b1) break; } L.push(`G1 X${f(a0)} Y${f(b0)}`, `X${f(a1)}`, `Y${f(b1)}`, `X${f(a0)}`, `Y${f(b0)}`); });
          L.push(`G0 Z${f(g.zseg)}`);
        }
        for (const h of fo.huecos) {
          const Q = desplazarPoligono(tab(h), r); // el hueco va en sentido horario: hacia su lado derecho = hacia dentro del hueco
          if (Math.abs(areaPoligono(Q)) < r * r || Math.sign(areaPoligono(Q)) !== Math.sign(areaPoligono(tab(h)))) { avisos.push(`pieza ${q.num}: agujero más pequeño que la fresa`); continue; }
          c('Agujero'); const ir = recorrido(Q.slice().reverse()); pasadas(zFin, ir); L.push(`G0 Z${f(g.zseg)}`); // antihorario: concordancia por dentro
        }
        const ext = desplazarPoligono(tab(fo.ext), r), ir = recorrido(ext.slice().reverse()); // contorno horario por fuera
        pasadas(zFin, ir); L.push(`G0 Z${f(g.zseg)}`);
        continue;
      }
      L.push(`G0 X${f(x0)} Y${f(y0)}`, 'G0 Z2');
      for (let z = -Math.min(g.pasada, -zFin); ; z = Math.max(zFin, z - g.pasada)) {
        L.push(`G1 Z${f(z)} F${f(g.bajada)}`, `G1 X${f(x0)} Y${f(y1)} F${f(g.avance)}`, `X${f(x1)}`, `Y${f(y0)}`, `X${f(x0)}`); // sentido horario visto desde arriba: corte en concordancia por fuera
        if (z <= zFin + 1e-9) break;
      }
      L.push(`G0 Z${f(g.zseg)}`);
    }
    if (avisos.length) { L.push(''); c('Taladros que no hace este programa:'); avisos.forEach(a => c(a)); }
    L.push('', 'M5', `G0 Z${f(g.zseg)}`, 'G0 X0 Y0', 'M30', '%');
    arch.push({ nombre: `${String(num).padStart(2, '0')}_${sinAcentos(gr.mat).replace(/[^A-Z0-9]+/g, '_')}_${fmt(gr.grueso)}_T${i + 1}.nc`, datos: L.join('\r\n') + '\r\n' });
    num++;
  });
  return arch;
}

/* ===== 06c_comprobar.js ===== */
/* ===================== COMPROBACIONES: lo que puede fallar al fabricar o al usar el mueble ===================== */
const OPC_COMPROBAR = { carga: 100, estatura: 1750, ergo: true };
// módulo de elasticidad aproximado a largo plazo (MPa), ya rebajado por la fluencia del tablero cargado mucho tiempo
const RIGIDEZ = { color: 2200, madera: 7000, contrachapado: 4500, dm: 2600 };
const rigidez = k => k === 'contrachapado' ? RIGIDEZ.contrachapado : k === 'dm' || k.startsWith('lacado') ? RIGIDEZ.dm : infoMat(k).tipo === 'madera' ? RIGIDEZ.madera : RIGIDEZ.color;
function solapan(a, b, tol) { return a.x < b.x + b.w - tol && b.x < a.x + a.w - tol && a.y < b.y + b.h - tol && b.y < a.y + a.h - tol && a.z < b.z + b.d - tol && b.z < a.z + a.d - tol; }
function seTocan(a, b, tol) { return a.x <= b.x + b.w + tol && b.x <= a.x + a.w + tol && a.y <= b.y + b.h + tol && b.y <= a.y + a.h + tol && a.z <= b.z + b.d + tol && b.z <= a.z + a.d + tol; }
function comprobar(piezas) {
  const R = [], add = (nivel, msg, ps, consejo) => R.push({ nivel, msg, consejo, ids: (ps || []).map(p => p.id) });
  const P = piezas.filter(p => (p.forma !== 'cil' || p.rol === 'pata') && !(p.inc && p.inc.length));
  if (!P.length) return R;
  // 1. piezas que se meten unas en otras (con el mueble cerrado)
  const vistos = new Set();
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j];
    if (a.rol === 'tirador' && b.rol === 'tirador') continue;
    if (a.abre && b.abre && a.abre.t === 'd' && b.abre.t === 'd' && JSON.stringify(a.abre) === JSON.stringify(b.abre)) continue;
    const ranura = (a.ranura || b.ranura) && (a.rol === 'trasera' || b.rol === 'trasera');
    if (!solapan(a, b, ranura ? (a.ranura || b.ranura) + .5 : .5)) continue;
    const k = [a.nombre, b.nombre].sort().join('|'); if (vistos.has(k + a.id)) continue; vistos.add(k + a.id);
    add('error', `«${a.nombre}» y «${b.nombre}» se meten una en otra`, [a, b], 'Revisa los huecos: quizá hay dos nodos trabajando en el mismo hueco (mira «En huecos») o una medida que no cuadra.');
  }
  // 2. cajones que al abrirse chocan con lo que tienen delante
  const cajones = new Map();
  for (const p of P) if (p.abre && p.abre.t === 'c') { const k = JSON.stringify(p.abre); if (!cajones.has(k)) cajones.set(k, []); cajones.get(k).push(p); }
  for (const g of cajones.values()) {
    const b = cajaDe(g), fr = g.find(p => p.rol === 'frente') || g[0];
    const delante = P.filter(q => !g.includes(q) && !(g[0].abre.dentro && ['puerta', 'marco', 'cristal', 'corredera', 'tirador'].includes(q.rol)) && q.z >= b.z1 - .5 && q.x < b.x1 - .5 && q.x + q.w > b.x0 + .5 && q.y < b.y1 - .5 && q.y + q.h > b.y0 + .5 && !(q.abre && q.abre.t === 'c'));
    if (delante.length) add(delante.some(q => q.rol === 'puerta') ? 'aviso' : 'error', `«${fr.nombre}» choca al abrirse con «${delante[0].nombre}»`, [fr, delante[0]], delante.some(q => q.rol === 'puerta') ? 'Hay que abrir la puerta antes de sacar el cajón: comprueba que el cajón queda detrás de la puerta con holgura.' : 'Quita lo que hay delante del cajón o cambia de hueco.');
  }
  // 3. baldas que se comban con la carga
  const q = OPC_COMPROBAR.carga * 9.81e-6; // kg/m² → N/mm²
  for (const p of P.filter(p => p.rol === 'balda')) {
    const L = p.w, d = p.d, t = p.h, E = rigidez(p.mat), I = d * t * t * t / 12, w = q * d;
    const flecha = (p.movil ? 5 : 2.5) * w * Math.pow(L, 4) / (384 * E * I), lim = L / 300;
    if (flecha > lim) add(flecha > L / 150 ? 'error' : 'aviso', `«${p.nombre}» de ${fmt(L)} mm se combará unos ${String(redondo(flecha, 1)).replace('.', ',')} mm con ${OPC_COMPROBAR.carga} kg/m² (lo razonable: menos de ${String(redondo(lim, 1)).replace('.', ',')} mm)`, [p],
      'Usa un tablero más grueso, pon una división en medio, una balda fija (con uniones) o un larguero de refuerzo debajo del canto.');
  }
  // 4. muebles altos y estrechos: que no vuelquen
  const bb = cajaDe(P, true), H = bb.y1 - bb.y0, D = bb.z1 - bb.z0;
  if (H > 1100 && H / D > 3.2) add('aviso', `Mueble alto y estrecho (${fmt(H)} de alto y ${fmt(D)} de fondo): puede volcar`, [], 'Fíjalo a la pared con un herraje antivuelco, sobre todo si hay niños en casa.');
  // 5. puertas grandes
  for (const p of P.filter(p => p.rol === 'puerta')) {
    const ancho = p.abre && p.abre.a && p.abre.a[1] ? p.w : p.h, alto = p.abre && p.abre.a && p.abre.a[1] ? p.h : p.w;
    if (ancho > 600) add('aviso', `«${p.nombre}» mide ${fmt(ancho)} mm de ancho: puede descolgarse`, [p], 'Mejor dos puertas, o más de 600 mm solo con bisagras reforzadas.');
    if (alto > 2000) add('aviso', `«${p.nombre}» mide ${fmt(alto)} mm de alto: puede alabearse`, [p], 'Usa 5 bisagras y un tablero estable (no macizo).');
  }
  // 6. piezas que no caben en el tablero, o muy estrechas para mecanizarlas
  const O = OPC_CORTE, Lmax = O.L - 2 * O.margen, Amax = O.A - 2 * O.margen;
  for (const p of P) {
    if (esHerraje(p) || p.rol === 'pata' || infoMat(p.mat).tipo === 'cristal') continue;
    const C = medidasCorte(p);
    if (C.largo > Lmax || C.ancho > Amax) add('error', `«${p.nombre}» (${fmt(C.largo)} × ${fmt(C.ancho)}) no cabe en el tablero de ${O.L} × ${O.A}`, [p], 'Elige un tablero mayor en la pestaña Corte o parte la pieza (por ejemplo, dos módulos).');
    else if (C.ancho < 30 && p.rol !== 'fondocajon') add('aviso', `«${p.nombre}» tiene solo ${fmt(C.ancho)} mm de ancho`, [p], 'Las piezas tan estrechas son difíciles de sujetar en la CNC y de chapar.');
  }
  // 7. piezas sueltas (que no tocan a ninguna otra)
  const estructura = P.filter(p => ['lateral', 'techo', 'suelo', 'division', 'zocalo', 'encimera', 'trasera', 'pata'].includes(p.rol) || (p.rol === 'balda' && !p.movil));
  for (const p of estructura) if (!P.some(o => o !== p && o.rol !== 'tirador' && seTocan(p, o, .6))) add('aviso', `«${p.nombre}» no toca ninguna otra pieza`, [p], 'Está suelta: revisa los nodos Mover o las medidas.');
  // 8. ergonomía: alturas que se alcanzan, cajones que no se ven, mesa, silla y encimera
  if (OPC_COMPROBAR.ergo) comprobarErgonomia(piezas.filter(p => !(p.inc && p.inc.length) || p.nombre === 'Asiento'), add);
  // los avisos iguales (por ejemplo, cuatro baldas iguales), juntos
  const juntos = new Map();
  for (const r of R) { const k = r.nivel + r.msg; if (juntos.has(k)) { const j = juntos.get(k); j.n++; j.ids.push(...r.ids); } else juntos.set(k, Object.assign({ n: 1 }, r)); }
  return [...juntos.values()].map(r => r.n > 1 ? Object.assign(r, { msg: r.n + ' × ' + r.msg }) : r).sort((a, b) => (a.nivel === 'error' ? 0 : 1) - (b.nivel === 'error' ? 0 : 1));
}

/* ---------- pantalla ---------- */
let REVISION = [], resaltePiezas = new Set();
function actualizarRevision() {
  REVISION = MODELO.length ? comprobar(MODELO) : [];
  const ne = REVISION.filter(r => r.nivel === 'error').length, na = REVISION.filter(r => r.nivel === 'aviso').length, b = $('#bRevision');
  b.textContent = ne || na ? `${ne ? '✖ ' + ne + ' error' + (ne > 1 ? 'es' : '') : ''}${ne && na ? ' · ' : ''}${na ? '⚠ ' + na + ' aviso' + (na > 1 ? 's' : '') : ''}` : '✔ Revisado';
  b.className = ne ? 'revErr' : na ? 'revAviso' : 'revOk';
  if (pestanaVista === 'revisar') pintarRevision();
}
function pintarRevision() {
  const z = $('#zonaRevision');
  if (!MODELO.length) { z.innerHTML = '<p class="vacio">No hay piezas.</p>'; return; }
  const ic = { error: '✖', aviso: '⚠' };
  z.innerHTML = (REVISION.length ? `<ul class="revision">${REVISION.map((r, i) => `<li class="${r.nivel}" data-i="${i}"><span class="ic">${ic[r.nivel]}</span><div><b>${esc(r.msg)}</b>${r.consejo ? `<small>${esc(r.consejo)}</small>` : ''}</div>${r.ids.length ? '<button title="Ver en 3D">👁</button>' : ''}</li>`).join('')}</ul>` : '<p class="ok">✔ No se ha encontrado ningún problema.</p>')
    + `<p class="nota">Se comprueba: piezas que se meten unas en otras, cajones que chocan al abrirse, baldas que se comban (con la carga de arriba, para tableros cargados mucho tiempo), muebles que pueden volcar, puertas demasiado grandes, alturas para usar el mueble (con la estatura elegida), piezas que no caben en el tablero o muy estrechas y piezas sueltas. Es una ayuda: no sustituye al cálculo ni a la prueba en el taller.</p>`;
  z.querySelectorAll('li[data-i] button').forEach(b => b.onclick = () => { const r = REVISION[+b.closest('li').dataset.i]; resaltePiezas = new Set(r.ids); cambiarPestanaVista('3d'); if (modo3D === 'realista') cambiarModo3D('transp'); else resaltar3D(); aviso('En rojo, las piezas del problema (clic en un sitio vacío para quitarlo)'); });
}

/* ===== 06d_montaje.js ===== */
/* ===================== INSTRUCCIONES DE MONTAJE =====================
   Los pasos salen de la cadena de nodos: cada nodo que crea piezas es un paso. Primero la estructura (caja, mesa, divisiones,
   baldas), luego la base y la encimera, y al final cajones y puertas. Cada paso dice qué piezas y qué herrajes lleva. */
const PRIORIDAD_PASO = { caja: 1, mesa: 1, silla: 1, divisiones: 2, baldas: 2, barra: 3, base: 4, encimera: 5, cajones: 6, puertas: 7, correderas: 7 };
function pasosMontaje(piezas) {
  piezas = piezas || MODELO;
  const { orden } = ordenTopologico(G), pos = new Map(orden.map((n, i) => [n.id, i])), grupos = new Map();
  for (const p of piezas) {
    const id = (p.ruta || []).find(x => nodoPorId(x)) || '?';
    if (!grupos.has(id)) grupos.set(id, []); grupos.get(id).push(p);
  }
  const d = despiece(piezas), numDe = new Map(); d.filas.forEach(f => f.piezas.forEach(p => numDe.set(p, f.num)));
  const pasos = [...grupos.entries()].map(([id, ps]) => {
    const n = nodoPorId(id), def = defDe(n) || { n: 'Piezas' };
    return { id, nodo: n, tit: (n && n.nom) || def.n, prio: n ? PRIORIDAD_PASO[n.tipo] || 3 : 9, orden: pos.get(id) ?? 999, piezas: ps };
  }).sort((a, b) => a.prio - b.prio || a.orden - b.orden);
  // contenido de cada paso: piezas agrupadas y herrajes (tiradores, patas de metal y los taladros de las piezas nuevas)
  const montado = [], vistosH = new Set();
  pasos.forEach((s, i) => {
    const pz = new Map(), hz = new Map(), hz2 = new Map(), suma = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
    for (const p of s.piezas) {
      const m = infoMat(p.mat);
      sumaHerr(hz2, p, vistosH);
      if (esHerraje(p)) { suma(hz, p.nombre); continue; }
      suma(pz, p.nombre.replace(/ \d+$/, '') + (numDe.has(p) ? ' (nº ' + numDe.get(p) + ')' : ''));
    }
    // herrajes de las uniones: lo que hay montado tras este paso menos lo que había antes (cada espiga se cuenta al juntar sus dos piezas)
    const antes = new Map(herrajesDeTaladros(montado).map(h => [h.nombre, h.n])); montado.push(...s.piezas);
    for (const h of herrajesDeTaladros(montado)) { const n = h.n - (antes.get(h.nombre) || 0); if (n > 0) suma(hz, h.nombre, n); }
    for (const h of hz2.values()) suma(hz, h.nombre + (h.medidas ? ' (' + h.medidas + ')' : ''), h.n);
    s.num = i + 1; s.lPiezas = [...pz.entries()].map(([k, n]) => n + ' × ' + k); s.lHerrajes = [...hz.entries()].map(([k, n]) => n + ' × ' + k);
    s.texto = consejoPaso(s);
  });
  return pasos;
}
function consejoPaso(s) {
  const t = s.nodo && s.nodo.tipo;
  return { caja: 'Une los laterales con el techo y el suelo. Encola las espigas, monta y aprieta con sargentos; comprueba la escuadra midiendo las dos diagonales y fija la trasera.',
    mesa: 'Monta los faldones entre las patas (primero los dos laterales cortos y luego los largos) y comprueba la escuadra. La tapa va al final, con grapas o tornillos que la dejen moverse.',
    silla: 'Monta primero el lado delantero y el trasero (patas con su faldón y listones), después los faldones laterales y los travesaños. El asiento, al final.',
    divisiones: 'Coloca las divisiones antes de cerrar la caja del todo, con espigas en el techo y el suelo.',
    baldas: 'Coloca las baldas: las fijas con espigas o minifix; las móviles, sobre sus soportes.',
    base: 'Pon el mueble boca abajo sobre una manta y monta la base (zócalo o patas). Dale la vuelta entre dos personas.',
    encimera: 'Coloca la encimera con el vuelo delante y fíjala por dentro con escuadras o tornillos desde abajo.',
    cajones: 'Monta cada caja de cajón (laterales, delantera, trasera y fondo), atornilla las guías al mueble y a la caja y coloca el frente: ajusta la holgura antes de apretar.',
    puertas: 'Mete las cazoletas de las bisagras en las puertas, cuelga las puertas y regula las bisagras hasta que las holguras queden iguales. Pon los tiradores.',
    correderas: 'Atornilla los perfiles de arriba y de abajo, cuelga las puertas en el carril de atrás y en el de delante y regula los topes.',
    barra: 'Atornilla los soportes de la barra a los costados y encaja la barra.' }[t] || 'Coloca estas piezas en su sitio.';
}
// imagen de un paso: lo ya montado en gris claro y lo nuevo con su material (perspectiva, fondo blanco)
function imagenPaso(previas, nuevas, todo) {
  if (!contexto3D) return null;
  const wpx = 760, hpx = 560, cv = document.createElement('canvas'); cv.width = wpx; cv.height = hpx;
  let r2 = null;
  try {
    r2 = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r2.setPixelRatio(1); r2.setSize(wpx, hpx, false); r2.outputColorSpace = T.SRGBColorSpace;
    const sc = new T.Scene(); sc.background = new T.Color('#ffffff');
    sc.add(new T.HemisphereLight(0xffffff, 0xbbbbbb, 1.6)); const dl = new T.DirectionalLight(0xffffff, 1.5); dl.position.set(-1, 2, 1.5); sc.add(dl);
    const gris = new T.MeshLambertMaterial({ color: '#e2e2e2' }), lineaG = new T.LineBasicMaterial({ color: '#b4b4b4' }), lineaN = new T.LineBasicMaterial({ color: '#202020' });
    const poner = (p, mat, linea) => {
      const g = geometriaPieza(p), m = new T.Mesh(g, mat), cx = p.x + p.w / 2, cy = p.y + p.h / 2, cz = p.z + p.d / 2;
      m.position.set(cx, cy, cz); if (p.inc && p.inc.length) { m.matrixAutoUpdate = false; m.matrix.copy(matrizInc(p)).multiply(new T.Matrix4().makeTranslation(cx, cy, cz)); }
      const e = new T.LineSegments(aristasPieza(p, g), linea); e.matrixAutoUpdate = m.matrixAutoUpdate; e.position.copy(m.position); if (!m.matrixAutoUpdate) e.matrix.copy(m.matrix);
      sc.add(m, e);
    };
    previas.forEach(p => poner(p, gris, lineaG));
    nuevas.forEach(p => poner(p, new T.MeshLambertMaterial({ color: infoMat(p.mat).hex }), lineaN));
    const b = cajaDe(todo), c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), rr = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2;
    const cam = new T.PerspectiveCamera(30, wpx / hpx, 10, rr * 40); cam.position.copy(c).addScaledVector(new T.Vector3(-.55, .5, .85).normalize(), rr / Math.sin(15 * Math.PI / 180) * 1.02); cam.lookAt(c);
    r2.render(sc, cam);
    return cv.toDataURL('image/jpeg', .88);
  } catch (e) { console.warn(e); return null; }
  finally { if (r2) { r2.dispose(); r2.forceContextLoss && r2.forceContextLoss(); } }
}
function exportarMontaje() {
  const pasos = pasosMontaje(); if (!pasos.length) return aviso('No hay ningún mueble');
  const mm = 72 / 25.4, W = 297, H = 210, pags = [], n = v => (+v).toFixed(2);
  const lineasTexto = (txt, ancho, h) => { const out = [], pal = String(txt).split(' '); let l = ''; for (const w of pal) { const p = l ? l + ' ' + w : w; if (medidor(p) * h / .718 > ancho && l) { out.push(l); l = w; } else l = p; } if (l) out.push(l); return out; };
  // portada: el mueble entero y la bolsa de herrajes
  {
    const imgs = [], src = imagenPaso([], MODELO, MODELO); let C = '0 g 0 G\n';
    C += pdfTexto('INSTRUCCIONES DE MONTAJE', 14 * mm, (H - 16) * mm, 6, 'i', 0, true);
    C += pdfTexto(G.nombre || 'Mueble', 14 * mm, (H - 25) * mm, 4.5, 'i');
    if (src) { imgs.push({ nombre: 'Im1', src, wpx: 760, hpx: 560 }); C += `q ${n(150 * mm)} 0 0 ${n(110.5 * mm)} ${n(14 * mm)} ${n(60 * mm)} cm /Im1 Do Q\n`; }
    let y = H - 40; C += pdfTexto('Herrajes de todo el mueble', 180 * mm, y * mm, 3.4, 'i', 0, true); y -= 7;
    for (const h of despiece().herrajes) { C += pdfTexto(`${h.n} × ${h.nombre} (${h.medidas})`, 182 * mm, y * mm, 2.8, 'i'); y -= 5; if (y < 20) break; }
    y -= 4; C += pdfTexto(pasos.length + ' pasos · ' + MODELO.length + ' piezas (los números son los del despiece)', 180 * mm, y * mm, 2.8, 'i');
    C += pdfTexto('Herramientas: taladro, destornillador, mazo de goma, sargentos, cola blanca, metro y escuadra.', 14 * mm, 40 * mm, 2.8, 'i');
    pags.push({ w: W, h: H, C, imagenes: imgs });
  }
  // cuatro pasos por hoja
  const montadas = [];
  for (let i = 0; i < pasos.length; i += 4) {
    const imgs = []; let C = '0 g 0 G\n';
    pasos.slice(i, i + 4).forEach((s, j) => {
      const x0 = 12 + (j % 2) * 140, yTop = H - 12 - Math.floor(j / 2) * 96;
      const src = imagenPaso(montadas.slice(), s.piezas, MODELO); montadas.push(...s.piezas);
      C += pdfTexto('Paso ' + s.num + ' · ' + s.tit, x0 * mm, (yTop - 4) * mm, 3.8, 'i', 0, true);
      if (src) { const nm = 'Im' + (imgs.length + 1); imgs.push({ nombre: nm, src, wpx: 760, hpx: 560 }); C += `q ${n(70 * mm)} 0 0 ${n(51.6 * mm)} ${n(x0 * mm)} ${n((yTop - 60) * mm)} cm /${nm} Do Q\n`; }
      let y = yTop - 10; const xt = x0 + 73;
      for (const l of s.lPiezas.slice(0, 7)) { C += pdfTexto(l, xt * mm, y * mm, 2.4, 'i'); y -= 4; }
      if (s.lHerrajes.length) { y -= 1; C += pdfTexto('Herrajes:', xt * mm, y * mm, 2.4, 'i', 0, true); y -= 4; for (const l of s.lHerrajes.slice(0, 5)) { C += pdfTexto(l, xt * mm, y * mm, 2.4, 'i'); y -= 4; } }
      let yy = yTop - 66; for (const l of lineasTexto(s.texto, 128, 2.5).slice(0, 5)) { C += pdfTexto(l, x0 * mm, yy * mm, 2.5, 'i'); yy -= 4.2; }
      C += `0.6 G ${n(.2 * mm)} w ${n((x0 - 2) * mm)} ${n((yTop - 90) * mm)} ${n(136 * mm)} ${n(92 * mm)} re S 0 G\n`;
    });
    pags.push({ w: W, h: H, C, imagenes: imgs });
  }
  descargar(nombreArchivo() + '_montaje.pdf', pdfDocumento(pags), 'application/pdf');
  aviso('Instrucciones de montaje: ' + pasos.length + ' pasos');
}

/* ---------- en la vista 3D: ver el montaje paso a paso ---------- */
let pasoVista = 0, pasosVista = [];
function aplicarPasoVista(marcar) {
  const tx = $('#txtPaso');
  if (!pasoVista) { for (const o of objPieza.values()) o.cont.visible = true; tx.textContent = ''; tx.style.display = 'none'; render3D(); return; }
  const s = pasosVista[pasoVista - 1], antes = new Set(pasosVista.slice(0, pasoVista).flatMap(x => x.piezas.map(p => p.id)));
  for (const o of objPieza.values()) o.cont.visible = antes.has(o.p.id);
  if (marcar) { seleccion.clear(); if (s.nodo) seleccion.add(s.nodo.id); marcarSeleccion(); resaltar3D(); }
  tx.style.display = 'block'; tx.textContent = `Paso ${s.num} de ${pasosVista.length}: ${s.tit} — ${s.lPiezas.join(', ')}${s.lHerrajes.length ? ' · ' + s.lHerrajes.join(', ') : ''}`;
  render3D();
}
function actualizarPasos() {
  pasosVista = MODELO.length ? pasosMontaje() : [];
  const r = $('#rPaso'); if (!r) return; r.max = pasosVista.length; if (pasoVista > pasosVista.length) pasoVista = 0; r.value = pasoVista; aplicarPasoVista();
}

/* ===== 06e_ergonomia.js ===== */
/* ===================== ERGONOMÍA: una persona a escala y las alturas que se alcanzan =====================
   Medidas orientativas a partir de la estatura (E): alcance cómodo sin escalera ≈ 1,09·E (1900 mm para 1,75 m);
   se ve el interior de un cajón si su borde queda unos 300 mm por debajo de los ojos (ojos ≈ 0,93·E);
   encimera de cocina cómoda entre 0,48·E y 0,55·E; mesa de comer 720–770; asiento 420–480; entre asiento y mesa 250–330. */
let verPersona = false, grupoPersona = null;
try { verPersona = localStorage.getItem('mueblesNodos.persona') === '1'; } catch (e) { }
function figuraPersona(E, material) {
  const g = new T.Group(), cap = (r, y0, y1, x, z = 0) => { const m = new T.Mesh(new T.CapsuleGeometry(r, Math.max(1, y1 - y0 - 2 * r), 6, 16), material); m.position.set(x, (y0 + y1) / 2, z); return m; };
  for (const s of [-1, 1]) {
    g.add(cap(.034 * E, .03 * E, .5 * E, s * .055 * E));                                 // piernas
    const pie = new T.Mesh(new T.BoxGeometry(.05 * E, .03 * E, .14 * E), material); pie.position.set(s * .056 * E, .015 * E, .035 * E); g.add(pie);
    const brazo = cap(.026 * E, .45 * E, .82 * E, s * .135 * E); brazo.rotation.z = s * .07; g.add(brazo); // brazos
  }
  const tronco = cap(.09 * E, .47 * E, .83 * E, 0); tronco.scale.set(1.15, 1, .62); g.add(tronco);
  const cuello = new T.Mesh(new T.CylinderGeometry(.026 * E, .03 * E, .08 * E, 16), material); cuello.position.y = .845 * E; g.add(cuello);
  const cabeza = new T.Mesh(new T.SphereGeometry(.058 * E, 24, 16), material); cabeza.scale.set(1, 1.18, 1.08); cabeza.position.y = .93 * E; g.add(cabeza);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// el maniquí de madera (programa Maniquí de Madera 3D), en assets/modelos: se carga la primera vez que se pide
let geoManiqui = null, cargandoManiqui = false;
function geometriaManiqui() {
  if (geoManiqui) return geoManiqui;
  const D = window.MANIQUI_HOMBRE; if (!D) return null;
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, P = new Int16Array(b64(D.pos)), I = new Uint16Array(b64(D.idx)), F = new Float32Array(P.length);
  for (let i = 0; i < P.length; i++) F[i] = P[i] * D.escala;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(F, 3)); g.setIndex(new T.BufferAttribute(I, 1));
  D.grupos.forEach(([a, n], k) => g.addGroup(a, n, k)); g.computeVertexNormals();
  geoManiqui = { g, alto: D.alto, ancho: Math.max(-D.caja[0][0], D.caja[1][0]) };
  return geoManiqui;
}
function ponerPersona() {
  if (!contexto3D) return;
  if (grupoPersona) { escena.remove(grupoPersona); grupoPersona.traverse(o => { if (o.geometry && !o.userData.compartida) o.geometry.dispose(); }); grupoPersona = null; }
  if (!verPersona || !MODELO.length) return;
  const E = OPC_COMPROBAR.estatura, transp = modo3D !== 'solido' && modo3D !== 'realista', b = cajaModelo();
  const M = geometriaManiqui();
  if (!M && !cargandoManiqui) { // mientras llega, la figura sencilla
    cargandoManiqui = true;
    cargarScript('assets/modelos/maniqui_hombre.js').then(() => { ponerPersona(); render3D(); }).catch(() => console.warn('No se ha podido cargar el maniquí'));
  }
  if (M) {
    const op = { roughness: .6, transparent: transp, opacity: transp ? .45 : 1, depthWrite: !transp };
    const mats = [new T.MeshStandardMaterial(Object.assign({ color: '#d6b083' }, op)), new T.MeshStandardMaterial(Object.assign({ color: '#9a7149' }, op))]; // haya y articulaciones más oscuras
    const ms = new T.Mesh(M.g, mats), k = E / M.alto; ms.userData.compartida = true; ms.castShadow = true; ms.receiveShadow = true;
    grupoPersona = new T.Group(); grupoPersona.add(ms); grupoPersona.scale.setScalar(k);
    grupoPersona.position.set(b.x1 + M.ancho * k + 200, Math.min(0, b.y0), (b.z0 + b.z1) / 2);
  } else {
    const mat = new T.MeshStandardMaterial({ color: '#8b9db1', roughness: .85, transparent: transp, opacity: transp ? .4 : 1, wireframe: modo3D === 'aristas' });
    grupoPersona = figuraPersona(E, mat);
    grupoPersona.position.set(b.x1 + .16 * E + 250, Math.min(0, b.y0), (b.z0 + b.z1) / 2);
  }
  escena.add(grupoPersona);
}

// alturas (en mm desde el suelo) y avisos de uso
function comprobarErgonomia(P, add) {
  const E = OPC_COMPROBAR.estatura, alcance = Math.round(1.09 * E / 10) * 10, ojos = .93 * E, vistaCajon = Math.round((ojos - 300) / 10) * 10, m = v => fmt(Math.round(v));
  const quien = `para una persona de ${String(E / 1000).replace('.', ',')} m`;
  for (const p of P.filter(p => p.rol === 'balda' && p.y + p.h > alcance))
    add('aviso', `«${p.nombre}» está a ${m(p.y + p.h)} mm: no se alcanza sin escalera ${quien}`, [p], `Lo cómodo es hasta unos ${alcance} mm. Úsala para lo que se coge poco, o baja el mueble.`);
  for (const p of P.filter(p => p.rol === 'barra' && p.y > alcance - 50))
    add('aviso', `La barra de colgar está a ${m(p.y)} mm: no se llega bien ${quien}`, [p], `Lo cómodo es entre 1600 y ${alcance - 50} mm; más arriba, una barra abatible.`);
  for (const p of P.filter(p => p.rol === 'tirador' && p.y + p.h / 2 > alcance))
    add('aviso', `Un tirador queda a ${m(p.y + p.h / 2)} mm: muy alto ${quien}`, [p], 'Pon el tirador en la parte de abajo de la puerta, o usa una apertura por presión.');
  const cajones = new Map();
  for (const p of P) if (p.abre && p.abre.t === 'c') { const k = p.abre.g || JSON.stringify(p.abre); if (!cajones.has(k)) cajones.set(k, []); cajones.get(k).push(p); }
  for (const g of cajones.values()) {
    const b = cajaDe(g), fr = g.find(p => p.rol === 'frente') || g[0];
    if (b.y1 > vistaCajon) add('aviso', `«${fr.nombre}» llega a ${m(b.y1)} mm: no se ve lo que hay dentro ${quien}`, [fr], `Los cajones, mejor por debajo de unos ${vistaCajon} mm; más arriba, puertas o baldas.`);
  }
  // mesas, sillas y encimeras (por el nombre de la pieza que hace de tapa)
  const tapas = P.filter(p => p.rol === 'encimera' && p.nombre === 'Tapa'), asientos = P.filter(p => p.rol === 'encimera' && p.nombre === 'Asiento');
  const encimeras = P.filter(p => p.rol === 'encimera' && !tapas.includes(p) && !asientos.includes(p));
  for (const p of tapas) { const h = p.y + p.h; if (h < 700 || h > 780) add('aviso', `La mesa mide ${m(h)} mm de alto`, [p], 'Para comer o trabajar sentado, entre 720 y 770 mm (lo normal, 740–760).'); }
  for (const p of asientos) { const h = p.y + p.h; if (h < 400 || h > 500) add('aviso', `El asiento está a ${m(h)} mm`, [p], 'Para una silla de comedor, entre 420 y 480 mm (de taburete alto: 650 para barra de 900 y 750 para barra de 1050).'); }
  if (tapas.length && asientos.length) {
    const t = tapas[0], a = asientos[0], d = t.y + t.h - (a.y + a.h);
    if (d < 250 || d > 330) add('aviso', `Entre el asiento y la mesa hay ${m(d)} mm`, [t, a], 'Lo cómodo es entre 270 y 310 mm.');
    const faldon = P.filter(p => p.rol === 'faldon' && p.y + p.h > t.y - 1 && p.y < t.y + 1 && piezaDeNodo(p, (t.ruta || [])[0]));
    const bajo = Math.min(t.y, ...faldon.map(p => p.y));
    if (bajo - (a.y + a.h) < 180) add('aviso', `Solo quedan ${m(bajo - (a.y + a.h))} mm entre el asiento y el faldón de la mesa: no caben las piernas`, [t, a], 'Hacen falta unos 180–200 mm: baja el faldón o sube la mesa.');
  }
  for (const p of encimeras) {
    const h = p.y + p.h, ok0 = Math.round(.48 * E / 10) * 10, ok1 = Math.round(.55 * E / 10) * 10;
    if (h > 780 && h < 1050 && (h < ok0 || h > ok1) && p.d >= 500) add('aviso', `La encimera está a ${m(h)} mm: ${h < ok0 ? 'baja' : 'alta'} para trabajar de pie ${quien}`, [p], `Lo cómodo es entre ${ok0} y ${ok1} mm (unos 100–150 mm por debajo del codo).`);
  }
}

/* ===== 06f_presupuesto.js ===== */
/* ===================== PRESUPUESTO =====================
   Coste = tablero (m² de piezas + desperdicio, o tableros enteros del corte) + canto (m) + herrajes (unidades) + mano de obra (horas) + extras.
   Precio = coste + margen; + IVA. Los precios se guardan con el diseño (G.presu); los que no se han tocado son orientativos. */
const PRESU_DEF = () => ({ modo: 'm2', desp: 15, m2: {}, canto: {}, herr: {}, hora: 30, horas: '', margen: 25, iva: 21, extras: [{ c: 'Transporte y montaje', imp: 0 }], cliente: '', validez: 30, num: '' });
function opcPresu() { if (!G.presu) G.presu = PRESU_DEF(); else for (const [k, v] of Object.entries(PRESU_DEF())) if (G.presu[k] === undefined) G.presu[k] = v; return G.presu; }
function precioM2Def(matK, grueso) {
  const m = infoMat(matK), b = { dm: 9, contrachapado: 32, pino: 38, cristal: 85 }[matK] ?? (matK.startsWith('lacado') ? 48 : m.tipo === 'madera' ? 65 : m.tipo === 'color' ? 14 : 20);
  return redondo(b * (matK === 'cristal' ? 1 : Math.max(.6, grueso / 19)), 1);
}
const precioCantoDef = t => t <= .5 ? .45 : t <= 1 ? .9 : 1.6;
const PRECIO_HERR = [[/espiga/i, .05], [/minifix/i, .45], [/tornillo/i, .06], [/bisagra/i, 2.8], [/soporte de balda/i, .15], [/guía oculta/i, 22], [/guía/i, 9], [/compás/i, 9],
  [/ruedas de corredera/i, 18], [/perfil/i, 14], [/barra de colgar/i, 6], [/soporte de barra/i, 1.2], [/clip/i, .5], [/pie regulable/i, 1.3], [/tirador/i, 4.5], [/pomo/i, 3], [/pata/i, 9]];
const precioHerrDef = nombre => (PRECIO_HERR.find(([r]) => r.test(nombre)) || [0, 2])[1];
// horas de taller: preparar + por pieza + por taladro + por puerta o cajón (ajustar y colgar) + por pieza con forma
function horasAuto(piezas) {
  const tab = piezas.filter(p => !esHerraje(p)), tal = piezas.reduce((s, p) => s + (p.taladros || []).length, 0);
  const frentes = new Set(piezas.filter(p => p.abre).map(p => JSON.stringify(p.abre))).size, forma = piezas.filter(p => p.mec && p.mec.length).length;
  const ens = piezas.reduce((s, p) => s + (p.mec || []).filter(m => m.t === 'saliente').length, 0); // espigas y colas: a mano o con máquina
  return redondo(1 + .12 * tab.length + .004 * tal + .3 * frentes + .2 * forma + .15 * ens, 1);
}
function calcularPresupuesto() {
  const O = opcPresu(), d = despiece(), L = [], k2 = s => String(s).replace(/[^A-Za-z0-9_.|-]/g, '_');
  // tablero
  const grupos = new Map();
  for (const f of d.filas) {
    if (f.cil) { const k = 'torneada|' + f.matK; L.push({ g: 'Tablero', k: 'h:' + k, c: f.nombre + ' (' + f.mat + ', torneada)', n: f.n, ud: 'ud', p: O.herr[k] ?? 15 }); continue; }
    const k = f.matK + '|' + f.grueso, e = grupos.get(k) || { matK: f.matK, mat: f.mat, grueso: f.grueso, m2: 0 }; e.m2 += f.n * f.corteL * f.corteA / 1e6; grupos.set(k, e);
  }
  const corte = O.modo === 'tableros' ? optimizarCorte(MODELO) : null;
  for (const [k, e] of grupos) {
    const p = O.m2[k] ?? precioM2Def(e.matK, e.grueso);
    if (corte) {
      const gr = corte.find(g => g.matK === e.matK && Math.abs(g.grueso - e.grueso) < .01), hojas = gr ? gr.hojas.length : 0, area = OPC_CORTE.L * OPC_CORTE.A / 1e6;
      L.push({ g: 'Tablero', k: 'm2:' + k, c: `${e.mat} ${fmt(e.grueso)} mm · ${hojas} tablero${hojas === 1 ? '' : 's'} de ${OPC_CORTE.L} × ${OPC_CORTE.A}`, n: redondo(hojas * area, 2), ud: 'm²', p });
    } else L.push({ g: 'Tablero', k: 'm2:' + k, c: `${e.mat} ${fmt(e.grueso)} mm (${String(redondo(e.m2, 2)).replace('.', ',')} m² + ${O.desp} % de desperdicio)`, n: redondo(e.m2 * (1 + O.desp / 100), 2), ud: 'm²', p });
  }
  // canto
  for (const [txt, m] of d.cantos) { const t = parseFloat(txt.replace(',', '.')) || 1, k = String(t); L.push({ g: 'Canto', k: 'canto:' + k + '|' + txt, c: 'Canto ' + txt, n: redondo(m * 1.1, 1), ud: 'm', p: O.canto[txt] ?? precioCantoDef(t) }); }
  // herrajes
  for (const h of d.herrajes) { const k = h.nombre + '|' + (h.medidas || ''); L.push({ g: 'Herrajes', k: 'h:' + k, c: h.nombre + (h.medidas ? ' (' + h.medidas + ')' : ''), n: h.n, ud: 'ud', p: O.herr[k] ?? precioHerrDef(h.nombre) }); }
  // mano de obra
  const hAuto = horasAuto(MODELO), horas = O.horas !== '' && isFinite(+O.horas) ? +O.horas : hAuto;
  L.push({ g: 'Mano de obra', k: 'hora', c: 'Taller: corte, canteado, mecanizado y montaje' + (O.horas === '' ? ' (estimado)' : ''), n: horas, ud: 'h', p: O.hora });
  O.extras.forEach((x, i) => { if (x.c || x.imp) L.push({ g: 'Otros', k: 'x:' + i, c: x.c || 'Otros', n: 1, ud: 'ud', p: +x.imp || 0 }); });
  L.forEach(l => l.imp = redondo(l.n * l.p, 2));
  const coste = redondo(L.reduce((s, l) => s + l.imp, 0), 2), margen = redondo(coste * O.margen / 100, 2), base = redondo(coste + margen, 2), iva = redondo(base * O.iva / 100, 2);
  const porGrupo = {}; L.forEach(l => porGrupo[l.g] = redondo((porGrupo[l.g] || 0) + l.imp, 2));
  return { L, coste, margen, base, iva, total: redondo(base + iva, 2), horas, hAuto, porGrupo, O };
}
const euros = v => (+v).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

/* ---------- la pestaña ---------- */
function pintarPresupuesto() {
  const z = $('#zonaPresu'); if (!z) return;
  if (!MODELO.length) { z.innerHTML = '<p class="vacio">No hay piezas.</p>'; return; }
  const R = calcularPresupuesto(), O = R.O;
  $('#prCliente').value = O.cliente || ''; $('#prModo').value = O.modo; $('#prDesp').value = O.desp; $('#prHora').value = O.hora; $('#prHoras').value = O.horas; $('#prHoras').placeholder = fmt(R.hAuto) + ' (auto)';
  $('#prMargen').value = O.margen; $('#prIva').value = O.iva; $('#prDesp').disabled = O.modo !== 'm2';
  let h = '<table class="tabla desp presu"><thead><tr><th>Concepto</th><th>Cant.</th><th></th><th>Precio</th><th>Importe</th></tr></thead><tbody>', g0 = '';
  for (const l of R.L) {
    if (l.g !== g0) { h += `<tr class="grupo"><td colspan="5">${esc(l.g)}<span class="dcha">${euros(R.porGrupo[l.g])}</span></td></tr>`; g0 = l.g; }
    const ed = l.k.startsWith('x:') ? `<input data-xc="${l.k.slice(2)}" value="${esc(l.c)}" class="conceptoX">` : esc(l.c);
    h += `<tr><td>${ed}</td><td class="n">${String(l.n).replace('.', ',')}</td><td>${l.ud}</td><td class="n"><input type="number" min="0" step="0.01" data-pk="${esc(l.k)}" value="${l.p}"> €</td><td class="n">${euros(l.imp)}</td></tr>`;
  }
  h += `</tbody><tfoot><tr><td colspan="4">Coste</td><td class="n">${euros(R.coste)}</td></tr><tr><td colspan="4">Margen (${O.margen} %)</td><td class="n">${euros(R.margen)}</td></tr>
    <tr><td colspan="4"><b>Base imponible</b></td><td class="n"><b>${euros(R.base)}</b></td></tr><tr><td colspan="4">IVA (${O.iva} %)</td><td class="n">${euros(R.iva)}</td></tr>
    <tr class="total"><td colspan="4"><b>TOTAL</b></td><td class="n"><b>${euros(R.total)}</b></td></tr></tfoot></table>
    <p><button id="prMasExtra">＋ Otra línea (transporte, montaje, lacado…)</button></p>
    <p class="nota">Los precios iniciales son orientativos: pon los tuyos (se guardan con el diseño). Las horas se estiman por piezas, taladros, puertas y cajones; escribe las tuyas en «Horas». En el PDF para el cliente, el margen va repartido en los precios.</p>`;
  z.innerHTML = h;
  z.querySelectorAll('[data-pk]').forEach(i => i.onchange = () => {
    const k = i.dataset.pk, v = +i.value || 0;
    if (k.startsWith('m2:')) O.m2[k.slice(3)] = v; else if (k.startsWith('canto:')) O.canto[k.slice(6).split('|').slice(1).join('|')] = v;
    else if (k.startsWith('h:')) O.herr[k.slice(2)] = v; else if (k === 'hora') O.hora = v; else if (k.startsWith('x:')) O.extras[+k.slice(2)].imp = v;
    guardarLocalPronto(); pintarPresupuesto();
  });
  z.querySelectorAll('[data-xc]').forEach(i => i.onchange = () => { O.extras[+i.dataset.xc].c = i.value; guardarLocalPronto(); pintarPresupuesto(); });
  $('#prMasExtra').onclick = () => { O.extras.push({ c: 'Otros', imp: 0 }); pintarPresupuesto(); };
}
function iniciarPresupuesto() {
  const cambia = (sel, k, num) => $(sel).onchange = e => { opcPresu()[k] = num ? (e.target.value === '' && k === 'horas' ? '' : +e.target.value || 0) : e.target.value; guardarLocalPronto(); pintarPresupuesto(); };
  cambia('#prCliente', 'cliente'); cambia('#prModo', 'modo'); cambia('#prDesp', 'desp', 1); cambia('#prHora', 'hora', 1); cambia('#prHoras', 'horas', 1); cambia('#prMargen', 'margen', 1); cambia('#prIva', 'iva', 1);
  $('#bPresuPDF').onclick = exportarPresupuestoPDF;
}

/* ---------- PDF para el cliente (A4 vertical): el margen repartido en los precios ---------- */
function exportarPresupuestoPDF() {
  if (!MODELO.length) return aviso('No hay ningún mueble');
  const R = calcularPresupuesto(), O = R.O, mm = 72 / 25.4, W = 210, H = 297, n = v => (+v).toFixed(3), k = 1 + O.margen / 100;
  const pags = []; let C = '', y, imgs = [];
  const tx = (s, x, yy, h, al = 'i', b) => { C += pdfTexto(s, x * mm, yy * mm, h, al, 0, b); };
  const linea = (x0, x1, yy, lw = .15) => { C += `${n(lw * mm)} w ${n(x0 * mm)} ${n(yy * mm)} m ${n(x1 * mm)} ${n(yy * mm)} l S\n`; };
  const nueva = () => { if (C) pags.push({ w: W, h: H, C, imagenes: imgs }); C = '0 g 0 G\n'; imgs = []; y = H - 18; };
  nueva();
  const fecha = new Date(), num = O.num || fecha.toISOString().slice(2, 10).replace(/-/g, '');
  tx('PRESUPUESTO', 16, y, 7, 'i', true); tx('Nº ' + num, W - 16, y, 3.4, 'd'); y -= 7;
  tx(fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }), W - 16, y, 3, 'd');
  tx(G.nombre || 'Mueble', 16, y, 4.4, 'i', true); y -= 6;
  if (O.cliente) { tx('Para: ' + O.cliente, 16, y, 3.2); y -= 5; }
  const b = cajaDe(MODELO); tx(`Medidas: ${fmt(b.x1 - b.x0)} × ${fmt(b.y1 - b.y0)} × ${fmt(b.z1 - b.z0)} mm (ancho × alto × fondo)`, 16, y, 3); y -= 4;
  const im = imagenPerspectiva();
  if (im) { const iw = 90, ih = iw * im.hpx / im.wpx; imgs.push({ nombre: 'Im1', src: im.src, wpx: im.wpx, hpx: im.hpx }); C += `q ${n(iw * mm)} 0 0 ${n(ih * mm)} ${n((W - iw) / 2 * mm)} ${n((y - ih) * mm)} cm /Im1 Do Q\n`; y -= ih + 6; }
  const cols = () => { tx('Concepto', 16, y, 2.9, 'i', true); tx('Cant.', 132, y, 2.9, 'd', true); tx('Precio', 162, y, 2.9, 'd', true); tx('Importe', W - 16, y, 2.9, 'd', true); linea(16, W - 16, y - 1.8, .35); y -= 6.5; };
  cols(); let g0 = '';
  for (const l of R.L) {
    if (y < 40) { nueva(); cols(); }
    if (l.g !== g0) { y -= 1; tx(l.g, 16, y, 3, 'i', true); tx(euros(redondo(R.porGrupo[l.g] * k, 2)), W - 16, y, 3, 'd', true); y -= 5.2; g0 = l.g; }
    let c = l.c; while (c.length > 6 && medidor(c) * 2.7 / .718 > 96) c = c.slice(0, -2).trimEnd(); if (c !== l.c) c += '…';
    tx(c, 19, y, 2.7); tx(String(l.n).replace('.', ',') + ' ' + l.ud, 132, y, 2.7, 'd'); tx(euros(redondo(l.p * k, 2)), 162, y, 2.7, 'd'); tx(euros(redondo(l.imp * k, 2)), W - 16, y, 2.7, 'd');
    linea(19, W - 16, y - 2.1, .08); y -= 5;
  }
  if (y < 50) nueva();
  y -= 4; linea(110, W - 16, y + 2.5, .35);
  for (const [t, v, neg] of [['Base imponible', R.base, true], [`IVA (${O.iva} %)`, R.iva], ['TOTAL', R.total, true]]) { tx(t, 120, y - 2, neg ? 3.6 : 3, 'i', neg); tx(euros(v), W - 16, y - 2, neg ? 3.6 : 3, 'd', neg); y -= 6.5; }
  y -= 6;
  tx(`Validez del presupuesto: ${O.validez} días. Precios en euros. Materiales: ${[...new Set(despiece().filas.map(f => f.mat))].join(', ')}.`, 16, y, 2.5); y -= 4.4;
  tx('Incluye el mueble terminado según el plano. No incluye lo que no aparece en las líneas.', 16, y, 2.5);
  nueva(); // cierra la última
  descargar(nombreArchivo() + '_presupuesto.pdf', pdfDocumento(pags.filter(p => p.C.length > 12)), 'application/pdf');
  aviso('Presupuesto: ' + euros(R.total) + ' con IVA');
}

/* ===== 07_exportar.js ===== */
/* ===================== ABRIR, GUARDAR Y EXPORTAR ===================== */
function guardarJSON() { descargar(nombreArchivo() + '.muebles.json', JSON.stringify(G, null, 1), 'application/json'); aviso('Guardado: ' + nombreArchivo() + '.muebles.json'); }
function abrirJSON(txt, archivo) {
  const o = JSON.parse(txt);
  if (!o.nodos && Array.isArray(o.piezas) && (o.app === 'Boceto a Render 3D' || o.piezas.every(p => 'w' in p && 'material' in p))) { abrirProyectoBoceto(o, archivo || ''); return 'boceto'; } // proyecto de Boceto
  if (!['Nodo-Muebles', 'Muebles por Nodos'].includes(o.app) || !Array.isArray(o.nodos)) throw new Error('No es un archivo de Nodo-Muebles');
  const desconocidos = o.nodos.filter(n => !COMP[n.tipo] && n.tipo !== 'modulo').map(n => n.tipo);
  G = Object.assign(grafoVacio(), o); seleccion.clear(); cableSel = null;
  $('#nombre').value = G.nombre || '';
  todoCambiado(); reiniciarDeshacer(); guardarLocal(); setTimeout(encuadrarLienzo, 30); setTimeout(() => vista3D('iso'), 60);
  if (desconocidos.length) aviso('Hay componentes que esta versión no conoce: ' + [...new Set(desconocidos)].join(', '), 6000);
}
// el mueble calculado (sin el grafo): para otros programas
function jsonModelo() {
  const b = cajaDe(MODELO);
  return JSON.stringify({ app: 'Nodo-Muebles', tipo: 'modelo', unidades: 'mm', nombre: G.nombre, medidas: b && { ancho: b.x1 - b.x0, alto: b.y1 - b.y0, fondo: b.z1 - b.z0 },
    piezas: MODELO.map(p => ({ nombre: p.nombre, rol: p.rol, material: p.mat, x: p.x, y: p.y, z: p.z, ancho: p.w, alto: p.h, fondo: p.d, forma: p.forma || 'caja', eje: p.eje, canto: p.canto, ...medidasPieza(p), txt: undefined })) }, null, 1);
}

/* ---------- mallas (OBJ y STL) ---------- */
function triangulosModelo() { // por pieza: { p, pos: Float32Array (x,y,z por vértice, 3 por triángulo), nor, uv } en mm, mueble cerrado
  return MODELO.map(p => {
    const g = geometriaPieza(p); g.translate(p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2); if (p.inc && p.inc.length) g.applyMatrix4(matrizInc(p));
    const gn = g.index ? g.toNonIndexed() : g; const r = { p, pos: gn.attributes.position.array.slice(), nor: gn.attributes.normal.array.slice(), uv: gn.attributes.uv ? gn.attributes.uv.array.slice() : null };
    g.dispose(); gn.dispose(); return r;
  });
}
function textoOBJ(conMtl) {
  const n = v => (Math.abs(v) < 1e-9 ? 0 : +v.toFixed(4)), L = [`# ${G.nombre || 'Mueble'} · Nodo-Muebles · unidades: mm (Y hacia arriba)`];
  if (conMtl) L.push('mtllib ' + nombreArchivo() + '.mtl');
  let base = 0, cuenta = {};
  for (const t of triangulosModelo()) {
    const nm = (t.p.nombre || 'pieza').replace(/\s+/g, '_').normalize('NFD').replace(/[̀-ͯ]/g, '');
    cuenta[nm] = (cuenta[nm] || 0) + 1;
    L.push(`o ${nm}_${cuenta[nm]}`, `usemtl ${t.p.mat}`);
    const nv = t.pos.length / 3;
    for (let i = 0; i < nv; i++) L.push(`v ${n(t.pos[i * 3])} ${n(t.pos[i * 3 + 1])} ${n(t.pos[i * 3 + 2])}`);
    for (let i = 0; i < nv; i++) L.push(`vn ${n(t.nor[i * 3])} ${n(t.nor[i * 3 + 1])} ${n(t.nor[i * 3 + 2])}`);
    if (t.uv) for (let i = 0; i < nv; i++) L.push(`vt ${n(t.uv[i * 2])} ${n(t.uv[i * 2 + 1])}`);
    for (let i = 0; i < nv; i += 3) { const f = k => { const j = base + i + k + 1; return t.uv ? `${j}/${j}/${j}` : `${j}//${j}`; }; L.push(`f ${f(0)} ${f(1)} ${f(2)}`); }
    base += nv;
  }
  return L.join('\n') + '\n';
}
function textoMTL() {
  const usados = [...new Set(MODELO.map(p => p.mat))], L = ['# Materiales de ' + (G.nombre || 'Mueble')];
  for (const k of usados) { const m = infoMat(k), c = new T.Color(m.hex); L.push('', 'newmtl ' + k, `Kd ${c.r.toFixed(3)} ${c.g.toFixed(3)} ${c.b.toFixed(3)}`, 'Ka 0 0 0', `Ks ${m.tipo === 'metal' ? '.6 .6 .6' : '.08 .08 .08'}`, `Ns ${m.tipo === 'metal' ? 200 : 30}`, `d ${m.tipo === 'cristal' ? .35 : 1}`, 'illum 2'); }
  return L.join('\n') + '\n';
}
function binarioSTL() {
  const ts = triangulosModelo(), nt = ts.reduce((a, t) => a + t.pos.length / 9, 0), buf = new ArrayBuffer(84 + nt * 50), dv = new DataView(buf);
  const cab = 'Nodo-Muebles - ' + (G.nombre || 'Mueble').normalize('NFD').replace(/[^\x20-\x7e]/g, '') + ' - mm'; for (let i = 0; i < 80; i++) dv.setUint8(i, i < cab.length ? cab.charCodeAt(i) : 32);
  dv.setUint32(80, nt, true); let o = 84;
  for (const t of ts) for (let i = 0; i < t.pos.length; i += 9) {
    const a = t.pos.slice(i, i + 3), b = t.pos.slice(i + 3, i + 6), c = t.pos.slice(i + 6, i + 9);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...nn) || 1;
    for (const x of nn) { dv.setFloat32(o, x / l, true); o += 4; }
    for (const P of [a, b, c]) for (const x of P) { dv.setFloat32(o, x, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return buf;
}
// ZIP sin comprimir (para el OBJ con su MTL)
const TABLA_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = TABLA_CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(archivos) { // [{nombre, datos (string o Uint8Array)}]
  const te = new TextEncoder(), partes = [], central = []; let off = 0;
  for (const a of archivos) {
    const d = typeof a.datos === 'string' ? te.encode(a.datos) : a.datos, nm = te.encode(a.nombre), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
    partes.push(new Uint8Array(h.buffer), nm, d);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + d.length;
  }
  const tc = central.reduce((a, x) => a + x.length, 0), fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true); fin.setUint32(12, tc, true); fin.setUint32(16, off, true);
  return new Blob([...partes, ...central, new Uint8Array(fin.buffer)], { type: 'application/zip' });
}

/* ---------- DXF (R12, el más compatible: CAD, CNC, láser) ---------- */
function bytesLatin1(s) { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u[i] = c < 256 ? c : 63; } return u; }
function textoDXF(ents, capasExtra, soloCapas) {
  const O = [], w = (c, v) => O.push(String(c), String(v)), n = v => { const s = (+v).toFixed(4).replace(/\.?0+$/, ''); return s === '-0' || s === '' ? '0' : s; };
  const capas = soloCapas ? Object.assign({}, capasExtra) : Object.assign({}, CAPAS, capasExtra || {});
  w(0, 'SECTION'); w(2, 'HEADER'); w(9, '$ACADVER'); w(1, 'AC1009'); w(9, '$DWGCODEPAGE'); w(3, 'ANSI_1252'); w(9, '$INSUNITS'); w(70, 4); w(9, '$MEASUREMENT'); w(70, 1); w(0, 'ENDSEC');
  w(0, 'SECTION'); w(2, 'TABLES');
  w(0, 'TABLE'); w(2, 'LTYPE'); w(70, 3);
  w(0, 'LTYPE'); w(2, 'CONTINUOUS'); w(70, 0); w(3, 'Continua'); w(72, 65); w(73, 0); w(40, 0);
  w(0, 'LTYPE'); w(2, 'OCULTA'); w(70, 0); w(3, 'Oculta __ __ __'); w(72, 65); w(73, 2); w(40, 9); w(49, 6); w(49, -3);
  w(0, 'LTYPE'); w(2, 'EJES'); w(70, 0); w(3, 'Ejes ____ . ____ .'); w(72, 65); w(73, 4); w(40, 22); w(49, 14); w(49, -3); w(49, 2); w(49, -3);
  w(0, 'ENDTAB');
  w(0, 'TABLE'); w(2, 'LAYER'); w(70, Object.keys(capas).length);
  for (const [k, c] of Object.entries(capas)) { w(0, 'LAYER'); w(2, k); w(70, 0); w(62, c.aci || 7); w(6, c.lt || 'CONTINUOUS'); }
  w(0, 'ENDTAB');
  w(0, 'TABLE'); w(2, 'STYLE'); w(70, 1); w(0, 'STYLE'); w(2, 'STANDARD'); w(70, 0); w(40, 0); w(41, 1); w(50, 0); w(71, 0); w(42, 2.5); w(3, 'arial.ttf'); w(4, ''); w(0, 'ENDTAB');
  w(0, 'ENDSEC');
  w(0, 'SECTION'); w(2, 'ENTITIES');
  for (const e of ents) {
    if (e.t === 'I') continue;
    if (e.t === 'L') { w(0, 'LINE'); w(8, e.capa); w(10, n(e.a[0])); w(20, n(e.a[1])); w(30, 0); w(11, n(e.b[0])); w(21, n(e.b[1])); w(31, 0); }
    else if (e.t === 'P') { w(0, 'POLYLINE'); w(8, e.capa); w(66, 1); w(10, 0); w(20, 0); w(30, 0); w(70, 1); for (const v of e.pts) { w(0, 'VERTEX'); w(8, e.capa); w(10, n(v[0])); w(20, n(v[1])); w(30, 0); } w(0, 'SEQEND'); w(8, e.capa); }
    else if (e.t === 'C') { w(0, 'CIRCLE'); w(8, e.capa); w(10, n(e.c[0])); w(20, n(e.c[1])); w(30, 0); w(40, n(e.r)); }
    else if (e.t === 'T') {
      const h = e.hReal || e.h * (e.esc || 1), al = e.al === 'c' ? 1 : e.al === 'd' ? 2 : 0;
      w(0, 'TEXT'); w(8, e.capa); w(10, n(e.p[0])); w(20, n(e.p[1])); w(30, 0); w(40, n(h)); w(1, e.s); if (e.rot) w(50, n(e.rot));
      if (al) { w(72, al); w(11, n(e.p[0])); w(21, n(e.p[1])); w(31, 0); }
    }
  }
  w(0, 'ENDSEC'); w(0, 'EOF');
  return bytesLatin1(O.join('\r\n') + '\r\n');
}
function exportarDXFPlano() {
  const pl = generarPlano(MODELO); if (!pl) return aviso('No hay ningún mueble');
  descargar(nombreArchivo() + '_plano.dxf', textoDXF(pl.ents.map(e => e.t === 'T' ? Object.assign({}, e, { esc: pl.esc }) : e)), 'application/dxf');
  aviso('Plano en DXF (R12), en mm reales: la hoja A3 está dibujada a escala 1:' + pl.esc);
}
// piezas planas a tamaño real (1:1), cada una con su rótulo, ordenadas por material y grosor: para CNC o láser
function exportarDXFPiezas() {
  const d = despiece(); if (!d.filas.length) return aviso('No hay piezas');
  const ents = [], capas = { TEXTO: CAPAS.TEXTO, ROTULOS: { lw: .18, col: '#555', aci: 8 } }; let x = 0, y = 0, filaH = 0, ultimo = null, nTal = 0;
  const ANCHO_MAX = 3000, sep = 40;
  for (const f of d.filas.filter(f => !f.cil)) {
    const capa = ('CORTE_' + f.matK + '_' + fmt(f.grueso)).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!capas[capa]) capas[capa] = { lw: .3, col: '#000', aci: 1 + Object.keys(capas).length % 6 };
    if (ultimo !== capa && ultimo !== null) { x = 0; y -= filaH + sep * 3; filaH = 0; }
    if (ultimo !== capa) ents.push({ t: 'T', p: [0, y + 20], s: f.mat + ' ' + fmt(f.grueso) + ' mm', hReal: 22, al: 'i', capa: 'TEXTO' });
    ultimo = capa;
    for (const p of f.piezas) {
      const pp = piezaPlana(p), L = pp.largo, A = pp.ancho;
      if (x + L > ANCHO_MAX && x > 0) { x = 0; y -= filaH + sep; filaH = 0; }
      const o = [x, y - A];
      if (pp.forma) {
        const tr = P => P.map(([u, v]) => [o[0] + u, o[1] + v]);
        ents.push({ t: 'P', pts: tr(pp.forma.ext), capa });
        for (const h of pp.forma.huecos) { if (!capas.CORTE_INTERIOR) capas.CORTE_INTERIOR = { lw: .3, col: '#06c', aci: 5 }; ents.push({ t: 'P', pts: tr(h), capa: 'CORTE_INTERIOR' }); }
        for (const c of pp.forma.cajeados) { const cp = 'CAJEADO_P' + nCapa(c.prof) + (c.cara === 'B' ? '_CARA_B' : ''); if (!capas[cp]) capas[cp] = { lw: .25, col: '#a0a', aci: 6 }; ents.push({ t: 'P', pts: tr(c.pts), capa: cp }); }
      } else ents.push({ t: 'P', pts: [o, [x + L, y - A], [x + L, y], [x, y]], capa }); // contorno de corte, cerrado
      for (const h of pp.taladros) {
        const c = [o[0] + h.u, o[1] + h.v], cp = capaTaladro(h); if (!capas[cp]) capas[cp] = { lw: .25, col: '#c00', aci: h.cara === 'canto' ? 3 : h.cara === 'B' ? 6 : 1 };
        if (h.cara === 'canto') ents.push({ t: 'L', a: c, b: [c[0] + h.du * h.prof, c[1] + h.dv * h.prof], capa: cp }, { t: 'L', a: [c[0] - h.dv * h.d / 2, c[1] - h.du * h.d / 2], b: [c[0] + h.dv * h.d / 2, c[1] + h.du * h.d / 2], capa: cp });
        else ents.push({ t: 'C', c, r: h.d / 2, capa: cp });
        nTal++;
      }
      const ht = clamp(Math.min(A, L) / 7, 6, 28);
      ents.push({ t: 'T', p: [x + L / 2, y - A / 2 + ht * .2], s: f.num + '. ' + p.nombre, hReal: ht, al: 'c', capa: 'ROTULOS' });
      ents.push({ t: 'T', p: [x + L / 2, y - A / 2 - ht * 1.3], s: fmt(L) + ' x ' + fmt(A) + (pp.cantos.t ? ' (corte)' : ''), hReal: ht * .8, al: 'c', capa: 'ROTULOS' });
      x += L + sep; filaH = Math.max(filaH, A);
    }
  }
  descargar(nombreArchivo() + '_piezas.dxf', textoDXF(ents, capas, true), 'application/dxf');
  aviso('Piezas a medida de corte (1:1, mm): una capa por material y grosor' + (nTal ? ' y una por cada taladro (diámetro y profundidad)' : ''), 5000);
}

/* ---------- PDF vectorial: hoja 1, el plano (A3); hoja 2, el despiece (A4) ---------- */
function pdfDocumento(paginas) { // paginas: [{w, h (mm), C (contenido PDF)}]
  const objs = [], add = s => { objs.push(s); return objs.length };
  const mm = 72 / 25.4, n = v => (+v).toFixed(3).replace(/\.?0+$/, '') || '0';
  const fR = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), fB = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const padre = add(''), ids = [];
  for (const p of paginas) {
    const xo = (p.imagenes || []).map(im => { const b = atob(im.src.split(',')[1]); return `/${im.nombre} ${add(`<< /Type /XObject /Subtype /Image /Width ${im.wpx} /Height ${im.hpx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.length} >>\nstream\n${b}\nendstream`)} 0 R`; });
    const c = add('<< /Length ' + p.C.length + ' >>\nstream\n' + p.C + 'endstream');
    ids.push(add(`<< /Type /Page /Parent ${padre} 0 R /MediaBox [0 0 ${n(p.w * mm)} ${n(p.h * mm)}] /Contents ${c} 0 R /Resources << /Font << /F1 ${fR} 0 R /F2 ${fB} 0 R >>${xo.length ? ' /XObject << ' + xo.join(' ') + ' >>' : ''} >> >>`));
  }
  objs[padre - 1] = `<< /Type /Pages /Kids [${ids.map(i => i + ' 0 R').join(' ')}] /Count ${ids.length} >>`;
  const cat = add(`<< /Type /Catalog /Pages ${padre} 0 R >>`), info = add(`<< /Title (${latin1PDF(G.nombre || 'Mueble')}) /Producer (Nodo-Muebles) >>`);
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const xr = [];
  objs.forEach((o, i) => { xr.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const st = out.length; out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n'; xr.forEach(x => { out += String(x).padStart(10, '0') + ' 00000 n \n'; });
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${st}\n%%EOF\n`;
  return bytesLatin1(out);
}
const W1252 = { '€': 128, '‚': 130, '„': 132, '…': 133, '–': 150, '—': 151, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '−': 45, '×': 215, 'Ø': 216 };
function latin1PDF(s) { let o = ''; for (const c of String(s)) { const x = c.charCodeAt(0); o += W1252[c] ? String.fromCharCode(W1252[c]) : x < 256 ? c : '?'; } return o.replace(/([\\()])/g, '\\$1'); }
const medidor = (() => { const c = document.createElement('canvas').getContext('2d'); return (s, bold) => { c.font = (bold ? 'bold ' : '') + '100px Helvetica, Arial, sans-serif'; return c.measureText(s).width / 100; }; })();
function pdfTexto(s, x, y, h, al, rot, bold) { // x, y en puntos; h = altura de letra en mm
  const mm = 72 / 25.4, fs = h * mm / .718, w = medidor(s, bold) * fs, ox = al === 'c' ? -w / 2 : al === 'd' ? -w : 0, r = (rot || 0) * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), n = v => (+v).toFixed(3);
  return `BT /${bold ? 'F2' : 'F1'} ${n(fs)} Tf ${n(co)} ${n(si)} ${n(-si)} ${n(co)} ${n(x + co * ox)} ${n(y + si * ox)} Tm (${latin1PDF(s)}) Tj ET\n`;
}
function contenidoPlanoPDF(pl, imagenes) {
  const mm = 72 / 25.4, k = mm / pl.esc, n = v => (+v).toFixed(3), hex = h => [1, 3, 5].map(i => (parseInt(h.substr(i, 2), 16) / 255).toFixed(3)).join(' ');
  let C = '1 J 1 j\n';
  for (const e of pl.ents) if (e.t === 'I' && imagenes) { const nm = 'Im' + (imagenes.length + 1); imagenes.push({ nombre: nm, src: e.src, wpx: e.wpx, hpx: e.hpx }); C += `q ${n(e.w * k)} 0 0 ${n(e.h * k)} ${n(e.p[0] * k)} ${n(e.p[1] * k)} cm /${nm} Do Q\n`; }
  const porCapa = {}; for (const e of pl.ents) if (e.t !== 'I') (porCapa[e.capa] = porCapa[e.capa] || []).push(e);
  for (const [capa, l] of Object.entries(porCapa)) {
    const c = CAPAS[capa] || CAPAS.FINO;
    C += `${hex(c.col)} RG ${hex(c.col)} rg ${n(c.lw * mm)} w ${c.lt === 'OCULTA' ? `[${n(2 * mm)} ${n(1.2 * mm)}] 0 d` : c.lt === 'EJES' ? `[${n(6 * mm)} ${n(1.5 * mm)} ${n(1 * mm)} ${n(1.5 * mm)}] 0 d` : '[] 0 d'}\n`;
    for (const e of l) {
      if (e.t === 'L') C += `${n(e.a[0] * k)} ${n(e.a[1] * k)} m ${n(e.b[0] * k)} ${n(e.b[1] * k)} l S\n`;
      else if (e.t === 'C') { const cx = e.c[0] * k, cy = e.c[1] * k, r = e.r * k, q = r * .5523; C += `${n(cx + r)} ${n(cy)} m ${n(cx + r)} ${n(cy + q)} ${n(cx + q)} ${n(cy + r)} ${n(cx)} ${n(cy + r)} c ${n(cx - q)} ${n(cy + r)} ${n(cx - r)} ${n(cy + q)} ${n(cx - r)} ${n(cy)} c ${n(cx - r)} ${n(cy - q)} ${n(cx - q)} ${n(cy - r)} ${n(cx)} ${n(cy - r)} c ${n(cx + q)} ${n(cy - r)} ${n(cx + r)} ${n(cy - q)} ${n(cx + r)} ${n(cy)} c S\n`; }
    }
    for (const e of l) if (e.t === 'T') C += pdfTexto(e.s, e.p[0] * k, e.p[1] * k, e.h, e.al, e.rot);
  }
  return C;
}
function contenidoDespiecePDF(d) {
  const mm = 72 / 25.4, W = 297, H = 210, n = v => (+v).toFixed(3); let C = '0 g 0 G\n', y = H - 16;
  const linea = (x0, y0, x1, y1, lw = .2) => { C += `${n(lw * mm)} w ${n(x0 * mm)} ${n(y0 * mm)} m ${n(x1 * mm)} ${n(y1 * mm)} l S\n`; };
  const tx = (s, x, yy, h, al, b) => { C += pdfTexto(s, x * mm, yy * mm, h, al, 0, b); };
  const pag = () => { C += '\x00PAGINA\x00'; y = H - 16; };
  tx('DESPIECE · ' + (G.nombre || 'Mueble'), 14, y, 4.2, 'i', true); y -= 6;
  tx('Medidas en mm. Corte: medida a la que se corta (descontado el canto de 1 mm o más). Cantos: L = lados largos, A = cortos. ' + new Date().toLocaleDateString('es-ES'), 14, y, 2.6, 'i'); y -= 8;
  const cols = [[14, 'Nº', 'i'], [22, 'Pieza', 'i'], [110, 'Cant.', 'd'], [130, 'Largo', 'd'], [148, 'Ancho', 'd'], [164, 'Grueso', 'd'], [169, 'Material', 'i'], [207, 'Cantos', 'i'], [262, 'Corte', 'd'], [283, 'Tal.', 'd']];
  const cab = () => { cols.forEach(([x, t, al]) => tx(t, x, y, 2.8, al, true)); linea(14, y - 1.6, 283, y - 1.6, .35); y -= 6; };
  cab();
  for (const f of d.filas) {
    if (y < 16) { pag(); cab(); }
    let nom = f.nombre; const mmTxt = t => medidor(t) * 2.8 / .718; while (nom.length > 4 && mmTxt(nom) > 84) nom = nom.slice(0, -2).trimEnd() + '…', nom = nom.replace(/……$/, '…');
    tx(String(f.num), 14, y, 2.8, 'i'); tx(nom, 22, y, 2.8, 'i'); tx(String(f.n), 110, y, 2.8, 'd');
    tx(f.cil ? 'Ø' + fmt(f.ancho) + ' × ' + fmt(f.largo) : fmt(f.largo), 130, y, 2.8, 'd'); if (!f.cil) { tx(fmt(f.ancho), 148, y, 2.8, 'd'); tx(fmt(f.grueso), 164, y, 2.8, 'd'); }
    tx(f.mat.length > 18 ? f.mat.slice(0, 17) + '…' : f.mat, 169, y, 2.8, 'i'); tx(txtCantos(f.cantos), 207, y, 2.8, 'i');
    if (!f.cil) tx(fmt(f.corteL) + ' × ' + fmt(f.corteA), 262, y, 2.8, 'd'); if (f.taladros) tx(String(f.taladros), 283, y, 2.8, 'd');
    linea(14, y - 1.8, 283, y - 1.8, .1); y -= 5.4;
  }
  const bloque = (tit, lineas) => { if (!lineas.length) return; y -= 4; if (y < 24) pag(); tx(tit, 14, y, 3.2, 'i', true); y -= 6; for (const l of lineas) { if (y < 14) pag(); tx(l, 18, y, 2.8, 'i'); y -= 5; } };
  bloque('Herrajes', d.herrajes.map(h => `${h.n} × ${h.nombre} (${h.medidas}, ${h.mat})`));
  bloque('Canto', d.cantos.map(([k, m]) => k + ': ' + String(redondo(m, 1)).replace('.', ',') + ' m'));
  bloque('Superficie de tablero', d.resumen.map(([k, m2]) => k + ': ' + String(redondo(m2, 2)).replace('.', ',') + ' m²'));
  return C.split('\x00PAGINA\x00').map(c => ({ w: W, h: H, C: c }));
}
function exportarPDF() {
  const pl = generarPlano(MODELO); if (!pl) return aviso('No hay ningún mueble');
  const imgs = [], pags = [{ w: pl.hoja.w, h: pl.hoja.h, C: contenidoPlanoPDF(pl, imgs), imagenes: imgs }].concat(contenidoDespiecePDF(despiece()));
  const hp = OPC_PLANO.hojasPiezas ? hojasPiezas(MODELO) : [];
  for (const h of hp) pags.push({ w: h.hoja.w, h: h.hoja.h, C: contenidoPlanoPDF(h) });
  descargar(nombreArchivo() + '_plano.pdf', pdfDocumento(pags), 'application/pdf');
  aviso(`PDF: plano en ${OPC_PLANO.hoja} a escala 1:${String(pl.esc).replace('.', ',')}, despiece${hp.length ? ' y ' + hp.length + ' hoja' + (hp.length > 1 ? 's' : '') + ' de piezas' : ''}`);
}
function exportarCSV() {
  const d = despiece(); if (!d.filas.length) return aviso('No hay piezas');
  const q = s => '"' + String(s).replace(/"/g, '""') + '"', L = ['Nº;Pieza;Cantidad;Largo;Ancho;Grueso;Material;Cantos L;Cantos A;Grosor canto;Corte largo;Corte ancho;Taladros'];
  for (const f of d.filas) L.push([f.num, q(f.nombre), f.n, fmt(f.largo), f.cil ? '' : fmt(f.ancho), f.cil ? '' : fmt(f.grueso), q(f.mat), f.cantos.L, f.cantos.A, f.cantos.t ? fmt(f.cantos.t) : '', f.cil ? '' : fmt(f.corteL), f.cil ? '' : fmt(f.corteA), f.taladros].join(';'));
  for (const h of d.herrajes) L.push(['', q(h.nombre + ' (' + h.medidas + ')'), h.n, '', '', '', q(h.mat), '', '', '', '', '', ''].join(';'));
  descargar(nombreArchivo() + '_despiece.csv', '\ufeff' + L.join('\r\n'), 'text/csv');
}
function exportar(tipo) {
  if (tipo !== 'json' && !MODELO.length) return aviso('No hay ningún mueble que exportar');
  switch (tipo) {
    case 'json': return guardarJSON();
    case 'modelo': return descargar(nombreArchivo() + '_modelo.json', jsonModelo(), 'application/json');
    case 'obj': descargar(nombreArchivo() + '.obj', textoOBJ(false), 'model/obj'); return aviso('OBJ en mm, con Y hacia arriba');
    case 'objzip': return descargar(nombreArchivo() + '_obj.zip', zip([{ nombre: nombreArchivo() + '.obj', datos: textoOBJ(true) }, { nombre: nombreArchivo() + '.mtl', datos: textoMTL() }]));
    case 'stl': descargar(nombreArchivo() + '.stl', binarioSTL(), 'model/stl'); return aviso('STL binario en mm (todas las piezas en un archivo)');
    case 'dxf': return exportarDXFPlano();
    case 'dxfpiezas': return exportarDXFPiezas();
    case 'pdf': return exportarPDF();
    case 'svg': { const pl = generarPlano(MODELO); return descargar(nombreArchivo() + '_plano.svg', svgDeEntidades(pl.ents, pl.esc, pl.hoja), 'image/svg+xml'); }
    case 'csv': return exportarCSV();
    case 'step': descargar(nombreArchivo() + '.step', bytesLatin1(textoSTEP()), 'model/step'); return aviso('STEP en mm: un sólido por pieza (las piezas redondas, como prismas de 32 lados)', 5000);
    case 'boceto': descargar(nombreArchivo() + '.boceto3d.json', JSON.stringify(proyectoBocetoConNodos()), 'application/json'); return aviso('Ábrelo en Boceto a Render 3D con «📂 Abrir». Lleva también los nodos: si lo guardas en Boceto y lo vuelves a abrir aquí, se recuperan', 7000);
    case 'mueblecad': descargar(nombreArchivo() + '.mueblecad.json', JSON.stringify(paqueteMueblecad()), 'application/json'); return aviso('Ábrelo en MUEBLECAD 2D con «Abrir»: hace la lámina de conjunto y la de piezas, con cantos y taladros', 6000);
    case 'png': { if (!contexto3D) return; renderer.render(escena, camara); $('#c3d').toBlob(b => descargar(nombreArchivo() + '_3d.png', b), 'image/png'); return; }
  }
}

/* ===== 07b_intercambio.js ===== */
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

/* ===== 07c_etiquetas.js ===== */
/* ===================== ETIQUETAS DE PIEZAS (con QR) Y CSV PARA OPTIMIZADORES Y SECCIONADORAS =====================
   Una etiqueta por pieza física: número del despiece, nombre, medida final y de corte, material, cantos (dibujados) y un QR
   con los mismos datos, para pegarla en la pieza al cortarla. QR: qrcode-generator (Kazuhiko Arase, licencia MIT), en assets/js/qrcode.js. */
const FORMATOS_ETIQ = {
  a4_24: { n: 'A4, 24 por hoja (70 × 37)', pw: 210, ph: 297, cols: 3, filas: 8, w: 70, h: 37.125, x0: 0, y0: 0, gx: 0, gy: 0 },
  a4_21: { n: 'A4, 21 por hoja (70 × 42,3)', pw: 210, ph: 297, cols: 3, filas: 7, w: 70, h: 42.3, x0: 0, y0: 0.45, gx: 0, gy: 0 },
  a4_14: { n: 'A4, 14 por hoja (99,1 × 38,1)', pw: 210, ph: 297, cols: 2, filas: 7, w: 99.1, h: 38.1, x0: 4.65, y0: 15.15, gx: 2.5, gy: 0 },
  r100x50: { n: 'Rollo 100 × 50 (una por página)', pw: 100, ph: 50, cols: 1, filas: 1, w: 100, h: 50, x0: 0, y0: 0, gx: 0, gy: 0 },
  r62x29: { n: 'Rollo 62 × 29 (una por página)', pw: 62, ph: 29, cols: 1, filas: 1, w: 62, h: 29, x0: 0, y0: 0, gx: 0, gy: 0 },
};
const OPC_ETIQ = { formato: 'a4_24', qr: true, desde: 1 };
function etiquetasPiezas() { // una por pieza física, en el orden del despiece
  const d = despiece(), out = [];
  for (const f of d.filas) f.piezas.forEach((p, i) => out.push({ f, p, i: i + 1 }));
  return out;
}
function textoQR(e) {
  const f = e.f, med = f.cil ? 'D' + fmt(f.ancho) + 'x' + fmt(f.largo) : fmt(f.largo) + 'x' + fmt(f.ancho) + 'x' + fmt(f.grueso);
  return [G.nombre || 'Mueble', f.num, e.p.nombre, med, f.mat, f.cil ? '' : 'C' + fmt(f.corteL) + 'x' + fmt(f.corteA), e.i + '/' + f.n].join('|');
}
function matrizQR(txt) {
  if (typeof qrcode !== 'function') return null;
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const q = qrcode(0, 'L'); q.addData(txt, 'Byte'); q.make();
  const n = q.getModuleCount(), M = []; for (let r = 0; r < n; r++) { M.push([]); for (let c = 0; c < n; c++) M[r].push(q.isDark(r, c)); }
  return M;
}
function contenidoEtiqueta(e, x, y, w, h, mm) { // x, y: esquina de abajo a la izquierda (mm)
  const n = v => (+v * mm).toFixed(2), f = e.f, pad = Math.min(2.5, h * .07), k = h / 37; let C = '';
  const tx = (s, xx, yy, hh, b) => { C += pdfTexto(s, xx * mm, yy * mm, hh, 'i', 0, b); };
  const ajusta = (s, hh, max) => { let t = String(s); while (t.length > 3 && medidor(t) * hh / .718 > max) t = t.slice(0, -2).trimEnd(); return t === String(s) ? t : t + '…'; };
  // QR a la derecha
  let ancho = w - 2 * pad;
  if (OPC_ETIQ.qr) {
    const M = matrizQR(textoQR(e));
    if (M) {
      const lado = Math.min(h - 2 * pad, w * .34), m = lado / M.length, qx = x + w - pad - lado, qy = y + (h - lado) / 2;
      C += '0 g\n'; M.forEach((fila, r) => fila.forEach((osc, c) => { if (osc) C += `${n(qx + c * m)} ${n(qy + lado - (r + 1) * m)} ${n(m + .01)} ${n(m + .01)} re\n`; })); C += 'f\n';
      ancho -= lado + pad;
    }
  }
  const x0 = x + pad; let yy = y + h - pad - 3.2 * k;
  tx(ajusta(f.num + ' · ' + e.p.nombre, 3 * k, ancho), x0, yy, 3 * k, true); yy -= 5.4 * k;
  { const t = f.cil ? 'Ø' + fmt(f.ancho) + ' × ' + fmt(f.largo) : fmt(f.largo) + ' × ' + fmt(f.ancho) + ' × ' + fmt(f.grueso), hh = Math.min(4.2 * k, ancho / (medidor(t, true) / .718)); tx(t, x0, yy, hh, true); yy -= 4.4 * k; }
  if (!f.cil && (f.corteL !== f.largo || f.corteA !== f.ancho)) { tx('corte ' + fmt(f.corteL) + ' × ' + fmt(f.corteA), x0, yy, 2.5 * k); yy -= 3.8 * k; }
  tx(ajusta(f.mat + (f.madera ? ' · veta a lo largo' : ''), 2.5 * k, ancho), x0, yy, 2.5 * k); yy -= 3.8 * k;
  tx(ajusta((G.nombre || 'Mueble') + ' · ' + e.i + ' de ' + f.n, 2.3 * k, ancho), x0, yy, 2.3 * k);
  // cantos: rectángulo con los lados chapados en grueso (largo en horizontal)
  if (!f.cil && h > 25) {
    const rw = Math.min(16 * k, ancho * .4), rh = rw * .45, rx = x0, ry = y + pad, pp = piezaPlana(e.p, true), E = ejesPieza(e.p);
    C += `0 G ${n(.15)} w ${n(rx)} ${n(ry)} ${n(rw)} ${n(rh)} re S\n`;
    for (const [kk, s] of pp.cantos.caras) {
      const lado = kk === E.l ? (s < 0 ? [[rx, ry], [rx, ry + rh]] : [[rx + rw, ry], [rx + rw, ry + rh]]) : (s < 0 ? [[rx, ry], [rx + rw, ry]] : [[rx, ry + rh], [rx + rw, ry + rh]]);
      C += `${n(.9)} w ${n(lado[0][0])} ${n(lado[0][1])} m ${n(lado[1][0])} ${n(lado[1][1])} l S\n`;
    }
    tx(ajusta('cantos ' + txtCantos(f.cantos), 2.1 * k, ancho - rw - 1.5), rx + rw + 1.5, ry + rh / 2 - .8, 2.1 * k);
  }
  return C;
}
function exportarEtiquetas() {
  const L = etiquetasPiezas(); if (!L.length) return aviso('No hay piezas');
  const F = FORMATOS_ETIQ[OPC_ETIQ.formato] || FORMATOS_ETIQ.a4_24, mm = 72 / 25.4, porHoja = F.cols * F.filas, pags = [];
  const salto = clamp(Math.round(OPC_ETIQ.desde || 1), 1, porHoja) - 1; // para aprovechar una hoja empezada
  let C = '', k = salto;
  const cerrar = () => { if (C) pags.push({ w: F.pw, h: F.ph, C }); C = ''; };
  for (const e of L) {
    if (k >= porHoja) { cerrar(); k = 0; }
    const c = k % F.cols, r = Math.floor(k / F.cols), x = F.x0 + c * (F.w + F.gx), y = F.ph - F.y0 - (r + 1) * F.h - r * F.gy;
    C += contenidoEtiqueta(e, x, y, F.w, F.h, mm);
    if (porHoja > 1) C += `0.8 G ${(.1 * mm).toFixed(2)} w [1 2] 0 d ${(x * mm).toFixed(2)} ${(y * mm).toFixed(2)} ${(F.w * mm).toFixed(2)} ${(F.h * mm).toFixed(2)} re S [] 0 d 0 G\n`; // guía de corte, muy fina
    k++;
  }
  cerrar();
  descargar(nombreArchivo() + '_etiquetas.pdf', pdfDocumento(pags), 'application/pdf');
  aviso(L.length + ' etiquetas en ' + pags.length + ' página' + (pags.length === 1 ? '' : 's'));
}
function dialogoEtiquetas() {
  const n = etiquetasPiezas().length; if (!n) return aviso('No hay piezas');
  modal('Etiquetas de piezas', `<p>Una etiqueta por pieza (${n} en total), con el número del despiece, la medida final y la de corte, el material, los cantos y un código QR con los mismos datos.</p>
    <label class="fila">Formato <select id="eFormato">${Object.entries(FORMATOS_ETIQ).map(([k, f]) => `<option value="${k}"${k === OPC_ETIQ.formato ? ' selected' : ''}>${esc(f.n)}</option>`).join('')}</select></label>
    <label class="fila" title="En una hoja de etiquetas ya empezada: la primera libre (contando por filas)">Empezar en la etiqueta <input type="number" id="eDesde" min="1" value="${OPC_ETIQ.desde}" style="width:60px"></label>
    <label class="chk"><input type="checkbox" id="eQR"${OPC_ETIQ.qr ? ' checked' : ''}> Con código QR</label>`,
    [{ txt: 'Cancelar' }, { txt: '🏷 Hacer el PDF', primario: true, fn: () => { OPC_ETIQ.formato = $('#eFormato').value; OPC_ETIQ.desde = +$('#eDesde').value || 1; OPC_ETIQ.qr = $('#eQR').checked; exportarEtiquetas(); } }]);
}

/* ---------- CSV para optimizadores de corte y seccionadoras ----------
   Una fila por pieza distinta, a medida de corte: largo (en la dirección de la veta), ancho, cantidad, material, grosor, etiqueta,
   veta (1 = no se puede girar) y canto en cada lado (L1, L2: los largos; A1, A2: los cortos; el grosor del canto o vacío). */
function filasOptimizador() {
  return despiece().filas.filter(f => !f.cil && infoMat(f.matK).tipo !== 'cristal').map(f => {
    const t = f.cantos.t ? f.cantos.t : 0, lado = (cuantos, i) => cuantos > i && t ? t : '';
    return { L: f.corteL, A: f.corteA, n: f.n, mat: f.mat, g: f.grueso, et: f.num + ' ' + f.nombre, veta: f.madera ? 1 : 0, L1: lado(f.cantos.L, 0), L2: lado(f.cantos.L, 1), A1: lado(f.cantos.A, 0), A2: lado(f.cantos.A, 1), f };
  });
}
function exportarCSVOptimizador(tipo) {
  const F = filasOptimizador(); if (!F.length) return aviso('No hay piezas de tablero');
  let txt, nom;
  if (tipo === 'es') { // hoja de cálculo española: punto y coma, coma decimal
    const q = s => '"' + String(s).replace(/"/g, '""') + '"', c = v => v === '' ? '' : String(redondo(v, 1)).replace('.', ',');
    txt = '﻿' + ['Largo;Ancho;Cantidad;Material;Grosor;Etiqueta;Veta;Canto L1;Canto L2;Canto A1;Canto A2'].concat(F.map(r => [c(r.L), c(r.A), r.n, q(r.mat), c(r.g), q(r.et), r.veta, c(r.L1), c(r.L2), c(r.A1), c(r.A2)].join(';'))).join('\r\n');
    nom = '_optimizador.csv';
  } else if (tipo === 'int') { // internacional: coma y punto decimal (CutList Optimizer, OptiCutter, MaxCut…: columnas en inglés)
    const q = s => '"' + String(s).replace(/"/g, '""') + '"', c = v => v === '' ? '' : String(redondo(v, 1));
    txt = ['Length,Width,Quantity,Material,Thickness,Label,Grain,Edge L1,Edge L2,Edge W1,Edge W2'].concat(F.map(r => [c(r.L), c(r.A), r.n, q(r.mat), c(r.g), q(r.et), r.veta ? 'Y' : 'N', c(r.L1), c(r.L2), c(r.A1), c(r.A2)].join(','))).join('\r\n') + '\r\n';
    nom = '_cutlist.csv';
  } else { // seccionadora: lista de corte por material y grosor, con referencia de pedido y número de pieza (sin comillas, ASCII)
    const a = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[;"\r\n]/g, ' ').toUpperCase(), c = v => v === '' ? '0' : String(redondo(v, 1));
    const ped = a(nombreArchivo()).replace(/\s+/g, '_').slice(0, 20);
    txt = ['PEDIDO;PIEZA;MATERIAL;GROSOR;LARGO;ANCHO;CANT;VETA;CANTO_L1;CANTO_L2;CANTO_A1;CANTO_A2;NOMBRE'].concat(F.slice().sort((x, y) => x.mat.localeCompare(y.mat) || y.g - x.g || y.L - x.L)
      .map(r => [ped, r.f.num, a(r.mat), c(r.g), c(r.L), c(r.A), r.n, r.veta, c(r.L1), c(r.L2), c(r.A1), c(r.A2), a(r.f.nombre).slice(0, 30)].join(';'))).join('\r\n') + '\r\n';
    nom = '_seccionadora.csv';
  }
  descargar(nombreArchivo() + nom, txt, 'text/csv');
  aviso(F.length + ' piezas distintas (' + F.reduce((s, r) => s + r.n, 0) + ' en total), a medida de corte');
}
function menuCSVCorte(boton) {
  menuBoton(boton, [['🪚 Optimizador: punto y coma, coma decimal (Optimik, OptiCut, Excel)', () => exportarCSVOptimizador('es')],
    ['🪚 En inglés: coma y punto decimal (CutList Optimizer, MaxCut…)', () => exportarCSVOptimizador('int')],
    ['🪚 Seccionadora: lista por material y grosor, sin acentos', () => exportarCSVOptimizador('secc')]]);
}

/* ===== 07d_boceto.js ===== */
/* ===================== IDA Y VUELTA CON BOCETO A RENDER 3D =====================
   · Nodo-Muebles → Boceto: el proyecto lleva, además de las piezas, una copia de los nodos (nodoMuebles) y una «firma»
     de la geometría. Boceto la guarda tal cual al guardar el proyecto.
   · Boceto → Nodo-Muebles: si la geometría no ha cambiado (misma firma), se recuperan los nodos; si ha cambiado, se elige
     entre los nodos originales y las piezas de Boceto. Un proyecto hecho en Boceto entra con el nodo «Piezas de Boceto»:
     sus piezas tal cual (no son paramétricas), a las que se pueden conectar Uniones, Ensambles, el despiece, el corte… */
const r2 = v => Math.round((+v || 0) * 100) / 100;
// la firma: solo la geometría (lo que se cambia en Boceto y no se puede volver a llevar a los nodos)
function firmaBoceto(piezas) {
  const g = (piezas || []).filter(p => p.visible !== false).map(p => [p.id, p.forma, p.eje, r2(p.x), r2(p.y), r2(p.z), r2(p.w), r2(p.h), r2(p.d),
    p.inc ? [r2(p.inc.ax), r2(p.inc.az), p.inc.piv || ''] : 0, p.contorno && p.contorno.ext ? p.contorno.ext.length : 0, (p.cortes || []).length, p.redondeo ? JSON.stringify(p.redondeo) : 0])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const s = JSON.stringify(g); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } // FNV-1a
  return (h >>> 0).toString(16) + '-' + g.length;
}
function proyectoBocetoConNodos() {
  const pr = proyectoBoceto();
  pr.nodoMuebles = { version: 1, app: 'Nodo-Muebles', versionPrograma: VERSION, firma: firmaBoceto(pr.piezas), grafo: JSON.parse(JSON.stringify(G)) };
  return pr;
}

/* ---------- piezas de Boceto → piezas de Nodo-Muebles ---------- */
const DE_BOCETO = { cara_contrachapado: 'contrachapado', contrachapado: 'contrachapado', cerezo_lacado: 'cerezo', pino_barnizado: 'pino', chapa_gris: 'melamina_gris', negro_mate: 'metal_negro',
  inox: 'aluminio', aglomerado: 'dm', mdf: 'dm', sapelli: 'cerezo', caoba: 'cerezo', palisandro: 'nogal' };
function materialDeBoceto(mat, color) {
  if (MATERIALES[mat]) return mat;
  if (DE_BOCETO[mat]) return DE_BOCETO[mat];
  if (mat === 'lacado') { // el lacado más parecido de color
    const rgb = h => [1, 3, 5].map(i => parseInt(String(h || '#ffffff').slice(i, i + 2), 16) || 0), c = rgb(color);
    return ['lacado_blanco', 'lacado_salvia', 'lacado_azul', 'melamina_gris', 'melamina_antracita', 'dm'].map(k => [k, rgb(MATERIALES[k].hex).reduce((s, v, i) => s + (v - c[i]) ** 2, 0)]).sort((a, b) => a[1] - b[1])[0][0];
  }
  return 'melamina_blanca';
}
const ROL_POR_NOMBRE = [[/tirador|pomo/i, 'tirador'], [/lateral de caj|delantera de caj|trasera de caj|costado de caj/i, 'cajon'], [/fondo de caj/i, 'fondocajon'], [/frente/i, 'frente'], [/puerta/i, 'puerta'],
  [/pata|pie\b/i, 'pata'], [/fald[oó]n/i, 'faldon'], [/travesa/i, 'travesano'], [/list[oó]n|respaldo/i, 'liston'], [/z[oó]calo/i, 'zocalo'], [/encimera|tapa|tablero sup|asiento/i, 'encimera'],
  [/techo|sobre/i, 'techo'], [/suelo|base/i, 'suelo'], [/trasera|fondo/i, 'trasera'], [/balda|estante|entrepa/i, 'balda'], [/divisi|separa|montante/i, 'division'], [/lateral|costado/i, 'lateral']];
function piezasDeBoceto(pr) {
  const piezas = [], avisos = new Set(), mm = v => Math.round((+v || 0) * 100) / 10, grupos = pr.grupos || {}, aperturas = {};
  // aperturas de los grupos con movimiento (como las calcula Boceto: gira sobre la pieza más grande del grupo)
  for (const [g, G] of Object.entries(grupos)) {
    const mov = G.mov; if (!mov || !mov.tipo || mov.tipo === 'ninguno') continue;
    const M = (pr.piezas || []).filter(p => p.grupo === g && p.visible !== false); if (!M.length) continue;
    if (mov.tipo === 'cajon') { aperturas[g] = { t: 'c', v: [0, 0, mm(mov.valor || 30)], g: 'b' + g }; continue; }
    const f = M.slice().sort((a, b) => b.w * b.h - a.w * a.h)[0], a = (mov.valor || 90) * Math.PI / 180;
    const d = { izq: [[0, 1, 0], [mm(f.x), 0, mm(f.z)], -a], der: [[0, 1, 0], [mm(f.x + f.w), 0, mm(f.z)], a], arriba: [[1, 0, 0], [0, mm(f.y + f.h), mm(f.z)], -a], abajo: [[1, 0, 0], [0, mm(f.y), mm(f.z)], a] }[mov.tipo];
    if (d) aperturas[g] = { t: 'g', a: d[0], p: d[1], ang: d[2] };
  }
  for (const b of pr.piezas || []) {
    if (b.visible === false) continue;
    const mat = materialDeBoceto(b.material, b.color), rol0 = (ROL_POR_NOMBRE.find(([r]) => r.test(b.nombre || '')) || [0, 'pieza'])[1];
    const abre = b.grupo && aperturas[b.grupo];
    const rol = abre && abre.t === 'c' && !['frente', 'tirador', 'fondocajon'].includes(rol0) ? 'cajon' : rol0;
    const canto = ['0', '0.4', '1', '2'].reduce((m, c) => Math.abs(+c - (+b.canto || 0)) < Math.abs(+m - (+b.canto || 0)) ? c : m, '1');
    const p = pieza(b.nombre || 'Pieza', rol, mm(b.x), mm(b.y), mm(b.z), mm(b.w), mm(b.h), mm(b.d), mat, { canto: infoMat(mat).tipo === 'madera' && ['pata', 'faldon', 'travesano', 'liston'].includes(rol) ? '0' : canto, boceto: b.id });
    if (['pata', 'faldon', 'travesano', 'liston'].includes(rol) && infoMat(mat).tipo === 'madera') p.macizo = true;
    if (abre) p.abre = abre;
    if (b.forma === 'cilindro') { p.forma = 'cil'; p.eje = b.eje || 'y'; }
    else if (b.forma !== 'caja' && b.forma !== 'perfil') avisos.add('forma «' + b.forma + '» como caja');
    // inclinación: R = Rz(az) · Rx(ax) alrededor del pivote (arriba, centro o abajo de la pieza)
    if (b.inc && (Math.abs(b.inc.ax || 0) > .01 || Math.abs(b.inc.az || 0) > .01)) {
      const k = b.inc.piv || 'arriba', piv = [p.x + p.w / 2, p.y + p.h / 2 + (k === 'arriba' ? p.h / 2 : k === 'abajo' ? -p.h / 2 : 0), p.z + p.d / 2];
      p.inc = [{ eje: 'x', ang: (b.inc.ax || 0) * Math.PI / 180, piv: piv.slice() }, { eje: 'z', ang: (b.inc.az || 0) * Math.PI / 180, piv: piv.slice() }].filter(r => Math.abs(r.ang) > 1e-6);
      if (b.inc.horiz) avisos.add('patas inclinadas sin el corte horizontal de los extremos');
    }
    // contorno (dibujado o importado en una vista): pasa a «contorno» si está dibujado en la cara grande de la pieza
    if (b.forma === 'perfil' && b.contorno && b.contorno.ext && b.contorno.ext.length > 2) {
      const V = { alzado: ['x', 'y', 'z', 1], planta: ['x', 'z', 'y', -1], perfil: ['z', 'y', 'x', 1] }[b.plano] || ['x', 'y', 'z', 1], I = { x: 0, y: 1, z: 2 }, D = { x: 'w', y: 'h', z: 'd' };
      const [h, v, pr_, vs] = V, c = b.contorno, A = p[D[h]], B = p[D[v]], ka = A / (c.cw || 1), kb = B / (c.ch || 1), mn = [p.x, p.y, p.z];
      const pt = ([u, w]) => { const q = mn.slice(); q[I[h]] += u * ka; q[I[v]] += vs > 0 ? w * kb : B - w * kb; return q; };
      if (Math.min(p.w, p.h, p.d) === p[D[pr_]]) {
        p.mec = [{ t: 'contorno', pts: c.ext.map(pt) }].concat((c.huecos || []).filter(hh => hh.length > 2).map(hh => ({ t: 'hueco', pts: hh.map(pt) })));
      } else avisos.add('contornos dibujados de canto, como caja');
    }
    // redondeo de las aristas paralelas al grueso: esquinas redondeadas
    if (b.redondeo) {
      const E = ejesPieza(p), ej = 'xyz'[E.g], o = b.redondeo[ej];
      if (o && +o.r > 0) {
        const mn = min3(p), mx = max3(p), m = o.m || '1111', M = [];
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([su, sv], i) => { if (m[i] === '0') return; const c = mn.slice(); c[E.l] = su ? mx[E.l] : mn[E.l]; c[E.a] = sv ? mx[E.a] : mn[E.a]; M.push({ t: 'radio', c, r: +o.r }); });
        p.mec = (p.mec || []).concat(M);
      }
      if (['x', 'y', 'z'].some(k => k !== 'xyz'[ejesPieza(p).g] && b.redondeo[k] && +b.redondeo[k].r > 0)) avisos.add('redondeos de canto (no se pasan)');
    }
    if ((b.cortes || []).length) avisos.add('cortes en ángulo e ingletes (no se pasan)');
    piezas.push(p);
  }
  return { piezas, avisos: [...avisos] };
}
// lo que se guarda en el nodo: solo lo necesario (sin las imágenes de los bocetos ni la escena)
function proyectoMinimo(pr, archivo) {
  const quita = ({ id, nombre, forma, eje, x, y, z, w, h, d, inc, material, color, canto, grupo, plano, contorno, redondeo, cortes, visible }) =>
    ({ id, nombre, forma, eje, x, y, z, w, h, d, inc, material, color, canto, grupo, plano, contorno: contorno && contorno.ext ? { ext: contorno.ext, huecos: contorno.huecos, cw: contorno.cw, ch: contorno.ch } : null, redondeo, cortes: (cortes || []).length ? cortes : undefined, visible });
  const grupos = {}; for (const [k, g] of Object.entries(pr.grupos || {})) grupos[k] = { nombre: g.nombre, mov: g.mov };
  return { nombre: pr.nombre || '', archivo: archivo || '', piezas: (pr.piezas || []).map(quita), grupos, ensambles: (pr.ensambles || []).length + (pr.ingletes || []).length };
}

comp('boceto', {
  n: 'Piezas de Boceto', cat: 'mueble', ico: '✎', desc: 'Las piezas de un proyecto de Boceto a Render 3D, tal cual (no son paramétricas). Detrás se le pueden conectar Uniones, Ensambles, Mover, la salida… y sacar despiece, corte, G-code, plano o presupuesto.',
  ent: [],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'proyecto', n: 'Proyecto', tipo: 'boceto', def: '' }],
  calc(I, V, ctx) {
    if (!V.proyecto) { ctx.aviso('Carga un proyecto de Boceto con «📂 Proyecto»'); return { piezas: [] }; }
    let pr; try { pr = JSON.parse(V.proyecto); } catch (e) { ctx.error('El proyecto guardado está dañado: vuelve a cargarlo'); return { piezas: [] }; }
    const r = piezasDeBoceto(pr);
    if (pr.ensambles) r.avisos.push('los ensambles e ingletes de Boceto no se pasan (pon el nodo Ensambles)');
    if (r.avisos.length) ctx.aviso('Simplificado: ' + r.avisos.join('; '));
    return { piezas: r.piezas };
  },
});

/* ---------- abrir un proyecto de Boceto ---------- */
function grafoDesdeBoceto(pr, archivo) {
  const g = grafoVacio(); g.nombre = pr.nombre || (archivo || 'Boceto').replace(/\.(boceto3d|boceto)?\.?json$/i, '');
  g.nodos.push({ id: 'n1', tipo: 'boceto', x: 40, y: 40, v: { proyecto: JSON.stringify(proyectoMinimo(pr, archivo)) } }, { id: 'n2', tipo: 'salida', x: 320, y: 60, v: {} });
  g.cables.push({ id: 'c1', de: ['n1', 'piezas'], a: ['n2', 'piezas'] }); g.sig = 3;
  return g;
}
function cargarGrafo(o, txt) {
  G = Object.assign(grafoVacio(), o); seleccion.clear(); cableSel = null;
  $('#nombre').value = G.nombre || '';
  todoCambiado(); reiniciarDeshacer(); guardarLocal(); setTimeout(encuadrarLienzo, 30); setTimeout(() => vista3D('iso'), 60);
  if (txt) aviso(txt, 5000);
}
function abrirProyectoBoceto(pr, archivo) {
  const nm = pr.nodoMuebles;
  if (nm && nm.grafo && Array.isArray(nm.grafo.nodos)) {
    if (nm.firma === firmaBoceto(pr.piezas)) return cargarGrafo(nm.grafo, 'Mueble de Nodo-Muebles: se han recuperado sus nodos (la geometría no ha cambiado en Boceto)');
    modal('Este mueble se ha cambiado en Boceto', `<p>«${esc(pr.nombre || archivo)}» se hizo con Nodo-Muebles, pero en Boceto a Render 3D se han cambiado piezas (medidas, posiciones, piezas nuevas o borradas…).</p>
      <p><b>Nodos originales</b>: el mueble como salió de Nodo-Muebles, paramétrico; se pierden los cambios de Boceto.<br><b>Piezas de Boceto</b>: el mueble como está ahora en Boceto, con sus cambios, en un nodo «Piezas de Boceto» (sin parámetros).</p>`,
      [{ txt: 'Cancelar' }, { txt: '⬡ Nodos originales', fn: () => cargarGrafo(nm.grafo, 'Abiertos los nodos originales') }, { txt: '✎ Piezas de Boceto', primario: true, fn: () => cargarGrafo(grafoDesdeBoceto(pr, archivo), 'Abiertas las piezas de Boceto') }], '560px');
    return;
  }
  cargarGrafo(grafoDesdeBoceto(pr, archivo), 'Proyecto de Boceto: sus piezas están en el nodo «Piezas de Boceto»');
}

/* ===== 08_ejemplos.js ===== */
/* ===================== EJEMPLOS (muebles tipo caja hechos con nodos) =====================
   Los muebles se hacen «en cadena»: la salida Mueble de cada nodo (piezas + huecos libres) entra en el siguiente. */
function grafoEjemplo(nombre, f) {
  const g = grafoVacio(); g.nombre = nombre;
  const N = (tipo, x, y, v, nom) => { const n = { id: 'n' + (g.sig++), tipo, x: Math.round(x * 1.1), y: Math.round(y * 1.1), v: v || {} }; if (nom) n.nom = nom; g.nodos.push(n); return n.id; };
  const C = (de, sk, a, ek) => g.cables.push({ id: 'c' + (g.sig++), de: [de, sk], a: [a, ek] });
  const D = (nom, valor, min, max, x, y, paso = 1) => N('deslizador', x, y, { valor, min, max, paso }, nom);
  const r = f(N, C, D); if (r) g._sal = r;
  return g;
}
// un módulo hecho con nodos: sus deslizadores son las entradas; f devuelve [nodo, salida] del mueble que da
function moduloEjemplo(nombre, f) {
  const g = grafoEjemplo(nombre, f);
  return { nombre, grafo: { nodos: g.nodos, cables: g.cables }, ent: g.nodos.filter(n => n.tipo === 'deslizador').map(n => ({ k: n.nom.toLowerCase().replace(/[^a-z]/g, ''), n: n.nom, t: 'num', def: String(n.v.valor), desl: n.id })),
    sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble', de: g._sal }] };
}
const MODULOS_INCLUIDOS = [
  moduloEjemplo('Bajo de cocina con puerta', (N, C, D) => {
    const an = D('Ancho', 600, 300, 1000, 0, 0), al = D('Alto', 720, 500, 900, 0, 70), fo = D('Fondo', 560, 300, 650, 0, 140);
    const tb = N('tablero', 0, 230, { mat: 'melamina_blanca' }, 'Cuerpo'), tp = N('tablero', 0, 330, { mat: 'lacado_azul', canto: '0' }, 'Puerta');
    const caja = N('caja', 260, 0, { montaje: 'tapas' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
    const pu = N('puertas', 520, 0, { num: '1i', tir: 'barra', tirMat: 'aluminio' }); C(caja, 'mueble', pu, 'hueco'); C(tp, 't', pu, 'tablero');
    const ba = N('baldas', 780, 0, { n: 1 }); C(pu, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero'); // la balda, detrás de la puerta
    return [ba, 'mueble'];
  }),
  moduloEjemplo('Cajonera de cocina', (N, C, D) => {
    const an = D('Ancho', 600, 300, 1000, 0, 0), nc = D('Cajones', 3, 1, 5, 0, 70);
    const tb = N('tablero', 0, 160, { mat: 'melamina_blanca' }, 'Cuerpo'), tp = N('tablero', 0, 260, { mat: 'lacado_azul', canto: '0' }, 'Frentes');
    const caja = N('caja', 260, 0, { montaje: 'tapas', alto: 720, fondo: 560 }); C(an, 'v', caja, 'ancho'); C(tb, 't', caja, 'tablero');
    const cj = N('cajones', 520, 0, { tir: 'barra', tirMat: 'aluminio' }); C(caja, 'mueble', cj, 'hueco'); C(nc, 'v', cj, 'n'); C(tp, 't', cj, 'frente');
    return [cj, 'mueble'];
  }),
];

const EJEMPLOS = [
  { clave: 'estanteria', nombre: 'Estantería', desc: 'Lo más sencillo, en cadena: medidas → caja → baldas → zócalo → mueble.',
    g: () => grafoEjemplo('Estantería', (N, C, D) => {
      const an = D('Ancho', 800, 300, 2000, 0, 0), al = D('Alto', 1800, 400, 2600, 0, 70), fo = D('Fondo', 300, 150, 700, 0, 140), nb = D('Baldas', 4, 0, 10, 0, 230);
      const tb = N('tablero', 0, 320, { mat: 'melamina_blanca', canto: '1' });
      const caja = N('caja', 260, 20, { montaje: 'laterales', tras: 'clavada' });
      C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const ba = N('baldas', 520, 20, { tipo: 'movil', retr: 10 }); C(caja, 'mueble', ba, 'hueco'); C(nb, 'v', ba, 'n'); C(tb, 't', ba, 'tablero');
      const bs = N('base', 780, 20, { tipo: 'zocalo', alto: 70, retr: 20 }); C(ba, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1040, 40); C(bs, 'piezas', sa, 'piezas');
      N('nota', 260, 330, { texto: 'Mueve los deslizadores: todo se recalcula.\nEl cable verde (Mueble) lleva las piezas y los huecos libres de nodo en nodo.' });
    }) },
  { clave: 'comoda', nombre: 'Cómoda de tres cajones', desc: 'Nogal: tres cajones con el de abajo más alto (reparto 1.3, 1.1, 1), cajones de haya, sobre patas redondas, con uniones de minifix.',
    g: () => grafoEjemplo('Cómoda de tres cajones', (N, C, D) => {
      const an = D('Ancho', 800, 400, 1600, 0, 0), al = D('Alto', 760, 400, 1400, 0, 70), fo = D('Fondo', 450, 300, 650, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'nogal', canto: '1' }, 'Nogal 19');
      const caja = N('caja', 260, 20, { montaje: 'tapas', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const tc = N('tablero', 260, 330, { mat: 'haya', canto: '0', grosor: 15 }, 'Cajón: haya 15');
      const nu = N('numeros', 260, 450, { texto: '1.3, 1.1, 1' }, 'Reparto');
      const cj = N('cajones', 520, 20, { montaje: 'exterior', tir: 'barra', tirMat: 'laton', n: 3, hol: 3 }); C(caja, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente'); C(tc, 't', cj, 'caja'); C(nu, 'v', cj, 'reparto');
      const bs = N('base', 800, 20, { tipo: 'redondas', alto: 160, retr: 35, grueso: 38, matPata: 'tablero' }); C(cj, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const un = N('uniones', 1060, 40, { union: 'minifix' }); C(bs, 'piezas', un, 'mueble');
      const sa = N('salida', 1320, 40); C(un, 'piezas', sa, 'piezas');
    }) },
  { clave: 'aparador', nombre: 'Aparador: puertas y cajones', desc: 'Roble. Una división reparte el hueco (2:1); con «En huecos» cada nodo elige dónde trabaja: puertas en el 0, cajones en el 1 y una balda detrás de las puertas.',
    g: () => grafoEjemplo('Aparador', (N, C, D) => {
      const an = D('Ancho', 1500, 800, 2400, 0, 0), al = D('Alto', 720, 400, 1200, 0, 70), fo = D('Fondo', 450, 300, 650, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'roble', canto: '1' }, 'Roble 19');
      const caja = N('caja', 260, 20, { montaje: 'tapas', tras: 'clavada' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const dv = N('divisiones', 520, 20, { n: 1, reparto: '2, 1' }); C(caja, 'mueble', dv, 'hueco'); C(tb, 't', dv, 'tablero');
      const pu = N('puertas', 780, 20, { en: '0', num: '2', montaje: 'exterior', tir: 'barra', tirMat: 'metal_negro' }); C(dv, 'mueble', pu, 'hueco'); C(tb, 't', pu, 'tablero');
      const cj = N('cajones', 1040, 20, { en: '1', n: 3, tir: 'barra', tirMat: 'metal_negro' }); C(pu, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const ba = N('baldas', 1300, 20, { en: '0', n: 1, retr: 20 }); C(cj, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const bs = N('base', 1560, 20, { tipo: 'metal', alto: 180, retr: 40, grueso: 22, matPata: 'metal_negro' }); C(ba, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const un = N('uniones', 1820, 40, { union: 'espigas' }); C(bs, 'piezas', un, 'mueble');
      const sa = N('salida', 2080, 40); C(un, 'piezas', sa, 'piezas');
    }) },
  { clave: 'mesita', nombre: 'Mesita de noche', desc: 'Lacado verde con patas de roble: una balda parte el hueco en dos; arriba (hueco 1) un cajón y abajo queda abierto.',
    g: () => grafoEjemplo('Mesita de noche', (N, C, D) => {
      const an = D('Ancho', 450, 300, 700, 0, 0), al = D('Alto', 420, 250, 700, 0, 70), fo = D('Fondo', 380, 250, 500, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'lacado_salvia', canto: '0' }, 'Lacado 19');
      const caja = N('caja', 260, 20, { montaje: 'tapas', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const ba = N('baldas', 520, 20, { n: 1, reparto: '1.2, 1' }); C(caja, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const cj = N('cajones', 780, 20, { en: '1', n: 1, tir: 'pomo', tirMat: 'laton', montaje: 'interior' }); C(ba, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const bs = N('base', 1040, 20, { tipo: 'patas', alto: 200, retr: 15, grueso: 32, matPata: 'roble' }); C(cj, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1300, 40); C(bs, 'piezas', sa, 'piezas');
    }) },
  { clave: 'cocina', nombre: 'Muebles bajos de cocina', desc: 'Un módulo de 600 con puerta y balda, copiado con «Serie» y «Mover», sobre pies regulables con zócalo y con encimera de roble. Encima, altos con vitrina abatible hacia arriba.',
    g: () => grafoEjemplo('Muebles bajos de cocina', (N, C, D) => {
      const an = D('Ancho módulo', 600, 300, 1000, 0, 0), nm = D('Módulos', 3, 1, 6, 0, 70);
      const tb = N('tablero', 0, 160, { mat: 'melamina_blanca', canto: '1' }, 'Cuerpo blanco'), tp = N('tablero', 0, 280, { mat: 'lacado_azul', canto: '0' }, 'Puertas lacadas');
      const caja = N('caja', 260, 0, { montaje: 'tapas', tras: 'clavada', alto: 720, fondo: 560 }); C(an, 'v', caja, 'ancho'); C(tb, 't', caja, 'tablero');
      const pu = N('puertas', 520, 0, { num: '1i', tir: 'barra', tirMat: 'aluminio' }); C(caja, 'mueble', pu, 'hueco'); C(tp, 't', pu, 'tablero');
      const ba = N('baldas', 780, 0, { n: 1 }); C(pu, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const se = N('serie', 780, 300, { inicio: 0 }); C(an, 'v', se, 'paso'); C(nm, 'v', se, 'n');
      const mv = N('mover', 1040, 0); C(ba, 'mueble', mv, 'piezas'); C(se, 'v', mv, 'x');
      const bs = N('base', 1280, 0, { tipo: 'regulables', alto: 100, retr: 50 }); C(mv, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const te = N('tablero', 1280, 330, { mat: 'roble', canto: '0', grosor: 30 }, 'Encimera roble 30');
      const en = N('encimera', 1540, 0, { vf: 30 }); C(bs, 'piezas', en, 'mueble'); C(te, 't', en, 'tablero');
      // altos: vitrinas abatibles hacia arriba, a 600 mm de la encimera
      const ca = N('caja', 260, 480, { montaje: 'tapas', tras: 'clavada', alto: 700, fondo: 330 }, 'Alto'); C(an, 'v', ca, 'ancho'); C(tb, 't', ca, 'tablero');
      const pa = N('puertas', 520, 480, { num: 'arriba', hoja: 'vitrina', tir: 'barra', tirMat: 'aluminio' }, 'Vitrina abatible'); C(ca, 'mueble', pa, 'hueco'); C(tp, 't', pa, 'tablero');
      const ba2 = N('baldas', 780, 480, { n: 1 }); C(pa, 'mueble', ba2, 'hueco'); C(tb, 't', ba2, 'tablero');
      const ma = N('mover', 1040, 480, { y: 1450 }); C(ba2, 'mueble', ma, 'piezas'); C(se, 'v', ma, 'x');
      const sa = N('salida', 1800, 20); C(en, 'piezas', sa, 'piezas'); C(ma, 'piezas', sa, 'piezas');
    }) },
  { clave: 'modulos', nombre: 'Cocina hecha con módulos', desc: 'Tres módulos de la biblioteca (pestaña Módulos): dos bajos con puerta y una cajonera, cada uno con su ancho, colocados con «Mover».',
    g: () => grafoEjemplo('Cocina con módulos', (N, C, D) => {
      const M = (i, x, y, v) => N('modulo', x, y, Object.assign({ mod: JSON.parse(JSON.stringify(MODULOS_INCLUIDOS[i])) }, v));
      const a = M(0, 0, 0, { ancho: '450' }), b = M(1, 0, 200, { ancho: '600', cajones: '4' }), c = M(0, 0, 400, { ancho: '800' });
      const mb = N('mover', 300, 200, { x: 450 }), mc = N('mover', 300, 400, { x: 1050 }); C(b, 'mueble', mb, 'piezas'); C(c, 'mueble', mc, 'piezas');
      const un = N('unir', 560, 100); C(a, 'mueble', un, 'a'); C(mb, 'piezas', un, 'b'); C(mc, 'piezas', un, 'c');
      const tb = N('tablero', 560, 330, { mat: 'melamina_blanca' }, 'Zócalo'), te = N('tablero', 820, 330, { mat: 'roble', canto: '0', grosor: 30 }, 'Encimera roble 30');
      const bs = N('base', 820, 60, { tipo: 'zocalo', alto: 100, retr: 50 }); C(un, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const en = N('encimera', 1080, 60, { vf: 30 }); C(bs, 'piezas', en, 'mueble'); C(te, 't', en, 'tablero');
      const sa = N('salida', 1340, 80); C(en, 'piezas', sa, 'piezas');
    }) },
  { clave: 'mesa', nombre: 'Mesa de comedor', desc: 'Mesa de bastidor de fresno: tapa de 30, patas de 60 × 60 abiertas 4° hacia fuera y faldones con caja y espiga (nodo Ensambles); la tapa, con espigas.',
    g: () => grafoEjemplo('Mesa de comedor', (N, C, D) => {
      const la = D('Largo', 1800, 900, 2800, 0, 0), an = D('Ancho', 900, 600, 1200, 0, 70), ab = D('Patas abiertas', 4, 0, 12, 0, 140);
      const tt = N('tablero', 0, 230, { mat: 'fresno', canto: '0', grosor: 30 }, 'Tapa fresno 30'), tm = N('tablero', 0, 340, { mat: 'fresno', canto: '0', grosor: 22 }, 'Fresno macizo 22');
      const me = N('mesa', 260, 20, { alto: 750, pata: 60, faldon: 90, vuelo: 60 }); C(la, 'v', me, 'largo'); C(an, 'v', me, 'ancho'); C(ab, 'v', me, 'abre'); C(tt, 't', me, 'tapa'); C(tm, 't', me, 'madera');
      const en = N('ensambles', 520, 20, { bastidor: 'ciega' }); C(me, 'mueble', en, 'mueble');
      const un = N('uniones', 780, 20, { union: 'espigas', bisagras: 'no' }); C(en, 'piezas', un, 'mueble');
      const sa = N('salida', 1040, 40); C(un, 'piezas', sa, 'piezas');
    }) },
  { clave: 'comedor', nombre: 'Mesa con cuatro sillas', desc: 'Una silla de haya con el respaldo inclinado, copiada con «Repetir» y colocada a cada lado con «Girar» y «Mover»; la mesa, de nogal. Patas y faldones con caja y espiga.',
    g: () => grafoEjemplo('Mesa con sillas', (N, C, D) => {
      const tm = N('tablero', 0, 0, { mat: 'nogal', canto: '0', grosor: 30 }, 'Nogal 30'), th = N('tablero', 0, 120, { mat: 'haya', canto: '0', grosor: 20 }, 'Haya 20');
      const me = N('mesa', 260, -40, { largo: 1600, ancho: 900, alto: 750, pata: 60, vuelo: 50 }); C(tm, 't', me, 'tapa'); C(tm, 't', me, 'madera');
      const si = N('silla', 260, 300, { inc: 8 }); C(th, 't', si, 'tab'); C(th, 't', si, 'madera');
      const re = N('repetir', 520, 300, { n: 2, dist: 700, dir: 'x' }); C(si, 'piezas', re, 'piezas');
      const mv1 = N('mover', 780, 200, { x: 330, z: -300 }); C(re, 'piezas', mv1, 'piezas');
      const gi = N('girar', 780, 420, { ang: '180' }); C(re, 'piezas', gi, 'piezas');
      const mv2 = N('mover', 1040, 420, { x: 330, z: 770 }); C(gi, 'piezas', mv2, 'piezas');
      const un = N('unir', 1040, 100); C(me, 'mueble', un, 'a'); C(mv1, 'piezas', un, 'b'); C(mv2, 'piezas', un, 'c');
      const en = N('ensambles', 1300, 100, { bastidor: 'ciega' }); C(un, 'piezas', en, 'mueble');
      const sa = N('salida', 1560, 120); C(en, 'piezas', sa, 'piezas');
    }) },
  { clave: 'libreria', nombre: 'Librería con casillas', desc: 'Tres divisiones dan cuatro huecos y «Baldas» pone 2 en cada uno (trabaja con toda la lista, como en Grasshopper). El Panel muestra los huecos que quedan.',
    g: () => grafoEjemplo('Librería con casillas', (N, C, D) => {
      const an = D('Ancho', 1600, 800, 3000, 0, 0), al = D('Alto', 1200, 600, 2400, 0, 70), fo = D('Fondo', 330, 200, 500, 0, 140);
      const nd = D('Divisiones', 3, 0, 8, 0, 230), nb = D('Baldas por hueco', 2, 0, 8, 0, 300);
      const tb = N('tablero', 0, 390, { mat: 'fresno', canto: '1', grosor: 22 }, 'Fresno 22');
      const caja = N('caja', 260, 20, { montaje: 'laterales', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const dv = N('divisiones', 520, 20); C(caja, 'mueble', dv, 'hueco'); C(nd, 'v', dv, 'n'); C(tb, 't', dv, 'tablero');
      const ba = N('baldas', 780, 20); C(dv, 'mueble', ba, 'hueco'); C(nb, 'v', ba, 'n'); C(tb, 't', ba, 'tablero');
      const pa = N('panel', 1040, 300, {}, 'Huecos que quedan'); C(ba, 'huecos', pa, 'datos');
      const bs = N('base', 1040, 20, { tipo: 'zocalo', alto: 60, retr: 20 }); C(ba, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1300, 40); C(bs, 'piezas', sa, 'piezas');
    }) },
  { clave: 'armario', nombre: 'Armario de puertas correderas', desc: 'Dos correderas de roble. Detrás: a la izquierda barra de colgar con maletero; a la derecha baldas y dos cajones interiores (detrás de las puertas, con suplementos para las guías).',
    g: () => grafoEjemplo('Armario ropero', (N, C, D) => {
      const an = D('Ancho', 1200, 900, 2700, 0, 0), al = D('Alto', 2200, 1600, 2600, 0, 70), fo = D('Fondo', 620, 450, 700, 0, 140);
      const tb = N('tablero', 0, 240, { mat: 'melamina_blanca', canto: '1' }, 'Cuerpo blanco'), tp = N('tablero', 0, 360, { mat: 'roble', canto: '1' }, 'Puertas roble');
      const caja = N('caja', 260, 20, { montaje: 'laterales', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const co = N('correderas', 520, 20, { n: 2, solape: 40 }); C(caja, 'mueble', co, 'hueco'); C(tp, 't', co, 'tablero');
      const dv = N('divisiones', 780, 20, { n: 1, reparto: '1.4, 1' }); C(co, 'mueble', dv, 'hueco'); C(tb, 't', dv, 'tablero');
      const bm = N('baldas', 1040, 20, { en: '0', n: 1, reparto: '4, 1' }, 'Maletero'); C(dv, 'mueble', bm, 'hueco'); C(tb, 't', bm, 'tablero');
      const bd = N('baldas', 1300, 20, { en: '2', n: 3, reparto: '1.5, 1, 1, 1' }, 'Baldas derecha'); C(bm, 'mueble', bd, 'hueco'); C(tb, 't', bd, 'tablero');
      const br = N('barra', 1560, 20, { en: '0' }); C(bd, 'mueble', br, 'hueco');
      const cj = N('cajones', 1820, 20, { en: '1', n: 2, montaje: 'dentro', guia: '5' }, 'Cajones interiores'); C(br, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const bs = N('base', 2080, 20, { tipo: 'zocalo', alto: 80, retr: 0 }); C(cj, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 2340, 40); C(bs, 'piezas', sa, 'piezas');
    }) },
];

function dialogoEjemplos() {
  const h = `<div class="ejemplos">${EJEMPLOS.map(e => `<button class="ej" data-k="${e.clave}"><img src="assets/ejemplos/${e.clave}.jpg" alt="" onerror="this.style.visibility='hidden'"><b>${esc(e.nombre)}</b><small>${esc(e.desc)}</small></button>`).join('')}</div>
    <p class="nota">El ejemplo sustituye al diseño actual; con «Deshacer» (Ctrl+Z) vuelves a tu diseño.</p>`;
  const m = modal('Ejemplos', h, [{ txt: 'Cerrar' }], 'min(940px,96vw)');
  m.querySelectorAll('.ej').forEach(b => b.onclick = () => { cerrarModal(); cargarEjemplo(b.dataset.k); });
}
function cargarEjemplo(k) {
  const e = EJEMPLOS.find(x => x.clave === k); if (!e) return;
  G = e.g(); seleccion.clear(); cableSel = null; $('#nombre').value = G.nombre;
  todoCambiado(); ordenarNodos(true); guardarDeshacer();
  setTimeout(() => { encuadrarLienzo(); vista3D('iso'); }, 40);
}

/* ===== 09_inicio.js ===== */
/* ===================== ARRANQUE Y BARRA DE HERRAMIENTAS ===================== */
let pestanaVista = '3d';
function todoCambiado() { recalcular(); construirLienzo(); pintarOpcionesCorte(); pintarOpcionesPlano(); actualizarVistas(); }
function pintarOpcionesPlano() {
  if (G.plano) Object.assign(OPC_PLANO, G.plano, { verHojas: OPC_PLANO.verHojas });
  $('#sHoja').value = OPC_PLANO.hoja; $('#sEscala').value = OPC_PLANO.escala; $('#cSeccion').checked = OPC_PLANO.seccion; $('#xSeccion').value = OPC_PLANO.xSeccion ?? '';
  $('#cPersp').checked = OPC_PLANO.perspectiva; $('#cNorm').checked = !!OPC_PLANO.normalizadas; $('#sOrient').value = OPC_PLANO.orient || 'auto'; $('#cHojasPdf').checked = OPC_PLANO.hojasPiezas; $('#cOcultas').checked = OPC_PLANO.ocultas; $('#cCotas').checked = OPC_PLANO.cotas; $('#cCadenas').checked = OPC_PLANO.cadenas;
}
function cambioValores() { recalcular(); actualizarNodos(); pintarCables(); actualizarVistas(); }
let tPlano = 0;
function actualizarVistas() {
  construir3D();
  clearTimeout(tPlano);
  tPlano = setTimeout(() => { if (pestanaVista === 'plano') pintarPlano(); if (pestanaVista === 'despiece') pintarDespiece(); if (pestanaVista === 'corte') pintarCorte(); if (pestanaVista === 'presupuesto') pintarPresupuesto(); }, 60);
  actualizarRevision();
  actualizarPasos();
  const b = cajaDe(MODELO, true), nErr = Object.values(RES).filter(r => r.est === 'error').length;
  $('#estadoModelo').textContent = MODELO.length
    ? `${MODELO.length} piezas · ${fmt(b.x1 - b.x0)} × ${fmt(b.y1 - b.y0)} × ${fmt(b.z1 - b.z0)} mm (ancho × alto × fondo)${MODELO_ORIGEN === 'sueltas' ? ' · sin nodo «Mueble»: se ven las piezas sueltas' : ''}`
    : 'Sin piezas: conecta una Caja (pestaña Mueble) o abre un ejemplo';
  $('#estadoErrores').textContent = nErr ? `⚠ ${nErr} nodo${nErr > 1 ? 's' : ''} con error` : '';
}
function cambiarPestanaVista(k) {
  pestanaVista = k;
  $$('#pestanasVista [data-v]').forEach(b => b.classList.toggle('activo', b.dataset.v === k));
  $('#p3d').classList.toggle('oculto', k !== '3d'); $('#pPlano').classList.toggle('oculto', k !== 'plano'); $('#pDesp').classList.toggle('oculto', k !== 'despiece'); $('#pCorte').classList.toggle('oculto', k !== 'corte'); $('#pRevisar').classList.toggle('oculto', k !== 'revisar'); $('#pPresu').classList.toggle('oculto', k !== 'presupuesto');
  $('#herr3d').classList.toggle('oculto', k !== '3d');
  if (k === 'plano') pintarPlano(); if (k === 'despiece') pintarDespiece(); if (k === 'corte') pintarCorte(); if (k === 'revisar') pintarRevision(); if (k === 'presupuesto') pintarPresupuesto(); if (k === '3d') redimensionar3D();
}
function nuevoDiseno() {
  G = grafoEjemplo('Mueble nuevo', (N, C) => { const t = N('tablero', 0, 230), c = N('caja', 260, 20), s = N('salida', 560, 60); C(t, 't', c, 'tablero'); C(c, 'piezas', s, 'piezas'); });
  seleccion.clear(); cableSel = null; $('#nombre').value = G.nombre;
  todoCambiado(); guardarDeshacer(); setTimeout(() => { encuadrarLienzo(); vista3D('iso'); }, 40);
}
function iniciarDivisor() {
  const d = $('#divisor'), area = $('#area');
  const fijar = f => { f = clamp(f, .22, .8); area.style.gridTemplateColumns = `${f * 100}% 6px minmax(0,1fr)`; try { localStorage.setItem('mueblesNodos.divisor', f); } catch (e) { } };
  try { const f = +localStorage.getItem('mueblesNodos.divisor'); if (f) fijar(f); } catch (e) { }
  d.addEventListener('pointerdown', e => {
    d.setPointerCapture(e.pointerId); const r = area.getBoundingClientRect();
    const mv = ev => { fijar((ev.clientX - r.left) / r.width); pintarCables(); };
    d.addEventListener('pointermove', mv); d.addEventListener('pointerup', () => d.removeEventListener('pointermove', mv), { once: true });
  });
}
function iniciarTeclado() {
  document.addEventListener('keydown', e => {
    if (e.key === ' ' && !e.target.closest('input,textarea,select')) { espacio = true; lienzo().classList.add('mano'); }
    if (e.target.closest('input,textarea,select') || $('#modal')) { if (e.key === 'Escape') cerrarModal(); return; }
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (ctrl && k === 'z' && !e.shiftKey) { e.preventDefault(); deshacer(); }
    else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); rehacer(); }
    else if (ctrl && k === 's') { e.preventDefault(); guardarJSON(); }
    else if (ctrl && k === 'o') { e.preventDefault(); $('#fAbrir').click(); }
    else if (ctrl && k === 'c') { copiar(); }
    else if (ctrl && k === 'v') { pegar(); }
    else if (ctrl && k === 'd') { e.preventDefault(); copiar(); pegar(); }
    else if (ctrl && k === 'a') { e.preventDefault(); G.nodos.forEach(n => seleccion.add(n.id)); marcarSeleccion(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); borrarSeleccion(); }
    else if (k === 'f' && !ctrl) encuadrarLienzo();
    else if (e.key === 'Escape') { seleccion.clear(); cableSel = null; marcarSeleccion(); cerrarMenus(); cerrarBuscador(); }
  });
  document.addEventListener('keyup', e => { if (e.key === ' ') { espacio = false; lienzo().classList.remove('mano'); } });
}
function menuBoton(boton, items) {
  const r = boton.getBoundingClientRect(); menuCtx(r.left, r.bottom + 4, items);
}
function iniciarBarra() {
  $('#bNuevo').onclick = () => modal('Diseño nuevo', '<p>Se borra el lienzo y se empieza con una caja. Puedes deshacerlo con Ctrl+Z.</p>', [{ txt: 'Cancelar' }, { txt: 'Empezar', primario: true, fn: nuevoDiseno }], '380px');
  $('#bAbrir').onclick = () => $('#fAbrir').click();
  $('#fAbrir').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { if (abrirJSON(r.result, f.name) !== 'boceto') aviso('Abierto: ' + f.name); } catch (err) { aviso('No se pudo abrir: ' + err.message, 6000); } }; r.readAsText(f); e.target.value = ''; };
  $('#bGuardar').onclick = guardarJSON;
  $('#bEjemplos').onclick = dialogoEjemplos;
  $('#bDeshacer').onclick = deshacer; $('#bRehacer').onclick = rehacer;
  $('#bExportar').onclick = e => menuBoton(e.currentTarget, [
    ['🧊 OBJ (malla 3D, mm)', () => exportar('obj')], ['🧊 OBJ con materiales (.zip con .obj y .mtl)', () => exportar('objzip')], ['🖨 STL (impresión 3D, mm)', () => exportar('stl')], '-',
    ['📐 Plano en DXF (vistas y cotas)', () => exportar('dxf')], ['✂ Piezas en DXF a tamaño real (CNC, láser)', () => exportar('dxfpiezas')], ['📄 Plano en PDF (con el despiece)', () => exportar('pdf')], ['📘 Instrucciones de montaje (PDF)', () => exportarMontaje()], ['💶 Presupuesto (PDF)', () => exportarPresupuestoPDF()], ['🏷 Etiquetas de piezas con QR (PDF)', () => dialogoEtiquetas()], ['🪚 CSV para optimizador (; y coma decimal)', () => exportarCSVOptimizador('es')], ['🪚 CSV en inglés (CutList Optimizer, MaxCut…)', () => exportarCSVOptimizador('int')], ['🪚 CSV para seccionadora', () => exportarCSVOptimizador('secc')], ['🖼 Plano en SVG', () => exportar('svg')], '-',
    ['🧱 STEP (sólidos, para programas de CAD)', () => exportar('step')], '-', ['🎨 Proyecto para Boceto a Render 3D (.json)', () => exportar('boceto')], ['📏 Plano de taller para MUEBLECAD 2D (.json)', () => exportar('mueblecad')], '-',
    ['📋 Despiece en CSV (hoja de cálculo)', () => exportar('csv')], ['🗂 Modelo calculado en JSON (piezas y medidas)', () => exportar('modelo')], ['📷 Imagen de la vista 3D (PNG)', () => exportar('png')]]);
  $('#bFoto').onclick = dialogoFoto;
  $('#bTema').onclick = () => { const r = document.documentElement, t = r.dataset.theme === 'dark' ? 'light' : 'dark'; r.dataset.theme = t; try { localStorage.setItem('mueblesNodos.tema', t); } catch (e) { } aplicarTema3D(); pintarCables(); };
  $('#bAyuda').onclick = () => window.open('ayuda/manual.html', '_blank');
  $('#nombre').addEventListener('input', e => { G.nombre = e.target.value; guardarLocalPronto(); if (pestanaVista === 'plano') pintarPlano(); });
  $('#nombre').addEventListener('change', () => guardarDeshacer());
  $$('#pestanasVista [data-v]').forEach(b => b.onclick = () => cambiarPestanaVista(b.dataset.v));
  $$('#modos3d button').forEach(b => b.onclick = () => cambiarModo3D(b.dataset.m));
  $$('[data-cam]').forEach(b => b.onclick = () => vista3D(b.dataset.cam));
  $('#bEncuadrar3d').onclick = () => encuadrar3D();
  $('#cPersona').checked = verPersona; $('#cPersona').onchange = e => { verPersona = e.target.checked; try { localStorage.setItem('mueblesNodos.persona', verPersona ? '1' : '0'); } catch (er) { } ponerPersona(); encuadrar3D(); };
  $('#sEstatura').onchange = e => { OPC_COMPROBAR.estatura = +e.target.value; actualizarRevision(); ponerPersona(); render3D(); };
  $('#cErgo').onchange = e => { OPC_COMPROBAR.ergo = e.target.checked; actualizarRevision(); };
  iniciarPresupuesto();
  $('#rPaso').oninput = e => { pasoVista = +e.target.value; aplicarPasoVista(true); };
  $('#rAbrir').oninput = e => { apertura = +e.target.value; aplicarApertura(); };
  $('#cCotas3d').onchange = e => { verCotas3D = e.target.checked; cotas3D(); render3D(); };
  $('#cTaladros3d').onchange = e => { verTaladros = e.target.checked; construir3D(); };
  const plano = () => { G.plano = Object.assign({}, OPC_PLANO); guardarLocalPronto(); pintarPlano(); };
  $$('#verHojas button').forEach(b => b.onclick = () => { OPC_PLANO.verHojas = b.dataset.h; $$('#verHojas button').forEach(x => x.classList.toggle('activo', x === b)); pintarPlano(); });
  $('#sHoja').onchange = e => { OPC_PLANO.hoja = e.target.value; plano(); };
  $('#sEscala').onchange = e => { OPC_PLANO.escala = e.target.value; plano(); };
  $('#sOrient').onchange = e => { OPC_PLANO.orient = e.target.value; plano(); };
  $('#cNorm').onchange = e => { OPC_PLANO.normalizadas = e.target.checked; plano(); };
  $('#cSeccion').onchange = e => { OPC_PLANO.seccion = e.target.checked; plano(); };
  $('#xSeccion').onchange = e => { OPC_PLANO.xSeccion = e.target.value; plano(); };
  $('#cPersp').onchange = e => { OPC_PLANO.perspectiva = e.target.checked; plano(); };
  $('#cHojasPdf').onchange = e => { OPC_PLANO.hojasPiezas = e.target.checked; plano(); };
  $('#cOcultas').onchange = e => { OPC_PLANO.ocultas = e.target.checked; pintarPlano(); };
  $('#sCarga').onchange = e => { OPC_COMPROBAR.carga = +e.target.value; actualizarRevision(); };
  $('#cCotas').onchange = e => { OPC_PLANO.cotas = e.target.checked; pintarPlano(); };
  $('#cCadenas').onchange = e => { OPC_PLANO.cadenas = e.target.checked; pintarPlano(); };
  $('#bPlanoPDF').onclick = () => exportar('pdf'); $('#bPlanoDXF').onclick = () => exportar('dxf'); $('#bPiezasDXF').onclick = () => exportar('dxfpiezas'); $('#bDespCSV').onclick = () => exportar('csv'); $('#bEtiquetas').onclick = dialogoEtiquetas;
  $('#bCSVOpt').onclick = e => menuCSVCorte(e.currentTarget);
  $('#bEncuadrarL').onclick = encuadrarLienzo; $('#bOrdenarL').onclick = ordenarNodos; $('#bPlegarL').onclick = plegarTodos;
  $('#bBuscarL').onclick = e => { const r = lienzo().getBoundingClientRect(); abrirBuscador(r.left + 60, r.top + 40); };
}
function iniciar() {
  try { const t = localStorage.getItem('mueblesNodos.tema'); if (t) document.documentElement.dataset.theme = t; } catch (e) { }
  $('#version').textContent = 'v' + VERSION;
  construirCinta(); iniciarLienzo(); iniciar3D(); iniciarBarra(); iniciarTeclado(); iniciarDivisor(); iniciarCorte();
  const g = cargarLocal();
  if (g && Array.isArray(g.nodos) && g.nodos.length) { G = Object.assign(grafoVacio(), g); $('#nombre').value = G.nombre || ''; todoCambiado(); reiniciarDeshacer(); setTimeout(() => vista3D('iso'), 50); }
  else { G = EJEMPLOS[0].g(); $('#nombre').value = G.nombre; todoCambiado(); ordenarNodos(true); reiniciarDeshacer(); setTimeout(() => { encuadrarLienzo(); vista3D('iso'); }, 50); }
  window.__app = { G: () => G, proyectoBocetoConNodos, abrirJSON, firmaBoceto, piezasDeBoceto, imagenPaso, exportarEtiquetas, exportarCSVOptimizador, filasOptimizador, OPC_ETIQ, textoQR, calcularPresupuesto, exportarPresupuestoPDF, leerContornoDXF, perfilPieza, altoPersona: () => grupoPersona ? new T.Box3().setFromObject(grupoPersona).max.y : 0, pasosMontaje, exportarMontaje, pasosVista: () => pasosVista, cajaDe, textoSTEP, proyectoBoceto, paqueteMueblecad, comprobar, REVISION: () => REVISION, OPC_COMPROBAR, OPC_PLANO, hojasPiezas, pintarPlano, svgDeEntidades, optimizarCorte, programasGcode, OPC_CORTE, piezaPlana, cantosPieza, medidasCorte, seleccion, crearModulo, desagruparModulo, guardarModuloEnBiblioteca, modulosDisponibles, ordenarNodos, RES: () => RES, MODELO: () => MODELO, COMP, recalcular, todoCambiado, cargarEjemplo, agregarNodo, conectar, exportar, textoOBJ, binarioSTL, textoDXF, generarPlano, despiece,
    pdfDocumento, contenidoPlanoPDF, contenidoDespiecePDF, vista3D, cambiarModo3D, cambiarPestanaVista, encuadrarLienzo, abrirJSON, nodoPorId, render3D, camara: () => camara, controles: () => controles, EJEMPLOS, setApertura: v => { apertura = v; aplicarApertura(); } };
}
document.addEventListener('DOMContentLoaded', iniciar);
