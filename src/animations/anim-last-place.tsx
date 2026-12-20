import { useLayoutEffect, useRef, useState } from "react";

import { LastPlaceCards } from "../components/LastPlaceCards/LastPlaceCards";
import { shownCards } from "../components/LastPlaceCards/shownCards";
import { HANDOVER } from "../hooks/useRevealing";
import type { AnimationProps } from ".";
import {
  CLOSE,
  FIRST_AT,
  GAP,
  landedAt,
  lastPlaceSeconds,
  POP,
  VEIL,
} from "./anim-last-place.timing";
import { ease, reducedMotion, timeline, track } from "./motion";

/**
 * The last-place cards pop in at their places, one after the other, and the
 * moment takes over under the still last frame. After Continuar they fade out
 * over the round or the shop, which is already there.
 */
export default function LastPlaceAnimation({
  event,
  view,
  before,
  onDone,
}: AnimationProps) {
  const root = useRef<HTMLDivElement>(null);
  const closing = event.kind === "lastPlaceClosed";
  // Frozen at mount: what the scene draws doesn't follow later views. Nothing
  // to fade when the cards weren't seen, as on a TV that just reloaded.
  const [cards] = useState(() => {
    const from = closing ? before : view;
    return (from && shownCards(from)) ?? [];
  });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || cards.length === 0 || reducedMotion()) {
      onDone();
      return;
    }
    const { play, after, stop } = timeline();
    if (closing) {
      play(el, [{ opacity: 1 }, { opacity: 0 }], 0, CLOSE);
      after(CLOSE, onDone);
      return stop;
    }
    const landed = landedAt(cards.length);
    // Fades again over the moment's own veil, so the results behind don't blink.
    track(play, el.querySelector('[data-part="veil"]'), { opacity: 0 }, [
      [0, VEIL, { opacity: 1 }],
      [landed, HANDOVER, { opacity: 0 }],
    ]);
    play(
      el.querySelector('[data-part="caption"]'),
      [{ opacity: 0 }, { opacity: 1 }],
      0,
      VEIL,
    );
    el.querySelectorAll('[data-part="held-card"]').forEach((card, i) => {
      const at = FIRST_AT + GAP * i;
      // As anim-earn-card's card, which grows from 1.5 to 2.3.
      play(card, [{ scale: 0.65 }, { scale: 1 }], at, POP, ease.back);
      play(card, [{ opacity: 0 }, { opacity: 1 }], at, 0.1);
    });
    after(lastPlaceSeconds(cards.length), onDone);
    return stop;
  }, [cards, closing, onDone]);

  return (
    <div ref={root} className="absolute -inset-x-(--bleed) inset-y-0">
      {cards.length > 0 && <LastPlaceCards cards={cards} layout="stage" />}
    </div>
  );
}
