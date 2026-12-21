import { playSounds } from "./player";

// The click of every control that works: once per press of the mouse, a
// finger or a key.

/** Null while no one listens, as on the TV: clicks are then silent. */
let play: typeof playSounds | null = null;
/** Whether the current press has already clicked. */
let clicked = false;

/** Plays the click, unless this press already did. For keys that do what a button does. */
export function playClick(): void {
  if (!play || clicked) return;
  clicked = true;
  play([{ name: "click", at: 0, speed: 1 }]);
}

const onWorkingControl = ({ target }: Event) => {
  const control =
    target instanceof Element && target.closest("button, summary, select");
  return !!control && !control.matches(":disabled");
};

const onPointerDown = (event: PointerEvent) => {
  clicked = false;
  // A touch may still become a scroll, so it waits for the click.
  if (
    event.pointerType === "mouse" &&
    event.button === 0 &&
    onWorkingControl(event)
  )
    playClick();
};

const onKeyDown = (event: KeyboardEvent) => {
  if (event.repeat) return;
  clicked = false;
  if ((event.key === "Enter" || event.key === " ") && onWorkingControl(event))
    playClick();
};

/** Touch and pen, and Enter in a form's field, which presses the submit button. */
const onClick = (event: MouseEvent) => {
  if (onWorkingControl(event)) playClick();
};

/**
 * Clicks on every working control until the result is called. Must run before
 * the screens add their key listeners: a new press has to start before they
 * call `playClick`. Only the host's window calls it, never the TV.
 */
export function listenForPresses(
  /** Only stories pass one. */
  player: typeof playSounds = playSounds,
): () => void {
  play = player;
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("click", onClick, true);
  return () => {
    play = null;
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("click", onClick, true);
  };
}
