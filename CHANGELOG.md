# Changelog — QuetzalMail

Todos los cambios relevantes de **QuetzalMail** se documentan en este archivo.
El versionado es independiente del proyecto upstream y sigue Semantic Versioning.

## [1.5.0] - 2026-12-27

### Agregado
- **Seguridad y privacidad activa en el correo:**
  - **Guardia Anti-Phishing al abrir enlaces (`src/lib/email/link-safety.ts`):** intercepta clics en correos con enlaces engañosos (cuando el texto muestra un dominio distinto al `href` real), dominios homógrafos **Punycode (`xn--...`)**, credenciales incrustadas (`usuario@dominio`) o direcciones IP directas, mostrando una advertencia clara con el destino real antes de abrir la pestaña.
  - **Limpieza automática de rastreadores en enlaces:** elimina `utm_*`, `fbclid`, `gclid`, `mc_eid`, `mkt_tok` y parámetros de seguimiento al abrir enlaces desde correos (activado por defecto y configurable por cuenta en *Configuración → Bandeja de entrada → Contenido remoto*).
  - **Sesiones web activas (`GET/DELETE /api/settings/sessions` y `/api/settings/sessions/[id]`):** nueva sección en *Configuración → Seguridad* que lista las sesiones de navegador abiertas en la cuenta, resalta la sesión actual y permite revocar sesiones individuales o **cerrar todas las demás sesiones** en 1 clic.
- **Redacción inteligente, firmas visuales y emojis:**
  - **Editor visual de firmas con modo `Visual | HTML` (`MailboxSignatureForm`):** edición rica de firmas (negrita, cursiva, subrayado, listas, enlaces y emojis) con cambio instantáneo a código HTML y vista previa en vivo.
  - **Selector de emojis integrado (`EmojiPickerPopover`):** ligero y sin dependencias externas, con búsqueda bilingüe tolerante a acentos, 6 categorías (incluyendo *Recientes* por cuenta) e inserción directa en *Redactar*, *Responder* y el editor de firmas.
  - **Pegado directo de capturas y archivos (`Ctrl+V`):** pega imágenes o archivos desde el portapapeles como adjuntos (renombrando `image.png` a `screenshot-YYYYMMDD-HHmmss.png`) y añade un aviso visual semántico al arrastrar y soltar.
  - **Detector inteligente de adjuntos olvidados:** analiza asunto y cuerpo en varios idiomas (ignorando citas `<blockquote>` y la firma de la bandeja) y advierte antes de enviar si mencionaste un adjunto sin cargar archivos.
- **Integración Correo → Calendario en 1 clic:**
  - Nueva acción **Crear evento** en el menú de acciones del lector, en el menú contextual de clic derecho y en la barra inferior del mensaje (`MessageReplyBar`). Limpia prefijos (`Re:`, `Fwd:`, `RV:`), conserva el prefijo multi-cuenta `/u/N`, agrega al remitente como invitado y abre el modal de Calendario prellenado.
- **Personalización avanzada y aislamiento total por cuenta (`/u/0`, `/u/1`, …):**
  - **Preferencias aisladas por cuenta:** tema claro/oscuro, color de acento, densidad de lista, tamaño de texto de lectura, avatares en la lista, panel dividido, vista de conversación, orden de mensajes, avance automático, estado de la barra lateral, notificaciones del navegador, sonido de correo, limpieza de rastreadores y emojis recientes ahora se guardan de forma independiente por sesión `/u/N`.
  - **6 paletas de color de acento:** Esmeralda, Azul, Índigo, Ámbar, Rosa y Grafito en *Configuración → Apariencia* con aplicación sin parpadeo al cargar.
  - **Avatares de remitentes en la lista:** iniciales circulares junto a cada correo que se transforman suavemente en casillas al pasar el cursor o seleccionar, con interruptor en Apariencia.
  - **Tamaño de texto de lectura por cuenta:** selector *Pequeño / Normal / Grande* en Apariencia y en la paleta de comandos, aplicado tanto a correos HTML como texto plano.
  - **Botón "Ver con fondo claro" por correo en modo oscuro:** permite visualizar correos HTML individuales sobre papel blanco sin cambiar el tema global.
  - **Sonido sutil al recibir correo (Web Audio API):** tono sintetizado de dos notas (`E5 → B5`, cero archivos externos) configurable por cuenta con botón *Probar sonido* en *Configuración → Bandeja de entrada → Notificaciones*.
  - **Contador de no leídos en la pestaña del navegador y favicon dinámico:** muestra `(N)` en el título de cada pestaña y un punto indicador en el favicon cuando hay correos sin leer.
  - **Copia rápida del correo del remitente:** botón discreto de copiado en 1 clic junto a la dirección del remitente en el lector con confirmación instantánea.

### Mejorado
- **Barra superior estilo Gmail y pestañas adaptables con `@container`:** selector rápido desplegable (`Todos`, `Ninguno`, `Leídos`, `No leídos`, `Destacados`), rango de paginación `1–25 de N` y pestañas subrayadas (`Principal`, `Promociones`, `No leídos`, `Con adjuntos`, `Destacados`) que se adaptan automáticamente al ancho del panel sin scroll horizontal.
- **Medidor de almacenamiento reubicado al pie de la lista de mensajes:** libera espacio en la barra lateral y presenta el uso de almacenamiento al final de la bandeja.
- **Paleta de comandos (`Ctrl+K`) potenciada:** búsqueda tolerante a acentos, preservación de `/u/N`, cambio directo de bandejas y *Todas las bandejas*, navegación a apps habilitadas y controles rápidos de tema, acento, densidad, tamaño de lectura, avatares y seguridad.
- **Pulido integral de Modo Oscuro:** migración a tokens semánticos en diálogos (`CommandPalette`, `ShortcutsHelpDialog`, `MessageDetailsPopover`), `RichTextEditor`, *Configuración → Seguridad*, *Dispositivos*, *Redacción*, *Contenido remoto*, *Lector de mensajes* y cabecera de *Calendario*.

## [1.4.0] - 2026-12-26

### Agregado
- **Bandeja unificada (*Todas las bandejas*):** nueva opción en el selector de cuenta cuando tienes varias bandejas accesibles. Muestra todos los correos combinados con una etiqueta de color por bandeja (coincidente con su avatar), conteos unificados, navegación anterior/siguiente y desactivación segura de *Vaciar papelera/spam* en modo unificado. Al responder un mensaje se usa automáticamente la bandeja a la que llegó.
- **Imprimir o guardar correo como PDF:** nueva acción *Imprimir* en la barra del mensaje, en mensajes individuales del hilo y en el menú contextual de clic derecho (`src/lib/email/print-message.ts`), generando una hoja A4 limpia con fondo blanco, metadatos completos, HTML saneado con DOMPurify y lista de adjuntos.
- **Marcar todo como leído por carpeta:** botón de doble check (`CheckCheck`) en la barra superior de las carpetas con correos sin leer y diálogo de confirmación in-app, respaldado por `POST /api/messages/mark-all-read` (compatible con bandeja individual, modo unificado, carpetas personalizadas y etiquetas).
- **Chips de filtro rápido en un clic:** barra compacta sobre la lista de correos con *No leídos*, *Con adjuntos*, *Destacados* y *Limpiar*, sincronizada bidireccionalmente con la barra de búsqueda.
- **Indicador de adjuntos en la lista de correos:** icono discreto de clip (`Paperclip`) junto a la fecha en vista dividida y ancho completo para mensajes/hilos con adjuntos reales (ignorando imágenes embebidas `inline` y adjuntos eliminados).
- **Densidad de lista configurable:** selector visual (*Compacta*, *Estándar* y *Cómoda*) en *Configuración → Apariencia* con persistencia por navegador.
- **Medidor discreto de almacenamiento en correo:** nuevo indicador en el pie de la barra lateral de Correo (`GET /api/messages/storage`) que muestra espacio usado o barra de progreso cuando existe cuota configurada.

### Mejorado
- **Rediseño del menú de cuenta (`MailboxSelector`) y menú de apps (`AppsMenu`):** nuevo encabezado centrado con anillo esmeralda, correo directo debajo de la bandeja activa, botón *Administrar cuenta*, lista colapsable de bandejas con conteo total, barra inferior dividida (*Administración* | *Cerrar sesión*), resaltado de app activa y enlace directo a *Todas las apps* y *Guías y soporte* (oculto automáticamente con marca personalizada Pro/Team).
- **Equilibrio óptico de iconos de marca:** reescalado de `Email` y `Drive` (claro y oscuro) y ajuste de tamaño en `AppsMenu` (`44×44`) para mantener proporción uniforme con Calendar, Booking, Contacts y Calls.
- **Estado vacío editorial en el panel de lectura (`EmptyMessagePane`):** diseño con emblema contextual por carpeta, botón directo *Redactar* y atajos de teclado.
- **Estandarización de atajos a `Ctrl+`:** eliminados todos los símbolos `⌘` de Apple en la interfaz, ayuda de atajos, documentación y los 34 catálogos de idioma.

### Corregido
- **Prefijo multi-cuenta en el Launcher:** los enlaces del Launcher ahora preservan el prefijo `/u/N` de la cuenta activa al abrir cada aplicación.

## [1.3.1] - 2026-12-26

### Agregado
- **Multi-cuenta por pestaña (`/u/0`, `/u/1`, … estilo Gmail):** cada cuenta iniciada en el navegador tiene ahora su propio prefijo de ruta (`/u/0/inbox`, `/u/1/inbox`, etc.) resuelto mediante `src/proxy.ts` y la cabecera `X-QuetzalMail-Account-Index`. Hacer clic en otra cuenta dentro de **Otras cuentas** la abre directamente en una **pestaña nueva** totalmente independiente (peticiones API, WebSocket en tiempo real, bandejas seleccionadas, cachés de carpetas y cierre de sesión aislados por pestaña), manteniendo la compatibilidad con rutas sin prefijo.
- **Menú contextual con clic derecho en la lista de correos:** clic derecho en cualquier fila de correo (vista completa o dividida) para **Responder**, **Responder a todos**, **Reenviar**, **Archivar / Restaurar / No es spam**, **Eliminar / Eliminar definitivamente**, **Marcar como leído / no leído**, **Destacar / Quitar destacado**, **Posponer / Quitar posponer**, **Mover a ▶**, **Etiquetar como ▶**, **Reportar spam**, **Buscar correos de `[Remitente]`** y **Abrir en una pestaña nueva** (conservando `/u/N`), con soporte automático de acciones masivas sobre múltiples correos seleccionados y traducción en los 34 idiomas.

### Corregido
- **Selector de cuentas (*Otras cuentas*):** corregida la desincronización de estado en `MailboxSelector` que podía ocultar temporalmente la sección *Otras cuentas* tras cambiar de cuenta, y estabilizado el índice de cada cuenta en `ep_accounts` al volver a iniciar sesión.
- **Verificación de passkey en iPhone / iOS Safari:** añadida pre-carga de opciones WebAuthn en el botón *Verificar passkey* (`checkPasskey`) para preservar el gesto de usuario en WebKit al igual que en inicio de sesión, MFA y registro.

## [1.3.0] - 2026-12-17

### Agregado
- **Filtro visual avanzado en el buscador de correo (estilo Gmail):** botón de filtros en la barra de búsqueda que abre un panel con campos (*De*, *Para*, *Asunto*, *Contiene las palabras*, *No contiene*, *Desde / Hasta*, *Estado*, *Con archivos adjuntos* y *Solo destacados*), sincronizado bidireccionalmente con los operadores nativos (`from:`, `to:`, `subject:`, `-`, `has:attachment`, `is:unread`, `is:read`, `is:starred`, `after:`, `before:`) y traducido a los 34 idiomas.
- **Atajo `Ctrl + Enter` / `Cmd + Enter` para enviar:** permite enviar correos directamente desde el redactor (`Compose`) y respuestas sin mover el puntero al botón *Enviar*, con tooltip de atajo incluido.
- **Botones de *Responder*, *Responder a todos* y *Reenviar* en la barra superior del mensaje:** acceso inmediato junto a las acciones superiores (Archivar, Spam, Eliminar, Etiquetas y Notas) sin bajar hasta el final de correos largos, con desbordamiento adaptable en pantallas estrechas.

### Corregido
- **Passkeys en iPhone / iOS Safari:** corregido el bloqueo al registrar e iniciar sesión con passkeys en WebKit mediante pre-carga de opciones WebAuthn para invocar `startRegistration` y `startAuthentication` de forma síncrona dentro del toque del usuario, cancelación limpia del autofill condicional, paso de confirmación dedicado tras la verificación step-up y respaldo de cabeceras `x-forwarded-proto` + `x-forwarded-host` detrás de proxy inverso en Docker.

### Mejorado
- **Dominio propio de licencias y marca:** migración del cliente de licencias, URLs de checkout y documentación de `licenses.dennis.gt` a `licenses.quetzalmail.com` y actualización del enlace oficial a `www.quetzalmail.com`.

## [1.2.1] - 2026-12-15

### Corregido
- **Licencias en Docker (`instanceUrl`):** al activar, validar o revalidar periódicamente la licencia, ahora se prioriza `APP_URL` (o `x-forwarded-proto` + `x-forwarded-host` detrás de reverse proxy) en lugar de `request.url`, evitando enviar `https://0.0.0.0:3000` y autocorrigiendo instancias que ya tenían esa dirección guardada.

## [1.2.0] - 2026-12-14

### Agregado
- **Botón `Upgrade` estilo liquid-glass:** nuevo diseño obsidiana con borde esmeralda translúcido en CSS puro (`qm-upgrade-pill`, compatible con los 34 idiomas), visible en **Launcher, Calls, Email, Calendar, Drive y Admin** únicamente para administradores sin licencia activa (y evitando peticiones innecesarias a `/api/licenses` para cuentas no administradoras).
- **Saludo dinámico en el Launcher:** saludo minimalista según la hora del día (*Buenos días / Buenas tardes / Buenas noches*) en los 34 idiomas sobre la cuadrícula de aplicaciones.
- **Página `/licenses` renovada:** muestra los 3 planes comerciales reales (**Pro**, **Team** y **Team Vitalicio** con badge de oferta de lanzamiento y CTA *liquid-glass*), pasando automáticamente el idioma activo (`&lang=es/en`) al checkout.
- **Alternador de tema (`ThemeToggle`) en pantallas públicas:** disponible ahora en `/login`, `/setup`, `/register`, `/onboarding`, `/forgot-password`, `/reset-password` y en la página de inicio `/`.

### Mejorado
- **Iconos de apps tono sobre tono:** inversión de variantes claro/oscuro (cristal/plata en modo claro y obsidiana en modo oscuro), `Calls` incluido en la carga inicial del menú de apps y micro-zoom suave al pasar el cursor.
- **Pulido de modo oscuro y despliegue Docker:** migración a tokens semánticos en `AuthShell`, `/licenses`, `ThemeToggle` y menú de cuenta (`MailboxSelector`), actualización de enlaces oficiales a `quetzalmail.com` y documentación de `SYSTEM_EMAIL_FROM` y variables de Calls en `.env.docker.example`.

## [1.1.3] - 2026-12-14

### Corregido
- **Alineación de iconos de apps:** eliminados pixeles sueltos en las esquinas transparentes y recentrados todos los iconos de modo claro y oscuro (especialmente **Bookings** en modo oscuro y **Contacts** en modo claro) para mantener tamaño y centrado uniformes en el Launcher y menú de aplicaciones.

## [1.1.2] - 2026-12-14

### Mejorado
- **Iconos de apps en modo claro y oscuro:** nuevos iconos personalizados de QuetzalMail para Email, Calendar, Booking, Drive, Contacts y Calls (obsidiana en modo claro y cristal/plata en modo oscuro), optimizados a `256×256` con cambio automático según el tema en el Launcher y menú de aplicaciones.

## [1.1.1] - 2026-12-13

### Corregido
- **Runtime Docker / Node:** reenvío completo de las variables de entorno `SYSTEM_EMAIL_FROM` (y overrides por proveedor), `CF_VIDEO_*` / `CF_CALL_PRESET` / `JITSI_*` (Calls), `IMAP_*`, `SMTP_*` y `MAIL_HOSTNAME` hacia `env`, resolviendo el aviso de *System mail sender* en instalaciones Docker.
- **Documentación y CI:** actualización del README y guías de v1.1.0 a QuetzalMail, enlace corregido en la guía de CalDAV/CardDAV y eliminación del workflow duplicado de publicación Docker.

## [1.1.0] - 2026-12-13

- **Base upstream:** Mailflare `v0.6.0` (commit `fdfcea0`)

> **Nota de actualización:** Esta versión incluye nuevas migraciones de base de datos. Haz un respaldo antes de actualizar y aplica las migraciones desde **Admin → System / Settings** después del despliegue. Si usas Cloudflare Workers, asegúrate de tener creada la cola `quetzalmail-inbound-dlq`.

### Agregado
- **Arquitectura modular de Apps y Plugins:** Email, Calendar, Contacts, Drive, Booking, Calls y Launcher ahora pueden habilitarse o deshabilitarse desde **Admin → Plugins**, con respaldos y restauración por aplicación y soporte para operar sin Email o sin Calendar.
- **App Calls y Launcher:** salas de audio y video con Cloudflare RealtimeKit (además de Jitsi) y pantalla de inicio unificada (**Launcher**).
- **Sincronización bidireccional CalDAV y CardDAV:** panel de conexión y descarga de perfil de Apple (`quetzalmail-calendar-contacts.mobileconfig`) desde contraseñas de aplicación.
- **Etiquetas en conversaciones, adjuntos grandes y productividad:** carpetas convertidas en etiquetas, archivos salientes hasta 100 MB como tarjetas de descarga, plus-addressing (`+`), auto-responder programado con ventana de fechas, búsqueda en ajustes de Admin y herramienta MCP `approve_send`.

### Mejorado
- Migración de íconos a **Phosphor**, barra superior unificada con alternador de tema (`ThemeToggle`) en las 6 aplicaciones, tema obsidiana/esmeralda y mejoras de rendimiento y móviles (iOS).
- Rebranding completo a **QuetzalMail** en todos los módulos nuevos, CalDAV/CardDAV, perfiles Apple, backups, actualizaciones apuntando a `Juvini1S/quetzalmail` y los 34 idiomas soportados (incluidos los textos de plugins).

### Corregido
- Unificación de eventos del navegador (`quetzalmail:messages-changed` y `quetzalmail:folders-changed`) y cookie de idioma `quetzalmail-locale` en páginas públicas de reservas.
- Regeneración de baselines de migraciones por app compatibles con los triggers de PostgreSQL/MySQL de QuetzalMail y corrección de errores de `vp lint` y tests unitarios para mantener el CI en verde.

## [1.0.1] - 2026-12-06

### Corregido
- Localización de los mensajes de error de validación y envío en el compositor (límite de 50 destinatarios por campo, direcciones inválidas, hora programada vencida, borrador no encontrado y confirmación de borradores de IA) en los 34 idiomas soportados.
## [1.0.0] - 2026-12-06

- **Base upstream:** Mailflare `v0.5.7` (commit `4bfd814`)

### Agregado
- Rebranding completo a **QuetzalMail** (interfaz, metadatos, íconos y correos transaccionales).
- Integración con servidor propio de licencias comerciales (Pro y Team).
- Logotipo PNG embebido en la cabecera del correo de recuperación de contraseña.
- Manejo controlado en el compositor para respetar el límite de 50 destinatarios de Resend sin errores de renderizado.

### Sincronización con upstream
Para consultar cambios nuevos de Mailflare a partir de esta base:

```bash
git fetch upstream --tags
git log --oneline 4bfd814..upstream/main
```
