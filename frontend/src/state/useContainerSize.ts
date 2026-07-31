import { useCallback, useRef, useState } from 'react';
import type { Size } from '../wm/types';

// A callback ref, not an effect: the element can mount later than the hook, the
// way the map's box only appears once its fetch is done.
export function useContainerSize<T extends HTMLElement>() {
  const [size, setSize] = useState<Size | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  // callers that measure against the box, rather than just react to its size
  const element = useRef<T | null>(null);

  const ref = useCallback((el: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    element.current = el;
    if (!el) {
      return;
    }
    observer.current = new ResizeObserver(([entry]) => {
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.current.observe(el);
  }, []);

  return { ref, element, size };
}
