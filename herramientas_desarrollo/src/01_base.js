/* ===================== BASE: utilidades, materiales, estado, deshacer ===================== */
const T = window.THREE;
const VERSION = '0.14';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const redondo = (v, d = 1) => { const k = Math.pow(10, d); return Math.round(v * k) / k; };
const fmt = v => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : String(redondo(v, 1)).replace('.', ','));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Materiales: «color» (melaminas, lacados), «madera» (texturas escaneadas), «metal», «cristal»
// hex: color en la vista sólida; pbr: madera escaneada (assets/texturas/pbr/<pbr>.js, se carga al pedirla)
const MATERIALES = {
  melamina_blanca: { n: 'Melamina blanca', tipo: 'color', hex: '#f0efea', rough: .55 },
  melamina_gris: { n: 'Melamina gris', tipo: 'color', hex: '#a6a8ab', rough: .55 },
  melamina_antracita: { n: 'Melamina antracita', tipo: 'color', hex: '#3c3f43', rough: .55 },
  lacado_blanco: { n: 'Lacado blanco', tipo: 'color', hex: '#f7f6f2', rough: .28 },
  lacado_salvia: { n: 'Lacado verde salvia', tipo: 'color', hex: '#9aa891', rough: .32 },
  lacado_azul: { n: 'Lacado azul noche', tipo: 'color', hex: '#2f3f57', rough: .32 },
  dm: { n: 'DM crudo', tipo: 'color', hex: '#b9986d', rough: .85 },
  roble: { n: 'Roble', tipo: 'madera', hex: '#b88b5b', pbr: 'roble' },
  nogal: { n: 'Nogal', tipo: 'madera', hex: '#6e4c34', pbr: 'nogal' },
  haya: { n: 'Haya', tipo: 'madera', hex: '#d3a679', pbr: 'haya' },
  fresno: { n: 'Fresno', tipo: 'madera', hex: '#d8be97', pbr: 'fresno' },
  arce: { n: 'Arce', tipo: 'madera', hex: '#e2cdab', pbr: 'arce' },
  pino: { n: 'Pino', tipo: 'madera', hex: '#dab57f', pbr: 'pino' },
  cerezo: { n: 'Cerezo', tipo: 'madera', hex: '#a8623f', pbr: 'cerezo' },
  teca: { n: 'Teca', tipo: 'madera', hex: '#9b6b3f', pbr: 'teca' },
  wengue: { n: 'Wengué', tipo: 'madera', hex: '#4b3527', pbr: 'wengue' },
  contrachapado: { n: 'Contrachapado', tipo: 'madera', hex: '#d7b98d', pbr: 'cara_contrachapado' },
  metal_negro: { n: 'Metal negro', tipo: 'metal', hex: '#2a2c2f', rough: .45, metal: .55 },
  aluminio: { n: 'Aluminio', tipo: 'metal', hex: '#c3c6ca', rough: .32, metal: 1 },
  laton: { n: 'Latón', tipo: 'metal', hex: '#c8a25a', rough: .28, metal: 1 },
  plastico_negro: { n: 'Plástico negro', tipo: 'metal', hex: '#1e1f21', rough: .6, metal: 0 },
  cristal: { n: 'Cristal', tipo: 'cristal', hex: '#dcebe7' },
};
const MAT_TABLERO = Object.keys(MATERIALES).filter(k => !['metal', 'cristal'].includes(MATERIALES[k].tipo)).concat(['cristal']);
const MAT_HERRAJE = ['metal_negro', 'aluminio', 'laton'];
const infoMat = k => MATERIALES[k] || MATERIALES.melamina_blanca;
const TABLERO_DEF = () => ({ _t: 'tablero', mat: 'melamina_blanca', grosor: 19, canto: '1' });

/* ---------- estado del programa ---------- */
// G: el «documento» (lo que se guarda): nodos y cables
// nodo: { id, tipo, x, y, v: {valores de entradas y ajustes}, nom (nombre propio, opcional) }
// cable: { id, de: [nodoId, salida], a: [nodoId, entrada] }
let G = grafoVacio();
function grafoVacio() { return { app: 'Muebles por Nodos', version: 1, nombre: 'Mueble nuevo', nodos: [], cables: [], sig: 1, vista: { x: 40, y: 30, z: 1 } }; }
const nodoPorId = id => G.nodos.find(n => n.id === id);
function nuevoId() { return 'n' + (G.sig++); }

/* ---------- deshacer / rehacer ---------- */
const PILA = { atras: [], adelante: [], ultimo: null };
function instantanea() { return JSON.stringify({ nodos: G.nodos, cables: G.cables, sig: G.sig, nombre: G.nombre }); }
function guardarDeshacer() { // llamar DESPUÉS de cada cambio terminado
  const s = instantanea();
  if (s === PILA.ultimo) return;
  if (PILA.ultimo !== null) { PILA.atras.push(PILA.ultimo); if (PILA.atras.length > 120) PILA.atras.shift(); }
  PILA.ultimo = s; PILA.adelante = [];
  guardarLocalPronto(); pintarBotonesDeshacer();
}
function reiniciarDeshacer() { PILA.atras = []; PILA.adelante = []; PILA.ultimo = instantanea(); pintarBotonesDeshacer(); }
function aplicarInstantanea(s) { const o = JSON.parse(s); Object.assign(G, o); PILA.ultimo = s; seleccion.clear(); cableSel = null; todoCambiado(); guardarLocalPronto(); pintarBotonesDeshacer(); }
function deshacer() { if (!PILA.atras.length) return; PILA.adelante.push(PILA.ultimo); aplicarInstantanea(PILA.atras.pop()); }
function rehacer() { if (!PILA.adelante.length) return; PILA.atras.push(PILA.ultimo); aplicarInstantanea(PILA.adelante.pop()); }
function pintarBotonesDeshacer() { const a = $('#bDeshacer'), b = $('#bRehacer'); if (a) a.disabled = !PILA.atras.length; if (b) b.disabled = !PILA.adelante.length; }

/* ---------- guardado automático en el navegador ---------- */
let tGuardar = 0;
function guardarLocalPronto() { clearTimeout(tGuardar); tGuardar = setTimeout(guardarLocal, 600); }
function guardarLocal() { try { localStorage.setItem('mueblesNodos.auto', JSON.stringify(G)); } catch (e) { } }
function cargarLocal() { try { const s = localStorage.getItem('mueblesNodos.auto'); if (s) return JSON.parse(s); } catch (e) { } return null; }

/* ---------- avisos, ventanas y descargas ---------- */
let tAviso = 0;
function aviso(txt, ms = 3200) { const a = $('#aviso'); a.textContent = txt; a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), ms); }
function descargar(nombre, datos, tipo = 'application/octet-stream') {
  const blob = datos instanceof Blob ? datos : new Blob([datos], { type: tipo });
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const nombreArchivo = () => (G.nombre || 'mueble').trim().replace(/[\\/:*?"<>|]+/g, '_') || 'mueble';
// modal(título, html, botones [{txt, primario, fn, mantener}], ancho)
function modal(titulo, html, botones = [{ txt: 'Cerrar' }], ancho) {
  cerrarModal();
  const f = document.createElement('div'); f.className = 'fondoModal'; f.id = 'modal';
  f.innerHTML = `<div class="modal" style="${ancho ? 'width:' + ancho : ''}"><h2>${esc(titulo)}</h2><div class="cuerpoModal">${html}</div><div class="botonesModal"></div></div>`;
  const zb = f.querySelector('.botonesModal');
  botones.forEach(b => { const e = document.createElement('button'); e.textContent = b.txt; if (b.primario) e.className = 'primario'; e.onclick = () => { const r = b.fn && b.fn(); if (!b.mantener && r !== false) cerrarModal(); }; zb.appendChild(e); });
  f.addEventListener('pointerdown', e => { if (e.target === f) cerrarModal(); });
  f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const b = f.querySelector('.botonesModal .primario'); if (b) { e.preventDefault(); b.click(); } } });
  document.body.appendChild(f); return f;
}
function cerrarModal() { const m = $('#modal'); if (m) m.remove(); }
