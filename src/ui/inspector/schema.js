import { SCALE_LIMITS, TRANSFORM, FRAMING, COLOR, FADES, AUDIO, TIMING, TEXT_STYLE } from '../../core/clipProps.js';
import { FONT_FAMILIES } from '../../core/textPresets.js';
import { MAX_VOLUME } from '../../engine/audioLimiter.js';

/*
 * Esquema declarativo del inspector: secciones → campos.
 * Para añadir una opción nueva basta con una línea aquí (y su valor por defecto en core/clipProps.js).
 */

const pct = (v) => `${Math.round(v * 100)}%`;
const secs = (v) => `${v.toFixed(1)}s`;
const deg = (v) => `${Math.round(v)}°`;
const px = (v) => `${Math.round(v)}px`;

const range = (label, key, min, max, step, format, reset) => ['range', { label, key, min, max, step, format, reset }];
const withVisibility = ([kind, config], visible) => [kind, { ...config, visible }];

export const SECTIONS = [
  {
    id: 'text',
    title: 'Texto',
    types: ['text'],
    defaults: TEXT_STYLE,
    resettable: false,
    fields: [
      ['textarea', { label: 'Contenido', key: 'text' }],
      ['select', { label: 'Fuente', key: 'fontFamily', options: FONT_FAMILIES }],
      ['number', { label: 'Tamaño', key: 'fontSize', min: 8, max: 400 }],
      ['toggles', { label: 'Estilo', toggles: [
        { key: 'bold', label: 'B', title: 'Negrita' },
        { key: 'italic', label: 'I', title: 'Cursiva' },
        { key: 'shadow', label: 'S', title: 'Sombra' },
      ] }],
      ['segmented', { label: 'Alinear', key: 'align', options: [
        { value: 'left', label: '⇤', title: 'Izquierda' },
        { value: 'center', label: '↔', title: 'Centro' },
        { value: 'right', label: '⇥', title: 'Derecha' },
      ] }],
      ['color', { label: 'Color', key: 'color' }],
      ['background', {}],
      range('Contorno', 'strokeWidth', 0, 20, 1, px, 0),
      ['color', { label: 'Color contorno', key: 'strokeColor' }],
    ],
  },
  {
    id: 'transform',
    title: 'Transformar',
    hint: 'Arrastra el elemento en la vista previa para moverlo; usa las esquinas para escalar y el punto superior para rotar.',
    types: ['video', 'image', 'text'],
    defaults: TRANSFORM,
    fields: [
      ['actions', { label: 'Posición', actions: [
        { label: 'Centrar', patch: { x: 0, y: 0 } },
        { label: 'Arriba', patch: { x: 0, y: -0.35 } },
        { label: 'Abajo', patch: { x: 0, y: 0.35 } },
      ] }],
      range('Escala', 'scale', SCALE_LIMITS.min, SCALE_LIMITS.max, 0.01, pct, 1),
      range('Rotación', 'rotation', -180, 180, 1, deg, 0),
      ['toggles', { label: 'Voltear', toggles: [
        { key: 'flipX', label: '⇋ H', title: 'Voltear horizontalmente' },
        { key: 'flipY', label: '⇅ V', title: 'Voltear verticalmente' },
      ] }],
      range('Opacidad', 'opacity', 0, 1, 0.01, pct, 1),
    ],
  },
  {
    id: 'framing',
    title: 'Encuadre',
    types: ['video', 'image'],
    defaults: FRAMING,
    fields: [
      ['segmented', { label: 'Encaje', key: 'fit', options: [
        { value: 'contain', label: 'Ajustar', title: 'Se ve completo (con bandas)' },
        { value: 'cover', label: 'Rellenar', title: 'Llena el lienzo (recorta)' },
        { value: 'fill', label: 'Estirar', title: 'Deforma para llenar' },
      ] }],
      range('Esquinas', 'radius', 0, 1, 0.01, pct, 0),
    ],
  },
  {
    id: 'color',
    title: 'Color y filtros',
    types: ['video', 'image'],
    defaults: COLOR,
    fields: [
      range('Brillo', 'brightness', 0, 2, 0.01, pct, 1),
      range('Contraste', 'contrast', 0, 2, 0.01, pct, 1),
      range('Saturación', 'saturation', 0, 2, 0.01, pct, 1),
      range('B/N', 'grayscale', 0, 1, 0.01, pct, 0),
      range('Sepia', 'sepia', 0, 1, 0.01, pct, 0),
      range('Desenfoque', 'blur', 0, 20, 0.5, px, 0),
    ],
  },
  {
    id: 'fades',
    title: 'Fundidos',
    types: ['video', 'image', 'text', 'audio'],
    defaults: FADES,
    fields: [range('Entrada', 'fadeIn', 0, 5, 0.1, secs, 0), range('Salida', 'fadeOut', 0, 5, 0.1, secs, 0)],
  },
  {
    id: 'audio',
    title: 'Audio y velocidad',
    hint: 'Por encima de 100% se aplica un limitador para evitar que el sonido sature.',
    types: ['video', 'audio'],
    defaults: { ...AUDIO, ...TIMING },
    fields: [
      withVisibility(range('Volumen', 'volume', 0, MAX_VOLUME, 0.01, pct, 1), (clip) => !clip.audioDetached),
      ['button', { label: 'Audio', text: 'Separar audio del video', command: 'detachAudio', visible: (clip) => clip.type === 'video' && !clip.audioDetached }],
      ['note', { label: 'Audio', text: 'Separado en una pista de audio. Selecciona ese clip para editar su volumen.', visible: (clip) => Boolean(clip.audioDetached) }],
      ['select', { label: 'Velocidad', key: 'speed', command: 'speed', options: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map((v) => ({ value: v, label: `${v}x` })) }],
    ],
  },
];
