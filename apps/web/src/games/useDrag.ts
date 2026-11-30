import { useCallback, useRef, useState, type PointerEvent } from 'react';

/**
 * Ziehen mit Maus, Stift oder Finger als zusätzlicher Weg. Jede Aktion geht
 * auch ohne Ziehen über Knöpfe und Tastatur. Ziele tragen `data-drop` mit
 * ihrem Index. Ein kurzes Antippen ohne Bewegung bleibt ein Klick.
 */
export function useDrag(onDrop: (from: number, to: number) => void) {
  const start = useRef<{ index: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);

  const targetAt = (x: number, y: number) => {
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]');
    return element ? Number(element.dataset.drop) : null;
  };

  const handlers = useCallback(
    (index: number) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0) return;
        start.current = { index, x: event.clientX, y: event.clientY, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const current = start.current;
        if (!current) return;
        if (
          !current.moved &&
          Math.hypot(event.clientX - current.x, event.clientY - current.y) > 8
        ) {
          current.moved = true;
          setDragging(current.index);
        }
        if (current.moved) setOver(targetAt(event.clientX, event.clientY));
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        const current = start.current;
        start.current = null;
        setDragging(null);
        setOver(null);
        if (!current?.moved) return;
        suppressClick.current = true;
        const to = targetAt(event.clientX, event.clientY);
        if (to !== null && to !== current.index) onDrop(current.index, to);
      },
      onPointerCancel: () => {
        start.current = null;
        setDragging(null);
        setOver(null);
      },
    }),
    [onDrop],
  );

  /** Verhindert, dass nach dem Ziehen zusätzlich ein Klick ausgelöst wird. */
  const consumeClick = useCallback(() => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  }, []);

  return { handlers, dragging, over, consumeClick };
}
