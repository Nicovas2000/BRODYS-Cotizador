# Cotizador de camisas estampadas en DTF

Aplicación Next.js (App Router) para cotizar camisas estampadas. Los datos del catálogo, el negocio y los parámetros se guardan en `localStorage` del navegador.

## Probar en local

1. Instala Node.js 20 o superior.
2. Desde la carpeta del proyecto instala dependencias: `npm install`.
3. Inicia el servidor: `npm run dev`.
4. Abre [http://localhost:3000](http://localhost:3000).

El panel de administración está en la pestaña **Administración**. PIN inicial: `admin123`.

## Desplegar en Vercel

1. Sube este proyecto a un repositorio Git.
2. En Vercel, importa el repositorio y conserva la configuración detectada de Next.js.
3. Pulsa **Deploy**. No requiere variables de entorno para funcionar.

El PIN es una protección visual sencilla en el navegador, no un mecanismo seguro de autenticación para datos privados. La configuración se guarda por navegador, por lo que no se sincroniza entre dispositivos. El webhook opcional de Apps Script se invoca desde el navegador del cliente al solicitar la cotización.
