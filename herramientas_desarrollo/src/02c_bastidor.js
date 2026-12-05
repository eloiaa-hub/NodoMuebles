/* ===================== MUEBLES DE BASTIDOR: MESA Y SILLA (patas, faldones, travesaños) ===================== */
const GRADO = Math.PI / 180;
// patas abiertas hacia fuera: cada pata gira sobre el centro de su cara de arriba, en X y en Z, alejándose del centro
function abrirPata(p, ang, cx, cz) {
  if (!ang) return p;
  const sx = Math.sign(p.x + p.w / 2 - cx) || 1, sz = Math.sign(p.z + p.d / 2 - cz) || 1, top = [p.x + p.w / 2, p.y + p.h, p.z + p.d / 2];
  const h = p.h, alto = h / (Math.cos(ang) * Math.cos(ang)); // más larga, para que siga llegando al suelo
  const q = Object.assign({}, p, { y: p.y + h - alto, h: alto });
  q.inc = [{ eje: 'z', ang: sx * ang, piv: top }, { eje: 'x', ang: -sz * ang, piv: top }];
  const baja = Math.min(...esquinasPieza(q).map(v => v[1])) - p.y; // la arista de abajo no debe pasar del suelo
  if (baja < 0) { q.y -= baja; q.h += baja; }
  return q;
}
comp('mesa', {
  n: 'Mesa', cat: 'mueble', ico: '⊓', desc: 'Mesa de bastidor: tapa, cuatro patas de madera maciza y cuatro faldones (cintura) entre las patas. Las patas se pueden abrir hacia fuera.',
  ent: [{ k: 'largo', n: 'Largo', t: 'num', def: 1600 }, { k: 'ancho', n: 'Ancho', t: 'num', def: 900 }, { k: 'alto', n: 'Alto', t: 'num', def: 750 },
    { k: 'tapa', n: 'Tablero tapa', t: 'tablero' }, { k: 'madera', n: 'Madera patas', t: 'tablero', opc: true },
    { k: 'pata', n: 'Sección pata', t: 'num', def: 60 }, { k: 'faldon', n: 'Alto faldón', t: 'num', def: 90 }, { k: 'vuelo', n: 'Vuelo tapa', t: 'num', def: 50 }, { k: 'abre', n: 'Patas abiertas (°)', t: 'num', def: 0 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  calc(I, V, ctx) {
    const P = [];
    cadaUno([I.largo, I.ancho, I.alto, I.tapa, I.pata, I.faldon, I.vuelo, I.abre], (L, A, H, tb, s, hf, v, ab) => {
      const mz = I.madera[0] || { mat: tb.mat, grosor: 22, canto: '0' }, gf = mz.grosor, t = tb.grosor, hp = H - t;
      if (L - 2 * v < 2 * s + 100 || A - 2 * v < 2 * s + 100) ctx.error('La mesa es muy pequeña para esas patas y ese vuelo');
      if (hf > hp - 150) ctx.error('El faldón es demasiado alto para la altura de la mesa');
      if (ab < 0 || ab > 15) ctx.aviso('Las patas abiertas, entre 0 y 15°');
      const x0 = v, x1 = L - v, z0 = v, z1 = A - v, cx = L / 2, cz = A / 2, r = 10; // los faldones, 10 mm metidos respecto a la cara de la pata
      P.push(pieza('Tapa', 'encimera', 0, hp, 0, L, t, A, tb.mat, { canto: tb.canto, cantoTodos: true }));
      for (const [x, z] of [[x0, z0], [x1 - s, z0], [x0, z1 - s], [x1 - s, z1 - s]]) P.push(abrirPata(pieza('Pata', 'pata', x, 0, z, s, hp, s, mz.mat, { macizo: true }), clamp(ab, 0, 15) * GRADO, cx, cz));
      const yf = hp - hf;
      P.push(pieza('Faldón largo', 'faldon', x0 + s, yf, z0 + r, L - 2 * v - 2 * s, hf, gf, mz.mat, { canto: '0' }), pieza('Faldón largo', 'faldon', x0 + s, yf, z1 - r - gf, L - 2 * v - 2 * s, hf, gf, mz.mat, { canto: '0' }));
      P.push(pieza('Faldón corto', 'faldon', x0 + r, yf, z0 + s, gf, hf, A - 2 * v - 2 * s, mz.mat, { canto: '0' }), pieza('Faldón corto', 'faldon', x1 - r - gf, yf, z0 + s, gf, hf, A - 2 * v - 2 * s, mz.mat, { canto: '0' }));
    });
    return { piezas: P, mueble: [{ _t: 'mueble', piezas: (I._previas || []).concat(P), huecos: [] }] };
  },
});
comp('silla', {
  n: 'Silla', cat: 'mueble', ico: '⑁', desc: 'Silla de bastidor: patas delanteras, patas traseras que suben hasta el respaldo (inclinadas hacia atrás), faldones, asiento, dos travesaños laterales y dos listones de respaldo.',
  ent: [{ k: 'ancho', n: 'Ancho', t: 'num', def: 440 }, { k: 'fondo', n: 'Fondo', t: 'num', def: 430 }, { k: 'asiento', n: 'Alto asiento', t: 'num', def: 450 }, { k: 'alto', n: 'Alto total', t: 'num', def: 860 },
    { k: 'tab', n: 'Tablero asiento', t: 'tablero' }, { k: 'madera', n: 'Madera', t: 'tablero', opc: true }, { k: 'pata', n: 'Sección pata', t: 'num', def: 36 }, { k: 'inc', n: 'Respaldo (°)', t: 'num', def: 8 }],
  sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble' }, { k: 'piezas', n: 'Piezas', t: 'piezas' }],
  calc(I, V, ctx) {
    const P = [];
    cadaUno([I.ancho, I.fondo, I.asiento, I.alto, I.tab, I.pata, I.inc], (W, D, HA, H, tb, s, inc) => {
      const mz = I.madera[0] || { mat: tb.mat, grosor: 20, canto: '0' }, g = mz.grosor, t = tb.grosor, ys = HA - t, hf = 70, r = 6;
      if (H < HA + 150) ctx.error('El alto total tiene que ser bastante mayor que el del asiento');
      if (W < 2 * s + 120 || D < 2 * s + 120) ctx.error('La silla es muy pequeña para esas patas');
      const ang = clamp(inc, 0, 20) * GRADO, piv = [0, 0, s / 2]; // el respaldo gira hacia atrás sobre la línea de apoyo de las patas traseras
      const atras = (p) => Object.assign(p, { inc: ang ? [{ eje: 'x', ang: -ang, piv }] : undefined });
      // patas
      P.push(pieza('Pata delantera', 'pata', 0, 0, D - s, s, ys, s, mz.mat, { macizo: true }), pieza('Pata delantera', 'pata', W - s, 0, D - s, s, ys, s, mz.mat, { macizo: true }));
      const ht = H / Math.cos(ang); // la trasera es más larga porque va inclinada
      P.push(atras(pieza('Pata trasera', 'pata', 0, 0, 0, s, ht, s, mz.mat, { macizo: true })), atras(pieza('Pata trasera', 'pata', W - s, 0, 0, s, ht, s, mz.mat, { macizo: true })));
      // faldones bajo el asiento (el trasero va con las patas traseras) y travesaños laterales
      P.push(pieza('Faldón delantero', 'faldon', s, ys - hf, D - s + r, W - 2 * s, hf, g, mz.mat, { canto: '0' }), atras(pieza('Faldón trasero', 'faldon', s, ys - hf, r, W - 2 * s, hf, g, mz.mat, { canto: '0' })));
      P.push(pieza('Faldón lateral', 'faldon', r, ys - hf, s, g, hf, D - 2 * s, mz.mat, { canto: '0' }), pieza('Faldón lateral', 'faldon', W - r - g, ys - hf, s, g, hf, D - 2 * s, mz.mat, { canto: '0' }));
      P.push(pieza('Travesaño', 'faldon', (s - g) / 2, 140, s, g, 40, D - 2 * s, mz.mat, { canto: '0' }), pieza('Travesaño', 'faldon', W - (s + g) / 2, 140, s, g, 40, D - 2 * s, mz.mat, { canto: '0' }));
      // asiento y respaldo
      P.push(pieza('Asiento', 'encimera', 0, ys, s / 2, W, t, D - s / 2, tb.mat, { canto: tb.canto, cantoTodos: true }));
      const yr = HA + (H - HA) * .45;
      for (const [y, h] of [[H - 90, 80], [yr, 60]]) P.push(atras(pieza('Listón de respaldo', 'faldon', s, y, r, W - 2 * s, h, g, mz.mat, { canto: '0' })));
    });
    return { piezas: P, mueble: [{ _t: 'mueble', piezas: (I._previas || []).concat(P), huecos: [] }] };
  },
});
