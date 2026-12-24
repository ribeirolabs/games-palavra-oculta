import { useLayoutEffect, useRef } from "react";

import { Card } from "../components/Card/Card";
import type { PublicView } from "../engine/types";
import { partsRoot, timeline } from "./motion";
import { inFooter, isStolen, sitsOut, stolenPlace } from "./stolen-card";
import { handOf } from "./undone-play";
import { placesOf, waitingOf } from "../components/StageFooter/wells";

/** Longer than any scene before a steal's: the hand stays open until this is gone. */
const WAITS = 60;

/**
 * The state already moved the card, but the attack's hit plays first: keeps the
 * card drawn in the victim's hand until the steal's own scene takes it.
 */
export function StolenCardKept({
  playing,
  view,
  before,
}: {
  /** The event whose scene plays now. */
  playing: number;
  view: PublicView;
  before: PublicView | null;
}) {
  const root = useRef<HTMLDivElement>(null);
  const event = view.events.filter(isStolen).find((e) => e.id > playing);
  useLayoutEffect(() => {
    const el = root.current;
    const layer = el?.parentElement;
    const main = partsRoot(el);
    const card = el?.firstElementChild;
    if (
      !el ||
      !layer ||
      !main ||
      !event ||
      !before ||
      !(card instanceof HTMLElement)
    )
      return;
    const place = stolenPlace(main, layer, event, view, before);
    if (!place) return;
    const { play, stop } = timeline();
    const { x, y, w } = place.box;
    Object.assign(el.style, {
      left: `${x}px`,
      top: `${y}px`,
      scale: String(w / card.offsetWidth),
      opacity: "1",
    });
    place.close(play, WAITS, 0);
    return stop;
  }, [event, view, before]);
  if (!event || !before) return null;
  const { from } = event;
  const owner = before.players.find((p) => p.id === from);
  const places = placesOf(handOf(before, from).length, waitingOf(owner));
  return (
    <div
      ref={root}
      data-part="stolen-kept"
      className="absolute top-0 left-0 origin-top-left opacity-0"
    >
      <Card
        card={event.card}
        {...(inFooter(before, from)
          ? { size: "hand", narrow: places > 3 }
          : { size: "mini", disabled: sitsOut(before, from) })}
      />
    </div>
  );
}
