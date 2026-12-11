# BRODYS Personalizados · Cotizador DTF

Aplicación Next.js (App Router) para cotizar camisas estampadas. Los datos del catálogo, el negocio y los parámetros se guardan en `localStorage` del navegador.

## Probar en local

1. Instala Node.js 20 o superior.
2. Desde la carpeta del proyecto instala dependencias: `npm install`.
3. Crea `src/.env.local` con una contraseña privada para el administrador y una clave de sesión:

   ```env
   ADMIN_PASSWORD=una-frase-privada-de-al-menos-12-caracteres
   ADMIN_SESSION_SECRET=pega-aqui-un-secreto-aleatorio-de-al-menos-32-caracteres
   ```

   Puedes generar la clave de sesión con `openssl rand -base64 32`. No subas `.env.local` al repositorio.
4. Inicia el servidor: `npm run dev`.
5. Abre [http://localhost:3000](http://localhost:3000).

El panel de administración está en la pestaña **Administración** y requiere la contraseña configurada en `ADMIN_PASSWORD`.

## Desplegar en Vercel

1. Sube este proyecto a un repositorio Git.
2. En Vercel, importa el repositorio y conserva la configuración detectada de Next.js.
3. En **Settings → Environment Variables**, agrega `ADMIN_PASSWORD` y `ADMIN_SESSION_SECRET` con valores privados; la contraseña requiere al menos 8 caracteres (se recomiendan 12 o más) y la clave aleatoria al menos 32.
4. Pulsa **Deploy** para aplicar las variables.

La contraseña esperada se conserva solo en el servidor y no se incluye en el JavaScript del navegador; al iniciar sesión, se transmite por HTTPS al endpoint de autenticación. El panel usa una cookie de sesión `HttpOnly` con vencimiento. La configuración de precios y catálogo aún se guarda en `localStorage` del navegador, por lo que no se sincroniza entre dispositivos. El webhook opcional de Apps Script se invoca desde el navegador del cliente al solicitar la cotización.
