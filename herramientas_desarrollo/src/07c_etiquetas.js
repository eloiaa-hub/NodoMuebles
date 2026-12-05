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
