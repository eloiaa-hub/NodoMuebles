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
      const e = new T.LineSegments(new T.EdgesGeometry(g, 25), linea); e.matrixAutoUpdate = m.matrixAutoUpdate; e.position.copy(m.position); if (!m.matrixAutoUpdate) e.matrix.copy(m.matrix);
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
