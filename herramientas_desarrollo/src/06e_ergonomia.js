/* ===================== ERGONOMÍA: una persona a escala y las alturas que se alcanzan =====================
   Medidas orientativas a partir de la estatura (E): alcance cómodo sin escalera ≈ 1,09·E (1900 mm para 1,75 m);
   se ve el interior de un cajón si su borde queda unos 300 mm por debajo de los ojos (ojos ≈ 0,93·E);
   encimera de cocina cómoda entre 0,48·E y 0,55·E; mesa de comer 720–770; asiento 420–480; entre asiento y mesa 250–330. */
let verPersona = false, grupoPersona = null;
try { verPersona = localStorage.getItem('mueblesNodos.persona') === '1'; } catch (e) { }
function figuraPersona(E, material) {
  const g = new T.Group(), cap = (r, y0, y1, x, z = 0) => { const m = new T.Mesh(new T.CapsuleGeometry(r, Math.max(1, y1 - y0 - 2 * r), 6, 16), material); m.position.set(x, (y0 + y1) / 2, z); return m; };
  for (const s of [-1, 1]) {
    g.add(cap(.034 * E, .03 * E, .5 * E, s * .055 * E));                                 // piernas
    const pie = new T.Mesh(new T.BoxGeometry(.05 * E, .03 * E, .14 * E), material); pie.position.set(s * .056 * E, .015 * E, .035 * E); g.add(pie);
    const brazo = cap(.026 * E, .45 * E, .82 * E, s * .135 * E); brazo.rotation.z = s * .07; g.add(brazo); // brazos
  }
  const tronco = cap(.09 * E, .47 * E, .83 * E, 0); tronco.scale.set(1.15, 1, .62); g.add(tronco);
  const cuello = new T.Mesh(new T.CylinderGeometry(.026 * E, .03 * E, .08 * E, 16), material); cuello.position.y = .845 * E; g.add(cuello);
  const cabeza = new T.Mesh(new T.SphereGeometry(.058 * E, 24, 16), material); cabeza.scale.set(1, 1.18, 1.08); cabeza.position.y = .93 * E; g.add(cabeza);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// el maniquí de madera (programa Maniquí de Madera 3D), en assets/modelos: se carga la primera vez que se pide
let geoManiqui = null, cargandoManiqui = false;
function geometriaManiqui() {
  if (geoManiqui) return geoManiqui;
  const D = window.MANIQUI_HOMBRE; if (!D) return null;
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, P = new Int16Array(b64(D.pos)), I = new Uint16Array(b64(D.idx)), F = new Float32Array(P.length);
  for (let i = 0; i < P.length; i++) F[i] = P[i] * D.escala;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(F, 3)); g.setIndex(new T.BufferAttribute(I, 1));
  D.grupos.forEach(([a, n], k) => g.addGroup(a, n, k)); g.computeVertexNormals();
  geoManiqui = { g, alto: D.alto, ancho: Math.max(-D.caja[0][0], D.caja[1][0]) };
  return geoManiqui;
}
function ponerPersona() {
  if (!contexto3D) return;
  if (grupoPersona) { escena.remove(grupoPersona); grupoPersona.traverse(o => { if (o.geometry && !o.userData.compartida) o.geometry.dispose(); }); grupoPersona = null; }
  if (!verPersona || !MODELO.length) return;
  const E = OPC_COMPROBAR.estatura, transp = modo3D !== 'solido' && modo3D !== 'realista', b = cajaModelo();
  const M = geometriaManiqui();
  if (!M && !cargandoManiqui) { // mientras llega, la figura sencilla
    cargandoManiqui = true;
    cargarScript('assets/modelos/maniqui_hombre.js').then(() => { ponerPersona(); render3D(); }).catch(() => console.warn('No se ha podido cargar el maniquí'));
  }
  if (M) {
    const op = { roughness: .6, transparent: transp, opacity: transp ? .45 : 1, depthWrite: !transp };
    const mats = [new T.MeshStandardMaterial(Object.assign({ color: '#d6b083' }, op)), new T.MeshStandardMaterial(Object.assign({ color: '#9a7149' }, op))]; // haya y articulaciones más oscuras
    const ms = new T.Mesh(M.g, mats), k = E / M.alto; ms.userData.compartida = true; ms.castShadow = true; ms.receiveShadow = true;
    grupoPersona = new T.Group(); grupoPersona.add(ms); grupoPersona.scale.setScalar(k);
    grupoPersona.position.set(b.x1 + M.ancho * k + 200, Math.min(0, b.y0), (b.z0 + b.z1) / 2);
  } else {
    const mat = new T.MeshStandardMaterial({ color: '#8b9db1', roughness: .85, transparent: transp, opacity: transp ? .4 : 1, wireframe: modo3D === 'aristas' });
    grupoPersona = figuraPersona(E, mat);
    grupoPersona.position.set(b.x1 + .16 * E + 250, Math.min(0, b.y0), (b.z0 + b.z1) / 2);
  }
  escena.add(grupoPersona);
}

// alturas (en mm desde el suelo) y avisos de uso
function comprobarErgonomia(P, add) {
  const E = OPC_COMPROBAR.estatura, alcance = Math.round(1.09 * E / 10) * 10, ojos = .93 * E, vistaCajon = Math.round((ojos - 300) / 10) * 10, m = v => fmt(Math.round(v));
  const quien = `para una persona de ${String(E / 1000).replace('.', ',')} m`;
  for (const p of P.filter(p => p.rol === 'balda' && p.y + p.h > alcance))
    add('aviso', `«${p.nombre}» está a ${m(p.y + p.h)} mm: no se alcanza sin escalera ${quien}`, [p], `Lo cómodo es hasta unos ${alcance} mm. Úsala para lo que se coge poco, o baja el mueble.`);
  for (const p of P.filter(p => p.rol === 'barra' && p.y > alcance - 50))
    add('aviso', `La barra de colgar está a ${m(p.y)} mm: no se llega bien ${quien}`, [p], `Lo cómodo es entre 1600 y ${alcance - 50} mm; más arriba, una barra abatible.`);
  for (const p of P.filter(p => p.rol === 'tirador' && p.y + p.h / 2 > alcance))
    add('aviso', `Un tirador queda a ${m(p.y + p.h / 2)} mm: muy alto ${quien}`, [p], 'Pon el tirador en la parte de abajo de la puerta, o usa una apertura por presión.');
  const cajones = new Map();
  for (const p of P) if (p.abre && p.abre.t === 'c') { const k = p.abre.g || JSON.stringify(p.abre); if (!cajones.has(k)) cajones.set(k, []); cajones.get(k).push(p); }
  for (const g of cajones.values()) {
    const b = cajaDe(g), fr = g.find(p => p.rol === 'frente') || g[0];
    if (b.y1 > vistaCajon) add('aviso', `«${fr.nombre}» llega a ${m(b.y1)} mm: no se ve lo que hay dentro ${quien}`, [fr], `Los cajones, mejor por debajo de unos ${vistaCajon} mm; más arriba, puertas o baldas.`);
  }
  // mesas, sillas y encimeras (por el nombre de la pieza que hace de tapa)
  const tapas = P.filter(p => p.rol === 'encimera' && p.nombre === 'Tapa'), asientos = P.filter(p => p.rol === 'encimera' && p.nombre === 'Asiento');
  const encimeras = P.filter(p => p.rol === 'encimera' && !tapas.includes(p) && !asientos.includes(p));
  for (const p of tapas) { const h = p.y + p.h; if (h < 700 || h > 780) add('aviso', `La mesa mide ${m(h)} mm de alto`, [p], 'Para comer o trabajar sentado, entre 720 y 770 mm (lo normal, 740–760).'); }
  for (const p of asientos) { const h = p.y + p.h; if (h < 400 || h > 500) add('aviso', `El asiento está a ${m(h)} mm`, [p], 'Para una silla de comedor, entre 420 y 480 mm (de taburete alto: 650 para barra de 900 y 750 para barra de 1050).'); }
  if (tapas.length && asientos.length) {
    const t = tapas[0], a = asientos[0], d = t.y + t.h - (a.y + a.h);
    if (d < 250 || d > 330) add('aviso', `Entre el asiento y la mesa hay ${m(d)} mm`, [t, a], 'Lo cómodo es entre 270 y 310 mm.');
    const faldon = P.filter(p => p.rol === 'faldon' && p.y + p.h > t.y - 1 && p.y < t.y + 1 && piezaDeNodo(p, (t.ruta || [])[0]));
    const bajo = Math.min(t.y, ...faldon.map(p => p.y));
    if (bajo - (a.y + a.h) < 180) add('aviso', `Solo quedan ${m(bajo - (a.y + a.h))} mm entre el asiento y el faldón de la mesa: no caben las piernas`, [t, a], 'Hacen falta unos 180–200 mm: baja el faldón o sube la mesa.');
  }
  for (const p of encimeras) {
    const h = p.y + p.h, ok0 = Math.round(.48 * E / 10) * 10, ok1 = Math.round(.55 * E / 10) * 10;
    if (h > 780 && h < 1050 && (h < ok0 || h > ok1) && p.d >= 500) add('aviso', `La encimera está a ${m(h)} mm: ${h < ok0 ? 'baja' : 'alta'} para trabajar de pie ${quien}`, [p], `Lo cómodo es entre ${ok0} y ${ok1} mm (unos 100–150 mm por debajo del codo).`);
  }
}
