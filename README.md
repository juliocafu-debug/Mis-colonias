# Mis Colonias

PWA para guardar colonias con foto, notas olfativas y apuntes. Corre en un Worker de Cloudflare con D1 y R2.

## Búsqueda

La búsqueda funciona **solo con un catálogo abierto** dentro del propio Worker (`worker/buscador.js`, `worker/catalogo.js`):

- Scento (CC BY 4.0), Open Beauty Facts (ODbL 1.0) y Wikidata (CC0).
- Lista propia (`datos/lista_propia.json` y `.csv`): nombres de producto comprobados en las webs oficiales de cada marca, con la URL consultada y la fecha.

No se consulta ningún otro servicio (ni Parfumo ni Fragrantica). La atribución está en `/privacidad#fuentes` y en cada ficha.

Para regenerar el índice tras editar la lista propia: `python3 datos/construir_lista_propia.py` (crea `static/catalogo/indice.tsv`).

Rutas: `/api/search?q=…`, `/api/barcode?code=…`, `/api/perfume?url=catalogo:<id>`.

## Foto

El navegador lee el código de barras (BarcodeDetector o `zxing-wasm`, en `static/vendor/zxing/`) y la etiqueta (Tesseract local, en `static/vendor/tesseract/`) con varias pasadas. Con ello se hacen hasta 4 búsquedas y se muestra una lista para elegir.

## Local

```bash
npm install
./dev.sh   # compila, aplica la migración D1 local y arranca wrangler dev en el puerto 8788
```

Pruebas de búsqueda: `python3 pruebas/evaluar.py <url> pruebas/nombres20.txt pruebas/ruido_ocr.txt pruebas/nombres_extra.txt` y `cd pruebas && node foto_eval.mjs <url>`.
