import { useEffect, useRef } from 'react';

export const KONAMI: readonly string[] = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
];

// How far into the code a key leaves you. A wrong key starts over, unless it is an
// up, which can still be the start: three ups in a row are two ups too many, not
// zero.
export function konamiStep(progress: number, key: string): number {
  const pressed = key.length === 1 ? key.toLowerCase() : key;
  if (pressed === KONAMI[progress]) {
    return progress + 1;
  }
  if (pressed === KONAMI[0]) {
    return progress === 2 ? 2 : 1;
  }
  return 0;
}

export function useKonami(onCode: () => void) {
  const latest = useRef(onCode);

  useEffect(() => {
    latest.current = onCode;
  });

  useEffect(() => {
    let progress = 0;
    const onKey = (e: KeyboardEvent) => {
      progress = konamiStep(progress, e.key);
      if (progress === KONAMI.length) {
        progress = 0;
        latest.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
