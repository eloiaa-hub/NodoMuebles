#!/bin/bash
# Une las partes de herramientas_desarrollo/src en assets/js/app.js (no edites app.js a mano)
cd "$(dirname "$0")/.."
{
  echo "/* Muebles por Nodos · generado con herramientas_desarrollo/construir.sh a partir de herramientas_desarrollo/src (no editar a mano) */"
  echo "'use strict';"
  for f in herramientas_desarrollo/src/0*.js; do echo; echo "/* ===== $(basename "$f") ===== */"; cat "$f"; done
} > assets/js/app.js
node --check assets/js/app.js && echo "app.js: $(wc -c < assets/js/app.js) bytes"
