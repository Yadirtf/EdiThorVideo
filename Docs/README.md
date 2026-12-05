# Documentación técnica

Visión general, instalación y captura: ver el [README principal](../README.md).

## Modelo de datos

```js
project = {
  settings: { width, height, fps },
  assets: { [id]: { id, name, type: 'video'|'audio'|'image', duration, width, height, url, file, thumbnail } },
  tracks: [{ id, kind: 'video'|'text'|'audio', name, muted, hidden }], // de la capa superior a la inferior
  clips:  [{ id, type, trackId, start, duration, offset, assetId?, volume?, opacity?, scale?, x?, y?, text?, ... }],
}
```

- `start`: posición en el timeline (segundos). `duration`: duración en el timeline.
- `offset`: punto de entrada dentro del archivo fuente. El tiempo fuente en el instante `t` es `offset + (t - start)`.
- `x`, `y`: desplazamiento relativo al lienzo (−0.5 … 0.5). `scale`: sobre el modo de encaje (`fit`).
- `speed`: segundos de fuente por segundo de timeline. Tiempo fuente = `offset + (t - start) * speed`.
- `audioDetached` (opcional, sólo video): el sonido se separó a un clip de audio; el video ya no suena.
  Proyectos guardados antes de esta opción siguen abriéndose igual (si falta, se considera `false`).
- Las propiedades editables y sus valores por defecto están en `core/clipProps.js`, agrupadas por capacidad
  (transformar, encuadre, color, fundidos, audio, velocidad, estilo de texto).
- Una pista no admite clips solapados (`findFreeStart` busca el hueco libre más cercano).

## Módulos

| Módulo | Responsabilidad |
| --- | --- |
| `core/project.js` | Fábricas de proyecto, pistas, assets y clips. |
| `core/timeline.js` | Operaciones puras: añadir, mover, recortar, dividir, eliminar, consultas. |
| `core/store.js` | Store inmutable con suscripción, historial y gestos. |
| `core/clipProps.js` | Valores por defecto de cada grupo de propiedades y qué grupos tiene cada tipo de clip. |
| `core/textPresets.js` | Plantillas de texto y fuentes disponibles. |
| `engine/renderer.js` | Compone un fotograma en un canvas a partir de cualquier fuente dibujable. |
| `engine/boxes.js`, `engine/hitTest.js` | Caja (centro, tamaño, rotación) de cada clip y detección del clip bajo el puntero; compartidas por el dibujo y la vista previa. |
| `engine/effects.js` | Fundidos, cadena de filtros de color y volumen efectivo de cada clip. |
| `engine/audioLimiter.js` | Limitador de saturación suave (WaveShaper) compartido por vista previa y exportación. |
| `engine/audioGraph.js` | Enruta los elementos de la vista previa por Web Audio para permitir volumen > 100%. |
| `ui/previewOverlay.js`, `ui/transformMath.js` | Manipulación directa (mover, escalar, rotar) en la vista previa. |
| `ui/inspector/schema.js` | Esquema declarativo de secciones y campos del inspector. |
| `engine/playback.js` | Reloj maestro, sincronización de `<video>/<audio>` (corrige deriva > 250 ms), precarga de clips próximos. |
| `engine/elementPool.js` | Ciclo de vida de los elementos multimedia de la vista previa. |
| `export/exporter.js` | Bucle de exportación fotograma a fotograma con contrapresión del codificador. |
| `export/clipFrames.js` | Decodificación secuencial de fotogramas por clip (abre/cierra decodificadores sólo cuando el clip está activo). |
| `export/audioMix.js` | Mezcla de audio con `OfflineAudioContext`. |
| `persistence/snapshot.js` | Proyecto ⇄ instantánea serializable (sin `file`/`url`); descarta assets sin archivo al restaurar. |
| `persistence/autosave.js` | Autoguardado con espera (800 ms): guarda cada medio una vez, luego la instantánea, y elimina medios huérfanos. |
| `persistence/localRepo.js`, `persistence/idb.js` | Almacén IndexedDB (`project` y `media`) y petición de almacenamiento persistente. |
| `persistence/projectFile.js`, `persistence/zip/*` | Archivo portable: ZIP sin compresión (`project.json` + `media/<assetId>/<nombre>`), escrito y leído por partes sin cargar los videos en memoria. |
| `app/projectSession.js` | Restaurar al abrir, nuevo proyecto, guardar copia y abrir archivo. |
| `cloud/driveSync.js` | Sincronización con Drive (API inyectada, probada sin red): sube cada medio una vez y guarda el proyecto como JSON que referencia los medios por `driveId`. |
| `cloud/driveApi.js`, `cloud/googleAuth.js`, `cloud/googlePicker.js` | REST de Drive v3 (descarga con progreso, subida reanudable), token de Google Identity Services y selector de Google; scripts de Google cargados sólo al usarse. |
| `app/driveSession.js`, `ui/driveMenu.js` | Importar/guardar/abrir en Drive, sincronización automática (3 s) y estado. Sólo se monta si hay `VITE_GOOGLE_*`. |
| `app/commands.js` | Traduce acciones de usuario a operaciones del timeline. |
| `ui/*` | Componentes; cada uno expone `mountX(container, context)`. |

## Cómo añadir una funcionalidad

**Una propiedad nueva de clip** (p. ej. un filtro):
1. Su valor por defecto en el grupo correspondiente de `core/clipProps.js`.
2. Una línea en `ui/inspector/schema.js` (el control se genera solo).
3. Si afecta al dibujo, usarla en `engine/` (vista previa y exportación lo heredan).

**Una operación nueva de edición**:
1. Lógica pura en `core/` (con su prueba en `tests/`).
2. Un comando en `app/commands.js`.
3. Un control en `ui/` que llame al comando.

## Persistencia

- Al arrancar, `projectSession.restore()` lee la instantánea y los medios de IndexedDB, reconstruye las URLs `blob:` y
  reemplaza el proyecto con `store.reset()` (sin historial). Después empieza el autoguardado.
- Cada cambio del store programa un guardado. Al ocultar la pestaña (cerrar el portátil, cambiar de app) se guarda al momento.
- Formato de la instantánea: `{ format: 'edithor-project', version: 1, savedAt, project }`. Al cambiar el modelo, subir `version`
  y migrar en `fromSnapshot`.
