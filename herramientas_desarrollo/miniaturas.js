// Miniaturas de los ejemplos: NODE_PATH=$(npm root -g) node herramientas_desarrollo/miniaturas.js  (necesita python3 con Pillow)
const { chromium } = require('playwright'), path = require('path'), { execSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), DEST = path.join(RAIZ, 'assets/ejemplos');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) { } });
  await p.goto('file://' + path.join(RAIZ, 'Muebles_Nodos.html')); await p.waitForFunction(() => window.__app);
  await p.addStyleTag({ content: '.botones3d,.pie3d,#etiquetas3d{display:none!important}' });
  await p.evaluate(() => { const c = document.querySelector('#cCotas3d'); c.checked = false; c.dispatchEvent(new Event('change')); });
  await p.evaluate(() => { document.querySelector('#area').style.gridTemplateColumns = '30% 6px minmax(0,1fr)'; });
  for (const k of await p.evaluate(() => __app.EJEMPLOS.map(e => e.clave))) {
    await p.evaluate(k => { __app.cargarEjemplo(k); __app.cambiarModo3D('realista'); }, k);
    await p.waitForTimeout(3500); await p.evaluate(() => __app.vista3D('iso')); await p.waitForTimeout(600);
    const f = path.join(DEST, k + '.png'); await (await p.$('#c3d')).screenshot({ path: f });
    execSync(`python3 -c "from PIL import Image;import sys;a=Image.open(sys.argv[1]).convert('RGB');w,h=a.size;t=min(w,h*1.6);a=a.crop((int((w-t)/2),int((h-t/1.6)/2),int((w+t)/2),int((h+t/1.6)/2))).resize((480,300),Image.LANCZOS);a.save(sys.argv[2],quality=84)" "${f}" "${f.replace('.png', '.jpg')}" && rm "${f}"`);
    console.log(k);
  }
  await b.close();
})();
