/** Geometría compartida del timeline (debe coincidir con timeline.css). */
export const HEAD_WIDTH = 132;
export const TAIL_SECONDS = 20;
export const SNAP_PX = 8;

export const timeToPx = (time, pxPerSecond) => time * pxPerSecond;
export const pxToTime = (px, pxPerSecond) => Math.max(0, px / pxPerSecond);

/** Tiempo bajo un evento de puntero, relativo a un carril (lane). */
export function timeAtPointer(event, laneEl, pxPerSecond) {
  return pxToTime(event.clientX - laneEl.getBoundingClientRect().left, pxPerSecond);
}
