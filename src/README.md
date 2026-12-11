# BRODYS Personalizados · Cotizador DTF

Aplicación Next.js (App Router) para cotizar camisas estampadas. El catálogo, los precios y los datos del negocio se comparten mediante Supabase.

El precio unitario cotizado se redondea hacia arriba al siguiente múltiplo de $100 antes de calcular el total por cantidad.

## Probar en local

1. Instala Node.js 20 o superior.
2. Desde la carpeta del proyecto instala dependencias: `npm install`.
3. En Supabase, crea un proyecto y ejecuta el contenido de [`supabase/schema.sql`](./supabase/schema.sql) desde **SQL Editor**.
4. Copia `.env.example` a `.env.local` y completa:

   ```env
   ADMIN_PASSWORD=una-frase-privada-de-al-menos-12-caracteres
   ADMIN_SESSION_SECRET=pega-aqui-un-secreto-aleatorio-de-al-menos-32-caracteres
   SUPABASE_URL=https://tu-proyecto.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=tu-clave-secreta-de-servidor
   ```

   Obtén la URL y la clave de servidor desde la configuración de API de Supabase. Genera la clave de sesión con `openssl rand -hex 32`. No uses prefijos `NEXT_PUBLIC_` para secretos ni subas `.env.local` al repositorio.
5. Inicia el servidor: `npm run dev`.
6. Abre [http://localhost:3000](http://localhost:3000).

El panel de administración está en la pestaña **Administración**. Cuando el proyecto Supabase aún no tiene configuración compartida, el panel permite importar una vez los valores antiguos guardados en este navegador. Después, usa **Guardar cambios para todos** para publicar cambios del catálogo, precios y negocio.

## Desplegar en Vercel

1. Sube este proyecto a un repositorio Git.
2. En Vercel, importa el repositorio y conserva la configuración detectada de Next.js.
3. En **Settings → Environment Variables**, agrega como **Secret** y para **Production**: `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`. La contraseña requiere al menos 8 caracteres (se recomiendan 12 o más); las claves de sesión y Supabase deben ser privadas.
4. Ejecuta el SQL de [`supabase/schema.sql`](./supabase/schema.sql) en tu proyecto Supabase si aún no lo hiciste.
5. Despliega de nuevo para aplicar las variables.

La contraseña y la clave `SUPABASE_SERVICE_ROLE_KEY` solo se usan en el servidor; nunca las expongas al cliente ni las nombres con prefijo `NEXT_PUBLIC_`. El panel usa una cookie `HttpOnly` con vencimiento. Los visitantes cargan la configuración compartida al abrir el cotizador; si ya tenían la página abierta durante un cambio, deben actualizarla. El webhook opcional de Apps Script se invoca desde el navegador del cliente al solicitar la cotización.
