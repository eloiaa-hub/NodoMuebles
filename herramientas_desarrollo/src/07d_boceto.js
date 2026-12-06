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
