# Cliente OAuth de Google para Mis Colonias

Estos pasos los hace Julio en [Google Cloud Console](https://console.cloud.google.com/), o alguien con su sesión de Google. No están ejecutados. **No edites el cliente OAuth de Mis Cafelitos** ni sus URI de retorno (`https://miscafelitos.com/auth/google/callback`).

Cómo se hizo en Mis Cafelitos (solo referencia): proyecto de Google Cloud `mis-cafelitos`; cliente de tipo **aplicación web**, público externo, en producción; permisos solo `openid`, `email` y `profile`; flujo OpenID Connect con PKCE (no Firebase). El dominio `miscafelitos.com` ya está verificado en Google Search Console para esa app.

## Recomendación

Crea un **proyecto de Google Cloud nuevo**, por ejemplo `mis-colonias`, con la misma cuenta de Google.

La pantalla de consentimiento (nombre de la app, logotipo, página principal y política de privacidad) es **del proyecto**, no de cada cliente. Si metiéramos Colonias en el proyecto `mis-cafelitos`, al entrar con Google el usuario vería la marca de Mis Cafelitos, y cambiar esa pantalla cambiaría también la de Cafelitos. Un proyecto nuevo deja la marca de Colonias aparte y no obliga a tocar Cafelitos.

El dominio `miscafelitos.com` ya está verificado en Search Console con esa cuenta. En el proyecto nuevo se añade `miscafelitos.com` como dominio autorizado; si Google lo reconoce por esa verificación, no hay que repetirla. Si pidiera verificarlo otra vez, se hace con el registro TXT que ya existe en Cloudflare, sin tocar el apex ni `www`.

## URL de Mis Colonias

Hasta que se publique el Worker, esta dirección aún no abre la app. Una vez desplegada será:

- Aplicación (página principal): `https://colonias.miscafelitos.com`
- Retorno: `https://colonias.miscafelitos.com/api/auth/callback`
- Privacidad: `https://colonias.miscafelitos.com/privacidad`

El subdominio `colonias` está libre en la zona de `miscafelitos.com`. Hoy solo existen los CNAME del apex y de `www`, que apuntan a Pages de Cafelitos y no se tocan. Al hacer `wrangler deploy`, la ruta de dominio personalizado creará el registro DNS de `colonias.miscafelitos.com`. No hay que crearlo a mano.

`workers.dev` (`https://mis-colonias.juliocafu.workers.dev`) queda solo como dirección de reserva. La sesión de Google usa `AUTH_ORIGIN`, que apunta a `https://colonias.miscafelitos.com`. No registres `workers.dev` en el cliente OAuth.

## ¿Se puede pasar a «En producción»?

Sí, cuando la web esté publicada en `https://colonias.miscafelitos.com/privacidad`. Al ser un subdominio de un dominio ya verificado, la pantalla de consentimiento puede quedar **en producción**, abierta a cualquiera, no solo a usuarios de prueba.

Google pedirá:

- Nombre de la app: Mis Colonias.
- Correo de asistencia: el tuyo.
- Página principal: `https://colonias.miscafelitos.com/`
- Política de privacidad: `https://colonias.miscafelitos.com/privacidad`
- Dominio autorizado: `miscafelitos.com`
- Alcances solo `openid`, `email` y `profile`. Son los de acceso básico y **normalmente no exigen una verificación extra** de la app.
- **El logotipo es opcional.** Si lo subes, Google a veces pide una verificación de marca. Si no lo necesitas, déjalo en blanco.

Mientras se prueba, puedes dejar el estado en «Pruebas» y añadir tu Gmail como usuario de prueba. Pásalo a producción cuando la página de privacidad ya responda en esa dirección.

## Pasos

1. Entra en [Google Cloud Console](https://console.cloud.google.com/) con `juliocafu@gmail.com` (la misma cuenta de Mis Cafelitos).
2. Crea un proyecto nuevo, por ejemplo `mis-colonias`. No abras el proyecto de Cafelitos para cambiar su cliente.
3. *Google Auth Platform → Branding* (pantalla de consentimiento):
   - Tipo de usuario: **Externo**.
   - Nombre de la app: Mis Colonias.
   - Correo de asistencia: `juliocafu@gmail.com`.
   - Página principal: `https://colonias.miscafelitos.com/`
   - Política de privacidad: `https://colonias.miscafelitos.com/privacidad`
   - Dominio autorizado: `miscafelitos.com`
   - Sin logotipo, salvo que quieras pasar por la verificación de marca.
4. En *Alcances / Data Access*: solo `openid`, `email` y `profile`.
5. *Credenciales → Crear credenciales → ID de cliente de OAuth*: tipo **Aplicación web**, nombre «Mis Colonias».
   - Orígenes autorizados de JavaScript: `https://colonias.miscafelitos.com`
   - URI de redirección autorizados: `https://colonias.miscafelitos.com/api/auth/callback`
   - Si también quieres probar Google en el ordenador: añade `http://localhost:8788` como origen y `http://localhost:8788/api/auth/callback` como retorno.
6. Guarda. Copia el **ID de cliente** y el **secreto de cliente**. El secreto no se guarda en el repositorio.
7. Estado de la audiencia: «Pruebas» hasta las primeras comprobaciones; «En producción» cuando la privacidad ya esté publicada en la URL de arriba.
8. Cuando apruebes el despliegue, esos valores se colocan en el Worker: `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` como secretos (`wrangler secret put`). `AUTH_ORIGIN` ya está en `wrangler.jsonc` como `https://colonias.miscafelitos.com`. `LOCAL_LOGIN` debe seguir en `false` en producción.
9. Tras publicar, prueba «Entrar con Google», guardar una ficha, ver una foto, salir y abrir `https://colonias.miscafelitos.com/privacidad`. Si aparece `redirect_uri_mismatch`, revisa que la URI del paso 5 coincida carácter a carácter, con `https` y sin barra final de más.

Nada de esto se ha creado en Google Cloud desde aquí. El Worker no se ha desplegado y no se ha añadido el DNS a mano.
