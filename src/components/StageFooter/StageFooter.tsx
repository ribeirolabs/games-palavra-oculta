import type { Letter, LetterState, PublicCard } from "../../engine/types";
import { t } from "../../i18n";
import { Alphabet } from "../Alphabet/Alphabet";
import { Card } from "../Card/Card";
import { DoubleBadge } from "../DoubleBadge/DoubleBadge";
import { footer } from "./variants";
import {
  placeAt,
  placesOf,
  waitingCard,
  type HandPlace,
  type WaitingDouble,
} from "./wells";

export interface StageFooterProps {
  letters: Record<Letter, LetterState>;
  /** The current player's hand; up to 3, empty places stay visible. */
  hand: PublicCard[];
  /** Their played Double, lifted in its own place until the turn ends. */
  waiting?: WaitingDouble;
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

/** The hand's three or four wells, also drawn by anim-letter's copy. */
export function HandSlots({
  hand,
  waiting = null,
  onCardClick,
}: Pick<StageFooterProps, "hand" | "waiting" | "onCardClick">) {
  const places = placesOf(hand.length, waiting);
  const s = footer({ places });
  return Array.from({ length: places }, (_, i) => {
    const place = placeAt(i, waiting);
    const card = place === "waiting" ? waitingCard : hand[place];
    const face = card && (
      <Card
        card={card}
        size="hand"
        narrow={places === 4}
        className={s.card()}
        onClick={onCardClick && (() => onCardClick(place))}
      />
    );
    return face ? (
      <div key={i} className={s.well()}>
        {waiting && place === "waiting" ? (
          <div data-part="waiting-double" className={s.pile()}>
            {waiting.times > 2 && (
              <div
                data-part="second-double"
                aria-hidden="true"
                className={s.second()}
              >
                <Card
                  card={waitingCard}
                  size="hand"
                  narrow={places === 4}
                  className={s.card()}
                />
              </div>
            )}
            {face}
            <DoubleBadge
              times={waiting.times}
              size="stage"
              className={s.badge()}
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
