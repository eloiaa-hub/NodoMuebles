// Manual en PDF: NODE_PATH=$(npm root -g) node herramientas_desarrollo/manual_pdf.js
const { chromium } = require('playwright'), path = require('path');
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto('file://' + path.resolve(__dirname, '../ayuda/manual.html')); await p.waitForTimeout(800);
  await p.pdf({ path: path.resolve(__dirname, '../ayuda/manual.pdf'), format: 'A4', preferCSSPageSize: true, printBackground: true }); await b.close(); })();
