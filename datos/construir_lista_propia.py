#!/usr/bin/env python3
"""Une datos/lp_trabajo/partes/*.json en datos/lista_propia.json (+ .csv) y genera el índice de la app.

Uso: python3 construir_lista_propia.py
Salida:
  datos/lista_propia.json   lista propia (marca, nombre, tipo, genero, alias, fuente, fecha)
  datos/lista_propia.csv    lo mismo en CSV
  ../app/static/catalogo/indice.tsv   catálogo abierto (indice_abierto.tsv) + lista propia
"""
import csv, glob, json, os, re, unicodedata
AQUI = os.path.dirname(os.path.abspath(__file__))
PEQ = {'de', 'del', 'la', 'el', 'y', 'para', 'of', 'to', 'the', 'and', 'en', 'con', 'a'}

def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

def bonito(n):
    # Palabras pequeñas en minúscula cuando el nombre venía en MAYÚSCULAS/Title Case automático
    ws = n.split(' ')
    return ' '.join(w.lower() if i and w.lower() in PEQ and w[:1].isupper() else w for i, w in enumerate(ws))

entradas, vistas = [], set()
for f in sorted(glob.glob(os.path.join(AQUI, 'lp_trabajo', 'partes', '*.json'))):
    for e in json.load(open(f)):
        e['nombre'] = bonito(e['nombre']).strip()
        e['alias'] = [a for a in e.get('alias', []) if len(norm(a)) > 2 or re.fullmatch(r'n ?\d+', norm(a))]
        assert e['fuente'].startswith('https://'), e
        k = (norm(e['marca']), norm(e['nombre']))
        if k in vistas: continue
        vistas.add(k)
        entradas.append(e)
json.dump(entradas, open(os.path.join(AQUI, 'lista_propia.json'), 'w'), ensure_ascii=False, indent=1)
with open(os.path.join(AQUI, 'lista_propia.csv'), 'w', newline='') as fh:
    w = csv.writer(fh)
    w.writerow(['marca', 'nombre', 'tipo', 'genero', 'alias', 'fuente', 'fecha'])
    for e in entradas: w.writerow([e['marca'], e['nombre'], e['tipo'], e['genero'], '|'.join(e['alias']), e['fuente'], e['fecha']])

def limpio(s): return re.sub(r'[\t\r\n]+', ' ', str(s or '')).strip()
filas = [l.rstrip('\n') for l in open(os.path.join(AQUI, 'indice_abierto.tsv')) if l.strip()]
for e in entradas:
    slug = norm(e['marca'] + ' ' + e['nombre']).replace(' ', '-')
    filas.append('\t'.join([f'lp:{slug}', limpio(e['marca']), limpio(e['nombre']), '', '1', '', '', limpio(e['fuente']),
                            '|'.join(limpio(a) for a in e['alias']), limpio(e['tipo']), limpio(e['genero'])]))
destino = os.path.join(AQUI, '..', 'app', 'static', 'catalogo', 'indice.tsv')
open(destino, 'w').write('\n'.join(filas) + '\n')
from collections import Counter
print(len(entradas), 'entradas propias;', len(filas), 'filas en el índice')
for m, n in Counter(e['marca'] for e in entradas).most_common(): print(f'  {m}: {n}')
