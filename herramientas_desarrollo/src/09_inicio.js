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
