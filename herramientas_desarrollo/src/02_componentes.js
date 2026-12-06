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
