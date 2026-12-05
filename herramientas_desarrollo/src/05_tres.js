/* ===================== VISTA 3D ===================== */
let renderer, escena, camara, controles, pmrem, envSala, luzSol, luzCielo, sueloSombra, rejilla, grupoModelo, grupoCotas;
let modo3D = 'solido', apertura = 0, verCotas3D = true, verTaladros = true, contexto3D = true;
const cacheGeoTal = new Map(), cacheMatTal = new Map();
const geoTaladro = d => { if (!cacheGeoTal.has(d)) cacheGeoTal.set(d, new T.CircleGeometry(d / 2, 24)); return cacheGeoTal.get(d); };
const COLOR_TALADRO = { espiga: '#2a2a2a', minifix: '#5b3a1a', perno: '#2a2a2a', pasoperno: '#2a2a2a', tornillo: '#1b3c6e', piloto: '#1b3c6e', cazoleta: '#444', placa: '#1b3c6e', soporte: '#6b2a6b' };
const matTaladro = t => { if (!cacheMatTal.has(t)) cacheMatTal.set(t, new T.MeshBasicMaterial({ color: COLOR_TALADRO[t] || '#222', side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); return cacheMatTal.get(t); };
const objPieza = new Map(); // id de pieza → { cont (para abrir), malla, aristas, p }

function iniciar3D() {
  const cv = $('#c3d');
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); }
  catch (e) { contexto3D = false; $('#p3d').insertAdjacentHTML('beforeend', '<div class="sin3d">Este navegador no puede mostrar la vista 3D (WebGL). El lienzo, el plano y las exportaciones funcionan igual.</div>'); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  escena = new T.Scene();
  camara = new T.PerspectiveCamera(35, 1, 10, 200000); camara.position.set(1800, 1400, 2600);
  controles = new T.OrbitControls(camara, cv); controles.target.set(400, 400, 200); controles.addEventListener('change', render3D);
  controles.screenSpacePanning = true;
  pmrem = new T.PMREMGenerator(renderer); envSala = pmrem.fromScene(new T.RoomEnvironment(), .04).texture;
  escena.add(new T.HemisphereLight(0xffffff, 0xb8b0a2, .9));
  luzSol = new T.DirectionalLight(0xfff6ea, 2.1); luzSol.castShadow = true; luzSol.shadow.mapSize.set(2048, 2048); luzSol.shadow.bias = -.0004; luzSol.shadow.normalBias = 1.5; luzSol.shadow.radius = 3;
  escena.add(luzSol, luzSol.target);
  sueloSombra = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: .18 })); sueloSombra.rotation.x = -Math.PI / 2; sueloSombra.receiveShadow = true; escena.add(sueloSombra);
  grupoModelo = new T.Group(); grupoCotas = new T.Group(); escena.add(grupoModelo, grupoCotas);
  new ResizeObserver(redimensionar3D).observe($('#p3d'));
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); });
  // selección: clic en una pieza → su nodo
  let abajo = null;
  cv.addEventListener('pointerdown', e => { abajo = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', e => {
    if (!abajo || Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 4 || e.button !== 0) return;
    const p = piezaBajo(e);
    if (p) { const id = nodoDePieza(p); seleccion.clear(); if (id) seleccion.add(id); cableSel = null; marcarSeleccion(); if (id) irANodo(id); infoPieza(p); }
    else { seleccion.clear(); resaltePiezas.clear(); marcarSeleccion(); $('#info3d').textContent = ''; }
  });
  cv.addEventListener('pointermove', e => { if (e.buttons) return; const p = piezaBajo(e); cv.style.cursor = p ? 'pointer' : ''; $('#pista3d').style.display = p ? 'block' : 'none'; if (p) { const pi = $('#pista3d'); pi.textContent = p.nombre + ' · ' + medidasPieza(p).txt + ' · ' + infoMat(p.mat).n; const r = cv.getBoundingClientRect(); pi.style.left = (e.clientX - r.left + 14) + 'px'; pi.style.top = (e.clientY - r.top + 14) + 'px'; } });
  cv.addEventListener('pointerleave', () => { $('#pista3d').style.display = 'none'; });
  aplicarTema3D(); redimensionar3D();
}
function infoPieza(p) { $('#info3d').textContent = `${p.nombre} · ${medidasPieza(p).txt} mm · ${infoMat(p.mat).n} · nodo «${(nodoPorId(nodoDePieza(p)) || {}).nom || (defDe(nodoPorId(nodoDePieza(p))) || {}).n || ''}»`; }
const ray = new (window.THREE ? THREE.Raycaster : Object)();
function piezaBajo(e) {
  if (!contexto3D) return null;
  const r = $('#c3d').getBoundingClientRect(), m = new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(m, camara);
  const mallas = []; objPieza.forEach(o => mallas.push(o.malla));
  const h = ray.intersectObjects(mallas, false)[0];
  return h ? h.object.userData.p : null;
}
function redimensionar3D() {
  if (!contexto3D) return;
  const c = $('#p3d'), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); render3D();
}
function aplicarTema3D() {
  if (!contexto3D) return;
  const css = getComputedStyle(document.documentElement);
  escena.background = new T.Color(css.getPropertyValue('--vista').trim() || '#f6f6f4');
  if (rejilla) { escena.remove(rejilla); rejilla.geometry.dispose(); }
  const oscuro = document.documentElement.dataset.theme === 'dark';
  rejilla = new T.GridHelper(8000, 80, oscuro ? 0x4a5663 : 0xc9ccd1, oscuro ? 0x2c343d : 0xe3e5e8); rejilla.position.y = -.5; escena.add(rejilla);
  construir3D();
}
let pedido3D = false;
function render3D() {
  if (!contexto3D || pedido3D) return; pedido3D = true;
  requestAnimationFrame(() => { pedido3D = false; renderer.render(escena, camara); colocarEtiquetasCotas(); });
}

/* ---------- materiales ---------- */
const cacheMat = new Map(), cacheTex = new Map(), pbrPedidas = new Set();
function cargarScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); }); }
async function cargarPBR(clave) {
  window.TEXTURAS_PBR = window.TEXTURAS_PBR || {};
  if (!TEXTURAS_PBR[clave]) await cargarScript('assets/texturas/pbr/' + clave + '.js');
  const b = TEXTURAS_PBR[clave];
  if (b && b.base && !TEXTURAS_PBR[b.base]) await cargarScript('assets/texturas/pbr/' + b.base + '.js');
  return b;
}
function texturaDe(src, clave, datos) {
  if (cacheTex.has(clave)) return cacheTex.get(clave);
  const t = new T.TextureLoader().load(src, () => { render3D(); });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = datos ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8;
  cacheTex.set(clave, t); return t;
}
function materialPara(mk, modoM, resaltado) {
  const clave = mk + '|' + modoM + '|' + (resaltado ? 1 : 0);
  if (cacheMat.has(clave)) return cacheMat.get(clave);
  const m = infoMat(mk); let mat;
  const col = mk === '__rojo' ? '#d23a2a' : resaltado ? '#3fae5a' : m.hex;
  if (modoM === 'realista' && !resaltado) {
    if (m.tipo === 'madera') {
      const b = window.TEXTURAS_PBR && TEXTURAS_PBR[m.pbr];
      if (b) {
        const base = b.base ? TEXTURAS_PBR[b.base] : b;
        mat = new T.MeshPhysicalMaterial({ map: texturaDe(b.color, m.pbr + ':c'), normalMap: base && base.normal ? texturaDe(base.normal, (b.base || m.pbr) + ':n', true) : null,
          roughnessMap: base && base.rough ? texturaDe(base.rough, (b.base || m.pbr) + ':r', true) : null, roughness: .9, clearcoat: .25, clearcoatRoughness: .35, specularIntensity: .5 });
        mat.userData.cm = b.cm || 100;
      } else {
        if (!pbrPedidas.has(m.pbr)) { pbrPedidas.add(m.pbr); cargarPBR(m.pbr).then(() => { cacheMat.forEach((v, k) => { if (k.startsWith(mk + '|realista')) { v.dispose(); cacheMat.delete(k); } }); construir3D(); }).catch(e => aviso(e.message)); }
        return new T.MeshStandardMaterial({ color: m.hex, roughness: .7 }); // provisional, sin guardar en la caché
      }
    } else if (m.tipo === 'metal') mat = new T.MeshPhysicalMaterial({ color: m.hex, metalness: m.metal, roughness: m.rough });
    else if (m.tipo === 'cristal') mat = new T.MeshPhysicalMaterial({ color: m.hex, metalness: 0, roughness: .04, transmission: .92, thickness: 6, ior: 1.5, transparent: true });
    else mat = new T.MeshPhysicalMaterial({ color: m.hex, roughness: m.rough, clearcoat: m.rough < .35 ? .6 : 0, clearcoatRoughness: .15, specularIntensity: .5 });
  } else {
    const transp = modoM === 'transp' || m.tipo === 'cristal';
    mat = new T.MeshStandardMaterial({ color: col, roughness: m.tipo === 'metal' ? .4 : .78, metalness: m.tipo === 'metal' ? .5 : 0,
      transparent: transp, opacity: modoM === 'transp' ? (resaltado ? .7 : .22) : m.tipo === 'cristal' ? .35 : 1, depthWrite: !transp,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, visible: modoM !== 'aristas' || resaltado });
    if (resaltado) mat.emissive = new T.Color(mk === '__rojo' ? '#5a1010' : '#1d5a2a');
  }
  cacheMat.set(clave, mat); return mat;
}
// en el modo realista se cargan las maderas escaneadas que usa el mueble
function pedirTexturasModelo() { for (const p of MODELO) { const m = infoMat(p.mat); if (m.tipo === 'madera' && !pbrPedidas.has(m.pbr)) materialPara(p.mat, 'realista', false); } }

/* ---------- geometría de una pieza ---------- */
function hashTxt(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
function matrizInc(p) { // giros de una pieza inclinada, como matriz
  const M = new T.Matrix4();
  for (const r of p.inc || []) { const t = new T.Matrix4().makeTranslation(...r.piv), ti = new T.Matrix4().makeTranslation(-r.piv[0], -r.piv[1], -r.piv[2]), R = r.eje === 'x' ? new T.Matrix4().makeRotationX(r.ang) : new T.Matrix4().makeRotationZ(r.ang); M.premultiply(ti).premultiply(R).premultiply(t); }
  return M;
}
function geometriaPieza(p) {
  if (p.forma === 'cil') {
    const L = p.eje === 'x' ? p.w : p.eje === 'z' ? p.d : p.h, D = p.eje === 'x' ? Math.min(p.h, p.d) : p.eje === 'z' ? Math.min(p.w, p.h) : Math.min(p.w, p.d);
    const g = new T.CylinderGeometry(D / 2, D / 2, L, 36);
    if (p.eje === 'x') g.rotateZ(Math.PI / 2); else if (p.eje === 'z') g.rotateX(Math.PI / 2);
    return g;
  }
  const pf = perfilPieza(p), g = pf ? geometriaPerfil(p, pf) : p.curva ? geometriaCurva(p) : new T.BoxGeometry(p.w, p.h, p.d);
  uvMadera(g, p);
  return g;
}
function uvMadera(g, p) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  // coordenadas de textura en mm (1 unidad = 1 m de madera), con la veta a lo largo de la medida mayor; desplazamiento al azar por pieza
  const dims = [p.w, p.h, p.d], veta = dims.indexOf(Math.max(...dims)), du = hashTxt(p.id || p.nombre) * 3, dv = hashTxt((p.id || '') + 'v') * 3;
  for (let i = 0; i < pos.count; i++) {
    const c = [pos.getX(i) + p.w / 2, pos.getY(i) + p.h / 2, pos.getZ(i) + p.d / 2], n = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const ejeN = n.indexOf(Math.max(...n)), enPlano = [0, 1, 2].filter(k => k !== ejeN);
    const ejeU = enPlano.includes(veta) ? veta : enPlano[0], ejeV = enPlano.find(k => k !== ejeU);
    uv.setXY(i, c[ejeU] / 1000 + du, c[ejeV] / 1000 + dv);
  }
  return g;
}
function escalaUV(g, cm) { if (cm && cm !== 100) { const uv = g.attributes.uv, k = 100 / cm; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); } }

/* ---------- construir el modelo ---------- */
function construir3D() {
  if (!contexto3D) return;
  for (const o of objPieza.values()) { o.malla.geometry.dispose(); if (o.aristas) o.aristas.geometry.dispose(); }
  grupoModelo.clear(); objPieza.clear();
  if (modo3D === 'realista') pedirTexturasModelo();
  const oscuro = document.documentElement.dataset.theme === 'dark';
  for (const p of MODELO) {
    const g = geometriaPieza(p), mat = materialPara(p.mat, modo3D, false);
    if (mat.userData.cm) escalaUV(g, mat.userData.cm);
    const malla = new T.Mesh(g, mat); malla.castShadow = modo3D !== 'transp' && modo3D !== 'aristas'; malla.receiveShadow = modo3D === 'realista' || modo3D === 'solido';
    malla.userData.p = p;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2, cz = p.z + p.d / 2, cont = new T.Group();
    if (p.abre && p.abre.t === 'g') { cont.position.fromArray(p.abre.p); malla.position.set(cx - p.abre.p[0], cy - p.abre.p[1], cz - p.abre.p[2]); }
    else malla.position.set(cx, cy, cz);
    if (p.inc && p.inc.length) { malla.matrixAutoUpdate = false; malla.matrix.copy(matrizInc(p)).multiply(new T.Matrix4().makeTranslation(cx, cy, cz)); }
    cont.add(malla);
    { const pf = perfilPieza(p); if (pf && pf.cajeados.length) mallasCajeados(p, pf).forEach(m => malla.add(m)); }
    if (verTaladros && p.taladros && p.taladros.length) { // taladros: discos oscuros sobre la cara
      const base = p.abre && p.abre.t === 'g' ? p.abre.p : [0, 0, 0];
      for (const h of p.taladros) {
        const disco = new T.Mesh(geoTaladro(h.d), matTaladro(h.tipo));
        disco.position.set(h.c[0] - h.n[0] * .4 - base[0], h.c[1] - h.n[1] * .4 - base[1], h.c[2] - h.n[2] * .4 - base[2]);
        disco.lookAt(disco.position.clone().sub(new T.Vector3(...h.n))); disco.userData.taladro = h; cont.add(disco);
      }
    }
    let aristas = null;
    if (modo3D !== 'realista') {
      aristas = new T.LineSegments(new T.EdgesGeometry(g, 25), new T.LineBasicMaterial({ color: oscuro ? 0xaab4bf : 0x30343a, transparent: modo3D === 'transp', opacity: modo3D === 'transp' ? .55 : 1 }));
      aristas.position.copy(malla.position); if (p.inc && p.inc.length) { aristas.matrixAutoUpdate = false; aristas.matrix.copy(malla.matrix); } cont.add(aristas);
    }
    grupoModelo.add(cont); objPieza.set(p.id, { cont, malla, aristas, p });
  }
  ponerPersona(); aplicarApertura(); resaltar3D(); ajustarEscena(); cotas3D(); render3D();
}
function aplicarApertura() {
  for (const o of objPieza.values()) {
    const a = o.p.abre; if (!a) continue;
    if (a.t === 'g') o.cont.quaternion.setFromAxisAngle(new T.Vector3().fromArray(a.a), a.ang * apertura);
    else if (a.t === 'c' || a.t === 'd') o.cont.position.set(a.v[0] * apertura, a.v[1] * apertura, a.v[2] * apertura);
  }
  render3D();
}
function resaltar3D() {
  if (!contexto3D) return;
  const oscuro = document.documentElement.dataset.theme === 'dark';
  for (const o of objPieza.values()) {
    const rojo = resaltePiezas.has(o.p.id);
    if (rojo) { const m = materialPara('__rojo', modo3D === 'realista' ? 'solido' : modo3D, true); o.malla.material = m; if (o.aristas) o.aristas.material.color.set(0xb02020); continue; }
    const res = [...seleccion].some(id => piezaDeNodo(o.p, id));
    if (modo3D !== 'realista' || res) { const m = materialPara(o.p.mat, res ? (modo3D === 'realista' ? 'solido' : modo3D) : modo3D, res); if (o.malla.material !== m) o.malla.material = m; }
    else { const m = materialPara(o.p.mat, 'realista', false); if (o.malla.material !== m) o.malla.material = m; }
    if (o.aristas) o.aristas.material.color.set(res ? 0x1f8a3c : oscuro ? 0xaab4bf : 0x30343a);
  }
  render3D();
}
function cajaModelo() { return cajaDe(MODELO, true) || { x0: 0, y0: 0, z0: 0, x1: 800, y1: 800, z1: 400 }; }
function ajustarEscena() {
  const b = cajaModelo(), c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), r = Math.max(400, Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2);
  luzSol.position.set(c.x - r * 1.6, c.y + r * 3.2, c.z + r * 2.4); luzSol.target.position.copy(c);
  const s = luzSol.shadow.camera; s.left = s.bottom = -r * 1.6; s.right = s.top = r * 1.6; s.near = r * .5; s.far = r * 8; s.updateProjectionMatrix();
  sueloSombra.scale.set(r * 12, r * 12, 1); sueloSombra.position.set(c.x, Math.min(0, b.y0) - .3, c.z);
  rejilla.position.set(Math.round(c.x / 100) * 100, Math.min(0, b.y0) - .6, Math.round(c.z / 100) * 100);
  const real = modo3D === 'realista';
  escena.environment = real ? envSala : null; escena.environmentIntensity = .75;
  luzSol.intensity = real ? 2.2 : 2.0; sueloSombra.material.opacity = real ? .3 : .16;
  rejilla.visible = !real;
}
function encuadrar3D(dir) {
  const b = Object.assign({}, cajaModelo());
  if (grupoPersona) { const k = new T.Box3().setFromObject(grupoPersona); b.x0 = Math.min(b.x0, k.min.x); b.x1 = Math.max(b.x1, k.max.x); b.y1 = Math.max(b.y1, k.max.y); b.z0 = Math.min(b.z0, k.min.z); b.z1 = Math.max(b.z1, k.max.z); }
  const c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), r = Math.max(300, Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2);
  const d = dir || camara.position.clone().sub(controles.target).normalize();
  const dist = r / Math.sin(T.MathUtils.degToRad(camara.fov / 2)) * 1.05 / Math.min(1, camara.aspect * .9);
  controles.target.copy(c); camara.position.copy(c).addScaledVector(d, dist); camara.near = dist / 100; camara.far = dist * 50; camara.updateProjectionMatrix(); controles.update(); render3D();
}
const VISTAS = { frente: [0, 0, 1], lado: [-1, 0, 0], arriba: [0, 1, .0001], iso: [-.55, .45, .85] };
function vista3D(k) { encuadrar3D(new T.Vector3(...VISTAS[k]).normalize()); }
function cambiarModo3D(m) {
  modo3D = m; $$('#modos3d button').forEach(b => b.classList.toggle('activo', b.dataset.m === m));
  cacheMat.forEach(v => v.dispose()); cacheMat.clear(); construir3D();
}

/* ---------- cotas generales en 3D ---------- */
function cotas3D() {
  grupoCotas.clear(); $('#etiquetas3d').innerHTML = '';
  if (!verCotas3D || !MODELO.length) return;
  const b = cajaModelo(), r = Math.max(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0), o = r * .06, oscuro = document.documentElement.dataset.theme === 'dark';
  const mat = new T.LineBasicMaterial({ color: oscuro ? 0x7fb2f0 : 0x1f6fd1, depthTest: false }), seg = [];
  const linea = (a, z, e1, e2) => { seg.push(...a, ...z); for (const [p, e] of [[a, e1], [z, e2]]) seg.push(...p, p[0] + e[0], p[1] + e[1], p[2] + e[2]); };
  const ancho = [[b.x0, b.y0, b.z1 + o], [b.x1, b.y0, b.z1 + o]], alto = [[b.x0 - o, b.y0, b.z1], [b.x0 - o, b.y1, b.z1]], fondo = [[b.x1 + o, b.y0, b.z0], [b.x1 + o, b.y0, b.z1]];
  linea(ancho[0], ancho[1], [0, 0, -o], [0, 0, -o]); linea(alto[0], alto[1], [o, 0, 0], [o, 0, 0]); linea(fondo[0], fondo[1], [-o, 0, 0], [-o, 0, 0]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(seg, 3));
  const l = new T.LineSegments(g, mat); l.renderOrder = 10; grupoCotas.add(l);
  const et = (pts, v) => { const d = document.createElement('div'); d.className = 'etq3d'; d.textContent = fmt(v); d.dataset.p = JSON.stringify(pts.reduce((a, p) => a.map((x, i) => x + p[i] / 2), [0, 0, 0])); $('#etiquetas3d').appendChild(d); };
  et(ancho, b.x1 - b.x0); et(alto, b.y1 - b.y0); et(fondo, b.z1 - b.z0);
}
function colocarEtiquetasCotas() {
  const c = $('#p3d'), w = c.clientWidth, h = c.clientHeight, v = new T.Vector3();
  $$('#etiquetas3d .etq3d').forEach(d => { v.fromArray(JSON.parse(d.dataset.p)).project(camara); d.style.display = v.z < 1 ? 'block' : 'none'; d.style.left = ((v.x + 1) / 2 * w) + 'px'; d.style.top = ((1 - v.y) / 2 * h) + 'px'; });
}

/* ---------- render fotorrealista (trazado de rayos, three-gpu-pathtracer) ---------- */
function tangentesSeguras(g) {
  if (!g.index || !g.attributes.uv || !g.attributes.normal) return;
  try { g.computeTangents(); } catch (e) { g.setAttribute('tangent', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); }
  const t = g.attributes.tangent, n = g.attributes.normal, v = new T.Vector3(), nn = new T.Vector3();
  for (let i = 0; i < t.count; i++) {
    v.set(t.getX(i), t.getY(i), t.getZ(i)); nn.set(n.getX(i), n.getY(i), n.getZ(i));
    if (!isFinite(v.x + v.y + v.z) || v.lengthSq() < 1e-10) { v.set(1, 0, 0); if (Math.abs(nn.x) > .9) v.set(0, 1, 0); v.sub(nn.clone().multiplyScalar(v.dot(nn))).normalize(); t.setXYZW(i, v.x, v.y, v.z, 1); }
    else if (!isFinite(t.getW(i)) || t.getW(i) === 0) t.setW(i, 1);
  }
}
function cicloramaGeom(c, r, dirAtras) { // fondo de estudio sin fin: el suelo sube en curva detrás del mueble
  const lat = new T.Vector3(-dirAtras.z, 0, dirAtras.x), F = r * 14, s0 = r * 1.15, R = r * 2.2, H = r * 9, A = r * 24, perfil = [[-F, 0], [s0, 0]];
  for (let i = 1; i <= 16; i++) { const t = i / 16 * Math.PI / 2; perfil.push([s0 + R * Math.sin(t), R - R * Math.cos(t)]); }
  perfil.push([s0 + R, H]);
  const nx = 8, pos = [], idx = [], uv = [];
  perfil.forEach(([sp, y], j) => { for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * A; pos.push(c.x + lat.x * x + dirAtras.x * sp, y, c.z + lat.z * x + dirAtras.z * sp); uv.push(i / nx, j / (perfil.length - 1)); } });
  for (let j = 0; j < perfil.length - 1; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function entornoCubo(r2) { const rt = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType }), cc = new T.CubeCamera(.1, 100, rt); cc.update(r2, new T.RoomEnvironment()); return rt; }
function dialogoFoto() {
  if (!contexto3D) return aviso('Sin WebGL no se puede hacer el render');
  if (!MODELO.length) return aviso('No hay ningún mueble que fotografiar');
  modal('Render fotorrealista', `<div class="form">
    <label>Tamaño <select id="fTam"><option value="1280x800">1280 × 800</option><option value="1600x1000" selected>1600 × 1000</option><option value="1920x1200">1920 × 1200</option><option value="1200x1200">1200 × 1200 (cuadrada)</option></select></label>
    <label>Calidad <select id="fCal"><option value="120">Borrador (120 muestras)</option><option value="400" selected>Buena (400)</option><option value="1000">Muy buena (1000)</option></select></label>
    <label>Fondo <input type="color" id="fFondo" value="#e9e6e1"></label>
    <label>Puertas y cajones <select id="fAbre"><option value="vista">Como en la vista</option><option value="0">Cerrados</option></select></label></div>
    <p class="nota">Usa el encuadre de la vista 3D y los materiales del modo «Realista» (madera escaneada). Calcula la luz rebotando por la escena: tarda más, pero da sombras suaves y reflejos reales.</p>`,
  [{ txt: 'Cancelar' }, { txt: '📷 Hacer render', primario: true, mantener: true, fn: () => { const [w, h] = $('#fTam').value.split('x').map(Number); renderFoto(w, h, +$('#fCal').value, $('#fFondo').value, $('#fAbre').value); } }], '460px');
}
async function renderFoto(W, H, N, fondo, abre) {
  let cancelar = false, terminar = false;
  modal('Render fotorrealista…', `<canvas id="cvFoto" class="render"></canvas><div class="progreso"><div id="barraP"></div></div><p class="nota" id="txtProg">Preparando la escena…</p>`,
    [{ txt: 'Cancelar', fn: () => { cancelar = true; } }, { txt: 'Terminar ya', primario: true, mantener: true, fn: () => { terminar = true; } }], 'min(980px,96vw)');
  const cv = $('#cvFoto'), t0 = performance.now(), modoAnt = modo3D, apAnt = apertura;
  const r2 = new T.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
  let pt = null, cubo = null; const esc2 = new T.Scene(), extras = [];
  try {
    r2.setPixelRatio(1); r2.setSize(W, H, false); r2.toneMapping = T.ACESFilmicToneMapping; r2.toneMappingExposure = 1; r2.outputColorSpace = T.SRGBColorSpace;
    // materiales realistas (y espera a las maderas escaneadas)
    await Promise.all([...new Set(MODELO.map(p => infoMat(p.mat)).filter(m => m.tipo === 'madera').map(m => m.pbr))].map(k => cargarPBR(k).catch(() => null)));
    if (abre === '0') apertura = 0;
    const porMat = new Map();
    for (const p of MODELO) {
      const mat = materialPara(p.mat, 'realista', false), g = geometriaPieza(p); if (mat.userData.cm) escalaUV(g, mat.userData.cm);
      const cont = new T.Group(), m = new T.Mesh(g, mat), cx = p.x + p.w / 2, cy = p.y + p.h / 2, cz = p.z + p.d / 2;
      if (p.abre && p.abre.t === 'g') { cont.position.fromArray(p.abre.p); m.position.set(cx - p.abre.p[0], cy - p.abre.p[1], cz - p.abre.p[2]); cont.quaternion.setFromAxisAngle(new T.Vector3().fromArray(p.abre.a), p.abre.ang * apertura); }
      else { m.position.set(cx, cy, cz); if (p.abre && (p.abre.t === 'c' || p.abre.t === 'd')) cont.position.set(...p.abre.v.map(x => x * apertura)); }
      if (p.inc && p.inc.length) { m.matrixAutoUpdate = false; m.matrix.copy(matrizInc(p)).multiply(new T.Matrix4().makeTranslation(cx, cy, cz)); }
      cont.add(m); cont.updateMatrixWorld(true);
      const gn = g.index ? g.toNonIndexed() : g.clone(); gn.applyMatrix4(m.matrixWorld); g.dispose();
      if (!porMat.has(mat)) porMat.set(mat, []); porMat.get(mat).push(gn);
    }
    for (const [mat, gs] of porMat) { // una malla por material
      const geo = new T.BufferGeometry();
      for (const [k, tam] of [['position', 3], ['normal', 3], ['uv', 2]]) { const tot = gs.reduce((a, g) => a + g.attributes[k].array.length, 0), arr = new Float32Array(tot); let off = 0; for (const g of gs) { arr.set(g.attributes[k].array, off); off += g.attributes[k].array.length; } geo.setAttribute(k, new T.BufferAttribute(arr, tam)); }
      const nv = geo.attributes.position.count, ind = new Uint32Array(nv); for (let i = 0; i < nv; i++) ind[i] = i; geo.setIndex(new T.BufferAttribute(ind, 1));
      tangentesSeguras(geo); gs.forEach(g => g.dispose());
      const m = new T.Mesh(geo, mat); esc2.add(m); extras.push(m);
    }
    const b = cajaModelo(), c = new T.Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), r = Math.max(300, Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) / 2);
    const cam = new T.PhysicalCamera(); cam.copy(camara); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.fStop = Infinity; cam.updateMatrixWorld();
    const dirAtras = controles.target.clone().sub(camara.position).setY(0); if (dirAtras.lengthSq() < 1e-6) dirAtras.set(0, 0, -1); dirAtras.normalize();
    const ciclo = new T.Mesh(cicloramaGeom(new T.Vector3(c.x, Math.min(0, b.y0), c.z), r, dirAtras), new T.MeshStandardMaterial({ color: new T.Color(fondo), roughness: .9 }));
    ciclo.position.y = Math.min(0, b.y0); tangentesSeguras(ciclo.geometry); esc2.add(ciclo); extras.push(ciclo);
    const dist = r * 4, lado = 2 * dist * Math.tan(.15), dirL = new T.Vector3(-.5, .75, .55).normalize();
    const area = new T.RectAreaLight(0xfff4e8, 2.4 * dist * dist / (lado * lado), lado, lado); area.position.copy(c).addScaledVector(dirL, dist); area.lookAt(c); esc2.add(area);
    cubo = entornoCubo(r2); esc2.environment = cubo.texture; esc2.environmentIntensity = .45; esc2.background = new T.Color(fondo);
    pt = new T.WebGLPathTracer(r2);
    pt.renderToCanvas = false; pt.rasterizeScene = false; pt.renderDelay = 0; pt.minSamples = 0; pt.fadeDuration = 0; pt.bounces = 5; pt.transmissiveBounces = 6;
    pt.tiles.set(Math.min(8, Math.max(2, Math.ceil(Math.sqrt(W * H / 150000)))), Math.min(8, Math.max(2, Math.ceil(Math.sqrt(W * H / 150000)))));
    $('#txtProg').textContent = 'Compilando el trazador en la tarjeta gráfica (la primera vez puede tardar)…';
    await new Promise(res => setTimeout(res, 40));
    pt.setScene(esc2, cam);
    const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), mq = new T.MeshBasicMaterial({ map: pt.target.texture, toneMapped: true, depthTest: false, depthWrite: false }), escQ = new T.Scene();
    escQ.add(new T.Mesh(new T.PlaneGeometry(2, 2), mq));
    const pintar = () => { r2.setRenderTarget(null); r2.render(escQ, ortho); };
    let ultimo = 0;
    while (pt.samples < N && !cancelar && !terminar && $('#cvFoto')) {
      pt.renderSample();
      const ahora = performance.now();
      if (ahora - ultimo > 250) {
        ultimo = ahora; mq.map = pt.target.texture; pintar();
        const pct = Math.min(1, pt.samples / N), t = (ahora - t0) / 1000;
        $('#barraP').style.width = (pct * 100) + '%';
        $('#txtProg').textContent = `Muestras ${Math.floor(pt.samples)} de ${N}` + (pct > .02 ? ` · quedan ~${Math.max(0, Math.round(t / pct - t))} s` : '');
        await new Promise(res => setTimeout(res, 0));
      }
    }
    if (cancelar || !$('#cvFoto') || pt.samples < 1) { cerrarModal(); aviso('Render cancelado'); return; }
    mq.map = pt.target.texture; pintar();
    const blob = await new Promise(res => cv.toBlob(res, 'image/png')), url = URL.createObjectURL(blob), seg = ((performance.now() - t0) / 1000).toFixed(0);
    modal(`Render · ${W} × ${H} px · ${Math.floor(pt.samples)} muestras · ${seg} s`, `<img class="render" src="${url}" alt="Render">`,
      [{ txt: 'Cerrar' }, { txt: '💾 Guardar PNG', primario: true, mantener: true, fn: () => descargar(nombreArchivo() + `_${W}x${H}.png`, blob) }], 'min(1100px,96vw)');
  } catch (err) {
    console.error(err); cerrarModal(); aviso('Error en el render fotorrealista: ' + err.message, 8000);
  } finally {
    apertura = apAnt; modo3D = modoAnt;
    for (const o of extras) { o.geometry.dispose(); if (o === extras[extras.length - 1] && o.material) o.material.dispose(); }
    if (pt) pt.dispose(); if (cubo) cubo.dispose();
    r2.dispose(); r2.forceContextLoss && r2.forceContextLoss();
    render3D();
  }
}
