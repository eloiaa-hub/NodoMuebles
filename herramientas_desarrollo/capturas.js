// Capturas del manual: NODE_PATH=$(npm root -g) node herramientas_desarrollo/capturas.js  (necesita python3 con Pillow)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), { execSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), IMG = path.join(RAIZ, 'ayuda/img'), URL_ = 'file://' + path.join(RAIZ, 'Muebles_Nodos.html');
const py = (codigo, ...args) => execSync(`python3 -c "${codigo.replace(/"/g, '\\"')}" ${args.map(a => `"${a}"`).join(' ')}`);
(async () => {
  fs.mkdirSync(IMG, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 880 }, deviceScaleFactor: 1 });
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) { } });
  await p.goto(URL_); await p.waitForFunction(() => window.__app); await p.waitForTimeout(600);
  const ej = async k => { await p.evaluate(k => __app.cargarEjemplo(k), k); await p.waitForTimeout(500); };
  const vistaL = async (x, y, z) => { await p.evaluate(([x, y, z]) => { __app.G().vista = { x, y, z }; __app.todoCambiado(); }, [x, y, z]); await p.waitForTimeout(300); };
  // 1. la pantalla
  await ej('estanteria'); await p.evaluate(() => __app.encuadrarLienzo()); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(IMG, 'interfaz.png') });
  // 2. nodos de cerca (aparador)
  await ej('aparador'); await vistaL(20, 230, .95);
  await p.screenshot({ path: path.join(IMG, 'nodos.png'), clip: { x: 0, y: 132, width: 790, height: 560 } });
  // 3. el buscador
  await ej('estanteria'); await vistaL(30, 30, .9);
  const L = await (await p.$('#lienzo')).boundingBox();
  await p.mouse.dblclick(L.x + 420, L.y + 520); await p.keyboard.type('pue'); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(IMG, 'buscador.png'), clip: { x: L.x + 300, y: L.y + 380, width: 460, height: 330 } });
  await p.keyboard.press('Escape');
  // 4. pista al pasar por un enchufe
  await vistaL(-300, 30, .9);
  const enc = await (await p.$('.tipo-baldas .sal[data-k="huecos"] .enchufe')).boundingBox();
  await p.mouse.move(enc.x + enc.width / 2, enc.y + enc.height / 2); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(IMG, 'pista.png'), clip: { x: enc.x - 260, y: enc.y - 120, width: 620, height: 330 } });
  await p.mouse.move(5, 5);
  // 5. modos de la vista 3D
  await ej('aparador');
  const modos = [['solido', 0], ['transp', 0], ['aristas', 0], ['realista', .75]], fs_ = [];
  for (const [m, a] of modos) {
    await p.evaluate(([m, a]) => { __app.cambiarModo3D(m); __app.setApertura(a); }, [m, a]); await p.waitForTimeout(m === 'realista' ? 3500 : 500);
    const f = path.join(IMG, '_m_' + m + '.png'); await (await p.$('#p3d')).screenshot({ path: f }); fs_.push(f);
  }
  py("import sys;from PIL import Image;ims=[Image.open(f) for f in sys.argv[2:]];[a.thumbnail((620,620)) for a in ims];w,h=ims[0].size;W=Image.new('RGB',(w*2+8,h*2+8),'white');[W.paste(a,((i%2)*(w+8),(i//2)*(h+8))) for i,a in enumerate(ims)];W.save(sys.argv[1])", path.join(IMG, 'modos3d.png'), ...fs_);
  fs_.forEach(f => fs.unlinkSync(f));
  await p.evaluate(() => { __app.cambiarModo3D('solido'); __app.setApertura(0); });
  // 6. plano y despiece
  await p.evaluate(() => __app.cambiarPestanaVista('plano')); await p.waitForTimeout(400);
  const svg = await p.evaluate(() => { const pl = __app.generarPlano(); return svgDeEntidades(pl.ents, pl.esc); });
  const q = await b.newPage({ viewport: { width: 1260, height: 891 } }); await q.setContent('<body style="margin:0">' + svg.replace('width="420mm" height="297mm"', 'width="1260" height="891"') + '</body>');
  await q.screenshot({ path: path.join(IMG, 'plano.png') });
  const hp = await p.evaluate(() => { const h = __app.hojasPiezas()[0]; return svgDeEntidades(h.ents, 1, h.hoja); });
  await q.setViewportSize({ width: 1188, height: 840 }); await q.setContent('<body style="margin:0">' + hp.replace(/width="\d+mm" height="\d+mm"/, 'width="1188" height="840"') + '</body>');
  await q.screenshot({ path: path.join(IMG, 'hojapiezas.png') }); await q.close();
  await p.evaluate(() => __app.cambiarPestanaVista('despiece')); await p.waitForTimeout(300);
  await (await p.$('#vistas')).screenshot({ path: path.join(IMG, 'despiece.png') });
  await p.evaluate(() => __app.cambiarPestanaVista('3d'));
  // 6b. corte y taladros
  await p.evaluate(() => __app.cambiarPestanaVista('corte')); await p.waitForTimeout(500);
  await (await p.$('#vistas')).screenshot({ path: path.join(IMG, 'corte.png') });
  await p.evaluate(() => { __app.cambiarPestanaVista('3d'); __app.cambiarModo3D('transp'); __app.setApertura(.55); __app.vista3D('iso'); }); await p.waitForTimeout(600);
  await (await p.$('#p3d')).screenshot({ path: path.join(IMG, 'taladros.png') });
  await p.evaluate(() => { __app.cambiarModo3D('solido'); __app.setApertura(0); });
  // 7. ejemplos
  await p.click('#bEjemplos'); await p.waitForTimeout(500); await (await p.$('.modal')).screenshot({ path: path.join(IMG, 'ejemplos.png') }); await p.keyboard.press('Escape');
  await b.close();
  // a JPEG los grandes
  for (const f of ['interfaz', 'modos3d', 'ejemplos', 'despiece', 'corte', 'taladros']) { py("import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2],quality=86)", path.join(IMG, f + '.png'), path.join(IMG, f + '.jpg')); fs.unlinkSync(path.join(IMG, f + '.png')); }
  console.log(fs.readdirSync(IMG).join(' '));
})();
