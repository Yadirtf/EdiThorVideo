# Guía: conectar EdiThor Video con Google Drive

Con esta configuración aparece el menú **Google Drive** en la barra superior del editor, con el que puedes:

- **Importar medios desde Drive**: elegir videos, audios o imágenes de tu Drive y añadirlos al proyecto.
- **Guardar en Drive**: subir el proyecto a la carpeta `EdiThor Video` de tu Drive. A partir de ahí **cada cambio se sincroniza solo** (unos segundos después de editar).
- **Abrir proyecto de Drive**: continuar la edición en otro equipo o navegador.

Todo funciona desde el navegador, sin servidor. La app sólo pide el permiso `drive.file`: **sólo puede ver los archivos que tú eliges en el selector o los que ella misma crea**, nunca el resto de tu Drive.

Tiempo estimado: 15–20 minutos. Sólo se hace una vez.

---

## 1. Crear un proyecto en Google Cloud

1. Entra en [console.cloud.google.com](https://console.cloud.google.com) con tu cuenta de Google.
2. Arriba a la izquierda, abre el selector de proyectos → **Proyecto nuevo**.
3. Nombre: `EdiThor Video` → **Crear**. Espera unos segundos y asegúrate de que queda seleccionado arriba.

## 2. Habilitar las APIs

1. Menú ☰ → **APIs y servicios** → **Biblioteca**.
2. Busca **Google Drive API** → **Habilitar**.
3. Vuelve a la Biblioteca, busca **Google Picker API** → **Habilitar**.

## 3. Configurar la pantalla de consentimiento (Google Auth Platform)

1. Menú ☰ → **APIs y servicios** → **Pantalla de consentimiento de OAuth** (o **Google Auth Platform**). Pulsa **Comenzar** si es la primera vez.
2. **Información de la app**: nombre `EdiThor Video` y tu correo como correo de asistencia.
3. **Público / Audience**: elige **Externo**.
4. **Información de contacto**: tu correo. Acepta las condiciones y pulsa **Crear**.
5. Ve a la sección **Público** (Audience) → **Usuarios de prueba** → **Add users** → escribe **tu correo de Gmail** (el de la cuenta donde están tus videos) → **Guardar**.
   > La app queda en "modo de prueba": sólo pueden usarla los correos que pongas aquí. Para uso personal es suficiente y no requiere verificación de Google.
6. (Opcional) En **Acceso a datos** (Data access) → **Agregar o quitar permisos** → marca `.../auth/drive.file` → **Actualizar** → **Guardar**.

## 4. Crear el ID de cliente OAuth

1. En Google Auth Platform → **Clientes** → **Crear cliente** (o APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth).
2. Tipo de aplicación: **Aplicación web**. Nombre: `EdiThor web`.
3. **Orígenes de JavaScript autorizados** → agrega:
   - `https://TU-APP.vercel.app` (la dirección de producción de tu proyecto en Vercel, sin `/` al final)
   - `http://localhost:5173` (para desarrollo local)
4. **URIs de redireccionamiento**: déjalo vacío.
5. **Crear** y copia el **ID de cliente** (termina en `.apps.googleusercontent.com`).

> Si usas un dominio propio en Vercel, agrégalo también como origen. Las URLs de *preview* de Vercel cambian en cada despliegue, así que el login sólo funcionará en los orígenes que agregues.

## 5. Crear la clave de API (para el selector de archivos)

1. **APIs y servicios** → **Credenciales** → **Crear credenciales** → **Clave de API**. Copia la clave.
2. Pulsa **Editar clave de API** para restringirla:
   - **Restricciones de aplicaciones** → **Sitios web** → agrega:
     - `https://TU-APP.vercel.app/*`
     - `http://localhost:5173/*`
     - `https://docs.google.com/*` ← **imprescindible**: el selector de Drive se muestra desde ese dominio.
   - **Restricciones de API** → **Restringir clave** → marca **Google Picker API**.
3. **Guardar**.

## 6. Copiar el número de proyecto

Menú ☰ → **IAM y administración** → **Configuración** → copia el **Número de proyecto** (sólo dígitos, no el "ID del proyecto").

## 7. Cargar las variables en Vercel

1. En [vercel.com](https://vercel.com) abre tu proyecto → **Settings** → **Environment Variables**.
2. Agrega estas tres variables (marca al menos **Production**):

   | Nombre | Valor |
   | --- | --- |
   | `VITE_GOOGLE_CLIENT_ID` | El ID de cliente del paso 4 |
   | `VITE_GOOGLE_API_KEY` | La clave de API del paso 5 |
   | `VITE_GOOGLE_APP_ID` | El número de proyecto del paso 6 |

3. Ve a **Deployments** → en el último despliegue pulsa **⋯** → **Redeploy**. Las variables se aplican al construir, así que hace falta un nuevo despliegue.

> Estos valores no son secretos (viajan al navegador de cualquier visitante); la seguridad la dan las restricciones de origen de los pasos 4 y 5.

## 8. (Opcional) Desarrollo local

Copia `.env.example` a `.env.local`, rellena las tres variables y ejecuta `npm run dev`. `.env.local` no se sube al repositorio.

---

## Cómo usarlo

1. Abre la app y despliega el menú **Google Drive** → **Importar medios desde Drive**. La primera vez Google te pide elegir la cuenta y dar permiso.
   > Si ves "Google no ha verificado esta app", pulsa **Continuar**: es tu propia app en modo de prueba.
2. Edita normalmente. Los cambios se guardan **siempre** en el navegador (indicador "Guardado" a la derecha).
3. Menú **Google Drive** → **Guardar en Drive**. Los medios que importaste desde Drive no se vuelven a subir; los que importaste desde el equipo se suben una sola vez. Desde ese momento, cada cambio actualiza el proyecto en Drive.
4. En otro equipo: abre la app → **Google Drive** → **Abrir proyecto de Drive** → elige el archivo `Proyecto EdiThor ….edithor.json` dentro de la carpeta `EdiThor Video`.

**Sobre la sesión de Google**: por seguridad, el permiso dura 1 hora. Cuando caduca, el menú muestra **Drive: reconectar**; tus cambios siguen guardándose en el navegador y al pulsar **Reconectar con Google** se suben a Drive.

## Problemas frecuentes

| Mensaje | Solución |
| --- | --- |
| No aparece el menú Google Drive | Falta alguna de las tres variables en Vercel o no se volvió a desplegar (paso 7). |
| `Error 400: origin_mismatch` | La dirección desde la que abres la app no está en los orígenes autorizados (paso 4). |
| `Error 403: access_denied` | Tu correo no está en **Usuarios de prueba** (paso 3.5). |
| `The API developer key is invalid` | Falta `https://docs.google.com/*` en las restricciones de la clave o no está habilitada la Google Picker API (pasos 2 y 5). |
| La ventana de Google no se abre | El navegador bloqueó la ventana emergente: permite ventanas emergentes para tu dominio de Vercel. |

## Límites

- Los videos de Drive se descargan al navegador para editarlos (la edición es local y fluida); con videos de varios GB la primera descarga tarda según tu conexión. Después quedan guardados en el navegador y puedes editar sin internet.
- La exportación final (MP4) se descarga a tu equipo; súbela a Drive si la quieres allí.
