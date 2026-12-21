import { useEffect, useEffectEvent } from "react";

import { playClick } from "../sounds/click";

/**
 * Handlers keyed by combo, such as `A`, `Space`, `Ctrl+Z` or `Shift+ArrowRight`.
 * One that returns `false` makes no click: it ignored the key or must be silent.
 */
export type Shortcuts = Partial<
  Record<string, (event: KeyboardEvent) => unknown>
>;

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

/** A focused button or link handles its own Enter and Space. */
function pressesControl(event: KeyboardEvent, combo: string): boolean {
  return (
    (combo === "Enter" || combo === "Space") &&
    (event.target instanceof HTMLButtonElement ||
      event.target instanceof HTMLAnchorElement)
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
    const combo = comboOf(event);
    if (pressesControl(event, combo)) return;
    const handler = shortcuts[combo];
    if (!handler) return;
    event.preventDefault();
    if (handler(event) !== false) playClick();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener, capture);
    return () => window.removeEventListener("keydown", listener, capture);
  }, [capture]);
}
