# Cliente OAuth de Google para Mis Colonias

Estos pasos los hace Julio en [Google Cloud Console](https://console.cloud.google.com/). No están ejecutados. No reutilices el cliente de Mis Cafelitos: esa app usa otra URI de retorno (`/auth/google/callback` en `miscafelitos.com`).

Cómo se hizo en Mis Cafelitos (referencia, no tocarlo): proyecto de Google Cloud `mis-cafelitos`; cliente de tipo **aplicación web**, público externo, en producción; permisos solo `openid`, `email` y `profile`; flujo OpenID Connect con PKCE (no Firebase). La política de privacidad y la URI de retorno se actualizan cuando cambia el dominio.

## URL de Mis Colonias

Hasta que se publique el Worker, esta dirección aún no abre la app. Una vez desplegada será:

- Aplicación: `https://mis-colonias.juliocafu.workers.dev`
- Retorno: `https://mis-colonias.juliocafu.workers.dev/api/auth/callback`
- Privacidad: `https://mis-colonias.juliocafu.workers.dev/privacidad`

## Pasos

1. Entra en Google Cloud Console con la cuenta que usas para Mis Cafelitos, o con `juliocafu@gmail.com`.
2. Crea un proyecto nuevo, por ejemplo `mis-colonias`, o usa un proyecto tuyo distinto del cliente de Cafelitos. Si prefieres el mismo proyecto, crea **un cliente OAuth nuevo** (no edites el de Cafelitos).
3. *APIs y servicios → Pantalla de consentimiento de OAuth* (o *Google Auth Platform → Branding*):
   - Tipo de usuario: **Externo**.
   - Nombre de la app: Mis Colonias.
   - Correo de asistencia: el tuyo (`juliocafu@gmail.com`).
   - Página principal: `https://mis-colonias.juliocafu.workers.dev/`
   - Política de privacidad: `https://mis-colonias.juliocafu.workers.dev/privacidad`
   - Alcances: solo `openid`, `email` y `profile`.
4. **Estado «Pruebas»**, no «En producción». Con una dirección `workers.dev` Google no suele dejar verificar el dominio (el dominio es de Cloudflare). En pruebas añade como usuarios de prueba tu Gmail y las cuentas que deban entrar. La app funcionará para esas cuentas. Para abrirla al público más adelante haría falta un dominio propio (como en Cafelitos).
5. *APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth*: tipo **Aplicación web**, nombre «Mis Colonias».
   - Orígenes autorizados de JavaScript: `https://mis-colonias.juliocafu.workers.dev`
   - URI de redirección autorizados: `https://mis-colonias.juliocafu.workers.dev/api/auth/callback`
   - Si también quieres probar Google en el ordenador: añade `http://localhost:8788` como origen y `http://localhost:8788/api/auth/callback` como retorno (solo en este cliente de pruebas).
6. Guarda. Copia el **ID de cliente** y el **secreto de cliente**. El secreto no se guarda en el repositorio.
7. Cuando apruebes el despliegue, esos valores se colocan en el Worker: `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` como secretos (`wrangler secret put`), y `AUTH_ORIGIN=https://mis-colonias.juliocafu.workers.dev`. `LOCAL_LOGIN` debe seguir en `false` en producción.
8. Tras publicar, prueba «Entrar con Google», guardar una ficha, ver una foto, salir y abrir `/privacidad`. Si aparece `redirect_uri_mismatch`, revisa que la URI del paso 5 coincida carácter a carácter, con `https` y sin barra final de más.

Nada de esto se ha creado en Google Cloud desde aquí.
