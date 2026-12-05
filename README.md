# EdiThor Video

Editor de video **ligero y rápido que funciona 100% en el navegador**. Tus archivos nunca salen de tu equipo: se leen localmente, se editan en un timeline y se exportan a MP4 (o WebM) con aceleración por hardware gracias a WebCodecs.

![Captura del editor](Docs/img/editor.webp)

## Funcionalidades

- **Importar** videos, audios e imágenes (botón o arrastrar y soltar).
- **Timeline multipista**: pistas de video (capas superpuestas), texto y audio; añadir pistas nuevas.
- **Mover** clips entre pistas con imán (snap) a bordes y al cabezal.
- **Recortar** (trim) arrastrando los bordes y **dividir** en el cabezal.
- **Manipulación directa en la vista previa**: clic para seleccionar, arrastrar para mover (con imán al centro), esquinas para escalar y asa superior para rotar (`Shift`: pasos de 15°). Doble clic en un texto para editarlo.
- **Textos**: plantillas (Título, Subtítulo, Tercio inferior, Contorno), contenido multilínea, fuente, tamaño, negrita/cursiva/sombra, alineación, color, fondo y contorno.
- **Imagen y video**: escala, rotación, voltear H/V, opacidad, encaje (ajustar / rellenar / estirar), esquinas redondeadas y filtros de color (brillo, contraste, saturación, blanco y negro, sepia, desenfoque).
- **Fundidos** de entrada y salida (imagen, sonido y texto).
- **Velocidad** de 0.25x a 4x en clips de video y audio (el clip se alarga o acorta en el timeline).
- **Volumen hasta 400%** por clip, con un limitador de saturación suave para que el sonido no se recorte (igual en vista previa y exportación); silenciar/ocultar pistas.
- **Separar audio y video**: botón "Separar audio del video" en el inspector; el sonido pasa a un clip de audio independiente en su propia pista, que se puede mover, recortar o borrar por separado.
- **Inspector por secciones** plegables con "Restablecer" por sección y doble clic en un deslizador para volver a su valor por defecto.
- **Vista previa** en tiempo real sobre `<canvas>` con el mismo renderizador que la exportación.
- **Deshacer/rehacer** ilimitado (100 pasos), con un solo paso por gesto de arrastre.
- **Autoguardado**: el proyecto y sus medios se guardan solos en el navegador (IndexedDB) y se recuperan al volver a abrir la página, incluso después de cerrar el equipo. Indicador de estado en la barra superior.
- **Archivo de proyecto portable**: *Guardar copia* descarga un `.zip` con el proyecto y sus medios; *Abrir* lo recupera en cualquier otro equipo o navegador. *Nuevo* empieza un proyecto vacío.
- **Google Drive** (opcional): importar videos desde Drive, guardar el proyecto en Drive con sincronización automática y abrirlo en otro equipo. Configuración en [Docs/google-drive.md](Docs/google-drive.md).
- **Exportación** con precisión de fotograma, más rápida que tiempo real, con barra de progreso y cancelación.
- Resoluciones 1080p, 720p, vertical 9:16 y cuadrado 1:1; 24/25/30/60 fps.

### Atajos de teclado

| Tecla | Acción |
| --- | --- |
| `Espacio` | Reproducir / pausar |
| `S` | Dividir (clip seleccionado o todos los que estén bajo el cabezal) |
| `T` | Añadir texto en el cabezal |
| `Supr` / `Retroceso` | Eliminar clip seleccionado |
| `←` / `→` | Retroceder / avanzar un fotograma (`Shift`: 1 segundo) |
| `Inicio` / `Fin` | Ir al inicio / final |
| `Ctrl+Z` / `Ctrl+Shift+Z` (o `Ctrl+Y`) | Deshacer / rehacer |
| `+` / `-` o `Ctrl + rueda` | Zoom del timeline |
| `Esc` | Quitar selección |

Doble clic sobre un medio lo añade en el cabezal; también puedes arrastrarlo a una pista concreta.

## Instalación y uso

Requisitos: **Node.js 20+**.

```bash
git clone https://github.com/Yadirtf/EdiThorVideo.git
cd EdiThorVideo
npm install
npm run dev        # abre http://localhost:5173
```

Otros comandos:

```bash
npm test           # pruebas unitarias (Vitest)
npm run build      # build de producción en dist/
npm run preview    # sirve el build en http://localhost:4173
```

El build (`dist/`) es estático: se puede abrir desde cualquier servidor estático (GitHub Pages, Netlify, `npx serve dist`…).

### Navegadores compatibles

- **Chrome / Edge** (recomendado): vista previa y exportación MP4 (H.264).
- **Safari 16.4+** y **Firefox 130+**: la exportación usa el mejor códec disponible (MP4 o WebM según el navegador).
- Si el navegador no soporta WebCodecs, el editor funciona pero la exportación muestra un aviso.

## Decisión de stack

Se evaluó qué hace falta realmente para un editor ligero y fluido:

| Opción | Veredicto |
| --- | --- |
| **Framework UI** (React, Vue…) | ❌ No necesario. La UI es pequeña; el rendimiento crítico está en el canvas y el timeline, que se actualizan directamente en el DOM (el cabezal se mueve con `transform` sin re-render). Evita ~40–100 KB y una capa de abstracción. |
| **ffmpeg.wasm** | ❌ Descartado. ~30 MB de descarga, CPU sin aceleración (varias veces más lento que tiempo real) y requiere cabeceras COOP/COEP para multihilo. |
| **MediaRecorder** (captura del canvas) | ❌ Sólo graba en tiempo real, sin precisión de fotograma y con salida WebM según navegador. |
| **WebCodecs nativo + [Mediabunny](https://mediabunny.dev)** | ✅ Elegido. WebCodecs codifica/decodifica con aceleración por hardware; Mediabunny (sin dependencias, tree-shakeable) aporta el demuxer/muxer MP4/WebM. Se carga **sólo al exportar** (import dinámico). |
| **Vite** | ✅ Sólo como herramienta de desarrollo/build (cero coste en ejecución). |
| **Vitest** | ✅ Pruebas unitarias con la misma configuración de Vite. |

Resultado: **HTML + CSS + JavaScript vanilla (módulos ES)** con una única dependencia de ejecución. El bundle inicial pesa ~34 KB (≈13 KB gzip); el motor de exportación (~117 KB gzip) se descarga al pulsar *Exportar*.

## Arquitectura

```
src/
├── core/        Modelo y lógica pura (sin DOM): proyecto, timeline, store con deshacer, tiempo
├── engine/      Composición de fotogramas (compartida por vista previa y exportación) y reproducción
├── media/       Importación y lectura de metadatos/miniaturas de archivos locales
├── cloud/       Google Drive: autorización (GIS), selector (Picker), API REST y lógica de sincronización
├── persistence/ Autoguardado (IndexedDB), instantáneas del proyecto y archivo .zip portable
├── export/      Plan de fotogramas, mezcla de audio offline, codificación con WebCodecs
├── app/         Estado de la aplicación y capa de comandos (única vía para modificar el proyecto)
├── ui/          Componentes de interfaz (toolbar, medios, vista previa, inspector, timeline)
└── styles/      CSS por zona
tests/           Pruebas unitarias de la lógica pura
```

Principios:

- **Flujo unidireccional**: UI → `commands` → funciones puras de `core/timeline.js` → `store` → suscriptores re-renderizan.
- **Estado inmutable**: cada edición produce un proyecto nuevo, lo que hace trivial el deshacer/rehacer y las pruebas.
- **Un único renderizador** (`engine/renderer.js`) dibuja el fotograma tanto en la vista previa (con `<video>` sincronizados) como en la exportación (con fotogramas decodificados por WebCodecs), así lo que ves es lo que exportas.
- **Eventos de alta frecuencia fuera del store**: el tiempo del cabezal se emite por un emisor de eventos para no re-renderizar el timeline 60 veces por segundo.
- **Archivos pequeños** (< 160 líneas) con una sola responsabilidad.

Más detalles en [Docs/README.md](Docs/README.md).

## Integración continua

GitHub Actions (`.github/workflows/ci.yml`) ejecuta en cada push a `main` y en cada pull request: instalación, pruebas unitarias y build de producción.

## Limitaciones conocidas

- El autoguardado es local a cada navegador y equipo: para continuar en otro equipo usa Google Drive o *Guardar copia* / *Abrir*.
- El permiso de Google Drive dura 1 hora (modelo de token sin backend); después hay que pulsar *Reconectar*.
- El historial de deshacer no se conserva al recargar.
- El archivo de proyecto `.zip` admite hasta 4 GB en total (sin ZIP64).
- Sin transiciones entre clips (los fundidos cubren el caso más común) ni fotogramas clave/animaciones.
- Al cambiar la velocidad el tono del audio cambia (como en una cinta); la vista previa y la exportación suenan igual.
