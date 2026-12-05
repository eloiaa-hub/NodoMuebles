/* ===================== ARMARIOS Y COCINA: vitrinas, barra de colgar, puertas correderas ===================== */
// ancho del marco de una vitrina (montantes y travesaños)
const marcoVitrina = (w, h) => Math.round(Math.min(60, w / 4, h / 4));
// las piezas de una hoja de puerta: tablero, vitrina (marco de cuatro piezas con cristal de 4 mm) o cristal templado de 6 mm
function hojaPuerta(tipo, nom, x, y, z, w, h, t, tb, abre) {
  const can = { canto: tb.canto, cantoTodos: tb.todos, abre };
  if (tipo === 'cristal') return [pieza(nom + ' de cristal', 'puerta', x, y, z + t - 6, w, h, 6, 'cristal', { canto: '0', abre })];
  if (tipo !== 'vitrina') return [pieza(nom, 'puerta', x, y, z, w, h, t, tb.mat, can)];
  // el lado de las bisagras es la pieza que hace de «puerta» (lleva las cazoletas); las otras tres son «marco»
  const m = marcoVitrina(w, h), lado = !abre.a ? '' : abre.a[1] ? (Math.abs(abre.p[0] - x) < 1 ? 'i' : 'd') : (Math.abs(abre.p[1] - y) < 1 ? 'b' : 'a');
  const P = [
    pieza('Montante de ' + nom.toLowerCase(), lado === 'i' ? 'puerta' : 'marco', x, y, z, m, h, t, tb.mat, can),
    pieza('Montante de ' + nom.toLowerCase(), lado === 'd' ? 'puerta' : 'marco', x + w - m, y, z, m, h, t, tb.mat, can),
    pieza('Travesaño de ' + nom.toLowerCase(), lado === 'b' ? 'puerta' : 'marco', x + m, y, z, w - 2 * m, m, t, tb.mat, can),
    pieza('Travesaño de ' + nom.toLowerCase(), lado === 'a' ? 'puerta' : 'marco', x + m, y + h - m, z, w - 2 * m, m, t, tb.mat, can),
    pieza('Cristal de ' + nom.toLowerCase(), 'cristal', x + m, y + m, z + (t - 4) / 2, w - 2 * m, h - 2 * m, 4, 'cristal', { canto: '0', abre }),
  ];
  return P;
}

comp('barra', {
  n: 'Barra de colgar', cat: 'mueble', ico: '⊸', desc: 'Barra para perchas a lo ancho del hueco, a la distancia del techo indicada, con sus dos soportes. El hueco queda ocupado (la ropa).',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'dist', n: 'Bajo el techo', t: 'num', def: 60 }, { k: 'diam', n: 'Diámetro', t: 'num', def: 25 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'mat', n: 'Material', tipo: 'sel', def: 'aluminio', ops: OPC_MAT_HERRAJE }],
  calc(I, V, ctx) {
    return enHuecos(I, ctx, [I.dist, I.diam], (h, dd, D) => {
      D = clamp(D, 12, 40);
      if (h.d < 500) ctx.aviso('Para colgar perchas hacen falta unos 550 mm de fondo (este hueco tiene ' + fmt(h.d) + ')');
      if (h.h < dd + D + 800) ctx.aviso('El hueco es bajo para colgar ropa (' + fmt(h.h) + ' mm)');
      const y = h.y + h.h - dd - D, zc = h.z + h.d / 2;
      return { piezas: [pieza('Barra de colgar', 'barra', h.x, y, zc - D / 2, h.w, D, D, V.mat, { forma: 'cil', eje: 'x', herr: [{ nombre: 'Soporte de barra', n: 2, medidas: 'Ø' + fmt(D) }] })], huecos: [] };
    });
  },
});

comp('correderas', {
  n: 'Puertas correderas', cat: 'mueble', ico: '⇄', desc: 'Puertas que se deslizan en dos carriles, dentro del hueco: perfil arriba y abajo, hojas que se solapan. El hueco de detrás (menos fondo) queda libre para divisiones, baldas, barras o cajones.',
  ent: [{ k: 'hueco', n: 'Mueble o hueco', t: 'hueco' }, { k: 'en', n: 'En huecos', t: 'num', lista: true, def: '', ph: 'todos' }, { k: 'tablero', n: 'Tablero', t: 'tablero' },
    { k: 'n', n: 'Hojas', t: 'num', def: 2 }, { k: 'solape', n: 'Solape', t: 'num', def: 40 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }, { k: 'huecos', n: 'Hueco detrás', t: 'hueco' }],
  aj: [{ k: 'hoja', n: 'Hoja', tipo: 'sel', def: 'tablero', ops: [['tablero', 'Tablero'], ['vitrina', 'Vitrina: marco con cristal'], ['cristal', 'Cristal templado (sin marco)']] },
    { k: 'mat', n: 'Perfiles', tipo: 'sel', def: 'aluminio', ops: OPC_MAT_HERRAJE }],
  calc(I, V, ctx) {
    return enHuecos(I, ctx, [I.tablero, I.n, I.solape], (h, tb, n, sol) => {
      const t = tb.grosor, PF = 2 * t + 30, hs = 45, hi = 12, zf = h.z + h.d, piezas = [];
      n = clamp(Math.round(n), 2, 6); sol = clamp(sol, 0, 200);
      if (h.d < PF + 150) ctx.error('El hueco tiene poco fondo para puertas correderas');
      const wh = (h.w + (n - 1) * sol) / n, y0 = h.y + hi + 2, y1 = h.y + h.h - hs - 2;
      if (wh < 250) ctx.error('Las hojas quedan muy estrechas: pon menos hojas');
      piezas.push(pieza('Perfil superior de corredera', 'perfil', h.x, h.y + h.h - hs, zf - PF, h.w, hs, PF, V.mat));
      piezas.push(pieza('Perfil inferior de corredera', 'perfil', h.x, h.y, zf - PF, h.w, hi, PF, V.mat));
      for (let k = 0; k < n; k++) {
        const x = h.x + k * (wh - sol), atras = k % 2 === 0, z = atras ? zf - 10 - 2 * t - 8 : zf - 10 - t;
        // las de atrás se deslizan hacia el centro, por detrás de las de delante
        const dir = x + wh / 2 < h.x + h.w / 2 ? 1 : -1, v = atras ? [dir * (wh - sol), 0, 0] : [0, 0, 0];
        const abre = { t: 'd', v, g: 'r' + Math.round(x) + '_' + Math.round(y0), herr: [{ nombre: 'Juego de ruedas de corredera', n: 1, medidas: 'por hoja' }] };
        const nom = 'Corredera ' + (k + 1);
        piezas.push(...hojaPuerta(V.hoja, nom, x, y0, z, wh, y1 - y0, t, tb, abre).map(p => p.rol === 'puerta' || p.rol === 'marco' ? Object.assign(p, { rol: 'corredera' }) : p));
      }
      return { piezas, huecos: [hueco(h.x, h.y, h.z, h.w, h.h, h.d - PF, h.cubre)] }; // detrás: todo el alto (las divisiones van de suelo a techo), menos fondo
    });
  },
});
