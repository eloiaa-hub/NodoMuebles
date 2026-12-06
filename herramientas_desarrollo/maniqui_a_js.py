#!/usr/bin/env python3
"""Pasa el OBJ del Maniquí de Madera 3D (mm, Z arriba, mira hacia -Y) a assets/modelos/<nombre>.js para Nodo-Muebles.
Uso: python3 herramientas_desarrollo/maniqui_a_js.py maniqui.obj assets/modelos/maniqui_hombre.js MANIQUI_HOMBRE
Ejes de Nodo-Muebles: Y arriba, el frente hacia +Z  →  X = x, Y = z, Z = -y. Posiciones en décimas de mm (Int16), índices Uint16.
Las piezas de las articulaciones (rótulas, pasadores, bisagras) van en un grupo aparte para pintarlas de otro tono."""
import sys, struct, base64, json
src, dst, var = sys.argv[1], sys.argv[2], sys.argv[3]
V, F, parte = [], [[], []], 'cuerpo'
for l in open(src, encoding='utf-8'):
    if l.startswith('v '):
        x, y, z = map(float, l.split()[1:4]); V.append((x, z, -y))
    elif l.startswith('o '):
        n = l.split(None, 1)[1].strip().lower(); parte = 1 if any(k in n for k in ('rotula', 'pasador', 'bisagra')) else 0
    elif l.startswith('f '):
        ids = [int(t.split('/')[0]) for t in l.split()[1:]]
        ids = [i - 1 if i > 0 else len(V) + i for i in ids]
        for k in range(1, len(ids) - 1): F[parte if isinstance(parte, int) else 0].append((ids[0], ids[k], ids[k + 1]))
assert len(V) < 65536, 'demasiados vértices'
mn = [min(v[i] for v in V) for i in range(3)]; mx = [max(v[i] for v in V) for i in range(3)]
pos = b''.join(struct.pack('<3h', *(round(c * 10) for c in v)) for v in V)
tri = F[0] + F[1]
idx = b''.join(struct.pack('<3H', *t) for t in tri)
datos = {'alto': round(mx[1] - mn[1], 1), 'caja': [mn, mx], 'escala': 0.1, 'grupos': [[0, len(F[0]) * 3], [len(F[0]) * 3, len(F[1]) * 3]],
         'pos': base64.b64encode(pos).decode(), 'idx': base64.b64encode(idx).decode()}
open(dst, 'w').write('/* Maniquí de Madera 3D (hombre de pie, 1,75 m) · Por Eloi A.A. · generado con herramientas_desarrollo/maniqui_a_js.py */\nwindow.' + var + ' = ' + json.dumps(datos, separators=(',', ':')) + ';\n')
print(len(V), 'vértices,', len(tri), 'triángulos; alto', datos['alto'], 'mm; caja', [round(c) for c in mn], [round(c) for c in mx])
