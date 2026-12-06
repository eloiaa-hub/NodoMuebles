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
