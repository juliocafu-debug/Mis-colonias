# Mis Colonias · Búsqueda abierta (8 de diciembre)

Esta sección sustituye a lo que dicen más abajo sobre Parfumo, Fragrantica, Flask y Vercel.

- La búsqueda usa **solo** el catálogo abierto (Scento CC BY 4.0, Open Beauty Facts ODbL, Wikidata CC0) y la lista propia. Se ha borrado el proxy a Flask/Vercel (`SEARCH_ORIGIN`, `server.py`, `api/`, `vercel.json`, `render.yaml`, etc.).
- Búsqueda aproximada (erratas, palabras sueltas, sinónimos), por código de barras y con la foto en varias pasadas.
- La lista propia se compone con `datos/construir_lista_propia.py`. Cada entrada lleva la URL oficial y la fecha.
- Atribución visible en `/privacidad#fuentes` y en las fichas.
- Se mantienen las cabeceras de seguridad (CSP con `wasm-unsafe-eval` para zxing y recursos de este mismo origen), Tesseract local y la caché del SW por versión (se añade `/foto.js` a los archivos del SW).
- Las fichas guardadas antes con notas de Parfumo/Fragrantica siguen mostrando esas notas (son datos del propio usuario); no se vuelve a pedir nada a esos servicios.
- Pasos de publicación: ver `INFORME_BUSQUEDA.md` (sección 4). Ya no hay `SEARCH_ORIGIN` ni servidor Flask.

---

# Mis Colonias · Cambios del 7 de diciembre

## Qué cambia

- La colección se puede usar sin cuenta. Se conservan las fichas anteriores de IndexedDB (`colonias`, almacén `c`, clave `id`). Puedes buscar una colonia o crear una ficha manual, incluso sin conexión.
- Las fichas admiten foto del frasco, notas olfativas, familia, temporada, ocasión, estrellas, nota personal, estado, favorito, apuntes sobre imitaciones y enlaces a otras fichas. Se conservan los parecidos de Parfumo y las fuentes de la búsqueda. El borrado pide confirmación.
- La colección tiene una rejilla adaptable, búsqueda, filtros y orden. «¿Qué me pongo hoy?» elige entre las que tienes según la estación y la ocasión. Usa las estaciones de España y funciona sin datos meteorológicos ni ubicación.
- El modo automático sigue el tema del sistema. El botón de la cabecera alterna entre automático, claro y oscuro.
- La PWA incluye iconos de 180, 192 y 512 px generados desde `icon.svg`, acceso desde la pantalla de inicio y funcionamiento sin conexión para la interfaz y la colección guardada. La búsqueda, la consulta de imágenes externas y el OCR inicial necesitan conexión. Tesseract se carga al elegir una foto. El JSON sigue sirviendo de copia de seguridad.
- Al entrar en una cuenta, la primera incorporación de fichas del dispositivo se fusiona por `id`. Si coinciden, prevalece la versión o el borrado en la nube y se muestra el recuento. Durante el uso normal, si dos dispositivos editan la misma ficha, se conserva la versión de la nube y la edición en conflicto queda como copia. Los cambios sin conexión quedan pendientes y se envían al recuperar la conexión o pulsar «Sincronizar ahora».
- D1 guarda las fichas y las sesiones opacas con un hash SHA-256 del identificador de sesión. R2 guarda las fotos propias en un cubo privado. Cada cuenta tiene su propia caché de IndexedDB. Al salir, reaparece la colección que usabas sin cuenta. Para llevarte la colección de la cuenta en un archivo, expórtala antes de salir.
- La colección es privada por defecto. El enlace revocable `/s/:token` muestra los datos de perfumería y las fotos en solo lectura. Las notas personales, valoraciones, estados, favoritos y parecidos añadidos por el usuario quedan privados. Revocar un enlace corta el acceso a la página y a las fotos que servía ese enlace.

## Librerías y licencias

| Librería o API | Licencia | Uso |
| --- | --- | --- |
| Tailwind CSS y su CLI | MIT | Compilan las utilidades de la interfaz en `static/theme.css`. |
| daisyUI | MIT | Componentes de formulario y tema propio `colonias`, con variante `colonias-dark`. |
| Lucide | ISC, con partes de Feather bajo MIT | Iconos SVG incorporados para el selector de tema y las estrellas. Los avisos de licencia están en `LICENSE-lucide.txt`. |
| Web Animations API | API nativa del navegador | Entrada breve de tarjetas y respuesta al pulsar botones. Se desactiva con `prefers-reduced-motion`. |
| Tesseract.js | Apache 2.0 | OCR existente, cargado desde jsDelivr al usar una imagen. |

Los degradados y las sombras están definidos en CSS. La compilación de estilos usa Tailwind CLI. Flask y el Worker sirven el mismo directorio `static/`. [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) · [Tema de daisyUI](https://daisyui.com/docs/themes/) · [Lucide](https://github.com/lucide-icons/lucide) · [Tesseract.js](https://github.com/naptha/tesseract.js/blob/master/LICENSE.md)

## Cómo probarlo

Desde la raíz, con Python 3 y Node.js instalados:

```sh
python3 -m pip install -r requirements.txt
npm install
./dev.sh
```

Abre `http://localhost:8788`. El script compila los estilos, aplica la migración en D1 local y arranca Flask en el puerto 8787 y Wrangler en el 8788. Utiliza el ejecutable `wrangler` si está instalado y, en caso contrario, `npx --yes wrangler@4`. Los datos de prueba de D1 y R2 quedan en `.wrangler/`. Para usar solo Flask, ejecuta `npm run build` y `python3 server.py`, y abre `http://localhost:8787`. Las cuentas y los enlaces requieren el Worker.

1. Crea una ficha manual, añade foto y notas, guárdala y vuelve a «Mis colonias». Comprueba la edición, los filtros, el orden, la sugerencia y el borrado con confirmación. Exporta un JSON y prueba a importarlo.
2. Guarda al menos una ficha con foto sin sesión y pulsa «Entrar en local». Comprueba el aviso de incorporación. En un perfil de navegador aparte, entra en local y comprueba que aparecen la ficha y su foto. Edita en ambos perfiles para comprobar la actualización y prueba también con uno sin conexión.
3. Activa un enlace y ábrelo en una ventana privada. Comprueba que se ven las fichas y sus fotos, y que quedan fuera los datos personales. Desactiva el enlace y recarga.
4. Deja que se instale el Service Worker, desconecta la red, recarga y abre la colección. Prueba los temas, la navegación con teclado y una ventana de 390 px.

## Qué se comprobó en este entorno

- Se compiló el CSS con Tailwind CLI y daisyUI (`npm install` y `npm run build`). Flask y Wrangler arrancaron en local (puertos 8787 y 8788). Se aplicó la migración D1 local.
- En el navegador (móvil 390 px y escritorio) se probaron: ficha manual con foto, notas, estrellas, favorito, estado, temporada, ocasión y «Parecidas e imitaciones»; la rejilla; «¿Qué me pongo hoy?» (invierno); el tema oscuro; «Entrar en local» con incorporación de 3 fichas del dispositivo a la cuenta; el enlace de solo lectura (`/s/:token`) con fotos y sin datos personales; export JSON. Las capturas están en `capturas/despues/`.
- `/api/search` y `/api/perfume` responden a través del Worker hacia Flask (Parfumo y Fragrantica). En un primer intento el proxy fallaba por `redirect: 'error'` en el `fetch`; quedó corregido.
- Google real queda pendiente de un cliente OAuth autorizado. El tiempo meteorológico opcional no se incorporó: la sugerencia del día usa la estación del calendario en España.

## Qué necesita aprobar y preparar Julio para publicar

1. **URL y privacidad.** La URL pública elegida es `https://colonias.miscafelitos.com`. En `wrangler.jsonc` hay una ruta de dominio personalizado para ese host; el DNS lo crea Cloudflare al desplegar. La política de privacidad está en la app (`/privacidad`). `workers.dev` queda solo como reserva. La política debe describir la cuenta de Google, los datos de colección y fotos, el alcance de los enlaces y cómo pedir el borrado de la cuenta y sus datos. El sitio actual ofrece borrado por ficha.
2. **Google.** En tu proyecto de Google Cloud, configura la pantalla de consentimiento y la página de privacidad, añade usuarios de prueba mientras esté en pruebas y crea un cliente OAuth de tipo aplicación web. Registra como URI de retorno exacta `https://<dominio>/api/auth/callback`. Si decides probar Google en un entorno local autorizado, registra también `http://localhost:8788/api/auth/callback` en ese cliente de pruebas. El Worker usa OpenID Connect con PKCE S256, `state` y `nonce`, y verifica firma, emisor, audiencia y caducidad. Pide solo `openid email profile` y descarta los tokens de Google tras obtener la identidad. [Documentación de OpenID Connect de Google](https://developers.google.com/identity/openid-connect/openid-connect)
3. **Cloudflare.** Crea un Worker, una base D1 y un cubo R2 privado en tu cuenta. Copia `wrangler.example.jsonc` a `wrangler.jsonc` y usa el identificador real de tu nueva base y el nombre de tu cubo. Configura `AUTH_ORIGIN` con el origen HTTPS exacto, sin barra final. Guarda `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` como secretos del Worker. Usa `.dev.vars.example` solo como plantilla local. Deja `LOCAL_LOGIN` desactivado en producción. La cookie HTTPS de sesión usa prefijo `__Host-`, `HttpOnly`, `Secure` y `SameSite=Lax`.
4. **Buscador.** Puedes conservar la búsqueda en Vercel al principio. Configura `SEARCH_ORIGIN` con el origen HTTPS que sirva el Flask existente y prueba `/api/search` y `/api/perfume` a través del Worker. Mantén la web y la cuenta en el origen del Worker para que coincidan las cookies y el retorno de Google.
5. **Coste aproximado.** Para uso personal, Cloudflare puede quedar en 0 USD al mes dentro de los límites gratuitos. Workers Free incluye hasta 100.000 solicitudes al día. D1 incluye 5 millones de filas leídas al día, 100.000 escritas al día y 5 GB totales. R2 Standard incluye 10 GB-mes y cuotas gratuitas de operaciones. Workers Paid parte de 5 USD al mes. El dominio y el alojamiento del buscador, si aplican, se pagan aparte. [Precios de Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [Precios de D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Precios de R2](https://developers.cloudflare.com/r2/pricing/)
6. **Publicación tras la aprobación.** Primero completa las pruebas en Wrangler local. Compila el CSS con `npm run build`, aplica `migrations/0001.sql` a la base remota nueva y publica el Worker con sus estáticos y secretos. Comprueba el dominio, el login real, la búsqueda y la revocación en una cuenta de prueba antes de abrir el acceso.

Todo el trabajo de este encargo queda en la rama local `mejoras-07dic`, sin commits, push, PR ni despliegue. No se crearon recursos remotos ni clientes OAuth.
