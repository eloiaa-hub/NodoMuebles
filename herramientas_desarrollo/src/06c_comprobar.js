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
