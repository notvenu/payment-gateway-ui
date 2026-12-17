import { useEffect, useRef } from 'react';

/** Moves focus to `ref` on mount and whenever `key` changes. Screens mount on a state transition, so mount counts. */
export function useFocusOnChange<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [key]);
  return ref;
}
