// Keys that never act on the startup screen: modifiers alone, and Tab so the
// Jogar button stays reachable by keyboard.
const ignored = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Tab"]);

/** Whether a key press counts on the startup screen: skip the intro or open the lobby. */
export const isStartKey = (event: KeyboardEvent) =>
  !event.repeat &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.altKey &&
  !ignored.has(event.key);
