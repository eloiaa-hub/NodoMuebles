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
    c('Origen: esquina inferior izquierda del tablero, Z0 cara superior'); c('Generado con Muebles por Nodos');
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
