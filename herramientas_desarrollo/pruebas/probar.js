// Pruebas de Nodo-Muebles: NODE_PATH=$(npm root -g) node herramientas_desarrollo/pruebas/probar.js [filtro]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os'), { execSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '../..'), URL_ = 'file://' + path.join(RAIZ, 'Nodo_Muebles.html');
const pruebas = [], prueba = (n, f) => pruebas.push({ n, f }), cierto = (c, m) => { if (!c) throw new Error(m); };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'mnodos-'));

async function abrir(ctx, ejemplo) {
  const p = await ctx.newPage(); p._err = [];
  p.on('pageerror', e => p._err.push(e.message)); p.on('console', m => { if (m.type() === 'error') p._err.push(m.text()); });
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) { } });
  await p.goto(URL_); await p.waitForFunction(() => window.__app);
  if (ejemplo) { await p.evaluate(k => __app.cargarEjemplo(k), ejemplo); await p.waitForTimeout(300); }
  return p;
}
async function bajar(p, fn) { const [d] = await Promise.all([p.waitForEvent('download'), fn()]); const f = path.join(TMP, d.suggestedFilename()); await d.saveAs(f); return f; }
const errores = p => p.evaluate(() => Object.entries(__app.RES()).filter(([, r]) => r.est === 'error' || r.est === 'vacio').map(([k, r]) => __app.nodoPorId(k).tipo + ': ' + r.msg.join(' ')));

prueba('ejemplos: todos se calculan, tienen piezas, plano y despiece', async ctx => {
  const p = await abrir(ctx);
  for (const k of await p.evaluate(() => __app.EJEMPLOS.map(e => e.clave))) {
    await p.evaluate(k => __app.cargarEjemplo(k), k); await p.waitForTimeout(150);
    const e = await errores(p); cierto(!e.length, k + ': ' + e.join(' | '));
    const r = await p.evaluate(() => ({ n: __app.MODELO().length, pl: __app.generarPlano().ents.length, d: __app.despiece().filas.length }));
    cierto(r.n > 5 && r.pl > 50 && r.d > 2, k + ': ' + JSON.stringify(r));
  }
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('estantería: medidas de las piezas', async ctx => {
  const p = await abrir(ctx, 'estanteria');
  const r = await p.evaluate(() => { const M = __app.MODELO(), b = M.filter(x => x.rol === 'balda'), l = M.find(x => x.nombre === 'Lateral izquierdo'), t = M.find(x => x.rol === 'trasera');
    return { nb: b.length, bw: b[0].w, lh: l.h, ly: l.y, tz: t.d, gaps: b.map(x => Math.round(x.y)) }; });
  cierto(r.nb === 4 && r.bw === 762 - 2 && r.lh === 1800 && r.ly === 70 && r.tz === 4, JSON.stringify(r));
  const h = (1800 - 2 * 19 - 4 * 19) / 5; // cinco huecos iguales
  cierto(Math.abs(r.gaps[0] - (70 + 19 + h)) < 1, 'reparto de baldas: ' + r.gaps);
});
prueba('ratón: buscador con doble clic, conectar arrastrando y deshacer', async ctx => {
  const p = await abrir(ctx);
  await p.evaluate(() => { const g = __app.G(); g.nodos = []; g.cables = []; g.vista = { x: 0, y: 0, z: 1 }; __app.todoCambiado(); });
  const L = await p.$('#lienzo'), r = await L.boundingBox();
  // doble clic → buscador → «caja»
  await p.mouse.dblclick(r.x + 300, r.y + 150); await p.waitForSelector('#buscador input');
  await p.keyboard.type('caja'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  // un número escrito en el buscador da un deslizador
  await p.mouse.dblclick(r.x + 60, r.y + 400); await p.keyboard.type('1200'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  const tipos = await p.evaluate(() => __app.G().nodos.map(n => n.tipo + (n.v.valor ? ':' + n.v.valor : '')));
  cierto(tipos.join() === 'caja,deslizador:1200', 'nodos: ' + tipos);
  // arrastrar del deslizador a «Ancho» de la caja
  const s = await (await p.$('.tipo-deslizador .enchufe[data-lado="s"]')).boundingBox(), e = await (await p.$('.tipo-caja .enchufe[data-k="ancho"]')).boundingBox();
  await p.mouse.move(s.x + s.width / 2, s.y + s.height / 2); await p.mouse.down(); await p.mouse.move(e.x + 2, e.y + 2, { steps: 8 }); await p.mouse.move(e.x + e.width / 2, e.y + e.height / 2); await p.mouse.up();
  const w = await p.evaluate(() => { const M = __app.MODELO(); return Math.max(...M.map(x => x.x + x.w)); });
  cierto(w === 1200 && (await p.evaluate(() => __app.G().cables.length)) === 1, 'el cable no cambia el ancho: ' + w);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(100);
  cierto((await p.evaluate(() => __app.G().cables.length)) === 0, 'deshacer no quita el cable');
  await p.keyboard.press('Control+y'); await p.waitForTimeout(100);
  cierto((await p.evaluate(() => __app.G().cables.length)) === 1, 'rehacer no vuelve a poner el cable');
  // un cable incompatible no se crea (número → hueco)
  const ok = await p.evaluate(() => { const g = __app.G(), d = g.nodos.find(n => n.tipo === 'deslizador'), b = __app.agregarNodo('baldas', 600, 100); return __app.conectar(d.id, 'v', b.id, 'hueco'); });
  cierto(ok === false, 'deja conectar un número a un hueco');
  // borrar con Supr
  await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
  await p.click('.tipo-baldas .cab'); await p.keyboard.press('Delete'); await p.waitForTimeout(100);
  cierto(!(await p.evaluate(() => __app.G().nodos.some(n => n.tipo === 'baldas'))), 'Supr no borra el nodo');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('deslizador y entradas: el mueble se recalcula; errores en el nodo', async ctx => {
  const p = await abrir(ctx, 'estanteria');
  await p.evaluate(() => { const n = __app.G().nodos.find(n => n.tipo === 'deslizador' && n.nom === 'Ancho'); const r = document.querySelector(`.nodo[data-id="${n.id}"] .desl input`); r.value = 1000; r.dispatchEvent(new Event('input', { bubbles: true })); });
  cierto(await p.evaluate(() => Math.max(...__app.MODELO().map(x => x.x + x.w)) === 1000), 'el deslizador no cambia el ancho');
  // demasiadas baldas → error en el nodo y sin piezas de baldas
  await p.evaluate(() => { const n = __app.G().nodos.find(n => n.nom === 'Baldas'); n.v.max = 200; n.v.valor = 150; __app.todoCambiado(); });
  const e = await p.evaluate(() => { const b = __app.G().nodos.find(n => n.tipo === 'baldas'); return __app.RES()[b.id]; });
  cierto(e.est === 'error' && /No caben/.test(e.msg[0]), 'sin error: ' + JSON.stringify(e.msg));
  cierto(await p.$('.tipo-baldas.est-error'), 'el nodo no se marca en rojo');
});
prueba('listas: elemento, serie y mover; una caja por cada número', async ctx => {
  const p = await abrir(ctx, 'cocina');
  const n = await p.evaluate(() => __app.MODELO().filter(x => x.rol === 'lateral').length);
  cierto(n === 12, 'laterales (3 bajos y 3 altos): ' + n);
  const ap = await p.evaluate(k => { __app.cargarEjemplo('aparador'); return __app.MODELO().filter(x => x.rol === 'frente').length + ',' + __app.MODELO().filter(x => x.rol === 'puerta').length; });
  cierto(ap === '3,2', 'aparador: ' + ap);
  const lib = await p.evaluate(() => { __app.cargarEjemplo('libreria'); return __app.MODELO().filter(x => x.rol === 'balda').length; });
  cierto(lib === 8, 'librería: baldas ' + lib);
});
prueba('mueble en cadena: «En huecos», módulos (agrupar, desagrupar, biblioteca), ordenar y plegar', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const firma = () => p.evaluate(() => JSON.stringify(__app.MODELO().map(x => [x.nombre, Math.round(x.x), Math.round(x.y), Math.round(x.z), Math.round(x.w), Math.round(x.h), Math.round(x.d)]).sort()));
  const r = await p.evaluate(() => { const M = __app.MODELO(), pu = M.filter(x => x.rol === 'puerta'), cj = M.filter(x => x.rol === 'frente'); return { pu: Math.max(...pu.map(x => x.x + x.w)), cj: Math.min(...cj.map(x => x.x)), ba: M.filter(x => x.rol === 'balda').length }; });
  cierto(r.pu < r.cj && r.ba === 1, 'puertas en el hueco 0 y cajones en el 1: ' + JSON.stringify(r));
  // un hueco que no existe: aviso
  await p.evaluate(() => { const n = __app.G().nodos.find(n => n.tipo === 'cajones'); n.v.en = '5'; __app.todoCambiado(); });
  cierto(await p.evaluate(() => /No hay hueco 5/.test(__app.RES()[__app.G().nodos.find(n => n.tipo === 'cajones').id].msg.join())), 'sin aviso de hueco inexistente');
  await p.evaluate(() => { const n = __app.G().nodos.find(n => n.tipo === 'cajones'); n.v.en = '1'; __app.todoCambiado(); });
  const antes = await firma();
  // agrupar caja, divisiones y puertas en un módulo: el mueble no cambia
  await p.evaluate(() => { const g = __app.G(); __app.seleccion.clear(); g.nodos.filter(n => ['caja', 'divisiones', 'puertas', 'deslizador'].includes(n.tipo)).forEach(n => __app.seleccion.add(n.id)); __app.crearModulo(); });
  await p.waitForSelector('#rMod'); await p.waitForTimeout(80); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  cierto(await p.evaluate(() => __app.G().nodos.filter(n => n.tipo === 'modulo').length === 1), 'no se crea el módulo');
  cierto((await firma()) === antes, 'el módulo cambia el mueble');
  cierto(await p.evaluate(() => Object.values(__app.RES()).every(r => r.est !== 'error')), 'errores tras agrupar');
  // el ancho del módulo es una entrada (era un deslizador)
  await p.evaluate(() => { const m = __app.G().nodos.find(n => n.tipo === 'modulo'); m.v.ancho = '1800'; __app.todoCambiado(); });
  cierto(await p.evaluate(() => Math.round(Math.max(...__app.MODELO().map(x => x.x + x.w))) === 1800), 'la entrada del módulo no cambia el ancho');
  await p.evaluate(() => { const m = __app.G().nodos.find(n => n.tipo === 'modulo'); m.v.ancho = '1500'; __app.todoCambiado(); __app.guardarModuloEnBiblioteca(m.id); });
  cierto(await p.evaluate(() => __app.modulosDisponibles().some(m => m.nombre === 'Módulo')), 'no está en la biblioteca');
  await p.evaluate(() => __app.desagruparModulo(__app.G().nodos.find(n => n.tipo === 'modulo').id));
  cierto((await firma()) === antes && await p.evaluate(() => !__app.G().nodos.some(n => n.tipo === 'modulo')), 'desagrupar no devuelve el mismo mueble');
  // ordenar: ningún nodo encima de otro
  await p.evaluate(() => __app.ordenarNodos()); await p.waitForTimeout(100);
  const solapes = await p.evaluate(() => { const r = [...document.querySelectorAll('.nodo')].map(e => { const n = __app.nodoPorId(e.dataset.id); return [n.x, n.y, n.x + e.offsetWidth, n.y + e.offsetHeight]; }); let k = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i][0] < r[j][2] && r[j][0] < r[i][2] && r[i][1] < r[j][3] && r[j][1] < r[i][3]) k++; return k; });
  cierto(solapes === 0, 'nodos solapados tras ordenar: ' + solapes);
  const h0 = await p.evaluate(() => document.querySelector('.tipo-cajones').offsetHeight);
  await p.click('#bPlegarL'); await p.waitForTimeout(100);
  cierto(await p.evaluate(h0 => document.querySelector('.tipo-cajones').offsetHeight < h0 * .7, h0), 'plegar no reduce los nodos');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('fabricación: cantos y corte, uniones, optimización de corte y G-code', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const r = await p.evaluate(() => {
    const M = __app.MODELO(), pu = M.find(x => x.rol === 'puerta'), la = M.find(x => x.rol === 'lateral'), c = {};
    M.forEach(x => (x.taladros || []).forEach(t => c[t.tipo] = (c[t.tipo] || 0) + 1));
    return { pu: __app.medidasCorte(pu), la: __app.medidasCorte(la), c };
  });
  cierto(r.pu.cantos.L === 2 && r.pu.cantos.A === 2 && Math.abs(r.pu.largo - (717 - 2)) < .01, 'puerta: cantos y corte ' + JSON.stringify(r.pu));
  cierto(r.la.cantos.L === 1 && r.la.cantos.A === 0 && Math.abs(r.la.ancho - 445) < .01, 'lateral: canto delantero ' + JSON.stringify(r.la));
  cierto(r.c.espiga > 20 && r.c.espiga % 2 === 0 && r.c.cazoleta === 4 && r.c.placa === 8, 'taladros: ' + JSON.stringify(r.c));
  // optimización: todas las piezas colocadas, dentro del tablero y sin solaparse
  const o = await p.evaluate(() => { const R = __app.optimizarCorte(__app.MODELO()), O = __app.OPC_CORTE; let n = 0, malas = 0, fuera = 0;
    for (const g of R) { fuera += g.fuera.length; for (const H of g.hojas) { const P = H.piezas; n += P.length;
      for (const q of P) if (q.x < O.margen - .01 || q.y < O.margen - .01 || q.x + q.cw > O.L - O.margen + .01 || q.y + q.ch > O.A - O.margen + .01) malas++;
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j]; if (a.x < b.x + b.cw + O.corte - .01 && b.x < a.x + a.cw + O.corte - .01 && a.y < b.y + b.ch + O.corte - .01 && b.y < a.y + a.ch + O.corte - .01) malas++; } } }
    const tot = __app.despiece().filas.filter(f => !f.cil).reduce((a, f) => a + f.n, 0); return { n, tot, malas, fuera }; });
  cierto(o.n === o.tot && !o.malas && !o.fuera, 'optimización: ' + JSON.stringify(o));
  const gc = await p.evaluate(() => __app.programasGcode());
  cierto(gc.length >= 2 && gc.every(a => /\nM30\r?\n%/.test(a.datos) && /T1 M6/.test(a.datos)), 'G-code');
  cierto(/G81 X[\d.]+ Y[\d.]+ Z-12 R2/.test(gc[0].datos), 'G-code sin taladros G81');
  // el DXF de piezas lleva los taladros en sus capas
  const f = await bajar(p, () => p.evaluate(() => __app.exportar('dxfpiezas')));
  const dxf = fs.readFileSync(f, 'latin1');
  cierto(/\r\nTALADRO_D8_P12\r\n/.test(dxf) && /\r\nTALADRO_D35_P12\.5\r\n/.test(dxf) && /\r\nPOLYLINE\r\n/.test(dxf), 'DXF de piezas sin capas de taladros');
  await p.evaluate(() => __app.cambiarPestanaVista('corte')); await p.waitForTimeout(200);
  cierto(await p.$$eval('.hojaCorte', l => l.length) >= 4, 'la pestaña Corte no dibuja los tableros');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('plano: sección rayada, perspectiva, hoja y escala a mano, hojas de piezas', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const r = await p.evaluate(() => { const pl = __app.generarPlano(); return { ray: pl.ents.filter(e => e.capa === 'RAYADO').length, img: pl.ents.filter(e => e.t === 'I').length, sec: pl.ents.some(e => e.s === 'SECCIÓN A-A'), esc: pl.esc, hoja: pl.hoja.w }; });
  cierto(r.ray > 20 && r.sec, 'sin sección rayada: ' + JSON.stringify(r));
  cierto(r.img === 1, 'sin perspectiva en el plano');
  await p.evaluate(() => __app.cambiarPestanaVista('plano'));
  await p.selectOption('#sHoja', 'A2'); await p.selectOption('#sEscala', '5'); await p.waitForTimeout(150);
  const r2 = await p.evaluate(() => { const pl = __app.generarPlano(); return { esc: pl.esc, hoja: pl.hoja.w, noCabe: pl.noCabe, guardado: __app.G().plano && __app.G().plano.hoja }; });
  cierto(r2.esc === 5 && r2.hoja === 594 && r2.guardado === 'A2', 'hoja y escala: ' + JSON.stringify(r2));
  await p.click('#verHojas [data-h="piezas"]'); await p.waitForTimeout(200);
  const nh = await p.$$eval('#hojaPlano svg', l => l.length);
  cierto(nh === await p.evaluate(() => __app.hojasPiezas().length) && nh >= 3, 'hojas de piezas: ' + nh);
  const f = await bajar(p, () => p.evaluate(() => __app.exportar('pdf')));
  const pdfjs = await require('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)) }).promise;
  cierto(doc.numPages === 2 + nh, 'páginas del PDF: ' + doc.numPages);
  const t = (await (await doc.getPage(3)).getTextContent()).items.map(i => i.str).join(' ');
  cierto(/Techo/.test(t) && /1500/.test(t), 'hoja de piezas del PDF: ' + t.slice(0, 120));
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('montaje: pasos en orden, PDF con imágenes y paso a paso en 3D', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const r = await p.evaluate(() => __app.pasosMontaje().map(s => ({ t: s.nodo && s.nodo.tipo, n: s.piezas.length, h: s.lHerrajes.join() })));
  const tipos = r.map(s => s.t), i = k => tipos.indexOf(k);
  cierto(i('caja') === 0 && i('puertas') > i('caja') && (i('base') < 0 || i('base') > i('caja')), 'orden de los pasos: ' + tipos);
  cierto(r.reduce((a, s) => a + s.n, 0) === await p.evaluate(() => __app.MODELO().length), 'faltan piezas en los pasos');
  const f = await bajar(p, () => p.evaluate(() => __app.exportarMontaje()));
  const pdfjs = await require('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)) }).promise;
  cierto(doc.numPages === 1 + Math.ceil(r.length / 4), 'páginas: ' + doc.numPages);
  const t = (await (await doc.getPage(2)).getTextContent()).items.map(i => i.str).join(' ');
  cierto(/Paso 1/.test(t) && /Herrajes/.test(t), 'texto del PDF: ' + t.slice(0, 150));
  cierto((fs.readFileSync(f, 'latin1').match(/\/Subtype \/Image/g) || []).length === r.length + 1, 'imágenes de los pasos');
  await p.fill('#rPaso', '1'); await p.dispatchEvent('#rPaso', 'input'); await p.waitForTimeout(100);
  const v = await p.evaluate(() => document.querySelector('#txtPaso').textContent);
  cierto(/^Paso 1 de/.test(v), 'texto del paso en 3D: ' + v);
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('ergonomía: baldas altas, cajones altos, mesa y silla, persona a escala', async ctx => {
  const p = await abrir(ctx, 'estanteria');
  const ergo = () => p.evaluate(() => __app.comprobar(__app.MODELO()).map(r => r.msg));
  cierto(!(await ergo()).some(m => /escalera/.test(m)), 'la estantería de 1,87 m no debería avisar');
  await p.evaluate(() => { __app.G().nodos.find(n => n.nom === 'Alto').v.valor = 2200; __app.todoCambiado(); }); await p.waitForTimeout(100);
  cierto(!(await ergo()).some(m => /escalera/.test(m)), 'con 2,2 m de alto y 1,75 m de persona no debería avisar: ' + (await ergo()).join(' | '));
  await p.evaluate(() => __app.cambiarPestanaVista('revisar')); await p.selectOption('#sEstatura', '1550'); await p.waitForTimeout(100);
  cierto((await ergo()).some(m => /no se alcanza sin escalera para una persona de 1,55 m/.test(m)), 'sin aviso de balda alta: ' + (await ergo()).join(' | '));
  await p.evaluate(() => __app.cargarEjemplo('comedor')); await p.waitForTimeout(150);
  cierto(!(await ergo()).length, 'el comedor de ejemplo avisa: ' + (await ergo()).join(' | '));
  await p.evaluate(() => { const n = __app.G().nodos.find(n => n.tipo === 'silla'); n.v.asiento = 560; __app.todoCambiado(); }); await p.waitForTimeout(150);
  const m = await ergo();
  cierto(m.some(x => /asiento está a/.test(x)) && m.some(x => /no caben las piernas/.test(x)), 'silla alta: ' + m.join(' | '));
  await p.evaluate(() => __app.cambiarPestanaVista('3d')); await p.check('#cPersona'); await p.waitForFunction(() => window.MANIQUI_HOMBRE); await p.waitForTimeout(150);
  const h = await p.evaluate(() => __app.altoPersona());
  cierto(await p.evaluate(() => window.MANIQUI_HOMBRE.alto > 1700), 'el maniquí de madera se ha cargado');
  cierto(Math.abs(h - 1550) < 40, 'persona: ' + h);
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('armarios y cocina: correderas, barra, cajones interiores, vitrinas abatibles y pies regulables', async ctx => {
  const p = await abrir(ctx, 'armario');
  const r = await p.evaluate(() => { const M = __app.MODELO(), roles = {}; M.forEach(x => roles[x.rol] = (roles[x.rol] || 0) + 1);
    const h = __app.despiece().herrajes.map(x => x.n + '×' + x.nombre), co = M.filter(x => x.rol === 'corredera'), fr = M.find(x => x.rol === 'frente'), pu = co[0];
    return { roles, h, rev: __app.comprobar(M).filter(x => x.nivel === 'error').map(x => x.msg), dentro: fr.z + fr.d < Math.min(...co.map(x => x.z)), mov: co.map(x => x.abre.v[0]) }; });
  cierto(r.roles.corredera === 2 && r.roles.perfil === 2 && r.roles.barra === 1 && r.roles.suplemento === 2, 'piezas: ' + JSON.stringify(r.roles));
  cierto(r.h.includes('2×Soporte de barra') && r.h.includes('2×Juego de ruedas de corredera') && r.h.some(x => /Guía oculta/.test(x)), 'herrajes: ' + r.h);
  cierto(!r.rev.length, 'errores en el armario: ' + r.rev);
  cierto(r.dentro && r.mov.filter(v => v).length === 1, 'cajones detrás de las correderas / una hoja se mueve: ' + JSON.stringify(r));
  await p.evaluate(() => __app.cargarEjemplo('cocina')); await p.waitForTimeout(150);
  const c = await p.evaluate(() => { const M = __app.MODELO(); return { cris: M.filter(x => x.rol === 'cristal').length, marco: M.filter(x => x.rol === 'marco').length, pies: M.filter(x => x.nombre === 'Pie regulable').length,
    h: __app.despiece().herrajes.map(x => x.n + '×' + x.nombre), corte: __app.optimizarCorte().filter(g => /Cristal/.test(g.mat || '')).length }; });
  cierto(c.cris === 3 && c.marco === 9 && c.pies === 6, 'vitrinas y pies: ' + JSON.stringify(c));
  cierto(c.h.includes('6×Compás de abatible') && c.h.includes('3×Clip de zócalo'), 'herrajes de cocina: ' + c.h);
  cierto(c.corte === 0, 'el cristal no va al corte del tablero');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('piezas con forma: esquinas, pasacables, uñero, rebaje, contorno DXF y frente curvo (3D, DXF, G-code, STEP)', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const dxf = ['0', 'SECTION', '2', 'ENTITIES', '0', 'LWPOLYLINE', '8', '0', '90', '4', '70', '1', '10', '0', '20', '0', '10', '400', '20', '0', '42', '0.4', '10', '400', '20', '300', '10', '0', '20', '300',
    '0', 'CIRCLE', '8', '0', '10', '100', '20', '150', '40', '20', '0', 'ENDSEC', '0', 'EOF'].join('\n');
  const r = await p.evaluate(dxf => {
    const G = __app.G(), sa = G.nodos.find(n => n.tipo === 'salida'), c = G.cables.find(c => c.a[0] === sa.id);
    const ns = [['redondear', { nombre: 'Techo', r: 60, esq: 'delante' }], ['recorte', { nombre: 'Techo', tipo: 'pasacables', borde: 'atras', dist: 60, w: 60 }],
      ['recorte', { nombre: 'Puerta', tipo: 'unero', borde: 'arriba', w: 120, h: 25 }], ['recorte', { nombre: 'Suelo', tipo: 'rebaje', borde: 'delante', dist: 100, w: 200, h: 100, prof: 8 }],
      ['contorno', { nombre: 'Lateral izquierdo', dxf: JSON.stringify(__app.leerContornoDXF(dxf)) }]].map(([t, v]) => __app.agregarNodo(t, 0, 0, v));
    G.cables = G.cables.filter(x => x !== c); let prev = c.de;
    for (const n of ns) { __app.conectar(prev[0], prev[1], n.id, 'piezas'); prev = [n.id, 'piezas']; }
    __app.conectar(prev[0], prev[1], sa.id, c.a[1]);
    G.nodos.find(n => n.tipo === 'cajones').v.curva = 30; __app.todoCambiado();
    const M = __app.MODELO(), pl = n => __app.piezaPlana(M.find(x => x.nombre === n)).forma, s = __app.textoSTEP();
    return { res: Object.values(__app.RES()).filter(r => r.est !== 'ok').length, techo: pl('Techo'), puerta: pl('Puerta izquierda').ext.length, suelo: pl('Suelo').cajeados.map(c => c.prof),
      lat: pl('Lateral izquierdo'), curva: M.filter(x => x.curva === 30).length, fb: (s.match(/FACE_BOUND\(/g) || []).length, gc: __app.programasGcode().map(a => a.datos).join(''),
      n: M.length, sol: (s.match(/MANIFOLD_SOLID_BREP\(/g) || []).length };
  }, dxf);
  cierto(!r.res, 'nodos con avisos o errores');
  cierto(r.techo.ext.length > 8 && r.techo.huecos.length === 1 && r.puerta > 8 && r.suelo[0] === 8, 'techo, puerta y suelo: ' + JSON.stringify([r.techo.ext.length, r.techo.huecos.length, r.puerta, r.suelo]));
  cierto(r.lat.ext.length > 20 && r.lat.huecos.length === 1 && r.curva === 3, 'lateral con contorno y frentes curvos');
  cierto(r.fb >= 4 && r.sol === r.n, 'STEP con agujeros: ' + r.fb);
  cierto(/\(REBAJE DE 8 MM\)/.test(r.gc) && /\(AGUJERO\)/.test(r.gc), 'G-code con rebaje y agujero');
  const f = await bajar(p, () => p.evaluate(() => __app.exportar('dxfpiezas'))), t = fs.readFileSync(f, 'latin1');
  cierto(/CORTE_INTERIOR/.test(t) && /CAJEADO_P8/.test(t), 'DXF de piezas con capas de interior y cajeado');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('lógica: comparaciones en Expresión, Comparar, Si y «Cuántas» de Puertas', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const r = await p.evaluate(() => {
    const ex = __app.COMP.expresion, ctx = { error: m => { throw new Error(m); }, aviso: () => { } }, out = [];
    for (const [e, x] of [['x > 600 ? 2 : 1', 700], ['si(x <= 600; 1; 2)', 500], ['x = 500', 500], ['min(x, 300)', 500], ['x >= 600 && x < 900', 950], ['1,5*x', 2]]) out.push(ex.calc({ x: [x], y: [0], z: [0] }, { expr: e }, ctx).r[0]);
    const G = __app.G(), pu = G.nodos.find(n => n.tipo === 'puertas'), an = G.nodos.find(n => n.nom === 'Ancho');
    const e = __app.agregarNodo('expresion', 0, 0, { expr: 'x > 1200 ? 2 : 1' }); __app.conectar(an.id, 'v', e.id, 'x'); __app.conectar(e.id, 'r', pu.id, 'cuantas');
    const cp = __app.agregarNodo('comparar', 0, 0, { op: '>', b: 1200 }); __app.conectar(an.id, 'v', cp.id, 'a');
    const t1 = __app.agregarNodo('tablero', 0, 0, { mat: 'nogal' }), t2 = __app.agregarNodo('tablero', 0, 0, { mat: 'lacado_blanco' }), si = __app.agregarNodo('si', 0, 0, {});
    __app.conectar(cp.id, 'r', si.id, 'c'); __app.conectar(t1.id, 't', si.id, 'si'); __app.conectar(t2.id, 't', si.id, 'no'); __app.conectar(si.id, 'r', pu.id, 'tablero');
    const pu_ = () => __app.MODELO().filter(x => x.rol === 'puerta').map(x => x.mat).join();
    an.v.valor = 1500; __app.todoCambiado(); const a = pu_(); an.v.valor = 1000; __app.todoCambiado(); const b = pu_();
    return { out, a, b, res: Object.values(__app.RES()).filter(r => r.est !== 'ok').length };
  });
  cierto(JSON.stringify(r.out) === '[2,1,1,300,0,3]', 'expresiones: ' + JSON.stringify(r.out));
  cierto(r.a === 'nogal,nogal' && r.b === 'lacado_blanco', 'puertas según el ancho: ' + r.a + ' / ' + r.b);
  cierto(!r.res && !p._err.length, p._err.join(' | '));
});
prueba('presupuesto: líneas, precios propios, tableros enteros, se guarda con el diseño y PDF', async ctx => {
  const p = await abrir(ctx, 'aparador');
  await p.evaluate(() => __app.cambiarPestanaVista('presupuesto')); await p.waitForTimeout(150);
  const a = await p.evaluate(() => { const R = __app.calcularPresupuesto(); return { g: Object.keys(R.porGrupo), tot: R.total, base: R.base, coste: R.coste, n: R.L.length }; });
  cierto(a.g.join() === 'Tablero,Canto,Herrajes,Mano de obra,Otros' && a.tot > 300, 'grupos: ' + JSON.stringify(a));
  cierto(Math.abs(a.base - a.coste * 1.25) < .02 && Math.abs(a.tot - a.base * 1.21) < .02, 'margen e IVA');
  const inp = p.locator('[data-pk^="m2:roble|19"]'); await inp.fill('100'); await inp.dispatchEvent('change'); await p.waitForTimeout(100);
  await p.fill('#prHoras', '10'); await p.dispatchEvent('#prHoras', 'change'); await p.selectOption('#prModo', 'tableros'); await p.waitForTimeout(150);
  const b = await p.evaluate(() => { const R = __app.calcularPresupuesto(), t = R.L.find(l => l.k === 'm2:roble|19'); return { p: t.p, c: t.c, h: R.horas, presu: __app.G().presu }; });
  cierto(b.p === 100 && b.h === 10 && /tablero/.test(b.c) && b.presu.modo === 'tableros', 'precio propio, horas y tableros enteros: ' + JSON.stringify(b).slice(0, 200));
  const f = await bajar(p, () => p.click('#bPresuPDF'));
  const pdfjs = await require('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)) }).promise, t = (await (await doc.getPage(1)).getTextContent()).items.map(i => i.str).join(' ');
  cierto(/PRESUPUESTO/.test(t) && /TOTAL/.test(t) && /Base imponible/.test(t), 'PDF: ' + t.slice(0, 120));
  const g = await bajar(p, () => p.click('#bGuardar')), j = JSON.parse(fs.readFileSync(g, 'utf8'));
  cierto(j.presu && j.presu.horas === 10 && j.presu.m2['roble|19'] === 100, 'guardado con el diseño');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('etiquetas con QR y CSV para optimizadores y seccionadoras', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const n = await p.evaluate(() => __app.MODELO().filter(x => !(x.rol === 'tirador' || (x.rol === 'pata' && ['metal_negro', 'aluminio', 'laton', 'plastico_negro'].includes(x.mat)))).length);
  const f = await bajar(p, () => p.evaluate(() => __app.exportarEtiquetas()));
  const pdfjs = await require('pdfjs-dist/legacy/build/pdf.mjs'), doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(f)) }).promise;
  let txt = ''; for (let i = 1; i <= doc.numPages; i++) txt += (await (await doc.getPage(i)).getTextContent()).items.map(i => i.str).join(' ') + ' ';
  const etiq = (txt.match(/Aparador · \d+ de \d+/g) || []).length;
  cierto(etiq === n && doc.numPages === Math.ceil(n / 24), 'etiquetas: ' + etiq + ' de ' + n + ', páginas ' + doc.numPages);
  cierto((fs.readFileSync(f, 'latin1').match(/ re\n/g) || []).length > 200 * n, 'los QR son cuadritos vectoriales');
  const q = await p.evaluate(() => { const d = __app.despiece(), F = d.filas[0]; return __app.textoQR({ f: F, p: F.piezas[0], i: 1 }); });
  cierto(/^Aparador\|1\|/.test(q), 'texto del QR: ' + q);
  for (const [t, cab, sep] of [['es', 'Largo;Ancho;Cantidad', ';'], ['int', 'Length,Width,Quantity', ','], ['secc', 'PEDIDO;PIEZA;MATERIAL', ';']]) {
    const c = fs.readFileSync(await bajar(p, () => p.evaluate(t => __app.exportarCSVOptimizador(t), t)), 'utf8').replace(/^\ufeff/, '').trim().split(/\r\n/);
    const filas = await p.evaluate(() => __app.filasOptimizador().length);
    cierto(c[0].startsWith(cab) && c.length === filas + 1 && c.every(l => l.split(sep).length === c[0].split(sep).length || /"/.test(l)), 'CSV ' + t + ': ' + c.slice(0, 2).join(' / '));
  }
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('ensambles: caja y espiga en la mesa, colas de milano y dedos en los cajones', async ctx => {
  const p = await abrir(ctx, 'mesa');
  const m = await p.evaluate(() => { const M = __app.MODELO(), f = __app.despiece().filas, s = __app.textoSTEP();
    return { sal: M.reduce((s, p) => s + (p.mec || []).filter(m => m.t === 'saliente').length, 0), cajas: M.filter(p => p.rol === 'pata').reduce((s, p) => s + p.mec.filter(m => m.t === 'caja').length, 0),
      espFald: M.filter(p => p.rol === 'pata').reduce((s, p) => s + (p.taladros || []).filter(t => t.tipo === 'espiga').length, 0), largo: f.find(x => x.nombre === 'Faldón largo').largo,
      fald: M.find(p => p.nombre === 'Faldón largo').w, sol: (s.match(/MANIFOLD_SOLID_BREP\(/g) || []).length, n: M.length, err: __app.comprobar(M).filter(r => r.nivel === 'error').length, res: Object.values(__app.RES()).filter(r => r.est !== 'ok').length }; });
  cierto(m.sal === 8 && m.cajas === 8, 'espigas y cajas: ' + JSON.stringify(m));
  cierto(m.espFald === 0, 'Uniones no pone espigas donde ya hay caja y espiga: ' + m.espFald);
  cierto(m.largo > m.fald + 40 && m.largo < m.fald + 90, 'el faldón se corta con las espigas: ' + m.largo + ' / ' + m.fald);
  cierto(m.sol === m.n + m.sal && !m.err && !m.res, 'STEP con las espigas, sin errores');
  const c = await p.evaluate(() => { __app.cargarEjemplo('aparador'); const G = __app.G(), sa = G.nodos.find(n => n.tipo === 'salida'), cb = G.cables.find(c => c.a[0] === sa.id);
    const e = __app.agregarNodo('ensambles', 0, 0, { cajones: 'milano' }); G.cables = G.cables.filter(y => y !== cb); __app.conectar(cb.de[0], cb.de[1], e.id, 'mueble'); __app.conectar(e.id, 'piezas', sa.id, cb.a[1]); __app.todoCambiado();
    const M = __app.MODELO(), la = M.find(p => /Lateral de cajón/.test(p.nombre)), de = M.find(p => /Delantera de cajón/.test(p.nombre)), f = __app.perfilPieza(la);
    const ancho = x => Math.min(...f.ext.filter(q => Math.abs(q[0] - x) < .01).map(q => q[1]));
    const r1 = { ext: f.ext.length, largo: __app.despiece().filas.find(x => /Delantera/.test(x.nombre)).largo, w: de.w, err: __app.comprobar(M).filter(r => r.nivel === 'error').length };
    G.nodos.find(n => n.tipo === 'ensambles').v.cajones = 'dedos'; __app.todoCambiado();
    return Object.assign(r1, { extDedos: __app.perfilPieza(__app.MODELO().find(p => /Lateral de cajón/.test(p.nombre))).ext.length }); });
  cierto(c.ext >= 16 && c.largo === c.w + 32 && !c.err, 'colas de milano: ' + JSON.stringify(c));
  cierto(c.extDedos >= 16, 'dedos');
  const o = await p.evaluate(() => { const G = __app.G(); G.nodos.find(n => n.tipo === 'cajones').v.frenteAp = 'sin'; const e = G.nodos.find(n => n.tipo === 'ensambles'); const res = {};
    for (const t of ['oculta', 'milano']) { e.v.cajones = t; __app.todoCambiado(); const M = __app.MODELO(), fr = M.find(p => /Frente de cajón/.test(p.nombre)), la = M.find(p => /Lateral de cajón/.test(p.nombre)), pf = __app.perfilPieza(fr);
      res[t] = { del: M.filter(p => /Delantera/.test(p.nombre)).length, colas: la.mec.filter(m => m.t === 'saliente').length, cajeados: pf.cajeados.length, huecos: pf.huecos.length, largo: __app.despiece().filas.find(f => /Lateral de caj/.test(f.nombre)).largo - la.d, err: __app.comprobar(M).filter(r => r.nivel === 'error').length }; }
    return res; });
  cierto(o.oculta.del === 0 && o.oculta.colas >= 2 && o.oculta.cajeados === 2 * o.oculta.colas && !o.oculta.huecos && o.oculta.largo === 13 && !o.oculta.err, 'cola de milano oculta por delante: ' + JSON.stringify(o.oculta));
  cierto(o.milano.huecos === 2 * o.milano.colas && o.milano.largo === 19 && !o.milano.err, 'cola de milano pasante en el frente: ' + JSON.stringify(o.milano));
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('ida y vuelta con Boceto: los nodos se recuperan, cambios en Boceto, proyectos de Boceto', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const r = await p.evaluate(() => {
    const n0 = __app.G().nodos.length, m0 = __app.MODELO().length, pr = __app.proyectoBocetoConNodos();
    const sin = JSON.parse(JSON.stringify(pr)); sin.piezas.forEach(q => { q.material = 'nogal'; q.acabado = 'brillo'; }); sin.escena = { fondo: 'habitacion' }; // en Boceto solo cambia el aspecto
    __app.cargarEjemplo('estanteria'); const a = __app.abrirJSON(JSON.stringify(sin), 'Aparador.boceto3d.json');
    const r1 = { a, modal: !!document.querySelector('#modal'), nodos: __app.G().nodos.length, piezas: __app.MODELO().length };
    const con = JSON.parse(JSON.stringify(pr)); con.piezas[0].w += 3; con.piezas.push(Object.assign({}, con.piezas[1], { id: 'nueva', nombre: 'Balda extra', y: 40 }));
    __app.abrirJSON(JSON.stringify(con), 'Aparador.boceto3d.json');
    return { n0, m0, r1, modal2: document.querySelector('#modal h2') && document.querySelector('#modal h2').textContent };
  });
  cierto(r.r1.a === 'boceto' && !r.r1.modal && r.r1.nodos === r.n0 && r.r1.piezas === r.m0, 'vuelta sin cambios de geometría: ' + JSON.stringify(r));
  cierto(/cambiado en Boceto/.test(r.modal2 || ''), 'aviso de cambios: ' + r.modal2);
  await p.click('#modal .botonesModal button.primario'); await p.waitForTimeout(150);
  const b = await p.evaluate(() => { const M = __app.MODELO(); return { tipos: __app.G().nodos.map(n => n.tipo).join(), n: M.length, abre: M.filter(q => q.abre).length, balda: M.some(q => q.nombre === 'Balda extra'), err: __app.comprobar(M).filter(x => x.nivel === 'error').length }; });
  cierto(b.tipos === 'boceto,salida' && b.n === r.m0 + 1 && b.balda && b.abre > 10, 'piezas de Boceto: ' + JSON.stringify(b));
  // un proyecto hecho en Boceto: contorno, redondeo, inclinación, grupos
  const c = await p.evaluate(() => { const pr = { app: 'Boceto a Render 3D', nombre: 'Prueba', grupos: { g1: { nombre: 'Puerta', mov: { tipo: 'izq', valor: 95 } } }, piezas: [
      { id: 'a', nombre: 'Tapa', forma: 'caja', x: 0, y: 70, z: 0, w: 60, h: 2, d: 40, material: 'sapelli', canto: 1, redondeo: { y: { r: 50, m: '1111' } } },
      { id: 'b', nombre: 'Pata', forma: 'cilindro', eje: 'y', x: 2, y: 0, z: 2, w: 4, h: 70, d: 4, material: 'roble', inc: { ax: 5, az: -5, piv: 'arriba' } },
      { id: 'c', nombre: 'Puerta', forma: 'perfil', plano: 'alzado', x: 0, y: 10, z: 38, w: 30, h: 50, d: 1.9, material: 'lacado', color: '#9aa891', grupo: 'g1', contorno: { cw: 10, ch: 10, ext: [[0, 0], [10, 0], [10, 8], [5, 10], [0, 8]], huecos: [[[3, 3], [7, 3], [7, 6], [3, 6]]] } }] };
    __app.abrirJSON(JSON.stringify(pr), 'prueba.json'); const M = __app.MODELO(), f = q => M.find(x => x.nombre === q), pf = __app.perfilPieza(f('Puerta'));
    return { n: M.length, tapa: f('Tapa').mat + ' ' + __app.perfilPieza(f('Tapa')).ext.length, pata: f('Pata').forma + ' ' + f('Pata').inc.length, puerta: f('Puerta').mat + ' ' + f('Puerta').abre.t + ' ' + pf.ext.length + '/' + pf.huecos.length, w: f('Tapa').w };
  });
  cierto(c.n === 3 && c.w === 600 && /^cerezo \d\d/.test(c.tapa) && c.pata === 'cil 2' && c.puerta === 'lacado_salvia g 5/1', 'proyecto de Boceto: ' + JSON.stringify(c));
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('revisión: choques, baldas que se comban, vuelco y piezas que no caben', async ctx => {
  const p = await abrir(ctx, 'aparador');
  cierto((await p.evaluate(() => __app.REVISION().length)) === 0, 'el aparador tiene avisos: ' + await p.evaluate(() => JSON.stringify(__app.REVISION().map(r => r.msg))));
  await p.evaluate(() => { const n = __app.G().nodos.find(n => n.tipo === 'cajones'); n.v.en = '0'; __app.todoCambiado(); });
  const r = await p.evaluate(() => __app.REVISION().map(r => r.nivel + ' ' + r.msg));
  cierto(r.some(m => /^error .*se meten/.test(m)), 'no ve los cajones metidos en las puertas: ' + r.join(' | '));
  await p.evaluate(() => { __app.cargarEjemplo('estanteria'); const n = __app.G().nodos.find(n => n.nom === 'Ancho'); n.v.valor = 1400; __app.todoCambiado(); });
  const r2 = await p.evaluate(() => __app.REVISION().map(r => r.nivel + ' ' + r.msg));
  cierto(r2.some(m => /^error 4 × «Balda móvil».*combará/.test(m)) && r2.some(m => /no cabe en el tablero/.test(m)) && r2.some(m => /volcar/.test(m)), 'revisión de la estantería ancha: ' + r2.join(' | '));
  cierto(/✖/.test(await p.textContent('#bRevision')), 'el botón no avisa');
  await p.click('#bRevision'); await p.click('.revision li button'); await p.waitForTimeout(200);
  cierto(await p.evaluate(() => !document.querySelector('#p3d').classList.contains('oculto')), 'el ojo no lleva a la vista 3D');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('intercambio: STEP, proyecto de Boceto y paquete de MUEBLECAD', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const r = await p.evaluate(() => { const s = __app.textoSTEP(), b = __app.proyectoBoceto(), m = __app.paqueteMueblecad(), n = __app.MODELO().length;
    return { n, solidos: (s.match(/MANIFOLD_SOLID_BREP\(/g) || []).length, fin: /END-ISO-10303-21;\n$/.test(s), mm: /SI_UNIT\(\.MILLI\.,\.METRE\.\)/.test(s), bp: b.piezas.length, grupos: Object.values(b.grupos).map(g => g.mov.tipo).sort().join(','), cm: b.piezas[0].h, mt: m.tipo, mp: m.piezas.length, tal: m.piezas.reduce((a, x) => a + x.tal.length, 0), ap: m.aperturas.length }; });
  cierto(r.solidos === r.n && r.fin && r.mm, 'STEP: ' + JSON.stringify(r));
  cierto(r.bp === r.n && r.grupos === 'cajon,cajon,cajon,der,izq', 'Boceto: ' + JSON.stringify(r));
  cierto(r.mt === 'boceto-mueble' && r.mp > 20 && r.tal > 50 && r.ap === 2, 'MUEBLECAD: ' + JSON.stringify(r));
  const f = await bajar(p, () => p.evaluate(() => __app.exportar('step')));
  cierto(fs.readFileSync(f, 'latin1').startsWith('ISO-10303-21;'), 'archivo STEP');
});
prueba('bastidor: mesa con patas abiertas, silla con respaldo inclinado y sus exportaciones', async ctx => {
  const p = await abrir(ctx, 'mesa');
  const r = await p.evaluate(() => { const M = __app.MODELO(), b = __app.cajaDe(M), pa = M.filter(x => x.rol === 'pata'), s = __app.textoSTEP();
    return { n: M.length, patas: pa.length, inc: pa.every(x => x.inc && x.inc.length === 2), suelo: b.y0, alto: b.y1, solidos: (s.match(/MANIFOLD_SOLID_BREP\(/g) || []).length, desp: __app.despiece().filas.some(f => f.nombre === 'Pata'), rev: __app.REVISION().filter(x => x.nivel === 'error').length, esp: M.reduce((a, x) => a + (x.taladros || []).length, 0) }; });
  cierto(r.n === 9 && r.patas === 4 && r.inc && Math.abs(r.suelo) < .5 && Math.abs(r.alto - 750) < .5, 'mesa: ' + JSON.stringify(r));
  cierto(r.solidos === 9 + 8 && r.desp && !r.rev && r.esp > 10, 'mesa (STEP con las 8 espigas de los faldones, despiece, revisión, espigas de la tapa): ' + JSON.stringify(r));
  const c = await p.evaluate(() => { __app.cargarEjemplo('comedor'); const M = __app.MODELO(); return { n: M.length, inc: M.filter(x => x.inc && x.inc.length).length, err: Object.values(__app.RES()).filter(r => r.est === 'error').length, pl: __app.generarPlano().ents.length }; });
  cierto(c.n === 9 + 4 * 13 && c.inc === 4 * 5 && !c.err && c.pl > 100, 'comedor: ' + JSON.stringify(c));
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('guardar y abrir: el mismo mueble', async ctx => {
  const p = await abrir(ctx, 'aparador');
  const antes = await p.evaluate(() => JSON.stringify(__app.MODELO().map(x => [x.nombre, x.x, x.y, x.z, x.w, x.h, x.d])));
  const f = await bajar(p, () => p.click('#bGuardar'));
  await p.evaluate(() => __app.cargarEjemplo('estanteria'));
  await p.setInputFiles('#fAbrir', f); await p.waitForTimeout(300);
  const despues = await p.evaluate(() => JSON.stringify(__app.MODELO().map(x => [x.nombre, x.x, x.y, x.z, x.w, x.h, x.d])));
  cierto(antes === despues, 'el mueble abierto no es igual');
});
prueba('exportar: OBJ, OBJ+MTL (zip), STL, DXF, PDF, CSV y SVG válidos', async ctx => {
  const p = await abrir(ctx, 'comoda');
  const n = await p.evaluate(() => __app.MODELO().length), ncil = await p.evaluate(() => __app.MODELO().filter(x => x.forma === 'cil').length);
  const obj = fs.readFileSync(await bajar(p, () => p.evaluate(() => __app.exportar('obj'))), 'utf8');
  cierto((obj.match(/^o /gm) || []).length === n, 'OBJ: objetos ' + (obj.match(/^o /gm) || []).length + ' de ' + n);
  const nf = (obj.match(/^f /gm) || []).length; cierto(nf >= (n - ncil) * 12, 'OBJ: caras ' + nf);
  const z = await bajar(p, () => p.evaluate(() => __app.exportar('objzip')));
  const lz = execSync(`python3 -c "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),sorted(z.namelist()))" "${z}"`).toString();
  cierto(/None .*\.mtl.*\.obj/.test(lz), 'ZIP: ' + lz);
  const stl = fs.readFileSync(await bajar(p, () => p.evaluate(() => __app.exportar('stl'))));
  cierto(stl.length === 84 + 50 * stl.readUInt32LE(80) && stl.readUInt32LE(80) === nf, 'STL: tamaño ' + stl.length + ' triángulos ' + stl.readUInt32LE(80));
  const dxf = fs.readFileSync(await bajar(p, () => p.evaluate(() => __app.exportar('dxf'))), 'latin1');
  cierto(/\r\nEOF\r\n$/.test(dxf) && (dxf.match(/\r\nLINE\r\n/g) || []).length > 80 && dxf.includes('Cómoda'), 'DXF del plano');
  const dxp = fs.readFileSync(await bajar(p, () => p.evaluate(() => __app.exportar('dxfpiezas'))), 'latin1');
  cierto(/\r\nEOF\r\n$/.test(dxp) && dxp.includes('NOGAL_19'), 'DXF de piezas');
  const pdf = await bajar(p, () => p.evaluate(() => __app.exportar('pdf')));
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await (await pdfjs).getDocument({ data: new Uint8Array(fs.readFileSync(pdf)) }).promise;
  cierto(doc.numPages >= 3, 'PDF: páginas ' + doc.numPages);
  const t1 = (await (await doc.getPage(1)).getTextContent()).items.map(i => i.str).join(' '), t2 = (await (await doc.getPage(2)).getTextContent()).items.map(i => i.str).join(' ');
  cierto(/ALZADO/.test(t1) && /Cómoda/.test(t1) && /DESPIECE/.test(t2) && /Frente de cajón/.test(t2), 'PDF: textos');
  const csv = fs.readFileSync(await bajar(p, () => p.evaluate(() => __app.exportar('csv'))), 'utf8');
  cierto(csv.split('\n').length > 8 && csv.includes('Frente de cajón'), 'CSV');
  const svg = fs.readFileSync(await bajar(p, () => p.evaluate(() => __app.exportar('svg'))), 'utf8');
  cierto(svg.startsWith('<svg') && svg.includes('PERFIL IZQUIERDO'), 'SVG');
  cierto(!p._err.length, p._err.join(' | '));
});
prueba('vista 3D: modos, abrir puertas y clic en una pieza selecciona su nodo', async ctx => {
  const p = await abrir(ctx, 'aparador');
  for (const m of ['transp', 'aristas', 'realista', 'solido']) { await p.click(`#modos3d [data-m="${m}"]`); await p.waitForTimeout(200); }
  await p.evaluate(() => __app.setApertura(1));
  await p.click('[data-cam="frente"]'); await p.waitForTimeout(200);
  const c = await (await p.$('#c3d')).boundingBox();
  await p.mouse.click(c.x + c.width * .3, c.y + c.height * .5); await p.waitForTimeout(150);
  const sel = await p.evaluate(() => [...document.querySelectorAll('.nodo.sel')].map(e => __app.nodoPorId(e.dataset.id).tipo));
  cierto(sel.length === 1, 'selección: ' + sel);
  cierto(!p._err.length, p._err.join(' | '));
});

(async () => {
  const filtro = process.argv[2], b = await chromium.launch(), t0 = Date.now(); let bien = 0, mal = 0;
  for (const t of pruebas) {
    if (filtro && !t.n.includes(filtro)) continue;
    const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, acceptDownloads: true });
    try { await t.f(ctx); bien++; console.log('✔ ' + t.n); } catch (e) { mal++; console.log('✘ ' + t.n + '\n   ' + e.message.split('\n')[0]); }
    await ctx.close();
  }
  await b.close(); console.log(`\n${bien} bien, ${mal} mal (${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(mal ? 1 : 0);
})();
