/* ===================== EJEMPLOS (muebles tipo caja hechos con nodos) =====================
   Los muebles se hacen «en cadena»: la salida Mueble de cada nodo (piezas + huecos libres) entra en el siguiente. */
function grafoEjemplo(nombre, f) {
  const g = grafoVacio(); g.nombre = nombre;
  const N = (tipo, x, y, v, nom) => { const n = { id: 'n' + (g.sig++), tipo, x: Math.round(x * 1.1), y: Math.round(y * 1.1), v: v || {} }; if (nom) n.nom = nom; g.nodos.push(n); return n.id; };
  const C = (de, sk, a, ek) => g.cables.push({ id: 'c' + (g.sig++), de: [de, sk], a: [a, ek] });
  const D = (nom, valor, min, max, x, y, paso = 1) => N('deslizador', x, y, { valor, min, max, paso }, nom);
  const r = f(N, C, D); if (r) g._sal = r;
  return g;
}
// un módulo hecho con nodos: sus deslizadores son las entradas; f devuelve [nodo, salida] del mueble que da
function moduloEjemplo(nombre, f) {
  const g = grafoEjemplo(nombre, f);
  return { nombre, grafo: { nodos: g.nodos, cables: g.cables }, ent: g.nodos.filter(n => n.tipo === 'deslizador').map(n => ({ k: n.nom.toLowerCase().replace(/[^a-z]/g, ''), n: n.nom, t: 'num', def: String(n.v.valor), desl: n.id })),
    sal: [{ k: 'mueble', n: 'Mueble', t: 'mueble', de: g._sal }] };
}
const MODULOS_INCLUIDOS = [
  moduloEjemplo('Bajo de cocina con puerta', (N, C, D) => {
    const an = D('Ancho', 600, 300, 1000, 0, 0), al = D('Alto', 720, 500, 900, 0, 70), fo = D('Fondo', 560, 300, 650, 0, 140);
    const tb = N('tablero', 0, 230, { mat: 'melamina_blanca' }, 'Cuerpo'), tp = N('tablero', 0, 330, { mat: 'lacado_azul', canto: '0' }, 'Puerta');
    const caja = N('caja', 260, 0, { montaje: 'tapas' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
    const pu = N('puertas', 520, 0, { num: '1i', tir: 'barra', tirMat: 'aluminio' }); C(caja, 'mueble', pu, 'hueco'); C(tp, 't', pu, 'tablero');
    const ba = N('baldas', 780, 0, { n: 1 }); C(pu, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero'); // la balda, detrás de la puerta
    return [ba, 'mueble'];
  }),
  moduloEjemplo('Cajonera de cocina', (N, C, D) => {
    const an = D('Ancho', 600, 300, 1000, 0, 0), nc = D('Cajones', 3, 1, 5, 0, 70);
    const tb = N('tablero', 0, 160, { mat: 'melamina_blanca' }, 'Cuerpo'), tp = N('tablero', 0, 260, { mat: 'lacado_azul', canto: '0' }, 'Frentes');
    const caja = N('caja', 260, 0, { montaje: 'tapas', alto: 720, fondo: 560 }); C(an, 'v', caja, 'ancho'); C(tb, 't', caja, 'tablero');
    const cj = N('cajones', 520, 0, { tir: 'barra', tirMat: 'aluminio' }); C(caja, 'mueble', cj, 'hueco'); C(nc, 'v', cj, 'n'); C(tp, 't', cj, 'frente');
    return [cj, 'mueble'];
  }),
];

const EJEMPLOS = [
  { clave: 'estanteria', nombre: 'Estantería', desc: 'Lo más sencillo, en cadena: medidas → caja → baldas → zócalo → mueble.',
    g: () => grafoEjemplo('Estantería', (N, C, D) => {
      const an = D('Ancho', 800, 300, 2000, 0, 0), al = D('Alto', 1800, 400, 2600, 0, 70), fo = D('Fondo', 300, 150, 700, 0, 140), nb = D('Baldas', 4, 0, 10, 0, 230);
      const tb = N('tablero', 0, 320, { mat: 'melamina_blanca', canto: '1' });
      const caja = N('caja', 260, 20, { montaje: 'laterales', tras: 'clavada' });
      C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const ba = N('baldas', 520, 20, { tipo: 'movil', retr: 10 }); C(caja, 'mueble', ba, 'hueco'); C(nb, 'v', ba, 'n'); C(tb, 't', ba, 'tablero');
      const bs = N('base', 780, 20, { tipo: 'zocalo', alto: 70, retr: 20 }); C(ba, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1040, 40); C(bs, 'piezas', sa, 'piezas');
      N('nota', 260, 330, { texto: 'Mueve los deslizadores: todo se recalcula.\nEl cable verde (Mueble) lleva las piezas y los huecos libres de nodo en nodo.' });
    }) },
  { clave: 'comoda', nombre: 'Cómoda de tres cajones', desc: 'Nogal: tres cajones con el de abajo más alto (reparto 1.3, 1.1, 1), cajones de haya, sobre patas redondas, con uniones de minifix.',
    g: () => grafoEjemplo('Cómoda de tres cajones', (N, C, D) => {
      const an = D('Ancho', 800, 400, 1600, 0, 0), al = D('Alto', 760, 400, 1400, 0, 70), fo = D('Fondo', 450, 300, 650, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'nogal', canto: '1' }, 'Nogal 19');
      const caja = N('caja', 260, 20, { montaje: 'tapas', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const tc = N('tablero', 260, 330, { mat: 'haya', canto: '0', grosor: 15 }, 'Cajón: haya 15');
      const nu = N('numeros', 260, 450, { texto: '1.3, 1.1, 1' }, 'Reparto');
      const cj = N('cajones', 520, 20, { montaje: 'exterior', tir: 'barra', tirMat: 'laton', n: 3, hol: 3 }); C(caja, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente'); C(tc, 't', cj, 'caja'); C(nu, 'v', cj, 'reparto');
      const bs = N('base', 800, 20, { tipo: 'redondas', alto: 160, retr: 35, grueso: 38, matPata: 'tablero' }); C(cj, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const un = N('uniones', 1060, 40, { union: 'minifix' }); C(bs, 'piezas', un, 'mueble');
      const sa = N('salida', 1320, 40); C(un, 'piezas', sa, 'piezas');
    }) },
  { clave: 'aparador', nombre: 'Aparador: puertas y cajones', desc: 'Roble. Una división reparte el hueco (2:1); con «En huecos» cada nodo elige dónde trabaja: puertas en el 0, cajones en el 1 y una balda detrás de las puertas.',
    g: () => grafoEjemplo('Aparador', (N, C, D) => {
      const an = D('Ancho', 1500, 800, 2400, 0, 0), al = D('Alto', 720, 400, 1200, 0, 70), fo = D('Fondo', 450, 300, 650, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'roble', canto: '1' }, 'Roble 19');
      const caja = N('caja', 260, 20, { montaje: 'tapas', tras: 'clavada' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const dv = N('divisiones', 520, 20, { n: 1, reparto: '2, 1' }); C(caja, 'mueble', dv, 'hueco'); C(tb, 't', dv, 'tablero');
      const pu = N('puertas', 780, 20, { en: '0', num: '2', montaje: 'exterior', tir: 'barra', tirMat: 'metal_negro' }); C(dv, 'mueble', pu, 'hueco'); C(tb, 't', pu, 'tablero');
      const cj = N('cajones', 1040, 20, { en: '1', n: 3, tir: 'barra', tirMat: 'metal_negro' }); C(pu, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const ba = N('baldas', 1300, 20, { en: '0', n: 1, retr: 20 }); C(cj, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const bs = N('base', 1560, 20, { tipo: 'metal', alto: 180, retr: 40, grueso: 22, matPata: 'metal_negro' }); C(ba, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const un = N('uniones', 1820, 40, { union: 'espigas' }); C(bs, 'piezas', un, 'mueble');
      const sa = N('salida', 2080, 40); C(un, 'piezas', sa, 'piezas');
    }) },
  { clave: 'mesita', nombre: 'Mesita de noche', desc: 'Lacado verde con patas de roble: una balda parte el hueco en dos; arriba (hueco 1) un cajón y abajo queda abierto.',
    g: () => grafoEjemplo('Mesita de noche', (N, C, D) => {
      const an = D('Ancho', 450, 300, 700, 0, 0), al = D('Alto', 420, 250, 700, 0, 70), fo = D('Fondo', 380, 250, 500, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'lacado_salvia', canto: '0' }, 'Lacado 19');
      const caja = N('caja', 260, 20, { montaje: 'tapas', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const ba = N('baldas', 520, 20, { n: 1, reparto: '1.2, 1' }); C(caja, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const cj = N('cajones', 780, 20, { en: '1', n: 1, tir: 'pomo', tirMat: 'laton', montaje: 'interior' }); C(ba, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const bs = N('base', 1040, 20, { tipo: 'patas', alto: 200, retr: 15, grueso: 32, matPata: 'roble' }); C(cj, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1300, 40); C(bs, 'piezas', sa, 'piezas');
    }) },
  { clave: 'cocina', nombre: 'Muebles bajos de cocina', desc: 'Un módulo de 600 con puerta y balda, copiado con «Serie» y «Mover», sobre pies regulables con zócalo y con encimera de roble. Encima, altos con vitrina abatible hacia arriba.',
    g: () => grafoEjemplo('Muebles bajos de cocina', (N, C, D) => {
      const an = D('Ancho módulo', 600, 300, 1000, 0, 0), nm = D('Módulos', 3, 1, 6, 0, 70);
      const tb = N('tablero', 0, 160, { mat: 'melamina_blanca', canto: '1' }, 'Cuerpo blanco'), tp = N('tablero', 0, 280, { mat: 'lacado_azul', canto: '0' }, 'Puertas lacadas');
      const caja = N('caja', 260, 0, { montaje: 'tapas', tras: 'clavada', alto: 720, fondo: 560 }); C(an, 'v', caja, 'ancho'); C(tb, 't', caja, 'tablero');
      const pu = N('puertas', 520, 0, { num: '1i', tir: 'barra', tirMat: 'aluminio' }); C(caja, 'mueble', pu, 'hueco'); C(tp, 't', pu, 'tablero');
      const ba = N('baldas', 780, 0, { n: 1 }); C(pu, 'mueble', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const se = N('serie', 780, 300, { inicio: 0 }); C(an, 'v', se, 'paso'); C(nm, 'v', se, 'n');
      const mv = N('mover', 1040, 0); C(ba, 'mueble', mv, 'piezas'); C(se, 'v', mv, 'x');
      const bs = N('base', 1280, 0, { tipo: 'regulables', alto: 100, retr: 50 }); C(mv, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const te = N('tablero', 1280, 330, { mat: 'roble', canto: '0', grosor: 30 }, 'Encimera roble 30');
      const en = N('encimera', 1540, 0, { vf: 30 }); C(bs, 'piezas', en, 'mueble'); C(te, 't', en, 'tablero');
      // altos: vitrinas abatibles hacia arriba, a 600 mm de la encimera
      const ca = N('caja', 260, 480, { montaje: 'tapas', tras: 'clavada', alto: 700, fondo: 330 }, 'Alto'); C(an, 'v', ca, 'ancho'); C(tb, 't', ca, 'tablero');
      const pa = N('puertas', 520, 480, { num: 'arriba', hoja: 'vitrina', tir: 'barra', tirMat: 'aluminio' }, 'Vitrina abatible'); C(ca, 'mueble', pa, 'hueco'); C(tp, 't', pa, 'tablero');
      const ba2 = N('baldas', 780, 480, { n: 1 }); C(pa, 'mueble', ba2, 'hueco'); C(tb, 't', ba2, 'tablero');
      const ma = N('mover', 1040, 480, { y: 1450 }); C(ba2, 'mueble', ma, 'piezas'); C(se, 'v', ma, 'x');
      const sa = N('salida', 1800, 20); C(en, 'piezas', sa, 'piezas'); C(ma, 'piezas', sa, 'piezas');
    }) },
  { clave: 'modulos', nombre: 'Cocina hecha con módulos', desc: 'Tres módulos de la biblioteca (pestaña Módulos): dos bajos con puerta y una cajonera, cada uno con su ancho, colocados con «Mover».',
    g: () => grafoEjemplo('Cocina con módulos', (N, C, D) => {
      const M = (i, x, y, v) => N('modulo', x, y, Object.assign({ mod: JSON.parse(JSON.stringify(MODULOS_INCLUIDOS[i])) }, v));
      const a = M(0, 0, 0, { ancho: '450' }), b = M(1, 0, 200, { ancho: '600', cajones: '4' }), c = M(0, 0, 400, { ancho: '800' });
      const mb = N('mover', 300, 200, { x: 450 }), mc = N('mover', 300, 400, { x: 1050 }); C(b, 'mueble', mb, 'piezas'); C(c, 'mueble', mc, 'piezas');
      const un = N('unir', 560, 100); C(a, 'mueble', un, 'a'); C(mb, 'piezas', un, 'b'); C(mc, 'piezas', un, 'c');
      const tb = N('tablero', 560, 330, { mat: 'melamina_blanca' }, 'Zócalo'), te = N('tablero', 820, 330, { mat: 'roble', canto: '0', grosor: 30 }, 'Encimera roble 30');
      const bs = N('base', 820, 60, { tipo: 'zocalo', alto: 100, retr: 50 }); C(un, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const en = N('encimera', 1080, 60, { vf: 30 }); C(bs, 'piezas', en, 'mueble'); C(te, 't', en, 'tablero');
      const sa = N('salida', 1340, 80); C(en, 'piezas', sa, 'piezas');
    }) },
  { clave: 'mesa', nombre: 'Mesa de comedor', desc: 'Mesa de bastidor de fresno: tapa de 30, patas de 60 × 60 abiertas 4° hacia fuera y faldones con caja y espiga (nodo Ensambles); la tapa, con espigas.',
    g: () => grafoEjemplo('Mesa de comedor', (N, C, D) => {
      const la = D('Largo', 1800, 900, 2800, 0, 0), an = D('Ancho', 900, 600, 1200, 0, 70), ab = D('Patas abiertas', 4, 0, 12, 0, 140);
      const tt = N('tablero', 0, 230, { mat: 'fresno', canto: '0', grosor: 30 }, 'Tapa fresno 30'), tm = N('tablero', 0, 340, { mat: 'fresno', canto: '0', grosor: 22 }, 'Fresno macizo 22');
      const me = N('mesa', 260, 20, { alto: 750, pata: 60, faldon: 90, vuelo: 60 }); C(la, 'v', me, 'largo'); C(an, 'v', me, 'ancho'); C(ab, 'v', me, 'abre'); C(tt, 't', me, 'tapa'); C(tm, 't', me, 'madera');
      const en = N('ensambles', 520, 20, { bastidor: 'ciega' }); C(me, 'mueble', en, 'mueble');
      const un = N('uniones', 780, 20, { union: 'espigas', bisagras: 'no' }); C(en, 'piezas', un, 'mueble');
      const sa = N('salida', 1040, 40); C(un, 'piezas', sa, 'piezas');
    }) },
  { clave: 'comedor', nombre: 'Mesa con cuatro sillas', desc: 'Una silla de haya con el respaldo inclinado, copiada con «Repetir» y colocada a cada lado con «Girar» y «Mover»; la mesa, de nogal. Patas y faldones con caja y espiga.',
    g: () => grafoEjemplo('Mesa con sillas', (N, C, D) => {
      const tm = N('tablero', 0, 0, { mat: 'nogal', canto: '0', grosor: 30 }, 'Nogal 30'), th = N('tablero', 0, 120, { mat: 'haya', canto: '0', grosor: 20 }, 'Haya 20');
      const me = N('mesa', 260, -40, { largo: 1600, ancho: 900, alto: 750, pata: 60, vuelo: 50 }); C(tm, 't', me, 'tapa'); C(tm, 't', me, 'madera');
      const si = N('silla', 260, 300, { inc: 8 }); C(th, 't', si, 'tab'); C(th, 't', si, 'madera');
      const re = N('repetir', 520, 300, { n: 2, dist: 700, dir: 'x' }); C(si, 'piezas', re, 'piezas');
      const mv1 = N('mover', 780, 200, { x: 330, z: -300 }); C(re, 'piezas', mv1, 'piezas');
      const gi = N('girar', 780, 420, { ang: '180' }); C(re, 'piezas', gi, 'piezas');
      const mv2 = N('mover', 1040, 420, { x: 330, z: 770 }); C(gi, 'piezas', mv2, 'piezas');
      const un = N('unir', 1040, 100); C(me, 'mueble', un, 'a'); C(mv1, 'piezas', un, 'b'); C(mv2, 'piezas', un, 'c');
      const en = N('ensambles', 1300, 100, { bastidor: 'ciega' }); C(un, 'piezas', en, 'mueble');
      const sa = N('salida', 1560, 120); C(en, 'piezas', sa, 'piezas');
    }) },
  { clave: 'libreria', nombre: 'Librería con casillas', desc: 'Tres divisiones dan cuatro huecos y «Baldas» pone 2 en cada uno (trabaja con toda la lista, como en Grasshopper). El Panel muestra los huecos que quedan.',
    g: () => grafoEjemplo('Librería con casillas', (N, C, D) => {
      const an = D('Ancho', 1600, 800, 3000, 0, 0), al = D('Alto', 1200, 600, 2400, 0, 70), fo = D('Fondo', 330, 200, 500, 0, 140);
      const nd = D('Divisiones', 3, 0, 8, 0, 230), nb = D('Baldas por hueco', 2, 0, 8, 0, 300);
      const tb = N('tablero', 0, 390, { mat: 'fresno', canto: '1', grosor: 22 }, 'Fresno 22');
      const caja = N('caja', 260, 20, { montaje: 'laterales', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const dv = N('divisiones', 520, 20); C(caja, 'mueble', dv, 'hueco'); C(nd, 'v', dv, 'n'); C(tb, 't', dv, 'tablero');
      const ba = N('baldas', 780, 20); C(dv, 'mueble', ba, 'hueco'); C(nb, 'v', ba, 'n'); C(tb, 't', ba, 'tablero');
      const pa = N('panel', 1040, 300, {}, 'Huecos que quedan'); C(ba, 'huecos', pa, 'datos');
      const bs = N('base', 1040, 20, { tipo: 'zocalo', alto: 60, retr: 20 }); C(ba, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1300, 40); C(bs, 'piezas', sa, 'piezas');
    }) },
  { clave: 'armario', nombre: 'Armario de puertas correderas', desc: 'Dos correderas de roble. Detrás: a la izquierda barra de colgar con maletero; a la derecha baldas y dos cajones interiores (detrás de las puertas, con suplementos para las guías).',
    g: () => grafoEjemplo('Armario ropero', (N, C, D) => {
      const an = D('Ancho', 1200, 900, 2700, 0, 0), al = D('Alto', 2200, 1600, 2600, 0, 70), fo = D('Fondo', 620, 450, 700, 0, 140);
      const tb = N('tablero', 0, 240, { mat: 'melamina_blanca', canto: '1' }, 'Cuerpo blanco'), tp = N('tablero', 0, 360, { mat: 'roble', canto: '1' }, 'Puertas roble');
      const caja = N('caja', 260, 20, { montaje: 'laterales', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const co = N('correderas', 520, 20, { n: 2, solape: 40 }); C(caja, 'mueble', co, 'hueco'); C(tp, 't', co, 'tablero');
      const dv = N('divisiones', 780, 20, { n: 1, reparto: '1.4, 1' }); C(co, 'mueble', dv, 'hueco'); C(tb, 't', dv, 'tablero');
      const bm = N('baldas', 1040, 20, { en: '0', n: 1, reparto: '4, 1' }, 'Maletero'); C(dv, 'mueble', bm, 'hueco'); C(tb, 't', bm, 'tablero');
      const bd = N('baldas', 1300, 20, { en: '2', n: 3, reparto: '1.5, 1, 1, 1' }, 'Baldas derecha'); C(bm, 'mueble', bd, 'hueco'); C(tb, 't', bd, 'tablero');
      const br = N('barra', 1560, 20, { en: '0' }); C(bd, 'mueble', br, 'hueco');
      const cj = N('cajones', 1820, 20, { en: '1', n: 2, montaje: 'dentro', guia: '5' }, 'Cajones interiores'); C(br, 'mueble', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const bs = N('base', 2080, 20, { tipo: 'zocalo', alto: 80, retr: 0 }); C(cj, 'mueble', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 2340, 40); C(bs, 'piezas', sa, 'piezas');
    }) },
];

function dialogoEjemplos() {
  const h = `<div class="ejemplos">${EJEMPLOS.map(e => `<button class="ej" data-k="${e.clave}"><img src="assets/ejemplos/${e.clave}.jpg" alt="" onerror="this.style.visibility='hidden'"><b>${esc(e.nombre)}</b><small>${esc(e.desc)}</small></button>`).join('')}</div>
    <p class="nota">El ejemplo sustituye al diseño actual; con «Deshacer» (Ctrl+Z) vuelves a tu diseño.</p>`;
  const m = modal('Ejemplos', h, [{ txt: 'Cerrar' }], 'min(940px,96vw)');
  m.querySelectorAll('.ej').forEach(b => b.onclick = () => { cerrarModal(); cargarEjemplo(b.dataset.k); });
}
function cargarEjemplo(k) {
  const e = EJEMPLOS.find(x => x.clave === k); if (!e) return;
  G = e.g(); seleccion.clear(); cableSel = null; $('#nombre').value = G.nombre;
  todoCambiado(); ordenarNodos(true); guardarDeshacer();
  setTimeout(() => { encuadrarLienzo(); vista3D('iso'); }, 40);
}
