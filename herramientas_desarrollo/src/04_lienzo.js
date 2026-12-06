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
