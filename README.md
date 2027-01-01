# Los Primos Jersey

Rama local `dev/coverflow`. La rama local `main` contiene exclusivamente el HTML adjunto original. Este repositorio se creó sin el historial remoto.

## Uso

Con Node 22 o posterior, ejecutar `npm run build`. Se validan los módulos y las rutas locales y se copia el sitio a `dist/`. No hay dependencias npm de producción. Para revisar el resultado, ejecutar `python3 -m http.server 8080 --directory dist` y visitar http://localhost:8080. Los módulos requieren HTTP. El catálogo, las imágenes de producto, Firebase, algunos tipos de letra y los iconos usan internet.

## Estructura

- `data/` define variantes, categorías y precios predeterminados.
- `domain/` resuelve productos antiguos, filtros y precios. `utils/` normaliza textos.
- `services/firebase.js` inicializa los servicios con los datos públicos de la aplicación original.
- `components/` contiene las galerías, carrito, enlaces, paginación y controles de administración. `app.js` coordina el estado y conserva los formularios, las fichas y operaciones de administración originales.
- `styles/store.css` conserva los estilos de compatibilidad. `styles/match.css` define la nueva presentación.
- `index.html` conserva la configuración comercial lpjStoreConfig. El archivo original no especificaba tablas de medidas, métodos de pago, plazo ni URL pública.

## Integración

En una rama derivada del repositorio real, comparar el HTML de partida y trasladar los archivos revisando cualquier coincidencia con archivos existentes, en especial package.json. Conservar los ajustes y variables de Vercel. Para un proyecto estático independiente se puede usar npm run build con salida dist. No se incluye vercel.json. Verificar en una vista previa antes de fusionar.

La tienda apunta al Firebase del HTML original. Las operaciones administrativas pueden modificar datos reales. Las pruebas no requieren credenciales y no escriben en Firebase. Revisar permisos de Firestore y Storage en la consola del proyecto antes de publicar.
