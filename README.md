# InspectaApp — Sistema de inspecciones con evidencia fotográfica

**Universidad Da Vinci de Guatemala**  
Facultad de Ingeniería, Industria y Tecnología  
Curso: Desarrollo de Aplicaciones Móviles  
Estudiante: Axel Funes | Terminación de carné: 1160

## 1. Descripción

InspectaApp es una aplicación móvil híbrida para inspectores de campo. Permite iniciar sesión, editar el perfil del inspector, registrar inspecciones de sitios o equipos con evidencia fotográfica, consultar y filtrar los registros propios y visualizar o eliminar una inspección. Los datos se almacenan de forma persistente en PostgreSQL mediante una API REST propia.

El proyecto reutiliza y amplía el backend existente del repositorio DesMOV2026, conservando los módulos anteriores. La aplicación Ionic se encuentra en una carpeta independiente.

- Repositorio: https://github.com/axelfunes11/DesMOV2026
- API REST: https://axelfunes.aplicacionesweb2026.com/api/v1
- Comprobación de disponibilidad: https://axelfunes.aplicacionesweb2026.com/health
- Identificador Android: `com.axel.inspectaapp`
- Color primario: `#175E63` (verde petróleo), definido en `src/theme/variables.scss` de InspectaApp.

## 2. Tecnologías

| Capa | Tecnología |
| --- | --- |
| Aplicación móvil | Ionic 9, Angular 22, TypeScript y Standalone Components |
| Integración nativa | Capacitor 9, Android Studio, Gradle |
| Cámara y sesión | Capacitor Camera, Preferences y App |
| Formularios | FormsModule y ReactiveFormsModule |
| Comunicación | Angular HttpClient, interceptor funcional y JWT |
| Backend | Node.js, Express, TypeScript, Sequelize |
| Base de datos | PostgreSQL 16 en el servidor |
| Infraestructura | AWS EC2, Ubuntu, Nginx (HTTPS), systemd |
| Control de versiones | Git y GitHub |

## 3. Arquitectura

```mermaid
flowchart TD
    A[Dispositivo Android] --> B[Capacitor / WebView]
    B --> C[Ionic + Angular Standalone]
    C --> D[Servicios Angular / HttpClient]
    C --> E[Camera / Preferences]
    D --> F[Interceptor JWT]
    F -->|HTTPS| G[Nginx en AWS EC2]
    G --> H[Node.js / Express API REST]
    H --> I[Servicios y modelos Sequelize]
    I --> J[(PostgreSQL)]
```

La aplicación utiliza componentes independientes, servicios separados para la comunicación HTTP, un interceptor que agrega el token Bearer a las solicitudes de la API y un guard funcional que protege las rutas internas. El backend organiza la lógica de negocio, infraestructura y controladores en capas. Nginx recibe las solicitudes HTTPS y las dirige al backend en el puerto 3000. El servicio `backend-movil.service` administra el proceso Node.js en el servidor.

### Estructura del repositorio

```text
DesMOV2026/
├── src/                         # Backend Node.js / TypeScript
│   ├── domain/
│   ├── infrastructure/
│   ├── interfaces/
│   └── utils/
├── config/
├── migrations/
├── android/                     # Proyecto anterior del repositorio
├── InspectaApp/                 # Aplicación del examen
│   ├── android/                 # Plataforma nativa de InspectaApp
│   ├── src/
│   │   ├── app/
│   │   │   ├── core/
│   │   │   │   ├── models/
│   │   │   │   ├── services/
│   │   │   │   ├── guards/
│   │   │   │   └── interceptors/
│   │   │   ├── pages/
│   │   │   │   ├── login/
│   │   │   │   ├── perfil/
│   │   │   │   ├── inspecciones/
│   │   │   │   ├── nueva-inspeccion/
│   │   │   │   └── detalle-inspeccion/
│   │   │   └── validators/
│   │   ├── environments/
│   │   └── theme/
│   ├── capacitor.config.ts
│   └── package.json
├── .env.example
├── package.json
└── README.md
```

## 4. Funcionalidades

### Autenticación y perfil

El login y el perfil utilizan formularios template-driven con `ngModel` y `ngForm`, validaciones por campo y botones deshabilitados cuando el formulario es inválido. Al iniciar sesión, el backend devuelve un JWT que se conserva mediante Capacitor Preferences. El interceptor agrega `Authorization: Bearer <token>` a las peticiones protegidas y el guard verifica la sesión. El perfil permite editar nombre completo, teléfono, cargo y zona asignada. El cierre de sesión elimina el token. Se utilizan indicadores de carga y mensajes de éxito o error.

### Registro de inspecciones

El formulario utiliza `FormBuilder`, controles tipados y validadores individuales y de grupo. Las reglas condicionales se actualizan mediante `valueChanges` y `updateValueAndValidity()`.

| Campo | Regla |
| --- | --- |
| Sitio o equipo | Obligatorio, de 5 a 60 caracteres |
| Tipo | Obligatorio, catálogo consultado desde la API |
| Fecha | Obligatoria, no posterior al día actual |
| Estado | Conforme o No conforme |
| Severidad | Obligatoria solo si es No conforme: Baja, Media, Alta o Crítica |
| Observaciones | Opcionales si es Conforme; mínimo 20 caracteres si es No conforme |
| Seguimiento | Si está activo, requiere una fecha posterior a la inspección |
| Fotografías | De 1 a 3; mínimo 2 si la severidad es Crítica |

Los validadores personalizados incluyen `noFutureDate`, `followUpAfterInspection`, `trimmedLength` y `evidenceCount`. Al guardar correctamente, la API devuelve el código generado y la aplicación regresa al listado.

El correlativo se genera en el backend dentro de una transacción, con bloqueo del registro del usuario. El formato es `INS-1160-NNN`, por ejemplo `INS-1160-001`; la secuencia es individual por usuario y no se reutiliza al eliminar una inspección.

### Evidencia fotográfica

Se utiliza `@capacitor/camera` para capturar fotos reales en Android, sin sustituir la cámara por un selector de archivos. La aplicación solicita permisos, permite visualizar miniaturas, eliminar una foto y volver a capturarla. Las imágenes se configuran con calidad del 40 % y dimensiones objetivo máximas de 800 × 800 píxeles, conservando la proporción según el plugin. Se valida el formato JPEG y un máximo de 2 MiB por imagen.

Para manejar la posible recreación de la actividad Android durante la captura, `CameraRecoveryService` conserva temporalmente el borrador en IndexedDB y escucha `appRestoredResult`. El borrador está asociado al usuario autenticado y tiene una vigencia de una hora.

### Justificación técnica: envío de fotografías en Base64

Se eligió Base64 en lugar de `multipart/form-data` porque permite enviar todos los campos de la inspección y sus fotografías en una única solicitud JSON mediante el `HttpClient` existente, simplifica el contrato de la API y facilita la validación conjunta de campos e imágenes. No se necesitan solicitudes de carga separadas ni un middleware específico de formularios multipart.

El costo de esta decisión es que Base64 aumenta el tamaño de los datos aproximadamente un 33 % respecto al binario original, además del pequeño costo del JSON. También puede aumentar el consumo de memoria durante la codificación. Por eso se reducen la calidad y dimensiones de la captura, se limita la cantidad a tres imágenes y se valida el tamaño de cada fotografía. El límite configurado en Nginx es de 10 MB por solicitud; hasta tres imágenes de 2 MiB codificadas ocupan aproximadamente 8 MiB antes de la sobrecarga de JSON.

El backend decodifica Base64 y almacena los bytes en PostgreSQL mediante un campo BLOB de Sequelize (tipo `bytea` en PostgreSQL). La creación de la inspección y sus fotos se realiza en una transacción. Las fotografías se recuperan mediante una URL protegida por JWT, como `/api/v1/fotografias/1`, y se visualizan en la aplicación a partir de datos binarios (Blob). Base64 es una codificación, no un mecanismo de cifrado; la comunicación se protege mediante HTTPS y autenticación.

### Listado y detalle

El listado utiliza `ion-card`, chips de estado y severidad, miniaturas, `ion-segment` para filtrar por estado, `ion-searchbar` para buscar por sitio o código, `ion-refresher` para actualizar y estados de carga y vacío. La barra superior muestra el nombre del inspector y la terminación del carné. El botón flotante abre el formulario.

El detalle se abre mediante una ruta con ID, muestra todos los campos de la inspección y una galería en `ion-grid`. Las imágenes se amplían en `ion-modal`. La eliminación se confirma mediante `ion-alert`, y la API verifica que el registro pertenezca al usuario autenticado. Se manejan identificadores inexistentes y se regresa al listado actualizado.

## 5. Base de datos

| Tabla | Función |
| --- | --- |
| `users` | Usuarios, datos del inspector y secuencia de inspecciones |
| `tipos_inspeccion` | Catálogo de tipos de inspección |
| `inspecciones` | Registros de campo asociados a un usuario y tipo |
| `fotografias` | Evidencia JPEG binaria asociada a una inspección |

```mermaid
erDiagram
    USERS ||--o{ INSPECCIONES : registra
    TIPOS_INSPECCION ||--o{ INSPECCIONES : clasifica
    INSPECCIONES ||--o{ FOTOGRAFIAS : contiene
```

El catálogo inicial se crea desde el backend: Extintores, Instalaciones eléctricas, Bodegas y Maquinaria. La aplicación lo consulta en tiempo de ejecución, en lugar de codificar los identificadores de las categorías.

## 6. API REST

URL base: `https://axelfunes.aplicacionesweb2026.com/api/v1`

| Método | Ruta relativa | Descripción | JWT |
| --- | --- | --- | --- |
| POST | `/auth/login` | Autenticar usuario | No |
| GET | `/perfil` | Obtener perfil | Sí |
| PUT | `/perfil` | Actualizar perfil | Sí |
| GET | `/tipos-inspeccion` | Consultar catálogo | Sí |
| POST | `/inspecciones` | Crear inspección con fotos | Sí |
| GET | `/inspecciones` | Listar inspecciones propias | Sí |
| GET | `/inspecciones?estado=Conforme` | Filtrar por estado | Sí |
| GET | `/inspecciones/:id` | Consultar detalle propio | Sí |
| DELETE | `/inspecciones/:id` | Eliminar registro propio | Sí |
| GET | `/fotografias/:id` | Recuperar fotografía JPEG propia | Sí |

Las respuestas JSON utilizan una estructura con `standardResponse` y `body`. El endpoint de fotografías devuelve datos binarios, no JSON, cuando la petición es exitosa.

Códigos HTTP relevantes: `200` (operación exitosa), `201` (registro creado), `401` (autenticación requerida o inválida), `403` (acceso no autorizado al recurso), `404` (recurso inexistente) y `422` (validación de datos).

Ejemplo de solicitud de login (usar credenciales de un usuario autorizado, no publicar contraseñas):

```json
{
  "email": "usuario@ejemplo.com",
  "password": "CONTRASEÑA_DE_PRUEBA"
}
```

Para las solicitudes posteriores:

```http
Authorization: Bearer TOKEN_OBTENIDO_EN_LOGIN
Content-Type: application/json
```

Ejemplo de estructura para crear una inspección. Sustituir `tipoId` por un ID obtenido del catálogo, la fecha por una fecha válida y el marcador de imagen por un JPEG real en Base64 sin prefijo de data URL.

```json
{
  "sitio": "Bodega de producto terminado",
  "tipoId": 3,
  "fecha": "2026-12-01",
  "estado": "Conforme",
  "observaciones": "Inspección de prueba",
  "requiereSeguimiento": false,
  "fotografias": ["BASE64_JPEG_REAL"]
}
```

## 7. Instalación y ejecución

Requisitos: Git, Node.js y npm compatibles con las dependencias del proyecto, Ionic CLI, Android Studio compatible con AGP 9.4.1, Android SDK y JDK compatibles con el proyecto Gradle. Para ejecutar el backend local se necesita PostgreSQL y una base de datos con usuario autorizado.

### Aplicación móvil con el backend desplegado

```bash
git clone https://github.com/axelfunes11/DesMOV2026.git
cd DesMOV2026/InspectaApp
npm ci
npm install -g @ionic/cli
ionic serve
```

Los archivos `src/environments/environment.ts` y `environment.prod.ts` contienen la URL de la API desplegada. La cámara se prueba en Android físico; el navegador sirve para verificar pantallas y formularios.

### Compilación Android

Desde `InspectaApp/`:

```bash
ionic build
npx cap sync android
npx cap open android
```

La plataforma Android ya está incluida en el repositorio; no es necesario volver a agregarla. Desde Android Studio, sincronizar Gradle, conectar el dispositivo con depuración USB habilitada, seleccionar el dispositivo y ejecutar Run.

Alternativamente, en PowerShell:

```powershell
cd android
.\gradlew.bat assembleDebug
.\gradlew.bat installDebug
```

Ruta del APK generado:

```text
InspectaApp/android/app/build/outputs/apk/debug/app-debug.apk
```

El APK de depuración se entrega en Moodle, no se publica en GitHub.

### Backend local (opcional)

Desde la raíz del repositorio:

```powershell
npm ci
Copy-Item .env.example .env
```

Configurar `.env` con las credenciales de una base de datos local previamente creada y un secreto JWT propio. Variables principales: `NODE_ENV`, `PORT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CARNET_SUFFIX=1160`. No utilizar credenciales de producción en una instalación local ni subir `.env` al repositorio.

```bash
npm run build
npm start
```

La inicialización del backend sincroniza los modelos, agrega las columnas requeridas para InspectaApp sin borrar registros anteriores y crea el catálogo si no existe. Para acceder a la aplicación se necesita un usuario previamente registrado o provisionado mediante el mecanismo administrativo del backend. Si se utiliza un backend local, configurar la URL accesible desde el dispositivo en ambos archivos de entorno de la aplicación. En un teléfono físico, `localhost` apunta al propio teléfono, no a la computadora.

### Despliegue existente en AWS

El backend de revisión utiliza Nginx, HTTPS y systemd. Para actualizar únicamente el backend en el servidor ya configurado, verificar previamente el repositorio, la configuración y realizar un respaldo de PostgreSQL:

```bash
cd ~/DesMOV2026
git pull --ff-only origin main
npm ci
npm run build
sudo systemctl restart backend-movil
sudo systemctl status backend-movil --no-pager
curl -i http://localhost:3000/health
```

Mantener disponible el backend hasta recibir la calificación. No es necesario reiniciarlo por cambios exclusivos de la aplicación móvil o del README.

## 8. Seguridad y pruebas de revisión

La API valida el JWT y la propiedad de los registros: un usuario no puede consultar o eliminar las inspecciones o fotos de otro. Las contraseñas, tokens, llaves privadas y configuraciones `.env` no deben incluirse en el repositorio ni en el video público. Preferences permite persistir el token; no se presenta como un almacén cifrado.

Casos a comprobar con la compilación definitiva en Android físico:

- Login correcto e incorrecto, persistencia de sesión, edición de perfil y logout.
- Registro Conforme con una foto y No conforme Crítica con dos fotos; impedir guardar datos inválidos.
- Captura, vista previa, eliminación y recaptura de evidencia.
- Listado con miniaturas, filtros, búsqueda, actualización y estado vacío.
- Detalle, ampliación de fotos, cancelación y confirmación de eliminación.
- Acceso sin token, intento de acceso a un registro de otro usuario e ID inexistente.

## 9. Entrega académica

El código fuente móvil y backend se conserva en el mismo repositorio, con commits progresivos. El APK de depuración se entrega por separado en Moodle. El video de demostración, de máximo cuatro minutos, debe grabarse en el dispositivo físico y publicarse en YouTube con visibilidad pública. El PDF de entrega incluye la carátula de la universidad y los enlaces de GitHub y YouTube. Las credenciales de prueba, si fueran necesarias para la revisión, deben comunicarse al docente de forma privada.
