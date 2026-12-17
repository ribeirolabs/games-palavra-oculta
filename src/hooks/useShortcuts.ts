import { useEffect, useEffectEvent } from "react";

/** Handlers keyed by combo, such as `A`, `Space`, `Ctrl+Z` or `Shift+ArrowRight`. */
export type Shortcuts = Partial<Record<string, (event: KeyboardEvent) => void>>;

function comboOf(event: KeyboardEvent): string {
  const key =
    event.key === " "
      ? "Space"
      : event.key.length === 1
        ? event.key.toUpperCase()
        : event.key;
  return (
    (event.ctrlKey ? "Ctrl+" : "") +
    (event.altKey ? "Alt+" : "") +
    (event.shiftKey ? "Shift+" : "") +
    (event.metaKey ? "Meta+" : "") +
    key
  );
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}

/**
 * Calls the handler whose combo matches a key press, unless the host is typing.
 * A moment passes `{ capture: true }` so it wins over its screen.
 */
export function useShortcuts(
  shortcuts: Shortcuts,
  options?: { capture?: boolean },
): void {
  const capture = options?.capture ?? false;

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.repeat ||
      event.isComposing ||
      event.defaultPrevented ||
      isTyping(event.target)
    )
      return;
    const handler = shortcuts[comboOf(event)];
    if (!handler) return;
    event.preventDefault();
    handler(event);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener, capture);
    return () => window.removeEventListener("keydown", listener, capture);
  }, [capture]);
}
