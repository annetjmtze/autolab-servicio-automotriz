# AutoLab · Servicio Automotriz

Sitio web para el taller AutoLab (Uruapan, Michoacán).

- **Citas en línea:** el cliente llena el formulario y lo envía por WhatsApp o correo. Las tarjetas de servicio abren el formulario ya prellenado.
- **AutoBot:** asistente animado que se recarga sobre los recuadros de la página y da ayuda según la sección.
- **Panel del taller con inicio de sesión:** expedientes de vehículos y agenda de citas guardados en el servidor. Solo los ve quien entra con el usuario y la contraseña del taller (pie de página → "Acceso del taller").
- **Resumen del administrador:** total de citas agendadas, citas de hoy y de los próximos 7 días, citas atendidas, expedientes, vehículos en el taller y listos para entregar, vehículos por estado y próximas citas.
- **Administración completa:** editar y eliminar expedientes y citas, estados de cita (Agendada, Confirmada, Atendida, Cancelada, No asistió), búsqueda y filtros, y crear un expediente a partir de una cita.

## Cuentas

Hay dos tipos de cuenta. Ambas entran desde el pie de página → "Iniciar sesión (clientes y taller)".

- **Administrador** (el taller): ve el panel completo, el resumen, todos los expedientes y citas, y crea las cuentas de los clientes.
- **Cliente**: ve "Mi cuenta" con **solo** los vehículos y citas que tienen su mismo teléfono, y puede guardar citas directo en la agenda del taller. No puede ver datos de otros clientes ni entrar al panel.

El cliente también puede crear su cuenta solo: en la ventana de "Iniciar sesión" → "Crear cuenta", o marcando "Crear mi cuenta" en el formulario de cita (la cuenta se crea al enviar la solicitud y la cita queda guardada en ella).

Por seguridad, una cuenta creada por el propio cliente queda **pendiente de verificar**: solo ve las citas que él mismo creó. Se verifica sola cuando el administrador marca su cita como "Confirmada" o "Atendida", o con el botón "Verificar" del panel; a partir de ahí ve los vehículos y citas con su teléfono. Así nadie puede ver datos ajenos registrándose con el teléfono de otra persona. Hay un límite de 5 cuentas nuevas por hora por conexión.

El administrador crea, restablece la contraseña o elimina cuentas de cliente en "Cuentas de clientes" dentro del panel (contraseña de cliente: mínimo 8 caracteres; de administrador: mínimo 10).


## Activar la cuenta del taller (primera vez)

Si todavía no existe el administrador, al arrancar el servidor escribe en los registros
(Railway → servicio → Deploy Logs) un **código de activación** de un solo uso:

```
AutoLab: falta activar la cuenta del taller.
Usuario: autolab
Código de activación: XXXXX-XXXXX
```

En la página, abre **Iniciar sesión**: aparece "Activa tu cuenta". Escribe el código y tu
propia contraseña (mínimo 10 caracteres) y entras directo al panel. Después el código deja
de servir y el inicio de sesión vuelve a ser normal. También puedes seguir usando
`ADMIN_USUARIO` + `ADMIN_PASSWORD` como antes.

El modo de prueba con datos ficticios está desactivado; se puede volver a encender con `DEMO=1`.

## Historial de servicios y etiqueta QR del parasol

En cada expediente el administrador pulsa **Registrar servicio** (fecha, kilometraje, aceite, filtros, trabajos y próximo cambio; el próximo se sugiere a +10,000 km y 6 meses) y **Etiqueta QR**, que genera e imprime dos etiquetas (parasol y chica). Al escanearla se abre `/v/<código>`: la ficha pública del vehículo con kilometraje, trabajos y próximo cambio, con el nombre y teléfono del taller. No muestra el nombre ni el teléfono del cliente, y las placas salen ocultas excepto los últimos 3 caracteres. El código es aleatorio y no se puede adivinar. El cliente con cuenta también ve su historial y el próximo cambio en "Mi cuenta".

El QR se genera con [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT, en `public/vendor/`).

## Cotización, fotos, recibo y negocio

- **Cotización digital:** botón *Cotización* en cada expediente. El taller agrega conceptos (mano de obra o refacción) y precios, y la envía por WhatsApp con un enlace `/c/<código>`. El cliente aprueba o rechaza cada concepto desde ese enlace o desde *Mi cuenta*. El vehículo queda en "Cotización pendiente" hasta que responda.
- **Fotos de evidencia:** hasta 3 por servicio (se reducen en el navegador antes de subirse). Se ven en el panel, en *Mi cuenta* y en la ficha del QR. Se guardan en `DATA_DIR/fotos`.
- **Recibo / nota de servicio:** botón *Recibo* con el desglose de mano de obra y refacciones aprobadas, el total, la garantía y el QR del vehículo. Se imprime o se guarda como PDF desde el navegador. Al marcar *Entregado* se registran la fecha y el total.
- **Resumen de negocio:** ingresos del mes, ticket promedio, entregados, ingresos por semana, servicios más solicitados, cupo de la agenda y clientes por vencer su servicio, con botón para avisarles por WhatsApp.
- **Escáner QR interno:** botón *Escanear QR* junto al buscador. Lee la etiqueta del parasol con la cámara (o con una foto) y abre el registro de servicio de ese vehículo. El buscador también acepta placas y VIN.

## Agenda

| Variable | Valor predeterminado |
|---|---|
| `CUPO_SEMANAL` | `5` autos por semana (lunes a domingo) |
| `HORA_ABRE` / `HORA_CIERRA` | `14:00` / `22:00` (la última cita es a las 21:00) |
| `DIAS_ABIERTO` | `0,1,2,3,4,5,6` (0 = domingo) |
| `HORAS_CAMBIO_CITA` | `6` horas antes: límite para que el cliente cancele o reagende desde *Mi cuenta* |

El formulario muestra los lugares libres de la semana y no deja enviar fuera de horario ni en semanas llenas. Las citas confirmadas tienen botones para agregarlas a Google Calendar o descargar un `.ics` (Apple/Outlook).

## Respaldo semanal en Supabase

Con `SUPABASE_URL` (por ejemplo `https://xxxx.supabase.co`) y `SUPABASE_SERVICE_KEY` definidos en Railway, el servidor sube una copia completa de los datos cada 7 días al bucket privado `SUPABASE_BUCKET` (por defecto `autolab-respaldos`). En el panel, *Respaldo en la nube* muestra el último respaldo y tiene el botón *Respaldar ahora*. Las fotos no se incluyen en este respaldo.

## Compartir y app instalable

Etiquetas Open Graph y Twitter (imagen `og.jpg`), datos estructurados `AutoRepair` para Google y `manifest.webmanifest` + `sw.js` para instalar AutoLab en la pantalla de inicio. El service worker nunca guarda la API ni las fotos en caché.

## Modo de prueba

En el panel de inicio de sesión de la portada están **Probar como taller** y **Probar como cliente**. Cada visitante recibe su propia copia de datos ficticios en memoria; nada toca los datos reales y la prueba se borra a las 2 horas o al salir. Límite de 15 pruebas por hora por conexión.

## Confirmar o rechazar citas

Cada solicitud nueva aparece en la agenda como **Por confirmar** (filtro predeterminado) y cuenta en el resumen como "Solicitudes por confirmar". El administrador pulsa:

- **Confirmar cita** → mensaje: *"Tu vehículo quedó programado para el [fecha] a las [hora]"*.
- **Rechazar** → mensaje: *"Por el momento no tenemos lugar disponible para brindar nuestro servicio"*.

El mensaje se puede editar antes de guardarlo. Se envía por WhatsApp al teléfono del cliente con un clic, y si el cliente tiene cuenta lo ve también en "Mi cuenta". Confirmar una cita verifica la cuenta del cliente.

## Inicio de sesión

| Variable | Para qué sirve |
|---|---|
| `ADMIN_USUARIO` | Usuario del taller, p. ej. `autolab`. |
| `ADMIN_PASSWORD` | Contraseña inicial (mínimo 10 caracteres). Solo se usa para crear la cuenta la primera vez. |
| `ADMIN_RESET` | Ponla en `1` y reinicia para restablecer la contraseña con `ADMIN_PASSWORD`. Después quítala. |
| `DATA_DIR` | Carpeta de datos. En Railway, la ruta del volumen (p. ej. `/data`). |

Seguridad incluida:

- Contraseñas guardadas con **scrypt** y sal aleatoria; nunca en texto plano.
- Sesión en cookie `HttpOnly`, `Secure` y `SameSite=Strict`, válida 12 horas.
- Bloqueo de 15 minutos tras 5 intentos fallidos (por IP y por usuario).
- Protección CSRF: toda petición que cambia datos exige el encabezado `X-AutoLab`.
- Los datos que llegan se validan campo por campo; los campos desconocidos se descartan.
- Encabezados de seguridad (CSP, `nosniff`, `X-Frame-Options`).
- Al cambiar la contraseña desde el panel se cierran las demás sesiones abiertas.

## Datos

Se guardan en `DATA_DIR/autolab.json` (escritura atómica). En Railway, **monta un volumen** en esa ruta; sin volumen los datos se pierden en cada despliegue. Desde el panel se puede descargar y restaurar un respaldo.

## Editar datos del taller

En `public/index.html`, al inicio del script, el bloque `TALLER` contiene dirección, horario (lunes a domingo), fotos y reseñas reales.

## Ejecutar en local

```bash
ADMIN_USUARIO=autolab ADMIN_PASSWORD='tu-contraseña-larga' npm start
# http://localhost:3000
```

No tiene dependencias: solo necesita Node 18 o superior.

## API

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/login` | `{ usuario, password }` → abre sesión |
| POST | `/api/logout` | Cierra la sesión |
| GET | `/api/sesion` | `{ usuario }` o `{ usuario: null }` |
| POST | `/api/password` | `{ actual, nueva }` |
| GET/POST | `/api/expedientes`, `/api/citas` | Lista / crea |
| PATCH/DELETE | `/api/expedientes/:id`, `/api/citas/:id` | Modifica / borra |
| GET/POST | `/api/respaldo` | Descarga / restaura todo |
| GET | `/salud` | Revisión de estado |
