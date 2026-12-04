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
- `x`, `y`: desplazamiento relativo al lienzo (−0.5 … 0.5). `scale`: sobre el encaje "contain".
- Una pista no admite clips solapados (`findFreeStart` busca el hueco libre más cercano).

## Módulos

| Módulo | Responsabilidad |
| --- | --- |
| `core/project.js` | Fábricas de proyecto, pistas, assets y clips. |
| `core/timeline.js` | Operaciones puras: añadir, mover, recortar, dividir, eliminar, consultas. |
| `core/store.js` | Store inmutable con suscripción, historial y gestos. |
| `engine/renderer.js` | Compone un fotograma en un canvas a partir de cualquier fuente dibujable. |
| `engine/playback.js` | Reloj maestro, sincronización de `<video>/<audio>` (corrige deriva > 250 ms), precarga de clips próximos. |
| `engine/elementPool.js` | Ciclo de vida de los elementos multimedia de la vista previa. |
| `export/exporter.js` | Bucle de exportación fotograma a fotograma con contrapresión del codificador. |
| `export/clipFrames.js` | Decodificación secuencial de fotogramas por clip (abre/cierra decodificadores sólo cuando el clip está activo). |
| `export/audioMix.js` | Mezcla de audio con `OfflineAudioContext`. |
| `app/commands.js` | Traduce acciones de usuario a operaciones del timeline. |
| `ui/*` | Componentes; cada uno expone `mountX(container, context)`. |

## Cómo añadir una funcionalidad

1. Lógica pura en `core/` (con su prueba en `tests/`).
2. Un comando en `app/commands.js`.
3. Un control en `ui/` que llame al comando.
4. Si afecta al dibujo, ampliar `engine/renderer.js`: la vista previa y la exportación lo heredan.
