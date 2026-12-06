/* ===================== FABRICACIÓN: cantos, medidas de corte, uniones y taladros ===================== */
const EJES = ['x', 'y', 'z'];
const tam3 = p => [p.w, p.h, p.d], min3 = p => [p.x, p.y, p.z], max3 = p => [p.x + p.w, p.y + p.h, p.z + p.d];
// ejes de la pieza: grueso (el menor), largo (el mayor) y ancho
function ejesPieza(p) {
  const t = tam3(p), orden = [0, 1, 2].sort((a, b) => t[a] - t[b]);
  return { g: orden[0], a: orden[1], l: orden[2] };
}
// cantos chapados: lista de caras de canto (eje y lado) y cuántos van en los lados largos (L) y en los cortos (A)
function cantosPieza(p) {
  const t = parseFloat(p.canto) || 0, r = { t, caras: [], L: 0, A: 0 };
  if (!t || p.forma === 'cil' || ['tirador', 'pata', 'trasera', 'zocalo', 'fondocajon', 'perfil', 'barra', 'cristal', 'suplemento'].includes(p.rol)) return r;
  const E = ejesPieza(p), en = [E.l, E.a];
  let caras = [];
  if (p.cantoTodos || p.rol === 'puerta' || p.rol === 'frente') caras = en.flatMap(k => [[k, -1], [k, 1]]);
  else if (p.rol === 'encimera') caras = [[2, 1], [0, -1], [0, 1]];
  else if (p.rol === 'cajon') caras = [[1, 1]];
  else caras = [[2, 1]];
  caras = caras.filter(([k]) => en.includes(k));
  r.caras = caras;
  for (const [k] of caras) { if (k === E.l) r.A++; else r.L++; } // la cara perpendicular al largo es un canto corto
  return r;
}
// medidas de corte: el canto se descuenta (si es de 1 mm o más) de la medida que lo lleva en sus extremos
function medidasCorte(p) {
  const M = medidasPieza(p), c = cantosPieza(p), d = c.t >= 1 ? c.t : 0;
  return { largo: M.largo - c.A * d, ancho: M.ancho - c.L * d, grueso: M.grueso, cantos: c };
}
const txtCantos = c => c.t ? (c.L || c.A ? `L${c.L} A${c.A} · ${String(c.t).replace('.', ',')}` : '—') : '—';

/* ---------- uniones: busca las piezas que se tocan canto con cara y les pone taladros ---------- */
const TALADRO = {
  espiga: { n: 'Espiga Ø8 × 35', d: 8 }, minifix: { n: 'Minifix Ø15', d: 15 }, perno: { n: 'Perno de minifix', d: 5 }, pasoperno: { n: 'Paso del perno Ø8', d: 8 }, tornillo: { n: 'Tornillo Ø4', d: 4 }, piloto: { n: 'Taladro guía Ø3', d: 3 },
  cazoleta: { n: 'Cazoleta de bisagra Ø35', d: 35 }, placa: { n: 'Placa de bisagra', d: 5 }, soporte: { n: 'Soporte de balda Ø5', d: 5 }, tarugo: { n: 'Tarugo Ø10 × 40', d: 10 },
};
const unibles = p => p.forma !== 'cil' && !p.movil && !(p.inc && p.inc.length) && !['tirador', 'pata', 'trasera', 'puerta', 'frente', 'fondocajon', 'marco', 'cristal', 'corredera', 'perfil', 'barra', 'suplemento'].includes(p.rol);
// dos piezas ya unidas con un ensamble: una saliente de una cae dentro de la otra
const ensambladas = (A, B) => [[A, B], [B, A]].some(([p, q]) => (p.mec || []).some(m => m.t === 'saliente' && [0, 1, 2].every(i => Math.min(m.b[i], max3(q)[i]) - Math.max(m.a[i], min3(q)[i]) > .1)));
function uniones(piezas, V, sep, borde, ctx) {
  const P = piezas.map(p => Object.assign({}, p, { taladros: (p.taladros || []).slice() })), E = 0.05;
  const bb = cajaDe(P), centro = bb ? [(bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2, (bb.z0 + bb.z1) / 2] : [0, 0, 0];
  const pon = (p, c, n, tipo, d, prof, extra) => p.taladros.push(Object.assign({ c, n, tipo, d, prof }, extra || {}));
  let nUniones = 0;
  for (const A of P) {
    if (!unibles(A)) continue;
    const eA = ejesPieza(A), a0 = min3(A), a1 = max3(A);
    for (const B of P) {
      if (A === B || !unibles(B)) continue;
      const eB = ejesPieza(B), b0 = min3(B), b1 = max3(B);
      if (ensambladas(A, B)) continue; // ya van con espiga o colas (nodo Ensambles)
      for (let k = 0; k < 3; k++) {
        if (eB.g !== k || eA.g === k) continue; // el canto de A apoya en la cara de B
        let lado = 0;
        if (Math.abs(a1[k] - b0[k]) < E) lado = 1; else if (Math.abs(a0[k] - b1[k]) < E) lado = -1; else continue;
        const otros = [0, 1, 2].filter(i => i !== k), ov = otros.map(i => [Math.max(a0[i], b0[i]), Math.min(a1[i], b1[i])]);
        if (ov.some(([u, v]) => v - u < 2)) continue;
        const iG = otros.indexOf(eA.g); if (iG < 0) continue;
        const iL = 1 - iG, ejeL = otros[iL], [l0, l1] = ov[iL], L = l1 - l0, cG = (ov[iG][0] + ov[iG][1]) / 2;
        if (L < 30) continue;
        const pos = L < 2 * borde + 20 ? [(l0 + l1) / 2] : (() => { const n = Math.max(2, Math.ceil((L - 2 * borde) / sep) + 1), r = []; for (let m = 0; m < n; m++) r.push(l0 + borde + m * (L - 2 * borde) / (n - 1)); return r; })();
        nUniones++;
        const cPlano = lado > 0 ? a1[k] : a0[k], gB = tam3(B)[k], gA = tam3(A)[eA.g];
        pos.forEach((t, m) => {
          const punto = [0, 0, 0]; punto[k] = cPlano; punto[otros[iG]] = cG; punto[ejeL] = t;
          const nA = [0, 0, 0]; nA[k] = -lado; const nB = [0, 0, 0]; nB[k] = lado; // hacia dentro de cada pieza
          const tipo = V.union === 'minifix' && (m === 0 || m === pos.length - 1) ? 'minifix' : V.union === 'tornillos' ? 'tornillo' : 'espiga';
          if (tipo === 'espiga') { pon(B, punto, nB, 'espiga', 8, Math.min(12, gB - 5)); pon(A, punto, nA, 'espiga', 8, 25); }
          else if (tipo === 'tornillo') { pon(B, punto.map((v, i) => i === k ? (lado > 0 ? b1[k] : b0[k]) : v), nB.map(v => -v), 'tornillo', 4, gB, { pasante: true }); pon(A, punto, nA, 'piloto', 3, 30); }
          else {
            // minifix: cazoleta Ø15 en la cara interior de A a 34 mm del canto, taladro Ø8 por el canto y perno Ø5 en B
            const cara = centro[eA.g] > (a0[eA.g] + a1[eA.g]) / 2 ? 1 : -1, pc = punto.slice(); pc[eA.g] = cara > 0 ? a1[eA.g] : a0[eA.g]; pc[k] = cPlano - lado * 34;
            const nc = [0, 0, 0]; nc[eA.g] = -cara;
            pon(A, pc, nc, 'minifix', 15, Math.min(13, gA - 4)); pon(A, punto, nA, 'pasoperno', 8, 34); pon(B, punto, nB, 'perno', 5, Math.min(11, gB - 5));
          }
        });
      }
    }
  }
  // bisagras: cazoletas en las puertas y placas en el costado
  let nBis = 0;
  if (V.bisagras === 'si') for (const D of P.filter(p => p.rol === 'puerta' && p.abre && p.abre.t === 'g')) {
    const ax = p => p.abre.a[1] ? 1 : 0, eje = ax(D); // 1: vertical (bisagras a un lado), 0: abatible (arriba o abajo)
    const largo = eje === 1 ? D.h : D.w, ini = eje === 1 ? D.y : D.x, n = largo > 1600 ? 4 : largo > 1100 ? 3 : 2, pos = [];
    for (let m = 0; m < n; m++) pos.push(ini + 100 + m * (largo - 200) / (n - 1));
    const lado = eje === 1 ? (Math.abs(D.abre.p[0] - D.x) < 1 ? -1 : 1) : (Math.abs(D.abre.p[1] - D.y) < 1 ? -1 : 1); // lado de las bisagras
    const ejeT = eje === 1 ? 0 : 1, borde = lado < 0 ? min3(D)[ejeT] : max3(D)[ejeT];
    for (const t of pos) {
      const c = [0, 0, D.z]; c[ejeT] = borde - lado * 22.5; c[eje] = t;
      pon(D, c, [0, 0, 1], 'cazoleta', 35, 12.5); nBis++;
      if (eje !== 1) continue;
      // placa en el costado: la pieza vertical junto a la bisagra, a 37 mm del frente, dos tornillos Ø5 a 32 mm
      const B = P.find(b => ['lateral', 'division'].includes(b.rol) && ejesPieza(b).g === 0 && t > b.y && t < b.y + b.h && Math.abs(b.z + b.d - D.z) < 25 && (lado < 0 ? Math.abs(b.x - D.x) < 30 || (D.x >= b.x - 2 && D.x <= b.x + b.w + 2) : Math.abs(b.x + b.w - (D.x + D.w)) < 30 || (D.x + D.w >= b.x - 2 && D.x + D.w <= b.x + b.w + 2)));
      if (!B) continue;
      const xc = lado < 0 ? B.x + B.w : B.x, nB = [lado < 0 ? -1 : 1, 0, 0];
      for (const dy of [-16, 16]) pon(B, [xc, t + dy, B.z + B.d - 37], nB, 'placa', 5, 12);
    }
  }
  // baldas móviles: cuatro soportes Ø5 en los costados
  let nSop = 0;
  if (V.sop === 'si') for (const S of P.filter(p => p.movil)) {
    for (const lado of [-1, 1]) {
      const x = lado < 0 ? S.x - 1 : S.x + S.w + 1, B = P.find(b => ejesPieza(b).g === 0 && b.rol !== 'puerta' && (lado < 0 ? Math.abs(b.x + b.w - x) < 3 : Math.abs(b.x - x) < 3) && S.y > b.y && S.y < b.y + b.h && S.z >= b.z - 1 && S.z + S.d <= b.z + b.d + 1);
      if (!B) continue;
      for (const z of [S.z + 37, S.z + S.d - 37]) { pon(B, [lado < 0 ? B.x + B.w : B.x, S.y - 8, z], [lado < 0 ? -1 : 1, 0, 0], 'soporte', 5, 10); nSop++; }
    }
  }
  if (!nUniones && !nBis && !nSop) ctx.aviso('No hay piezas que se toquen canto con cara');
  return P;
}
comp('uniones', {
  n: 'Uniones', cat: 'mueble', ico: '⦿', desc: 'Busca las piezas que se tocan (el canto de una contra la cara de otra) y les pone taladros: espigas, minifix o tornillos. También cazoletas de bisagra en las puertas y soportes para las baldas móviles. Ponlo al final, antes del nodo Mueble.',
  ent: [{ k: 'mueble', n: 'Mueble', t: 'piezas', multi: true, lista: true }, { k: 'sep', n: 'Separación máx.', t: 'num', def: 250 }, { k: 'borde', n: 'Distancia al borde', t: 'num', def: 50 }],
  sal: [{ k: 'piezas', n: 'Piezas', t: 'piezas' }],
  aj: [{ k: 'union', n: 'Unión', tipo: 'sel', def: 'espigas', ops: [['espigas', 'Espigas Ø8'], ['minifix', 'Minifix en los extremos y espigas'], ['tornillos', 'Tornillos Ø4 pasantes']] },
    { k: 'bisagras', n: 'Bisagras', tipo: 'sel', def: 'si', ops: [['si', 'Cazoletas Ø35 y placas'], ['no', 'No']] },
    { k: 'sop', n: 'Baldas móviles', tipo: 'sel', def: 'si', ops: [['si', 'Taladros de soporte Ø5'], ['no', 'No']] }],
  calc(I, V, ctx) {
    const sep = Math.max(60, I.sep[0]), borde = Math.max(15, I.borde[0]);
    return { piezas: uniones(I.mueble, V, sep, borde, ctx) };
  },
});
// herrajes que salen de los taladros (para el despiece)
function herrajesDeTaladros(piezas) {
  const c = {};
  for (const p of piezas) for (const t of p.taladros || []) c[t.tipo] = (c[t.tipo] || 0) + 1;
  const r = [];
  if (c.espiga) r.push({ nombre: 'Espiga Ø8 × 35', n: Math.round(c.espiga / 2), medidas: 'Ø8 × 35', mat: 'Haya' });
  if (c.minifix) r.push({ nombre: 'Minifix (excéntrica + perno)', n: c.minifix, medidas: 'Ø15', mat: 'Zamak' });
  if (c.tornillo) r.push({ nombre: 'Tornillo de tablero', n: c.tornillo, medidas: '4 × 40', mat: 'Acero' });
  if (c.cazoleta) r.push({ nombre: 'Bisagra de cazoleta', n: c.cazoleta, medidas: 'Ø35', mat: 'Acero' });
  if (c.tarugo) r.push({ nombre: 'Tarugo Ø10 × 40', n: Math.round(c.tarugo / 2), medidas: 'Ø10 × 40', mat: 'Haya' });
  if (c.soporte) r.push({ nombre: 'Soporte de balda', n: c.soporte, medidas: 'Ø5', mat: 'Acero' });
  return r;
}
// La pieza plana para cortar: rectángulo de corte (largo × ancho) y los taladros en sus coordenadas (u a lo largo, v a lo ancho; origen en la esquina).
// Taladros: cara 'A' (entran por la cara de arriba del grueso), 'B' (por la de abajo) o 'canto' (con la dirección hacia dentro du, dv).
function piezaPlana(p, final) { // final: medidas terminadas (sin descontar el canto)
  const E = ejesPieza(p), C = final ? Object.assign(medidasPieza(p), { cantos: cantosPieza(p) }) : medidasCorte(p), mn = min3(p), t = !final && C.cantos.t >= 1 ? C.cantos.t : 0;
  const tiene = (k, s) => C.cantos.caras.some(([kk, ss]) => kk === k && ss === s);
  const du0 = (tiene(E.l, -1) ? t : 0) - salientesLargo(p).menos, dv0 = tiene(E.a, -1) ? t : 0;
  const tal = (p.taladros || []).map(h => {
    const u = h.c[E.l] - mn[E.l] - du0, v = h.c[E.a] - mn[E.a] - dv0;
    if (h.n[E.g]) return { u, v, d: h.d, prof: h.prof, tipo: h.tipo, pasante: h.pasante, cara: h.n[E.g] < 0 ? 'A' : 'B' };
    return { u, v, d: h.d, prof: h.prof, tipo: h.tipo, cara: 'canto', du: h.n[E.l] || 0, dv: h.n[E.a] || 0 };
  });
  // la cara con más taladros, arriba (es la que se mecaniza): si hace falta, se da la vuelta a la pieza (gira sobre su largo)
  const nA = tal.filter(h => h.cara === 'A').length, nB = tal.filter(h => h.cara === 'B').length, volteada = nB > nA;
  if (volteada) tal.forEach(h => { h.v = C.ancho - h.v; if (h.cara === 'A') h.cara = 'B'; else if (h.cara === 'B') h.cara = 'A'; else h.dv = -h.dv; });
  const pf = perfilPieza(p), forma = pf ? perfilPlano(pf, du0, dv0, C.ancho, volteada) : null;
  // ensambles: espigas y colas (lo que sobresale) y cajas de las piezas macizas, en u, v
  const ens = (p.mec || []).filter(m => m.t === 'saliente' || (m.t === 'caja' && p.macizo)).map(m => {
    const u0 = m.a[E.l] - mn[E.l] - du0, u1 = m.b[E.l] - mn[E.l] - du0; let v0 = m.a[E.a] - mn[E.a] - dv0, v1 = m.b[E.a] - mn[E.a] - dv0;
    if (volteada) [v0, v1] = [C.ancho - v1, C.ancho - v0];
    return { tipo: m.t === 'saliente' ? 'espiga' : 'caja', u0: clamp(u0, 0, C.largo), u1: clamp(u1, 0, C.largo), v0: clamp(v0, 0, C.ancho), v1: clamp(v1, 0, C.ancho), g: m.b[E.g] - m.a[E.g], l: m.b[E.l] - m.a[E.l] };
  });
  const sl = salientesLargo(p);
  return { largo: C.largo, ancho: C.ancho, grueso: C.grueso, taladros: tal, cantos: C.cantos, volteada, forma, ens, hombros: sl.menos || sl.mas ? [sl.menos, C.largo - sl.mas] : null };
}
const nCapa = v => String(redondo(v, 1)); // con punto decimal: los nombres de capa no admiten comas en algunos CAM
const capaTaladro = h => h.cara === 'canto' ? `CANTO_D${nCapa(h.d)}_P${nCapa(h.prof)}` : h.pasante ? `TALADRO_D${nCapa(h.d)}_PASANTE` : `TALADRO_D${nCapa(h.d)}_P${nCapa(h.prof)}${h.cara === 'B' ? '_CARA_B' : ''}`;
