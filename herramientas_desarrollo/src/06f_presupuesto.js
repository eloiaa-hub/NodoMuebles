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
