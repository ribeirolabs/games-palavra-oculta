import { useLayoutEffect, useRef, type RefObject } from "react";

import { ease } from "../../animations/motion";
import {
  moves,
  onSlideTime,
  SLIDE,
  type TurnSlide,
} from "../../animations/turn-slide.timing";
import type { Letter, LetterState, PublicCard } from "../../engine/types";
import { t } from "../../i18n";
import { Alphabet } from "../Alphabet/Alphabet";
import { Card } from "../Card/Card";
import { DoubleBadge } from "../DoubleBadge/DoubleBadge";
import { HAND_APART } from "../idle";
import { BET_TIMES } from "../ValueIcons/icons";
import { footer } from "./variants";
import {
  betCard,
  noWaiting,
  placeAt,
  placesOf,
  waitingCard,
  type HandPlace,
  type Waiting,
} from "./wells";

export interface StageFooterProps {
  letters: Record<Letter, LetterState>;
  /** The current player's hand; up to 3, empty places stay visible. */
  hand: PublicCard[];
  /** Their played cards, each in its own place until the turn ends. */
  waiting?: Waiting;
  /** Single screen: unused letters become buttons, and banned ones while `dimmed`. */
  onLetter?: (letter: Letter) => void;
  /** Single screen: no letter can be called now, so the uncalled ones are grey. */
  lettersOff?: boolean;
  /** Opens a card's details. */
  onCardClick?: (place: HandPlace) => void;
  /** Faded around the letters that can still go into a word guess. */
  dimmed?: boolean;
  /** The plate on its way to the player whose hand this is: from `useTurnSlide`. */
  slide?: TurnSlide | null;
  /** The hand of the player it left, which drops out as the new one rises. */
  was?: { hand: PublicCard[]; waiting?: Waiting };
}

/** The bottom of the stage: the alphabet, a gold diagonal and the hand's places. */
export function StageFooter({
  letters,
  hand,
  waiting,
  onLetter,
  lettersOff,
  onCardClick,
  dimmed,
  slide,
  was,
}: StageFooterProps) {
  const s = footer({ dimmed });
  // A chained slide swaps the hand at once.
  const swap =
    slide && moves(slide) && slide.start !== null && !slide.chained
      ? slide
      : null;
  const old = swap && swap.from !== null ? was : undefined;
  const slots = useRef<HTMLDivElement>(null);
  const oldSlots = useRef<HTMLDivElement>(null);
  useHandSwap(slots, oldSlots, swap);

  return (
    <div className={s.root()}>
      <div className={s.edge()} />
      <div className={s.gold()} />
      <div className={s.inner()} />
      <div className={s.wood()}>
        <div className={s.band()} />
      </div>
      <div className={s.alphabet()}>
        <Alphabet
          letters={letters}
          size="stage"
          onLetter={onLetter}
          guess={dimmed}
          off={lettersOff}
        />
      </div>
      {old && (
        // Only the cards, over the new hand's places, which stay where they are.
        <div
          ref={oldSlots}
          aria-hidden="true"
          inert
          data-part="old-hand"
          className={`${s.slots()} z-1 [&>*]:invisible [&>*>*]:visible`}
        >
          <HandSlots hand={old.hand} waiting={old.waiting} />
        </div>
      )}
      <div
        ref={slots}
        role="group"
        aria-label={t("ui-stage-footer.hand")}
        className={s.slots()}
      >
        <HandSlots
          hand={hand}
          waiting={waiting}
          // The scrim covers the cards while dimmed; keep them out of the tab order too.
          onCardClick={dimmed ? undefined : onCardClick}
        />
      </div>
      <div className={s.scrim()} />
    </div>
  );
}

/**
 * As the plate sets off, the old hand drops out card by card and the new one
 * rises into the same places; in a fall only the new one rises.
 */
function useHandSwap(
  slots: RefObject<HTMLDivElement | null>,
  oldSlots: RefObject<HTMLDivElement | null>,
  slide: TurnSlide | null,
) {
  useLayoutEffect(() => {
    if (!slide) return;
    const cards = (el: HTMLElement | null) =>
      [...(el?.children ?? [])].flatMap((well) =>
        well.firstElementChild ? [well.firstElementChild] : [],
      );
    const ms = (s: number) => s * 1000;
    const away = `0 ${SLIDE.dropBy}px`;
    const rise = slide.from === null ? SLIDE.fallSwap : SLIDE.hand;
    const made = [
      ...cards(oldSlots.current).map((card, i) =>
        card.animate(
          { translate: ["0 0", away] },
          {
            delay: ms(i * SLIDE.gap),
            duration: ms(SLIDE.drop),
            easing: ease.inn,
            fill: "forwards",
          },
        ),
      ),
      ...cards(slots.current).map((card, i) =>
        card.animate(
          { translate: [away, "0 0"] },
          {
            delay: ms(rise + i * SLIDE.gap),
            duration: ms(SLIDE.rise),
            easing: ease.out,
            fill: "backwards",
          },
        ),
      ),
    ];
    onSlideTime(made, slide.start);
    return () => made.forEach((a) => a.cancel());
  }, [slots, oldSlots, slide]);
}

/** The hand's wells, also drawn by the animations' copies. */
export function HandSlots({
  hand,
  waiting = noWaiting,
  onCardClick,
}: Pick<StageFooterProps, "hand" | "waiting" | "onCardClick">) {
  const places = placesOf(hand.length, waiting);
  const { double } = waiting;
  const s = footer({ places });
  return Array.from({ length: places }, (_, i) => {
    const place = placeAt(i, waiting);
    const card =
      place === "waiting"
        ? waitingCard
        : place === "bet"
          ? betCard
          : hand[place];
    const face = card && (
      <Card
        card={card}
        size="hand"
        narrow={places > 3}
        className={s.card()}
        // A played card that waits is lifted, and stays still.
        idle={typeof place === "number" ? "float" : undefined}
        idleAt={i * HAND_APART}
        onClick={onCardClick && (() => onCardClick(place))}
      />
    );
    return face ? (
      <div key={i} className={s.well()}>
        {double && place === "waiting" ? (
          <div data-part="waiting-double" className={s.pile()}>
            {double.times > 2 && (
              <div
                data-part="second-double"
                aria-hidden="true"
                className={s.second()}
              >
                <Card
                  card={waitingCard}
                  size="hand"
                  narrow={places > 3}
                  className={s.card()}
                />
              </div>
            )}
            {face}
            <DoubleBadge
              times={double.times}
              size="stage"
              className={s.badge()}
            />
          </div>
        ) : place === "bet" ? (
          <div
            data-part="waiting-bet"
            className={s.pile({ settled: waiting.bet?.closed })}
          >
            {face}
            {/* Only invisible once closed, for the scene that takes it away. */}
            <DoubleBadge
              card="all-or-nothing"
              times={BET_TIMES}
              size="stage"
              className={s.badge({
                className: waiting.bet?.closed && "invisible",
              })}
            />
          </div>
        ) : (
          face
        )}
      </div>
    ) : (
      <div
        key={i}
        role="img"
        aria-label={t("ui-stage-footer.empty")}
        className={s.well()}
      />
    );
  });
}
