/* ===================== EJEMPLOS (muebles tipo caja hechos con nodos) ===================== */
function grafoEjemplo(nombre, f) {
  const g = grafoVacio(); g.nombre = nombre;
  const N = (tipo, x, y, v, nom) => { const n = { id: 'n' + (g.sig++), tipo, x: Math.round(x * 1.15), y: Math.round(y * 1.1), v: v || {} }; if (nom) n.nom = nom; g.nodos.push(n); return n.id; };
  const C = (de, sk, a, ek) => g.cables.push({ id: 'c' + (g.sig++), de: [de, sk], a: [a, ek] });
  const D = (nom, valor, min, max, x, y, paso = 1) => N('deslizador', x, y, { valor, min, max, paso }, nom);
  f(N, C, D);
  return g;
}
const EJEMPLOS = [
  { clave: 'estanteria', nombre: 'Estantería', desc: 'Caja de melamina blanca con baldas repartidas y zócalo. Lo más sencillo: medidas → caja → baldas → base.',
    g: () => grafoEjemplo('Estantería', (N, C, D) => {
      const an = D('Ancho', 800, 300, 2000, 0, 0), al = D('Alto', 1800, 400, 2600, 0, 70), fo = D('Fondo', 300, 150, 700, 0, 140), nb = D('Baldas', 4, 0, 10, 0, 230);
      const tb = N('tablero', 0, 320, { mat: 'melamina_blanca', canto: '1' });
      const caja = N('caja', 280, 20, { montaje: 'laterales', tras: 'clavada' });
      C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const ba = N('baldas', 560, 150, { tipo: 'movil', retr: 10 }); C(caja, 'hueco', ba, 'hueco'); C(nb, 'v', ba, 'n'); C(tb, 't', ba, 'tablero');
      const un = N('unir', 820, 40); C(caja, 'piezas', un, 'a'); C(ba, 'piezas', un, 'b');
      const bs = N('base', 1020, 40, { tipo: 'zocalo', alto: 70, retr: 20 }); C(un, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1290, 60); C(bs, 'piezas', sa, 'piezas');
      N('nota', 280, 330, { texto: 'Mueve los deslizadores: todo se recalcula.\nLas baldas se reparten en el hueco que da la caja.' });
    }) },
  { clave: 'comoda', nombre: 'Cómoda de tres cajones', desc: 'Nogal: tres cajones con el de abajo más alto (reparto 1.3, 1.1, 1), sobre patas redondas.',
    g: () => grafoEjemplo('Cómoda de tres cajones', (N, C, D) => {
      const an = D('Ancho', 800, 400, 1600, 0, 0), al = D('Alto', 760, 400, 1400, 0, 70), fo = D('Fondo', 450, 300, 650, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'nogal', canto: '1' }, 'Nogal 19');
      const caja = N('caja', 280, 20, { montaje: 'tapas', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const tc = N('tablero', 280, 330, { mat: 'haya', canto: '0', grosor: 15 }, 'Cajón: haya 15');
      const nu = N('numeros', 280, 450, { texto: '1.3, 1.1, 1' }, 'Reparto');
      const cj = N('cajones', 560, 90, { montaje: 'exterior', tir: 'barra', tirMat: 'laton', n: 3, hol: 3 }); C(caja, 'hueco', cj, 'hueco'); C(tb, 't', cj, 'frente'); C(tc, 't', cj, 'caja'); C(nu, 'v', cj, 'reparto');
      const un = N('unir', 840, 40); C(caja, 'piezas', un, 'a'); C(cj, 'piezas', un, 'b');
      const bs = N('base', 1040, 40, { tipo: 'redondas', alto: 160, retr: 35, grueso: 38, matPata: 'tablero' }); C(un, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1310, 60); C(bs, 'piezas', sa, 'piezas');
    }) },
  { clave: 'aparador', nombre: 'Aparador: puertas y cajones', desc: 'Roble. Una división reparte el hueco en dos (2:1); el nodo «Elemento» saca cada hueco: a la izquierda dos puertas con balda, a la derecha tres cajones.',
    g: () => grafoEjemplo('Aparador', (N, C, D) => {
      const an = D('Ancho', 1500, 800, 2400, 0, 0), al = D('Alto', 720, 400, 1200, 0, 70), fo = D('Fondo', 450, 300, 650, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'roble', canto: '1' }, 'Roble 19');
      const caja = N('caja', 280, 20, { montaje: 'tapas', tras: 'clavada' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const dv = N('divisiones', 560, 20, { n: 1, reparto: '2, 1' }); C(caja, 'hueco', dv, 'hueco'); C(tb, 't', dv, 'tablero');
      const e0 = N('elemento', 820, 20, { i: 0 }, 'Hueco izquierdo'), e1 = N('elemento', 820, 300, { i: 1 }, 'Hueco derecho');
      C(dv, 'huecos', e0, 'lista'); C(dv, 'huecos', e1, 'lista');
      const ba = N('baldas', 1060, -170, { n: 1, retr: 20 }); C(e0, 'e', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const pu = N('puertas', 1060, 80, { num: '2', montaje: 'exterior', tir: 'barra', tirMat: 'metal_negro' }); C(e0, 'e', pu, 'hueco'); C(tb, 't', pu, 'tablero');
      const cj = N('cajones', 1060, 330, { n: 3, tir: 'barra', tirMat: 'metal_negro' }); C(e1, 'e', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const un = N('unir', 1340, 60); C(caja, 'piezas', un, 'a'); C(dv, 'piezas', un, 'a'); C(ba, 'piezas', un, 'b'); C(pu, 'piezas', un, 'c'); C(cj, 'piezas', un, 'd');
      const bs = N('base', 1540, 60, { tipo: 'metal', alto: 180, retr: 40, grueso: 22, matPata: 'metal_negro' }); C(un, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1810, 80); C(bs, 'piezas', sa, 'piezas');
    }) },
  { clave: 'mesita', nombre: 'Mesita de noche', desc: 'Lacado verde con patas de roble: una balda parte el hueco en dos; arriba un cajón y abajo queda abierto.',
    g: () => grafoEjemplo('Mesita de noche', (N, C, D) => {
      const an = D('Ancho', 450, 300, 700, 0, 0), al = D('Alto', 420, 250, 700, 0, 70), fo = D('Fondo', 380, 250, 500, 0, 140);
      const tb = N('tablero', 0, 230, { mat: 'lacado_salvia', canto: '0' }, 'Lacado 19');
      const caja = N('caja', 280, 20, { montaje: 'tapas', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const ba = N('baldas', 560, 20, { n: 1, reparto: '1.2, 1' }); C(caja, 'hueco', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const e1 = N('elemento', 820, 140, { i: 1 }, 'Hueco de arriba'); C(ba, 'huecos', e1, 'lista');
      const cj = N('cajones', 1060, 140, { n: 1, tir: 'pomo', tirMat: 'laton', montaje: 'interior' }); C(e1, 'e', cj, 'hueco'); C(tb, 't', cj, 'frente');
      const un = N('unir', 1340, 20); C(caja, 'piezas', un, 'a'); C(ba, 'piezas', un, 'b'); C(cj, 'piezas', un, 'c');
      const bs = N('base', 1540, 20, { tipo: 'patas', alto: 200, retr: 15, grueso: 32, matPata: 'roble' }); C(un, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1810, 40); C(bs, 'piezas', sa, 'piezas');
    }) },
  { clave: 'cocina', nombre: 'Muebles bajos de cocina', desc: 'Un módulo de 600 con puerta y balda, copiado tres veces con «Serie» y «Mover», sobre zócalo y con encimera de roble.',
    g: () => grafoEjemplo('Muebles bajos de cocina', (N, C, D) => {
      const an = D('Ancho módulo', 600, 300, 1000, 0, 0), nm = D('Módulos', 3, 1, 6, 0, 70);
      const tb = N('tablero', 0, 160, { mat: 'melamina_blanca', canto: '1' }, 'Cuerpo blanco'), tp = N('tablero', 0, 280, { mat: 'lacado_azul', canto: '0' }, 'Puertas lacadas');
      const caja = N('caja', 280, 0, { montaje: 'tapas', tras: 'clavada', alto: 720, fondo: 560 }); C(an, 'v', caja, 'ancho'); C(tb, 't', caja, 'tablero');
      const ba = N('baldas', 560, -40, { n: 1 }); C(caja, 'hueco', ba, 'hueco'); C(tb, 't', ba, 'tablero');
      const pu = N('puertas', 560, 230, { num: '1i', tir: 'barra', tirMat: 'aluminio' }); C(caja, 'hueco', pu, 'hueco'); C(tp, 't', pu, 'tablero');
      const un = N('unir', 840, 40); C(caja, 'piezas', un, 'a'); C(ba, 'piezas', un, 'b'); C(pu, 'piezas', un, 'c');
      const se = N('serie', 840, 250, { inicio: 0 }); C(an, 'v', se, 'paso'); C(nm, 'v', se, 'n');
      const mv = N('mover', 1080, 80); C(un, 'piezas', mv, 'piezas'); C(se, 'v', mv, 'x');
      const bs = N('base', 1320, 40, { tipo: 'zocalo', alto: 100, retr: 50 }); C(mv, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const te = N('tablero', 1320, 330, { mat: 'roble', canto: '0', grosor: 30 }, 'Encimera roble 30');
      const en = N('encimera', 1580, 60, { vf: 30 }); C(bs, 'piezas', en, 'mueble'); C(te, 't', en, 'tablero');
      const sa = N('salida', 1850, 80); C(en, 'piezas', sa, 'piezas');
    }) },
  { clave: 'libreria', nombre: 'Librería con casillas', desc: 'Tres divisiones dan cuatro huecos; las baldas trabajan con la lista entera y ponen sus baldas en cada hueco (como en Grasshopper).',
    g: () => grafoEjemplo('Librería con casillas', (N, C, D) => {
      const an = D('Ancho', 1600, 800, 3000, 0, 0), al = D('Alto', 1200, 600, 2400, 0, 70), fo = D('Fondo', 330, 200, 500, 0, 140);
      const nd = D('Divisiones', 3, 0, 8, 0, 230), nb = D('Baldas por hueco', 2, 0, 8, 0, 300);
      const tb = N('tablero', 0, 390, { mat: 'fresno', canto: '1', grosor: 22 }, 'Fresno 22');
      const caja = N('caja', 280, 20, { montaje: 'laterales', tras: 'ranura' }); C(an, 'v', caja, 'ancho'); C(al, 'v', caja, 'alto'); C(fo, 'v', caja, 'fondo'); C(tb, 't', caja, 'tablero');
      const dv = N('divisiones', 560, 20); C(caja, 'hueco', dv, 'hueco'); C(nd, 'v', dv, 'n'); C(tb, 't', dv, 'tablero');
      const ba = N('baldas', 820, 160); C(dv, 'huecos', ba, 'hueco'); C(nb, 'v', ba, 'n'); C(tb, 't', ba, 'tablero');
      const pa = N('panel', 1080, 280, {}, 'Huecos que quedan'); C(ba, 'huecos', pa, 'datos');
      const un = N('unir', 1080, 20); C(caja, 'piezas', un, 'a'); C(dv, 'piezas', un, 'b'); C(ba, 'piezas', un, 'c');
      const bs = N('base', 1280, 20, { tipo: 'zocalo', alto: 60, retr: 20 }); C(un, 'piezas', bs, 'mueble'); C(tb, 't', bs, 'tablero');
      const sa = N('salida', 1550, 40); C(bs, 'piezas', sa, 'piezas');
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
  todoCambiado(); guardarDeshacer();
  setTimeout(() => { encuadrarLienzo(); vista3D('iso'); }, 40);
}
