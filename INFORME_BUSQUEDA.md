# Mis Colonias: búsqueda solo con catálogo abierto + lista propia (8 dic 2026)

**Estado:** versión lista para publicar, **sin publicar**. No se ha hecho push, deploy, migración remota ni secreto. No se han tocado `/workspace/arreglos_08dic` ni `/workspace/mis_colonias_mejoras_07dic`.

- Carpeta para publicar: **`/workspace/colonias_publicar_08dic/`** (rama `busqueda-abierta-08dic`, un commit local, encima de `arreglos-08dic` 562f480).
- Carpeta de trabajo (datos, pruebas, informe anterior en modo mixto): `/workspace/busqueda_colonias_08dic/`.

## 1. Qué se ha hecho (decisión de Julio: solo fuentes abiertas)

1. **Buscador solo abierto.** Se ha **borrado** el proxy a Flask/Vercel (`SEARCH_ORIGIN`, `server.py`, `api/`, `vercel.json`, `render.yaml`, `requirements.txt`, `pyproject.toml`, `start.sh`) y la repetición de la consulta corregida contra Parfumo. El Worker busca en un índice propio en memoria (`worker/buscador.js`, `worker/catalogo.js`). Ni Parfumo ni Fragrantica se usan en ningún caso. Los datos derivados de Fragrantica **no se incluyen** (`datos/no_usar_fragancia/` solo en la carpeta de trabajo).
2. **Búsqueda aproximada:** tolera erratas (más estricta si se escribe a mano que si viene del OCR), sinónimos (aqua→agua, one→1…), alias de marca (Deliplus↔Mercadona, Paco Rabanne→Rabanne), pesa más las palabras raras y las coincidencias casi exactas de la lista propia. **Si al escribir a mano hay una palabra que no existe en el catálogo, se responde «sin resultados»** en vez de enseñar colonias que solo se parecen en otra palabra.
3. **Código de barras:** `/api/barcode?code=…` y lectura en el navegador (BarcodeDetector o zxing-wasm, MIT, copiado en `static/vendor/zxing/`, sin CDN).
4. **Foto en varias pasadas:** Tesseract local (el de los arreglos) con 3 modos + foto girada 90°/270°, varias consultas candidatas y fusión de resultados; el usuario elige de una lista. Arreglado un fallo que había en el lector de barras (no leía el `ImageBitmap` del móvil): se detectó en la prueba con navegador real.
5. **Lista propia** (`datos/lista_propia.json` y `.csv`): marca, nombre, tipo, género, alias/erratas de OCR, **fuente (URL oficial consultada)** y fecha. Solo nombres de producto (hechos); no se copian descripciones ni imágenes. Se regenera con `python3 datos/construir_lista_propia.py`.
6. **Atribución visible:** apartado «Fuentes del catálogo de colonias» en `/privacidad#fuentes` (Open Beauty Facts ODbL + DbCL, Scento CC BY 4.0, Wikidata CC0, lista propia) y una línea con enlace al pie de cada ficha.
7. **Fusión con los arreglos de seguridad:** `worker/index.js` y `static/app.js` fusionados a mano. Se mantienen CSP (`script-src 'self' 'wasm-unsafe-eval'`, sin CDN), cabeceras, Tesseract local y aviso al subir fichas. Cambios para que encaje: `foto.js` crea Tesseract con las rutas locales; `/foto.js` añadido a los archivos del Service Worker (si no, no funcionaría sin conexión); `npm run build` regenera el hash del SW.

## 2. Tamaño de los datos

| Fuente | Entradas | Licencia |
|---|---|---|
| Open Beauty Facts | 1.824 | ODbL 1.0 (contenidos DbCL); citar y compartir igual |
| Scento (con 1.388 pirámides de notas) | 1.479 | CC BY 4.0; citar a Scento |
| Wikidata | 368 | CC0 |
| **Lista propia** | **473** | webs oficiales de cada marca (hechos) |
| **Índice total** | **4.144** | |

**Lista propia por marca:** Equivalenza 239 · Caravan 75 · Instituto Español 56 · Álvarez Gómez 50 · Saphir 31 · Hannibal Laguna 8 · Puig 6 (Agua Brava, Agua Lavanda Iris, Agua Noble, Agua Mediterránea, Agua Lavanda, Quorum) · Pertegaz 6 · Nenuco 2.

**Marcas pedidas que NO he podido verificar en su web oficial (y por tanto no están):**
- **Mercadona/Deliplus:** su `robots.txt` prohíbe todo salvo `/product` (incluida la API); la lista de terceros no cuenta. Solo salen los 43 productos Deliplus que ya hay en Open Beauty Facts.
- **Brummel:** solo lo he visto en una tienda de terceros, no en Puig; no se añade. Quorum y Agua Lavanda, solo a nivel de marca (Memoria 2023 de Puig).
- **Victorio & Lucchino, Adolfo Domínguez, Tous, Massimo Dutti, Don Algodón, Agatha Ruiz de la Prada, Gal/Heno de Pravia:** su web no publica el catálogo de perfumes de forma legible, solo ropa/joyas, está bloqueada o no responde.
- Caravan: la web `caravanperfumes.com` es de otra marca; se ha usado `caravanfragancias.es`.

## 3. Resultados antes / después (servidor local, solo catálogo abierto + lista propia)

«Antes» = búsqueda en producción con Parfumo (medida esta madrugada). «Acierto» = la colonia esperada sale entre las 5 primeras.

| Prueba | Antes (producción, Parfumo) | Modo mixto (informe anterior) | **Ahora (solo abierto + lista propia)** |
|---|---|---|---|
| 20 nombres | 17/20 | 18/20 | **14/20** (12/20 sin la lista propia) |
| 14 textos de OCR con ruido | 11/14 | 13/14 | **9/14** (8/14 sin lista propia) |
| 20 marcas españolas | no medible* | – | **10/20** |
| 10 fotos (flujo simulado) | 1/10 | 5/10 | **3/10** (igual que sin lista propia) |

\*La medición «antes» de las 20 marcas no es válida (el script no tenía respuestas esperadas); con las respuestas ya añadidas, la cifra de ahora es la fiable.

**Lo que ahora acierta y antes no:** Equivalenza, Saphir, Caravan, Instituto Español, Aire de Sevilla, Álvarez Gómez, Agua Brava, Nenuco (con más productos), Deliplus/Mercadona, Flor de Mayo, Heno de Pravia.
**Lo que se pierde por usar solo fuentes abiertas:** Adolfo Domínguez Agua Fresca, Varón Dandy, Massimo Dutti, Zara Vibrant Leather, Don Algodón, Vetiver Carven, Victorio & Lucchino, Maderas de Oriente, Tous, Primor, Sephora, Bershka, Pull&Bear, Mango, Gal (no están en el catálogo abierto; ahora responde «sin resultados» en vez de otra colonia).

**Navegador real (Chrome headless, `pruebas/smoke_navegador.txt`):** búsqueda por nombre con erratas, ficha, foto de Acqua di Giò y de Dior Sauvage (se reconocen), foto de código de barras (Deliplus, reconocida tras el arreglo), `/privacidad#fuentes` visible, cabeceras CSP/X-Frame-Options/nosniff/Referrer-Policy/Permissions-Policy presentes, Service Worker instalado y **cero errores de consola o CSP**. Las 3 pruebas de foto con Tesseract tardan ~3 s. Las únicas peticiones a otros orígenes son las **miniaturas de Open Beauty Facts** (`images.openbeautyfacts.org`, permitidas por `img-src https:`).

## 4. Pasos para publicar (NO ejecutados)

1. Julio da el ok y revisa `git -C /workspace/colonias_publicar_08dic diff 562f480..HEAD --stat`.
2. Llevar la rama al repositorio real (sin tocar `main` aún): `git fetch /workspace/colonias_publicar_08dic busqueda-abierta-08dic:busqueda-abierta-08dic` y, si se quiere PR, `git push origin busqueda-abierta-08dic`.
3. En la carpeta: `npm install` y `npm run build` (regenera CSS y el hash del SW; no debe quedar cambio sin commit).
4. Prueba local rápida (opcional): `wrangler dev --config wrangler.prueba-local.jsonc --var AUTH_ORIGIN:http://localhost:8788`.
5. `npx wrangler deploy` (con `wrangler.jsonc`). **No hay migración nueva ni secretos nuevos.** La variable `SEARCH_ORIGIN` desaparece sola de la configuración. Los secretos de Google siguen como están.
6. Comprobar en `https://colonias.miscafelitos.com`: buscar «Equivalenza 233», «Sauvge Dior»; subir una foto; abrir `/privacidad#fuentes`; revisar cabeceras con `curl -I`.
7. Si algo falla: `npx wrangler rollback` (vuelve a la versión anterior del Worker).
8. Después, cuando quiera: borrar el proyecto de Vercel `mis-colonias` (ya no se usa) y el repositorio `server.py` antiguo.

## 5. Decisiones que debe tomar Julio

1. **Cobertura menor.** Con solo fuentes abiertas, hay menos colonias (14/20 frente a 17/20 en nombres y 9/14 frente a 11/14 en OCR). Se mejora **ampliando la lista propia**: hay que dar un listado oficial de cada marca o permiso, o pedir al fabricante su catálogo (Mercadona, Adolfo Domínguez, Victorio & Lucchino, Tous…).
2. **Notas antiguas de Parfumo/Fragrantica** guardadas en fichas ya creadas: la app las sigue **mostrando** (son datos de la propia persona) y los enlaces compartidos (`/s/…`) también. Si no se quiere mostrar nada con ese origen, se puede quitar con un cambio pequeño en `worker/index.js`, `static/shared.js` y `static/app.js`.
3. **Imágenes de Open Beauty Facts:** se muestran desde su servidor (licencia CC BY-SA). Es una petición del navegador del usuario a un tercero; si prefiere que no ocurra, se puede dejar de mostrarlas.
4. **Compartir igual (ODbL):** `datos/lista_propia.*` y el índice adaptado se publican con el repositorio (ODbL exige compartir igual la base adaptada). ¿El repositorio será público o no?
5. **Borrado de Vercel** una vez desplegado (paso 8).

## 6. Archivos útiles

- Datos: `datos/lista_propia.json|csv`, `datos/construir_lista_propia.py`, `datos/indice_abierto.tsv`.
- Pruebas: `pruebas/evaluar.py`, `pruebas/foto_eval.mjs`, `pruebas/despues_publicar_abierto_lp.txt`, `pruebas/fotos_despues_publicar_abierto_lp.txt`, `pruebas/smoke_navegador.txt`, `pruebas/browser/smoke.mjs`.
- Informe anterior (modo mixto, obsoleto): `datos/INFORME_anterior_modo_mixto.md`.
