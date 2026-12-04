/**
 * Propiedades editables de los clips, agrupadas por capacidad.
 * Añadir una propiedad nueva = añadir su valor por defecto aquí + su control en el inspector
 * + (si afecta al dibujo) usarla en engine/. El resto del código no cambia.
 */

/** Transformación espacial (posición relativa al lienzo, escala, rotación en grados, espejo). */
export const TRANSFORM = { x: 0, y: 0, scale: 1, rotation: 0, flipX: false, flipY: false, opacity: 1 };

/** Límites de escala compartidos por el inspector y la manipulación en la vista previa. */
export const SCALE_LIMITS = { min: 0.05, max: 5 };

/** Cómo encaja la imagen/video en el lienzo y forma de las esquinas (radio en % del lado menor). */
export const FRAMING = { fit: 'contain', radius: 0 };

/** Ajustes de color (1 = sin cambio) y desenfoque en píxeles de salida. */
export const COLOR = { brightness: 1, contrast: 1, saturation: 1, blur: 0, grayscale: 0, sepia: 0 };

/** Fundidos de entrada/salida en segundos (afectan a la opacidad y al volumen). */
export const FADES = { fadeIn: 0, fadeOut: 0 };

/** Sonido y velocidad de reproducción. */
export const AUDIO = { volume: 1 };
export const TIMING = { speed: 1 };

/** Estilo tipográfico de los textos. */
export const TEXT_STYLE = {
  text: 'Tu texto aquí',
  fontFamily: 'system-ui',
  fontSize: 64,
  color: '#ffffff',
  bold: true,
  italic: false,
  align: 'center',
  background: '#00000080',
  strokeWidth: 0,
  strokeColor: '#000000',
  shadow: true,
};

/** Grupos de propiedades que tiene cada tipo de clip. */
export const PROPS_BY_TYPE = {
  video: [TRANSFORM, FRAMING, COLOR, FADES, AUDIO, TIMING],
  image: [TRANSFORM, FRAMING, COLOR, FADES],
  audio: [FADES, AUDIO, TIMING],
  text: [TEXT_STYLE, TRANSFORM, FADES],
};

/** Valores por defecto de todas las propiedades de un tipo de clip. */
export const defaultsFor = (type) => Object.assign({}, ...(PROPS_BY_TYPE[type] ?? []));

/** Restaura un grupo de propiedades a sus valores por defecto. */
export const resetGroup = (group) => ({ ...group });
