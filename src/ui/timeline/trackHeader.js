import { h } from '../dom.js';
import { iconButton } from '../icons.js';

/** Cabecera de una pista: nombre y botones de silenciar / ocultar. */
export function trackHeader(track, commands) {
  const isAudio = track.kind === 'audio';
  const toggle = isAudio
    ? iconButton(track.muted ? 'mute' : 'volume', track.muted ? 'Activar sonido' : 'Silenciar pista', () =>
        commands.toggleTrack(track.id, 'muted'),
      )
    : iconButton(track.hidden ? 'eyeOff' : 'eye', track.hidden ? 'Mostrar pista' : 'Ocultar pista', () =>
        commands.toggleTrack(track.id, 'hidden'),
      );
  toggle.classList.toggle('is-off', Boolean(track.muted || track.hidden));
  const extra =
    track.kind === 'video'
      ? iconButton(track.muted ? 'mute' : 'volume', track.muted ? 'Activar sonido' : 'Silenciar audio de la pista', () =>
          commands.toggleTrack(track.id, 'muted'),
        )
      : null;
  extra?.classList.toggle('is-off', track.muted);
  return h(
    'div',
    { class: `tl-head tl-head--${track.kind}` },
    h('span', { class: 'tl-head__name' }, track.name),
    h('div', { class: 'tl-head__actions' }, toggle, extra),
  );
}
