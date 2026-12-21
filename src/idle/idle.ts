/** EXPERIMENT: the loops of idle.css. Off by default, so stories that measure stay exact. */

/** Every loop counts from the page's start: when a scene swaps a card for its copy, both are at the same point. */
function inStep() {
  for (const loop of document.getAnimations())
    if (
      loop instanceof CSSAnimation &&
      loop.animationName.startsWith("idle-") &&
      loop.startTime !== 0
    )
      loop.startTime = 0;
}

// Runs after React's changes and before they are painted.
const observer = new MutationObserver(inStep);

export function setIdle(on: boolean) {
  const root = document.documentElement;
  if (on === "idle" in root.dataset) return;
  if (on) {
    root.dataset.idle = "";
    observer.observe(document.body, { childList: true, subtree: true });
    inStep();
  } else {
    delete root.dataset.idle;
    observer.disconnect();
  }
}

export const isIdle = () => "idle" in document.documentElement.dataset;
