# Proyecto V: Restaurante Mi Propiedad Privada

## Requisitos

- Node.js 22 LTS
- PHP y Composer
- MySQL

## Desarrollo

Instala las dependencias del frontend y levanta Vite desde la raíz:

```bash
npm ci
npm run dev -- --host 0.0.0.0
```

La pantalla de inicio de sesión está en `http://localhost:3000/login`.

Para configurar y ejecutar Laravel, consulta [backend/README.md](backend/README.md) y [MANTENIMIENTO.md](MANTENIMIENTO.md). Configura las variables locales en archivos `.env`; no los publiques.

## Producción

```bash
npm run build
npm run preview
```

Para medir el rendimiento con Lighthouse, audita la versión de producción en `http://localhost:4173/carta`; el servidor de desarrollo de `npm run dev` suele mostrar una puntuación menor.
