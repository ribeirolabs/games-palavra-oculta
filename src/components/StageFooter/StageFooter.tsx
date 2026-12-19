import type { Letter, LetterState, PublicCard } from "../../engine/types";
import { t } from "../../i18n";
import { Alphabet } from "../Alphabet/Alphabet";
import { Card } from "../Card/Card";
import { footer } from "./variants";

export interface StageFooterProps {
  letters: Record<Letter, LetterState>;
  /** The current player's hand; up to 3, empty slots stay visible. */
  hand: PublicCard[];
  /** Single screen: unused letters become buttons, and banned ones while `dimmed`. */
  onLetter?: (letter: Letter) => void;
  /** Opens a card's details. */
  onCardClick?: (index: number) => void;
  /** Faded around the letters that can still go into a word guess. */
  dimmed?: boolean;
}

/** The bottom of the stage: the alphabet, a gold diagonal and the hand's three slots. */
export function StageFooter({
  letters,
  hand,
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
          // The scrim covers the cards while dimmed; keep them out of the tab order too.
          onCardClick={dimmed ? undefined : onCardClick}
        />
      </div>
      <div className={s.scrim()} />
    </div>
  );
}

/** The hand's three wells, also drawn by anim-letter's copy. */
export function HandSlots({
  hand,
  onCardClick,
}: Pick<StageFooterProps, "hand" | "onCardClick">) {
  const s = footer();
  return [0, 1, 2].map((i) => {
    const card = hand[i];
    return card ? (
      <div key={i} className={s.well()}>
        <Card
          card={card}
          size="hand"
          className={s.card()}
          onClick={onCardClick && (() => onCardClick(i))}
        />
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
