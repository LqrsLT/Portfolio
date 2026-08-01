import { windowMeta, type WindowId } from '../types';

export const POP_PARAM = 'pop';

const POP_WIDTH = 720;
const POP_HEIGHT = 560;

export type PopResult =
  { ok: true } | { ok: false; reason: 'blocked' | 'not-poppable' };

export function popUrl(
  id: WindowId,
  location: Location = window.location,
): string {
  return `${location.pathname}?${POP_PARAM}=${encodeURIComponent(id)}`;
}

// window.open returns null when the popup blocker eats it, which the ui says out
// loud rather than failing silently.
export function popOut(id: WindowId, target: Window = window): PopResult {
  if (!windowMeta(id)?.poppable) {
    return { ok: false, reason: 'not-poppable' };
  }

  const opened = target.open(
    popUrl(id, target.location),
    `wm-pop-${id}`,
    `popup=yes,width=${POP_WIDTH},height=${POP_HEIGHT}`,
  );

  return opened ? { ok: true } : { ok: false, reason: 'blocked' };
}

// Anything that is not a poppable window id is ignored, so a hand-edited url can
// never render something that does not stand alone.
export function readPopMode(
  search: string = window.location.search,
): WindowId | null {
  const value = new URLSearchParams(search).get(POP_PARAM);
  if (!value) {
    return null;
  }
  const id = value as WindowId;
  return windowMeta(id)?.poppable ? id : null;
}
