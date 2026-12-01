# Mantenimiento del frontend

## Optimizaciones implementadas

- `src/components/DishCard.jsx` usa `React.memo` para evitar volver a pintar tarjetas de platos cuando sus props no han cambiado. El fallo de carga de imagen conserva el comportamiento anterior.
- `src/pages/Carta.jsx` memoriza las listas de bebidas y platos con `useMemo`; la función que construye las tarjetas se estabiliza con `useCallback`.
- `src/pages/admin/AdminMenu.jsx` usa `useMemo` para el resultado de búsqueda/categoría y `useCallback` para la carga y acciones del catálogo. `AdminMenuRow` está envuelto en `React.memo`; las filas sin cambios conservan sus objetos y handlers.
- `src/pages/admin/AdminPOS.jsx` obtiene las mesas, comandas, platos y personal desde Laravel. Abrir una comanda, agregar productos y cobrar actualiza la base de datos y libera la mesa al confirmar el pago.
- `src/lib/api.js` centraliza las peticiones JSON al backend y muestra los mensajes de error del servidor.

Estas optimizaciones evitan trabajo repetido, pero siguen dependiendo de la identidad estable de props; al añadir datos o handlers a un componente memoizado, revisar también sus dependencias.

## Pruebas automatizadas

Jest ejecuta los tests de React Testing Library en `jsdom`. Babel transforma JSX y `jest.config.cjs` configura mocks de estilos/recursos y el subpath de React Router 7 para el resolver de Jest 27.

```powershell
npm test
npm test -- --ci
npm run test:watch
```

`npm run test:vitest` se conserva como alternativa mientras el equipo migra sus flujos anteriores; el comando principal `npm test` usa Jest.

Los tests cubren tarjetas de platos, búsqueda y disponibilidad del catálogo con la API simulada, el flujo de comandas, dashboard y recuperación del `ErrorBoundary`. Laravel prueba persistencia de POS, inventario, reclamaciones y clientes de reservas.

## Datos del catálogo

- La página pública `src/pages/Carta.jsx` obtiene bebidas y platos desde `GET /api/platos` y solo muestra registros activos y disponibles.
- En `src/pages/admin/AdminMenu.jsx`, la acción `Ocultar/Mostrar` actualiza el campo `activo` sin borrar el producto; los productos ocultos permanecen en la base de datos y pueden volver a mostrarse.
- `backend/database/seeders/CatalogoSeeder.php` carga las 6 bebidas y 6 platos del catálogo de ejemplo existente, con sus imágenes locales. Usa `firstOrCreate`, por lo que puede ejecutarse de nuevo sin duplicar registros ni sobrescribir productos existentes.
- Después de crear las tablas, ejecutar desde `backend/`:

```powershell
php artisan db:seed --class=CatalogoSeeder
```

El seeder también está incluido en `DatabaseSeeder`, así que `php artisan db:seed` lo ejecuta junto con los demás datos iniciales.

## Persistencia operativa

- La migración `backend/database/migrations/2026_11_30_200000_create_operations_tables.php` añade tablas para comandas y sus productos, inventario y movimientos, personal, cierres de caja y reclamaciones. No elimina ni altera las tablas operativas existentes.
- `backend/database/seeders/OperacionesSeeder.php` añade mesas de configuración inicial, personal e inventario de demostración con `firstOrCreate`; no crea ventas, cierres ni reclamaciones ficticias.
- Las reservas y cierres del local siguen usando sus API existentes. Al registrar una reserva con DNI, el backend crea o actualiza su cliente y enlaza la reserva.
- El POS consulta el catálogo activo/disponible; solo persiste ventas al cobrar una comanda. El reporte, dashboard y caja se calculan desde las comandas pagadas.
- El inventario se actualiza mediante entradas/salidas manuales. No se descuenta automáticamente al vender porque aún no hay recetas que relacionen platos con insumos.
- El libro de reclamaciones se guarda en la base de datos, permite actualizar estado y archivar sin borrar el registro.
- Los comprobantes generados son identificadores internos del prototipo; no se envían a SUNAT. La autenticación administrativa y gestión de usuarios siguen fuera de esta integración.
- Las rutas operativas nuevas no exigen autenticación Laravel/Sanctum. Mantén el sistema en entorno local de demostración; antes de exponerlo por red, protege las rutas administrativas y especialmente los datos personales de reclamaciones.

Para desplegar las tablas y cargar los datos operativos iniciales desde `backend/`:

```powershell
php artisan migrate
php artisan db:seed --class=OperacionesSeeder
php artisan db:seed --class=CatalogoSeeder
```

La migración se añade a la base existente; evita ejecutar `migrate:fresh` o `db:wipe`, ya que esos comandos borrarían datos.

## Manejo de errores y métricas

- `src/components/ErrorBoundary.jsx` envuelve la aplicación desde `src/index.jsx`; ante un error de renderizado presenta un mensaje de recuperación y permite recargar la página.
- `src/pages/Reservas.jsx` usa SweetAlert2 para mostrar errores de disponibilidad, validación y comunicación con el servidor en un diálogo visible, sin duplicar el aviso con un recuadro rojo bajo el formulario. Fondo y contraste respetan el modo claro/oscuro del sistema.
- `src/monitoring.js` registra `window.error` y `unhandledrejection` en consola. En desarrollo informa además CLS, FID y LCP mediante `web-vitals`.
- El registro es local al navegador y no envía datos a un servicio remoto. Para producción, revisar la consola del navegador y conectar un recolector aprobado por el equipo si se requiere telemetría centralizada. No registrar datos personales ni credenciales.

## CI/CD

`.github/workflows/ci.yml` se ejecuta en cada `push` y `pull_request`: prepara Node 22, instala dependencias reproducibles con `npm ci`, corre Jest en modo CI y construye con Vite. El workflow valida cambios; no publica ni despliega automáticamente.

## Flujo de ramas

1. Crear una rama corta desde `main`: `feature/<tema>` o `fix/<tema>`.
2. Implementar cambios acotados y añadir pruebas de regresión cuando corresponda.
3. Antes de abrir el PR, ejecutar `npm test -- --ci` y `npm run build`.
4. Abrir un pull request hacia `main`, revisar el resultado de CI y solicitar revisión.
5. Integrar solo con verificaciones verdes. Para un fallo, reproducirlo localmente, corregirlo y volver a ejecutar tests y build.

## Mantenimiento preventivo y correctivo

- **Preventivo:** mantener `package-lock.json` junto a `package.json`; actualizar dependencias en PRs controlados; revisar fallos de CI, consola, métricas web-vitals y compatibilidad de navegadores; ampliar pruebas cuando cambien flujos de menú, reservas o POS.
- **Correctivo:** reproducir el problema, revisar los errores y el contexto capturados, crear una prueba que demuestre la regresión, realizar el cambio mínimo y confirmar `npm test -- --ci` y `npm run build`.
- **Revisión periódica:** inspeccionar dependencias y vulnerabilidades con `npm audit` y evaluar las actualizaciones de forma individual. No aplicar actualizaciones mayores automáticas sin validar compatibilidad.
