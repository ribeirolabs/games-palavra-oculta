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
  /** Opens a card's details. */
  onCardClick?: (place: HandPlace) => void;
  /** Faded around the letters that can still go into a word guess. */
  dimmed?: boolean;
}

/** The bottom of the stage: the alphabet, a gold diagonal and the hand's places. */
export function StageFooter({
  letters,
  hand,
  waiting,
  onLetter,
  onCardClick,
  dimmed,
}: StageFooterProps) {
  const s = footer({ dimmed });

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
        />
      </div>
      <div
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
