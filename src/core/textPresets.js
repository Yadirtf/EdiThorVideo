/** Plantillas de texto listas para usar. Cada una es un parche sobre TEXT_STYLE/TRANSFORM. */
export const TEXT_PRESETS = [
  {
    id: 'title',
    label: 'Título',
    props: { text: 'Título', fontSize: 120, bold: true, background: '#00000000', strokeWidth: 0, shadow: true, y: 0 },
  },
  {
    id: 'subtitle',
    label: 'Subtítulo',
    props: { text: 'Subtítulo del video', fontSize: 48, bold: false, background: '#00000099', y: 0.38 },
  },
  {
    id: 'lowerThird',
    label: 'Tercio inferior',
    props: {
      text: 'Nombre Apellido\nCargo o descripción',
      fontSize: 44,
      align: 'left',
      background: '#1e3a8acc',
      x: -0.28,
      y: 0.3,
    },
  },
  {
    id: 'outline',
    label: 'Contorno',
    props: { text: 'TEXTO', fontSize: 110, bold: true, background: '#00000000', color: '#ffffff', strokeWidth: 8, strokeColor: '#000000', shadow: false, y: 0 },
  },
];

export const FONT_FAMILIES = [
  { value: 'system-ui', label: 'Sistema' },
  { value: 'Georgia, serif', label: 'Serif' },
  { value: '"Courier New", monospace', label: 'Monoespaciada' },
  { value: 'Impact, "Arial Black", sans-serif', label: 'Impacto' },
  { value: '"Comic Sans MS", "Comic Neue", cursive', label: 'Informal' },
];
